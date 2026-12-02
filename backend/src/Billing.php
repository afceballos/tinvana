<?php
declare(strict_types=1);
namespace App;
/**
 * Plan billing with Tinbana's own Wompi account (2026-12-02). Decisions of the user: monthly payment with a reminder
 * (no automatic charge), fixed COP prices per plan, Wompi instead of Stripe.
 * - The superadmin pastes the four Wompi keys (app_settings 'billing_wompi', secrets encrypted, never returned) and sets
 *   the events URL (/wompi/billing-events) in the Wompi dashboard.
 * - «Mi plan» opens Wompi Web Checkout (card, PSE, Nequi, Bancolombia) for one period of the plan (reference tbp-…).
 * - A signed APPROVED event (or the check on return) extends the plan one period from today, or from the current end
 *   when renewing the same plan early. The mail:work cron reminds 5 days before the end and moves a lapsed account to
 *   the free plan without deleting anything.
 */
final class Billing {
 private const FIELDS=['public_key','private_key','events_secret','integrity_secret'];
 private const LABELS=['public_key'=>'llave pública','private_key'=>'llave privada','events_secret'=>'secreto de eventos','integrity_secret'=>'secreto de integridad'];
 public const REMIND_DAYS=5;
 public const MAX_EVENT_BYTES=65536;

 private static function stored():array {$r=Database::one("SELECT value FROM app_settings WHERE setting_key='billing_wompi'");$v=$r?json_decode((string)$r['value'],true):[];return is_array($v)?$v:[];}
 private static function write(array $v):void {
  $json=Support::json($v);
  if(Database::one("SELECT setting_key FROM app_settings WHERE setting_key='billing_wompi'"))Database::query("UPDATE app_settings SET value=?::jsonb,updated_at=now() WHERE setting_key='billing_wompi'",[$json]);
  else Database::query("INSERT INTO app_settings(setting_key,value) VALUES('billing_wompi',?::jsonb)",[$json]);
 }
 private static function dec(array $s,string $field):string {if(!is_string($s[$field]??null)||$s[$field]==='')return '';try{return Crypto::decrypt($s[$field],'billing-wompi:'.$field);}catch(\Throwable){return '';}}
 /** The four keys and the environment, or null while not configured. */
 public static function config():?array {
  $s=self::stored();if(!is_string($s['public_key']??null)||$s['public_key']==='')return null;
  $c=['environment'=>(string)($s['environment']??'test'),'public_key'=>$s['public_key'],'private_key'=>self::dec($s,'private_key'),'events_secret'=>self::dec($s,'events_secret'),'integrity_secret'=>self::dec($s,'integrity_secret')];
  return in_array('',$c,true)?null:$c;
 }
 public static function enabled():bool {return self::config()!==null;}
 public static function eventsUrl():string {return rtrim(Support::env('APP_URL'),'/').'/wompi/billing-events';}

