<?php
declare(strict_types=1);
namespace App;
/**
 * Meta Conversions API (2026-12-01): the same Purchase the browser pixel sends, now also from the server, so sales are
 * not lost to ad blockers or iOS. Decisions of the user: cash on delivery counts when the order is created; online
 * payments (Wompi) count when the payment is approved.
 * - The store pastes its Conversions API access token (encrypted, never returned) and, optionally, a test event code.
 * - event_id equals the browser's eventID (idempotency key on cash on delivery, payment reference on Wompi): Meta
 *   deduplicates both. Customer data goes hashed with SHA-256 as Meta requires; IP, browser and _fbp/_fbc improve matching.
 * - Events are queued in meta_events and sent by the mail:work cron (every minute) with retries; the hashed data is
 *   removed once Meta accepts the event. A Meta failure never touches the order.
 */
final class MetaCapi {
 private const BACKOFF=[60,300,900,3600,14400];
 private const MAX_ATTEMPTS=6;
 private const MAX_AGE=6*86400; // Meta refuses events older than 7 days

 private static function stored(string $owner):array {
  $row=Database::one('SELECT settings FROM store_tracking WHERE user_id=?',[$owner]);$s=$row?json_decode((string)$row['settings'],true):[];return is_array($s)?$s:[];
 }
 private static function write(string $owner,array $settings):void {
  $value=Support::json($settings);
  if(Database::one('SELECT user_id FROM store_tracking WHERE user_id=?',[$owner]))Database::query('UPDATE store_tracking SET settings=?::jsonb,updated_at=now() WHERE user_id=?',[$value,$owner]);
  else Database::query('INSERT INTO store_tracking(user_id,settings) VALUES(?,?::jsonb)',[$owner,$value]);
 }
 /** Pixel, decrypted token and test code; token '' when not configured or unreadable. */
 public static function config(string $owner):array {
  $s=self::stored($owner);$c=is_array($s['metaCapi']??null)?$s['metaCapi']:[];$token='';
  if(is_string($c['token']??null)&&$c['token']!==''){try{$token=Crypto::decrypt($c['token'],'meta-capi:'.$owner);}catch(\Throwable){$token='';}}
  return ['pixel'=>is_string($s['metaPixel']??null)?$s['metaPixel']:'','token'=>$token,'testCode'=>is_string($c['testCode']??null)?$c['testCode']:''];
 }
 public static function active(string $owner):bool {if(!Entitlements::allows($owner,'meta_capi'))return false;$c=self::config($owner);return $c['pixel']!==''&&$c['token']!=='';}

 public static function view(string $owner):array {
  $c=self::config($owner);$n=fn(string $status)=>(int)(Database::one('SELECT count(*) AS n FROM meta_events WHERE user_id=? AND status=?',[$owner,$status])['n']??0);
  $last=Database::one("SELECT last_error,next_attempt_at FROM meta_events WHERE user_id=? AND status IN ('pending','failed') AND last_error IS NOT NULL ORDER BY next_attempt_at DESC LIMIT 1",[$owner]);
  $sent=Database::one("SELECT sent_at FROM meta_events WHERE user_id=? AND status='sent' ORDER BY sent_at DESC LIMIT 1",[$owner]);
  return ['capi'=>['configured'=>$c['token']!=='','pixel'=>$c['pixel']!=='','testCode'=>$c['testCode'],
   'stats'=>['sent'=>$n('sent'),'pending'=>$n('pending'),'waiting'=>$n('waiting'),'failed'=>$n('failed'),'lastSentAt'=>$sent&&($t=strtotime((string)$sent['sent_at']))?gmdate('c',$t):null,'lastError'=>$last['last_error']??null]]];
 }
 /** {token?: new token ('' keeps the saved one), testCode, remove?: true deletes the token}. */
 public static function save(string $owner,array $b):array {
  $s=self::stored($owner);$c=is_array($s['metaCapi']??null)?$s['metaCapi']:[];
  if(($b['remove']??false)===true){unset($s['metaCapi']);self::write($owner,$s);return self::view($owner)+['message'=>'API de Conversiones desconectada. El píxel del navegador sigue funcionando.'];}
  $token=$b['token']??'';if(!is_string($token))throw new HttpError(422,'Token inválido.');$token=trim($token);
  if($token!==''){if(!preg_match('/^[A-Za-z0-9_-]{40,600}$/D',$token))throw new HttpError(422,'El token de la API de Conversiones no tiene el formato esperado. Cópialo completo desde el Administrador de eventos de Meta.');$c['token']=Crypto::encrypt($token,'meta-capi:'.$owner);}
  elseif(!is_string($c['token']??null)||$c['token']==='')throw new HttpError(422,'Pega el token de acceso de la API de Conversiones.');
  $code=$b['testCode']??'';if(!is_string($code))throw new HttpError(422,'Código de prueba inválido.');$code=strtoupper(trim($code));
  if($code!==''&&!preg_match('/^TEST[A-Z0-9]{2,20}$/D',$code))throw new HttpError(422,'El código de eventos de prueba empieza por TEST (por ejemplo TEST12345).');
  $c['testCode']=$code;$s['metaCapi']=$c;self::write($owner,$s);
  $msg=self::config($owner)['pixel']===''?'Token guardado. Agrega también el ID del píxel de Meta para empezar a enviar eventos.':($code!==''?'Guardado. Mientras haya código de prueba, los eventos aparecen en «Eventos de prueba» de Meta y no cuentan para tus campañas.':'Guardado. Las compras se enviarán también desde el servidor.');
  return self::view($owner)+['message'=>$msg];
 }

