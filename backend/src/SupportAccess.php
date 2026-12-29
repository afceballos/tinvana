<?php
declare(strict_types=1);
namespace App;

/**
 * Support mode (2026-12-29): the superadmin opens a customer account to help (products, landings, orders, stores…)
 * and may edit, but never reaches its credentials. Decisions of the user: editing allowed from the start; the notice
 * email to the customer exists but starts off and is turned on with one click in «Superadmin → Cuentas».
 * State lives in the session ($_SESSION['support']); every write is recorded in admin_audit. 60 minutes at most.
 */
final class SupportAccess {
 public const MINUTES=60;
 /**
  * Routes closed in support mode, any method: connections and secrets (Dropi, GHL, Wompi, WhatsApp, AI, Meta
  * Conversions API token), sign-in data (password, profile, avatar) and paying the plan. [pattern, methods or null = all]
  */
 private const BLOCKED=[
  ['~^/api/integrations(?:/[^/]+(?:/test)?)?$~',['POST','PUT','PATCH','DELETE']],
  ['~^/api/webhook-settings$~',null],
  ['~^/api/wompi/account~',null],
  ['~^/api/whatsapp/account~',null],
  ['~^/api/ai/connections~',null],
  ['~^/api/store/tracking/meta-capi~',null],
  ['~^/api/profile(?:/password|/avatar)?$~',['POST','PUT','PATCH','DELETE']],
  ['~^/api/billing/checkout$~',null],
 ];

 /** The customer account in support mode for this superadmin, or null (no support mode, expired or not allowed). */
 public static function active(array $real): ?array {
  $s=$_SESSION['support']??null;if(!is_array($s))return null;
  if(($real['role']??'')!=='superadmin'||($s['admin_id']??'')!==$real['id']||(int)($s['expires_at']??0)<=time()){self::clear();return null;}
  $t=Auth::row((string)$s['target_id']);
  if(!$t||!$t['email_verified_at']||$t['status']==='suspended'||$t['role']==='superadmin'){self::clear();return null;}
  return Auth::format($t)+['support'=>['admin_email'=>$real['email'],'reason'=>(string)$s['reason'],'started_at'=>gmdate('c',(int)$s['started_at']),'expires_at'=>gmdate('c',(int)$s['expires_at'])]];
 }

 /** Enters support mode on a customer account (superadmin only, checked by Admin::handle). */
 public static function start(array $admin,string $target,array $b): array {
  if(!Support::isUuid($target))throw new HttpError(404,'Cuenta no encontrada.');
  $t=Auth::row($target);if(!$t)throw new HttpError(404,'Cuenta no encontrada.');
  if($t['role']==='superadmin')throw new HttpError(422,'No se entra en modo soporte a otra cuenta de superadmin.');
  if(!$t['email_verified_at'])throw new HttpError(409,'La cuenta todavía no verificó su correo.');
  if($t['status']==='suspended')throw new HttpError(409,'La cuenta está suspendida. Reactívala antes de entrar en modo soporte.');
  $reason=Support::text($b['reason']??null,300,false);if(mb_strlen($reason)<5)throw new HttpError(422,'Escribe el motivo del soporte (al menos 5 caracteres).');
  $now=time();$_SESSION['support']=['admin_id'=>$admin['id'],'target_id'=>$target,'reason'=>$reason,'started_at'=>$now,'expires_at'=>$now+self::MINUTES*60,'admin_store'=>$_SESSION['store_id']??null];
  // The panel works on the customer's main store; the admin's own store comes back on exit.
  unset($_SESSION['store_id']);
  $notified=self::notify($t,$reason);
  self::log($admin['id'],$target,'support_started',['reason'=>$reason,'minutes'=>self::MINUTES,'notified'=>$notified]);
  return ['support'=>true,'notified'=>$notified,'expires_at'=>gmdate('c',$now+self::MINUTES*60)];
 }

 /** Leaves support mode (the superadmin keeps their own session). */
 public static function stop(array $admin): array {
  $s=$_SESSION['support']??null;
  if(is_array($s)&&($s['admin_id']??'')===$admin['id'])self::log($admin['id'],(string)$s['target_id'],'support_ended',['minutes'=>round((time()-(int)$s['started_at'])/60,1)]);
  $target=is_array($s)?(string)($s['target_id']??''):'';self::clear();
  return ['support'=>false,'target'=>$target];
 }