 public static function adminView():array {
  $s=self::stored();$c=self::config();$month=(new \DateTimeImmutable('first day of this month midnight',new \DateTimeZone('America/Bogota')))->format(\DateTimeInterface::ATOM);
  $paid=Database::one("SELECT count(*) AS n,COALESCE(sum(amount_in_cents),0) AS total FROM billing_payments WHERE status='approved' AND paid_at>=?",[Database::timestamp($month)]);
  return ['wompi'=>['configured'=>$c!==null,'environment'=>$s['environment']??null,'public_key'=>isset($s['public_key'])?substr((string)$s['public_key'],0,14).'…'.substr((string)$s['public_key'],-4):null,'merchant'=>$s['merchant']??null,'methods'=>$s['methods']??[],
   'updated_at'=>$s['updated_at']??null,'last_event_at'=>$s['last_event_at']??null,'events_url'=>self::eventsUrl(),
   'active'=>(int)(Database::one("SELECT count(*) AS n FROM users WHERE billing_status='active'")['n']??0),'month_payments'=>(int)($paid['n']??0),'month_total'=>(int)round((int)($paid['total']??0)/100)]];
 }
 private static function key(mixed $v,string $field):string {
  $v=is_string($v)?trim($v):'';$prefix=['public_key'=>'pub_(test|prod)_','private_key'=>'prv_(test|prod)_','events_secret'=>'(test|prod)_events_','integrity_secret'=>'(test|prod)_integrity_'][$field];
  if(!preg_match('/^'.$prefix.'[A-Za-z0-9_-]{8,120}$/D',$v))throw new HttpError(422,'La '.self::LABELS[$field].' no tiene el formato de Wompi. Cópiala completa desde Desarrolladores, sin espacios.');
  return $v;
 }
 /** {public_key, private_key?, events_secret?, integrity_secret?} (empty secrets keep the saved ones) or {remove:true}. Checked with Wompi before saving. */
 public static function save(array $b):array {
  if(($b['remove']??false)===true){self::write([]);return self::adminView()+['message'=>'Wompi desconectado. Los planes pagos ya no se pueden pagar en línea; los activos siguen hasta su fecha.'];}
  $current=self::stored();$keys=[];
  foreach(self::FIELDS as $f){$given=is_string($b[$f]??null)?trim($b[$f]):'';
   if($given===''&&$f!=='public_key'&&self::dec($current,$f)!==''){$keys[$f]=self::dec($current,$f);continue;}
   if($given===''&&$f==='public_key'&&is_string($current['public_key']??null)){$keys[$f]=$current['public_key'];continue;}
   if($given==='')throw new HttpError(422,'Falta la '.self::LABELS[$f].'.');$keys[$f]=self::key($given,$f);}
  $env=Wompi::environment($keys['public_key'],$keys['private_key'],$keys['events_secret'],$keys['integrity_secret']);
  if($env===null)throw new HttpError(422,'Las cuatro llaves deben ser del mismo ambiente: todas de prueba (test) o todas de producción (prod).');
  $base=Wompi::base($env);[$st,$m]=Wompi::request($base,'GET','/merchants/'.rawurlencode($keys['public_key']));
  if($st===0)throw new HttpError(502,'Wompi no respondió. Intenta de nuevo en unos minutos.');
  if($st!==200||!is_array($m['data']??null))throw new HttpError(422,'Wompi no reconoce la llave pública en el ambiente de '.($env==='prod'?'producción':'pruebas').'.');
  [$st]=Wompi::request($base,'GET','/transactions?reference='.rawurlencode('tbp-check-'.bin2hex(random_bytes(6))),$keys['private_key']);
  if($st===401||$st===403)throw new HttpError(422,'Wompi rechazó la llave privada. Revisa que sea de la misma cuenta y del mismo ambiente.');
  if($st!==200)throw new HttpError(502,'Wompi no respondió al comprobar la llave privada (HTTP '.$st.').');
  $methods=[];foreach((array)($m['data']['accepted_payment_methods']??[]) as $x)if(is_string($x))$methods[]=$x;
  $s=['environment'=>$env,'public_key'=>$keys['public_key'],'merchant'=>is_string($m['data']['name']??null)?mb_substr($m['data']['name'],0,200):null,'methods'=>$methods,'updated_at'=>gmdate('c'),'last_event_at'=>$current['last_event_at']??null];
  foreach(['private_key','events_secret','integrity_secret'] as $f)$s[$f]=Crypto::encrypt($keys[$f],'billing-wompi:'.$f);
  self::write($s);
  return self::adminView()+['message'=>'Wompi conectado'.($s['merchant']?' · '.$s['merchant']:'').'. Configura la URL de eventos en Wompi para que los pagos activen los planes solos.'];
 }