 private static function hash(string $v):?string {$v=trim($v);return $v===''?null:hash('sha256',$v);}
 private static function norm(string $v):string {return mb_strtolower(preg_replace('/\s+/u','',trim($v))??'');}

 /**
  * Queues the Purchase of a new landing order (inside its transaction). $waiting: online payment, sent when approved.
  * $v: Leads::validate() result. Nothing is queued when the store has no Conversions API.
  */
 public static function queue(array $landing,string $leadId,string $eventId,float $value,int $quantity,array $v,bool $waiting):void {
  $owner=(string)$landing['user_id'];if($eventId===''||!self::active($owner))return;
  $p=is_array($landing['product_snapshot']??null)?$landing['product_snapshot']:[];$c=is_array($landing['content']??null)?$landing['content']:[];
  $id=(string)($p['id']??$landing['selected_product_id']??$landing['id']??'');$d=$v['delivery']??[];
  $user=array_filter(['em'=>[self::hash(strtolower((string)$v['email']))],'ph'=>[self::hash(preg_replace('/\D/','',(string)$v['phone']))],'fn'=>[self::hash(self::norm((string)$v['first']))],'ln'=>[self::hash(self::norm((string)$v['last']))],
   'ct'=>[self::hash(self::norm((string)($d['city']??'')))],'st'=>[self::hash(self::norm((string)($d['state']??'')))],'country'=>[self::hash(strtolower((string)($d['country_code']??'co')))],'external_id'=>[self::hash(preg_replace('/\D/','',(string)$v['phone']))],
   'client_ip_address'=>(string)($_SERVER['REMOTE_ADDR']??''),'client_user_agent'=>mb_substr((string)($_SERVER['HTTP_USER_AGENT']??''),0,512),
   'fbp'=>is_string($_COOKIE['_fbp']??null)&&preg_match('/^fb\.[0-9]\.[0-9]+\.[0-9]+$/',$_COOKIE['_fbp'])?$_COOKIE['_fbp']:'','fbc'=>is_string($_COOKIE['_fbc']??null)&&preg_match('/^fb\.[0-9]\.[0-9]+\.[A-Za-z0-9_-]+$/',$_COOKIE['_fbc'])?$_COOKIE['_fbc']:''],
   fn($x)=>is_array($x)?$x[0]!==null:$x!=='');
  $url=Store::landingUrl((string)($landing['published_slug']??$landing['slug']??''),Store::subdomainOf($owner));
  $payload=['event_name'=>'Purchase','event_time'=>$waiting?null:time(),'event_id'=>$eventId,'action_source'=>'website','event_source_url'=>$url,'user_data'=>$user,
   'custom_data'=>['currency'=>'COP','value'=>round($value,2),'content_ids'=>[$id],'content_type'=>'product','content_name'=>(string)($c['title']??''),'num_items'=>$quantity]];
  Database::query("INSERT INTO meta_events(id,user_id,lead_id,event_name,event_id,status,payload) VALUES(?,?,?,?,?,?,?::jsonb) ON CONFLICT(user_id,event_name,event_id) DO NOTHING",[Support::uuid(),$owner,$leadId,'Purchase',$eventId,$waiting?'waiting':'pending',Support::json($payload)]);
 }
 /** Wompi approved the payment of this order: its waiting Purchase is released with the approval time. */
 public static function paid(array $order):void {
  if(empty($order['lead_id']))return;
  $e=Database::one("SELECT id,payload FROM meta_events WHERE user_id=? AND lead_id=? AND status='waiting'",[$order['user_id'],$order['lead_id']]);if(!$e)return;
  $p=json_decode((string)$e['payload'],true)?:[];$p['event_time']=time();
  Database::query("UPDATE meta_events SET status='pending',payload=?::jsonb,next_attempt_at=now() WHERE id=?",[Support::json($p),$e['id']]);
 }
 /** Unpaid online orders that expire: their waiting event is dropped. */
 public static function cancelWaiting(array $order):void {
  if(!empty($order['lead_id']))Database::query("UPDATE meta_events SET status='skipped',payload=NULL,last_error=? WHERE user_id=? AND lead_id=? AND status='waiting'",['El pago en línea no se aprobó.',$order['user_id'],$order['lead_id']]);
 }

