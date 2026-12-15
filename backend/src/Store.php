<?php
declare(strict_types=1);
namespace App;

/**
 * Store address: each store (Stores) has an optional <name>.<domain> address under which its published landings live
 * as /p/<slug>. Functions take a store id; the primary store has the user's id.
 */
final class Store {
 private const RESERVED=['www','mail','smtp','imap','pop','pop3','ftp','cpanel','webmail','webdisk','whm','cpcalendars','cpcontacts','autodiscover','autoconfig','ns','ns1','ns2','api','app','admin','panel','login','static','cdn','assets','media','p','tinvana','tinbana','soporte','ayuda','blog','tienda'];
 public static function isReserved(string $label): bool { return in_array($label,self::RESERVED,true); }
 /** Normalizes the chosen name: empty means "no store address" (landings stay under /p/ on the main domain). */
 public static function validate(mixed $v): ?string {
  if($v===null)return null;if(!is_string($v))throw new HttpError(422,'Subdominio inválido.');$v=trim($v);if($v==='')return null;
  if(!preg_match('/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/',$v)||str_contains($v,'--'))throw new HttpError(422,'El subdominio debe tener de 3 a 40 caracteres: minúsculas, números y guiones, sin espacios, y sin empezar ni terminar en guion.');
  if(self::isReserved($v))throw new HttpError(422,'Ese subdominio está reservado. Elige otro nombre.');return $v;
 }
 /** Host used for store subdomains, or null when APP_URL is an IP/localhost (no wildcard DNS there). */
 public static function base(): ?string {
  $host=strtolower((string)parse_url((string)Support::env('APP_URL'),PHP_URL_HOST));
  if($host===''||!str_contains($host,'.')||filter_var($host,FILTER_VALIDATE_IP)!==false)return null;return $host;
 }
 /** Refuses a subdomain another store already uses ($store: the store being saved, '' for a new one). */
 public static function check(?string $subdomain,string $store): void {
  if($subdomain===null)return;
  if(Database::one('SELECT id FROM stores WHERE id<>? AND subdomain=?',[$store!==''?$store:'00000000-0000-4000-8000-000000000000',$subdomain]))throw new HttpError(409,'Ese subdominio ya está en uso. Elige otro nombre.');
 }
 public static function subdomainOf(string $store): ?string {
  $r=Stores::row($store);$v=$r['subdomain']??null;return is_string($v)&&$v!==''?$v:null;
 }
 /** Store with this subdomain (id and user_id), or null. */
 public static function find(string $subdomain): ?array {
  $r=Database::one('SELECT id,user_id FROM stores WHERE subdomain=?',[$subdomain]);return $r?['id'=>(string)$r['id'],'user_id'=>(string)$r['user_id']]:null;
 }
 /** Origin of the store (https://name.domain), or null when the user has none or the environment has no public domain. */
 public static function origin(?string $subdomain): ?string {
  $base=self::base();if($subdomain===null||$subdomain===''||$base===null)return null;
  $scheme=(string)parse_url((string)Support::env('APP_URL'),PHP_URL_SCHEME);return ($scheme!==''?$scheme:'https').'://'.$subdomain.'.'.$base;
 }
 /** Public address of a landing: inside the store when its owner has one, otherwise APP_URL/p/<slug>. */
 public static function landingUrl(string $slug,?string $subdomain): string {
  return (self::origin($subdomain)??rtrim((string)Support::env('APP_URL'),'/')).'/p/'.$slug;
 }
 /** Adds public_url to a landing row (published address when it has one, otherwise the draft slug). */
 public static function decorate(array $landing): array {
  $store=Stores::of($landing);$landing['store_id']=$store;
  $landing['public_url']=self::landingUrl((string)(!empty($landing['published_slug'])?$landing['published_slug']:$landing['slug']),self::subdomainOf($store));return $landing;
 }
 /** Address of the store the panel is working on. */
 public static function view(string $owner): array {
  $store=Stores::current($owner);$subdomain=self::subdomainOf($store);return ['subdomain'=>$subdomain,'base'=>self::base(),'url'=>self::origin($subdomain),'name'=>Stores::row($store)['name']??null];
 }
 public static function save(string $owner,array $body): array {
  if(array_diff(array_keys($body),['subdomain']))throw new HttpError(422,'Solo puedes modificar el subdominio de tu tienda.');
  $subdomain=self::validate($body['subdomain']??null);$store=Stores::current($owner);
  if($subdomain!==null&&$subdomain!==self::subdomainOf($store)&&self::base()===null)throw new HttpError(422,'El subdominio no está disponible en este entorno.');
  self::check($subdomain,$store);
  try{Database::query('UPDATE stores SET subdomain=?,updated_at=now() WHERE id=? AND user_id=?',[$subdomain,$store,$owner]);Stores::forget();}
  catch(\PDOException $e){if(in_array((string)$e->getCode(),['23505','23000'],true))throw new HttpError(409,'Ese subdominio ya está en uso. Elige otro nombre.');throw $e;}
  return Profile::view($owner);
 }
}