 /** Active plans for the public pricing section and «Mi plan»; nothing private. */
 public static function publicPlans():array {
  $out=[];$labels=Entitlements::FEATURES;$limits=Entitlements::LIMITS;$base=Entitlements::defaults();
  foreach(Database::all('SELECT * FROM plans WHERE active=1 ORDER BY sort_order,name') as $p){
   $rules=Entitlements::clean(['features'=>json_decode((string)$p['features'],true),'limits'=>json_decode((string)$p['limits'],true)]);
   $f=array_replace($base['features'],$rules['features']);$l=array_replace($base['limits'],$rules['limits']);
   $out[]=['id'=>$p['id'],'name'=>$p['name'],'description'=>$p['description'],'price'=>$p['price']===null?null:(int)$p['price'],'currency'=>$p['currency'],'period'=>$p['period'],'highlights'=>json_decode((string)$p['highlights'],true)?:[],
    'features'=>array_map(fn($k)=>['key'=>$k,'label'=>$labels[$k],'on'=>$f[$k]===true],array_keys($labels)),'limits'=>array_map(fn($k)=>['key'=>$k,'label'=>$limits[$k],'value'=>$l[$k]],array_keys($limits)),'payable'=>self::payable($p)];
  }
  return ['plans'=>$out];
 }
 private static function payable(array $p):bool {return (int)$p['active']===1&&(int)($p['price']??0)>0&&in_array($p['period'],['month','year'],true)&&strtoupper((string)$p['currency'])==='COP';}

 /** «Mi plan»: plan in force, payment state, days left and the latest payments. */
 public static function view(string $owner):array {
  $u=Database::one('SELECT plan_id,plan_expires_at,billing_status FROM users WHERE id=?',[$owner]);$exp=!empty($u['plan_expires_at'])?strtotime((string)$u['plan_expires_at']):false;
  $pays=array_map(fn($p)=>['reference'=>$p['reference'],'plan'=>$p['plan_name'],'amount'=>(int)round((int)$p['amount_in_cents']/100),'status'=>$p['status'],'method'=>$p['payment_method'],'paid_at'=>$p['paid_at']&&($t=strtotime((string)$p['paid_at']))?gmdate('c',$t):null,'plan_until'=>$p['plan_until']&&($t=strtotime((string)$p['plan_until']))?gmdate('c',$t):null,'created_at'=>gmdate('c',strtotime((string)$p['created_at']))],
   Database::all("SELECT * FROM billing_payments WHERE user_id=? AND status<>'pending' ORDER BY created_at DESC LIMIT 6",[$owner]));
  return ['billing'=>['status'=>$u['billing_status']??null,'expires_at'=>$exp?gmdate('c',$exp):null,'days_left'=>$exp?(int)ceil(($exp-time())/86400):null,'online'=>self::enabled(),'payments'=>$pays],'access'=>Entitlements::view($owner)]+self::publicPlans();
 }

 /** One period of a plan in Wompi Web Checkout. */
 public static function checkout(string $owner,array $b):array {
  $c=self::config();if(!$c)throw new HttpError(503,'El pago en línea de los planes todavía no está activo. Escríbenos y te activamos el plan.');
  $id=(string)($b['plan_id']??'');if(!Support::isUuid($id)||!($p=Database::one('SELECT * FROM plans WHERE id=?',[$id]))||!self::payable($p))throw new HttpError(422,'Ese plan no se puede pagar en línea.');
  $u=Database::one('SELECT email FROM users WHERE id=?',[$owner]);$ref='tbp-'.bin2hex(random_bytes(8));$cents=(int)$p['price']*100;
  Database::query('INSERT INTO billing_payments(id,user_id,plan_id,plan_name,reference,amount_in_cents,currency,environment) VALUES(?,?,?,?,?,?,?,?)',[Support::uuid(),$owner,$p['id'],mb_substr((string)$p['name'],0,80),$ref,$cents,'COP',$c['environment']]);
  $extra=[];if(filter_var($u['email']??'',FILTER_VALIDATE_EMAIL))$extra['customer-data:email']=$u['email'];
  $back=Wompi::redirectUrl('/panel/mi-plan?pago='.$ref);if($back!==null)$extra['redirect-url']=$back;
  return ['url'=>Wompi::checkoutUrl($c['public_key'],$ref,$cents,$c['integrity_secret'],$extra),'reference'=>$ref];
 }
 /** Return from Wompi: asks Wompi for the transaction of this reference (in case the event is late). */
 public static function verify(string $owner,string $ref):array {
  if(!preg_match('/^tbp-[a-f0-9]{16}$/D',$ref))throw new HttpError(422,'Referencia inválida.');
  $pay=Database::one('SELECT * FROM billing_payments WHERE reference=? AND user_id=?',[$ref,$owner]);if(!$pay)throw new HttpError(404,'Pago no encontrado.');
  if($pay['status']==='pending'&&($c=self::config())){
   [$st,$r]=Wompi::request(Wompi::base($c['environment']),'GET','/transactions?reference='.rawurlencode($ref),$c['private_key']);
   if($st===200)foreach((array)($r['data']??[]) as $t)if(is_array($t)&&in_array($t['status']??'',['APPROVED','DECLINED','ERROR','VOIDED'],true)){self::settle($ref,$t,'return');if(($t['status']??'')==='APPROVED')break;}
   $pay=Database::one('SELECT * FROM billing_payments WHERE reference=?',[$ref]);
  }
  return ['status'=>$pay['status'],'plan'=>$pay['plan_name']];
 }