 /** @return array{status:int,json:?array,errno:int} */
 private static function post(array $c,array $events):array {
  $body=['data'=>$events];if($c['testCode']!=='')$body['test_event_code']=$c['testCode'];
  return WhatsAppGraph::request('POST',$c['pixel'].'/events',$c['token'],$body,15);
 }
 private static function error(array $r):string {
  $m=is_array($r['json']['error']??null)?(string)($r['json']['error']['message']??''):'';
  return mb_substr($r['errno']?'Meta no respondió (error de red '.$r['errno'].').':('Meta respondió HTTP '.$r['status'].($m!==''?': '.$m:'.')),0,300);
 }
 /** Cron (mail:work): sends due events with retries. */
 public static function work(int $max=20):array {
  $out=['sent'=>0,'retry'=>0,'failed'=>0,'skipped'=>0];
  foreach(Database::all("SELECT * FROM meta_events WHERE status='pending' AND next_attempt_at<=now() ORDER BY next_attempt_at LIMIT ".max(1,min(100,$max))) as $e){
   $c=self::config((string)$e['user_id']);$p=json_decode((string)$e['payload'],true);
   if($c['pixel']===''||$c['token']===''||!is_array($p)){Database::query("UPDATE meta_events SET status='skipped',payload=NULL,last_error=? WHERE id=?",['La tienda ya no tiene configurada la API de Conversiones.',$e['id']]);$out['skipped']++;continue;}
   if(time()-(int)($p['event_time']??time())>self::MAX_AGE){Database::query("UPDATE meta_events SET status='failed',payload=NULL,last_error=? WHERE id=?",['El evento tiene más de 7 días: Meta ya no lo acepta.',$e['id']]);$out['failed']++;continue;}
   try{$r=self::post($c,[$p]);}catch(\Throwable $x){$r=['status'=>0,'json'=>null,'errno'=>-1];}
   if($r['status']===200&&(int)($r['json']['events_received']??0)>=1){
    unset($p['user_data']);Database::query("UPDATE meta_events SET status='sent',sent_at=now(),attempts=attempts+1,last_error=NULL,payload=?::jsonb WHERE id=?",[Support::json($p),$e['id']]);$out['sent']++;continue;
   }
   $attempts=(int)$e['attempts']+1;$code=(int)($r['json']['error']['code']??0);
   // Invalid token or pixel (190, 100, 4xx except rate limits): retrying does not help.
   $final=$attempts>=self::MAX_ATTEMPTS||in_array($code,[190,100,200,10],true)||($r['status']>=400&&$r['status']<500&&!in_array($r['status'],[408,429],true));
   if($final){Database::query("UPDATE meta_events SET status='failed',attempts=?,last_error=? WHERE id=?",[$attempts,self::error($r),$e['id']]);$out['failed']++;}
   else{Database::query("UPDATE meta_events SET attempts=?,last_error=?,next_attempt_at=? WHERE id=?",[$attempts,self::error($r),Database::timestamp(gmdate('c',time()+self::BACKOFF[min($attempts-1,count(self::BACKOFF)-1)])),$e['id']]);$out['retry']++;}
  }
  return $out;
 }
 /** «Enviar evento de prueba»: a PageView with the store's test code, to check the token and pixel in Meta. */
 public static function test(string $owner):array {
  $c=self::config($owner);
  if($c['pixel']===''||$c['token']==='')throw new HttpError(422,'Guarda primero el ID del píxel de Meta y el token de la API de Conversiones.');
  if($c['testCode']==='')throw new HttpError(422,'Agrega el código de eventos de prueba (lo ves en Meta → Administrador de eventos → Probar eventos) para que la prueba no cuente en tus campañas.');
  $event=['event_name'=>'PageView','event_time'=>time(),'event_id'=>'tb-test-'.bin2hex(random_bytes(6)),'action_source'=>'website','event_source_url'=>rtrim(Support::env('APP_URL'),'/').'/','user_data'=>['client_ip_address'=>(string)($_SERVER['REMOTE_ADDR']??''),'client_user_agent'=>mb_substr((string)($_SERVER['HTTP_USER_AGENT']??''),0,512)]];
  try{$r=self::post($c,[$event]);}catch(\Throwable){$r=['status'=>0,'json'=>null,'errno'=>-1];}
  if($r['status']===200&&(int)($r['json']['events_received']??0)>=1)return ['ok'=>true,'message'=>'Meta recibió el evento de prueba. Revísalo en Administrador de eventos → Probar eventos ('.$c['testCode'].').'];
  throw new HttpError(422,'No se pudo enviar: '.self::error($r));
 }
}