 private static function clear(): void {
  $s=$_SESSION['support']??null;unset($_SESSION['support']);
  if(is_array($s)){if(!empty($s['admin_store']))$_SESSION['store_id']=$s['admin_store'];else unset($_SESSION['store_id']);}
 }

 /** Refuses the closed routes; records every other write (route and field names, never the values). */
 public static function guard(array $u,string $path,string $method): void {
  foreach(self::BLOCKED as [$pattern,$methods])if(preg_match($pattern,$path)&&($methods===null||in_array($method,$methods,true)))
   throw new HttpError(403,'En modo soporte no se ven ni se cambian las conexiones, claves, datos de acceso ni el pago del plan de la cuenta.',['support_blocked'=>true]);
  if(in_array($method,['GET','HEAD'],true))return;
  $s=$_SESSION['support'];$raw=file_get_contents('php://input',false,null,0,1000001);$body=json_decode((string)$raw,true);
  self::log((string)$s['admin_id'],$u['id'],'support_write',['method'=>$method,'path'=>mb_substr($path,0,200),'fields'=>is_array($body)?array_slice(array_map('strval',array_keys($body)),0,40):[]]);
 }

 /** One-click switch in «Superadmin → Cuentas»: email the customer when support enters (off by default). */
 public static function settings(): array {
  $row=Database::one("SELECT value FROM app_settings WHERE setting_key='support'");$v=$row?json_decode((string)$row['value'],true):[];
  return ['notify'=>($v['notify']??false)===true,'minutes'=>self::MINUTES];
 }
 public static function saveSettings(array $admin,array $b): array {
  $notify=$b['notify']??null;if(!is_bool($notify))throw new HttpError(422,'Indica si se avisa por correo.');
  $before=self::settings()['notify'];$value=Support::json(['notify'=>$notify]);
  if(Database::one("SELECT setting_key FROM app_settings WHERE setting_key='support'"))Database::query("UPDATE app_settings SET value=?::jsonb,updated_at=now() WHERE setting_key='support'",[$value]);
  else Database::query("INSERT INTO app_settings(setting_key,value) VALUES('support',?::jsonb)",[$value]);
  if($before!==$notify)self::log($admin['id'],null,'support_notice_'.($notify?'on':'off'),[]);
  return self::settings();
 }

 /** Notice email to the customer, only when the switch is on. A mail failure never blocks the support session. */
 private static function notify(array $t,string $reason): bool {
  if(!self::settings()['notify']||!AccountMail::configured())return false;
  $e=fn($v)=>Support::escape($v);$when=(new \DateTimeImmutable('now',new \DateTimeZone('America/Bogota')))->format('d/m/Y H:i');
  $text='El equipo de soporte de Tinbana entró a tu cuenta el '.$when.' para ayudarte. Motivo: '.$reason.'. Soporte no ve ni cambia tus claves ni tus conexiones. Si no pediste ayuda, respóndenos.';
  $html=AccountMail::layout('Soporte entró a tu cuenta','Soporte de Tinbana entró a tu cuenta.','<p style="font-size:16px;line-height:1.7;margin:0 0 16px;color:#3b3029">El equipo de soporte de Tinbana entró a tu cuenta el <strong>'.$e($when).'</strong> para ayudarte.</p><p style="font-size:15px;line-height:1.7;margin:0 0 16px;color:#3b3029"><strong>Motivo:</strong> '.$e($reason).'</p><p style="font-size:13px;line-height:1.6;margin:0;color:#75665c">Soporte no ve ni cambia tus claves ni tus conexiones (Dropi, Wompi, WhatsApp, GHL, IA). Si no pediste ayuda, responde este correo.</p>');
  try{AccountMail::deliver((string)$t['email'],['subject'=>'Soporte entró a tu cuenta · Tinbana','html'=>$html,'text'=>$text],'support-'.$t['id'].'-'.time());return true;}catch(\Throwable){return false;}
 }

 private static function log(string $actor,?string $target,string $action,array $data): void {
  Database::query('INSERT INTO admin_audit(id,actor_id,target_user_id,action,data) VALUES(?,?,?,?,?::jsonb)',[Support::uuid(),$actor,$target,$action,Support::json($data)]);
 }
}