 /** Signed Wompi event of Tinbana's account (POST /wompi/billing-events). Returns the HTTP status. */
 public static function receive(string $raw,string $header):int {
  $c=self::config();if(!$c)return 404;if(strlen($raw)>self::MAX_EVENT_BYTES)return 413;
  $e=json_decode($raw,true);if(!is_array($e)||!is_string($e['event']??null))return 400;
  if(!Wompi::eventValid($e,$c['events_secret'],$header!==''?$header:null))return 401;
  if((($e['environment']??'')==='prod'?'prod':'test')!==$c['environment'])return 200;
  $s=self::stored();$s['last_event_at']=gmdate('c');self::write($s);
  $t=is_array($e['data']['transaction']??null)?$e['data']['transaction']:null;
  if($t&&is_string($t['reference']??null)&&preg_match('/^tbp-[a-f0-9]{16}$/D',$t['reference'])){try{self::settle($t['reference'],$t,'event');}catch(\Throwable $x){error_log('Billing event: '.get_class($x));return 500;}}
  return 200;
 }
 /** One Wompi transaction on its payment (idempotent). APPROVED with the exact amount extends the plan one period. */
 private static function settle(string $ref,array $t,string $source):void {
  $db=Database::connection();$db->beginTransaction();
  try{
   $pay=Database::one('SELECT * FROM billing_payments WHERE reference=? FOR UPDATE',[$ref]);
   if(!$pay||$pay['status']==='approved'){$db->commit();return;}
   $status=(string)($t['status']??'');
   if($status!=='APPROVED'){if(in_array($status,['DECLINED','ERROR','VOIDED'],true))Database::query('UPDATE billing_payments SET status=?,transaction_id=?,updated_at=now() WHERE id=?',[strtolower($status),mb_substr((string)($t['id']??''),0,80),$pay['id']]);$db->commit();return;}
   if((int)($t['amount_in_cents']??-1)!==(int)$pay['amount_in_cents']||strtoupper((string)($t['currency']??''))!=='COP'){error_log('Billing amount mismatch '.$ref);$db->commit();return;}
   $u=Database::one('SELECT id,plan_id,plan_expires_at FROM users WHERE id=? FOR UPDATE',[$pay['user_id']]);
   $plan=$pay['plan_id']?Database::one('SELECT id,period FROM plans WHERE id=?',[$pay['plan_id']]):null;if(!$u||!$plan){$db->commit();return;}
   $now=new \DateTimeImmutable('now',new \DateTimeZone('UTC'));$current=!empty($u['plan_expires_at'])?new \DateTimeImmutable((string)$u['plan_expires_at'],new \DateTimeZone('UTC')):null;
   $from=$u['plan_id']===$plan['id']&&$current&&$current>$now?$current:$now;$until=$from->modify($plan['period']==='year'?'+1 year':'+1 month');
   Database::query("UPDATE billing_payments SET status='approved',transaction_id=?,payment_method=?,paid_at=now(),plan_until=?,updated_at=now() WHERE id=?",[mb_substr((string)($t['id']??''),0,80),is_string($t['payment_method_type']??null)?mb_substr($t['payment_method_type'],0,40):null,Database::timestamp($until->format(DATE_ATOM)),$pay['id']]);
   Database::query("UPDATE users SET plan_id=?,plan_expires_at=?,billing_status='active',plan_reminded_at=NULL,updated_at=now() WHERE id=?",[$plan['id'],Database::timestamp($until->format(DATE_ATOM)),$u['id']]);
   Database::query('INSERT INTO admin_audit(id,actor_id,target_user_id,action,data) VALUES(?,?,?,?,?::jsonb)',[Support::uuid(),null,$u['id'],'billing_plan_paid',Support::json(['plan'=>$pay['plan_name'],'reference'=>$ref,'amount'=>(int)round((int)$pay['amount_in_cents']/100),'until'=>$until->format(DATE_ATOM),'source'=>$source])]);
   $db->commit();Entitlements::forget($u['id']);
  }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
 }

 private static function freePlan():?string {$p=Database::one("SELECT id FROM plans WHERE active=1 AND (period='free' OR price=0 OR price IS NULL) ORDER BY sort_order LIMIT 1");return $p['id']??null;}
 /** Cron (mail:work): reminder before the end, and lapsed paid plans back to the free plan. */
 public static function work(int $max=50):array {
  $out=['reminded'=>0,'expired'=>0];$lim=max(1,min(200,$max));
  $soon=Database::timestamp(gmdate('c',time()+self::REMIND_DAYS*86400));
  foreach(Database::all("SELECT u.id,u.plan_expires_at,p.name FROM users u JOIN plans p ON p.id=u.plan_id WHERE u.billing_status='active' AND u.plan_reminded_at IS NULL AND u.plan_expires_at>now() AND u.plan_expires_at<=? LIMIT ".$lim,[$soon]) as $u){
   $d=max(1,(int)ceil((strtotime((string)$u['plan_expires_at'])-time())/86400));
   Notifications::notify($u['id'],'plan','Tu plan '.$u['name'].' vence en '.$d.($d===1?' día':' días'),'Renuévalo en «Mi plan» con tarjeta, PSE o Nequi para no perder las funciones de tu plan. Si no lo renuevas, tu cuenta pasa al plan gratis sin borrar nada.','/panel/mi-plan');
   Database::query('UPDATE users SET plan_reminded_at=now() WHERE id=?',[$u['id']]);$out['reminded']++;
  }
  $free=self::freePlan();
  foreach(Database::all("SELECT u.id,p.name FROM users u LEFT JOIN plans p ON p.id=u.plan_id WHERE u.billing_status='active' AND u.plan_expires_at IS NOT NULL AND u.plan_expires_at<=now() LIMIT ".$lim) as $u){
   Database::query("UPDATE users SET plan_id=?,plan_expires_at=NULL,billing_status='expired',updated_at=now() WHERE id=?",[$free,$u['id']]);
   Database::query('INSERT INTO admin_audit(id,actor_id,target_user_id,action,data) VALUES(?,?,?,?,?::jsonb)',[Support::uuid(),null,$u['id'],'billing_plan_ended',Support::json(['plan'=>$u['name']])]);
   Notifications::notify($u['id'],'plan','Tu plan '.($u['name']??'').' venció','Tu cuenta pasó al plan gratis y no se borró nada. Renueva cuando quieras desde «Mi plan» y todo vuelve a quedar activo.','/panel/mi-plan');
   Entitlements::forget($u['id']);$out['expired']++;
  }
  return $out;
 }
}
