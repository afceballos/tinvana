<?php
declare(strict_types=1);
namespace App;

/**
 * Multi-store (2026-12-14). An account can have several stores (limit «stores» of its plan). Each store has its own
 * name, subdomain, brand template (colors, logo, header color), measurement (pixels and Conversions API) and Wompi
 * account; each landing, and the orders it receives, belong to one store. Products, Dropi accounts, WhatsApp, AI,
 * coupons and notifications stay shared by the account.
 * The primary store has the user's id, so data created before multi-store (store_id = user_id) keeps pointing to it,
 * and it can never be deleted. The panel works on the «current» store, kept in the session.
 */
final class Stores {
 private static array $ensured=[];
 private static array $rows=[];

 /** Creates the primary store of the account the first time it is needed (accounts registered after the migration). */
 public static function ensure(string $owner): void {
  if(isset(self::$ensured[$owner]))return;
  if(!Database::one('SELECT id FROM stores WHERE id=?',[$owner])){
   $u=Database::one('SELECT profile FROM users WHERE id=?',[$owner]);if(!$u)throw new HttpError(404,'Cuenta no encontrada.');
   $p=json_decode((string)$u['profile'],true);$name=is_array($p)&&is_string($p['company_name']??null)?trim($p['company_name']):'';
   Database::query('INSERT INTO stores(id,user_id,name) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING',[$owner,$owner,mb_substr($name!==''?$name:'Mi tienda',0,80)]);
  }
  self::$ensured[$owner]=true;
 }
 public static function forget(): void {self::$rows=[];self::$ensured=[];}
 public static function row(string $store): ?array {
  if($store===''||!Support::isUuid($store))return null;
  if(!isset(self::$rows[$store])){$r=Database::one('SELECT * FROM stores WHERE id=?',[$store]);if(!$r)return null;self::$rows[$store]=$r;}
  return self::$rows[$store];
 }
 /** The stores of the account, primary first. */
 public static function all(string $owner): array {
  self::ensure($owner);
  return Database::all('SELECT id,user_id,name,subdomain,created_at FROM stores WHERE user_id=? ORDER BY CASE WHEN id=user_id THEN 0 ELSE 1 END,created_at,id',[$owner]);
 }
 public static function owned(string $owner,string $id): array {
  self::ensure($owner);$r=Support::isUuid($id)?Database::one('SELECT * FROM stores WHERE id=? AND user_id=?',[$id,$owner]):null;
  if(!$r)throw new HttpError(404,'Tienda no encontrada.');return $r;
 }
 /** Optional «?store=» filter of a panel list: null for every store, or the id of a store of the account (404 otherwise). */
 public static function filter(string $owner,mixed $raw): ?string {
  if($raw===null||$raw==='')return null;if(!is_string($raw))throw new HttpError(422,'Tienda inválida.');
  return (string)self::owned($owner,$raw)['id'];
 }
 /** Store the panel is working on: the one chosen in this session, or the primary store. */
 public static function current(string $owner): string {
  $id=$_SESSION['store_id']??null;
  if(is_string($id)&&$id!==$owner&&Support::isUuid($id)&&Database::one('SELECT id FROM stores WHERE id=? AND user_id=?',[$id,$owner]))return $id;
  self::ensure($owner);return $owner;
 }
 /** Store of a landing, order or lead row (rows from before multi-store have none: the primary store). */
 public static function of(array $row): string {$s=(string)($row['store_id']??'');return $s!==''?$s:(string)($row['user_id']??'');}
 public static function ofLanding(string $landingId): ?string {
  $r=Support::isUuid($landingId)?Database::one('SELECT store_id,user_id FROM landing_pages WHERE id=?',[$landingId]):null;return $r?self::of($r):null;
 }
 public static function ofLead(?string $leadId): ?string {
  if($leadId===null||!Support::isUuid($leadId))return null;
  $r=Database::one('SELECT p.store_id,p.user_id FROM leads l JOIN landing_pages p ON p.id=l.landing_page_id WHERE l.id=?',[$leadId]);return $r?self::of($r):null;
 }

 /** Brand template of the store (visual settings and «brand»); [] when it never saved one. */
 public static function template(string $store): array {
  $r=self::row($store);$s=$r&&$r['template']!==null?json_decode((string)$r['template'],true):null;return is_array($s)?$s:[];
 }
 public static function saveTemplate(string $store,array $values): void {
  $s=array_replace(self::template($store),$values);
  Database::query('UPDATE stores SET template=?::jsonb,updated_at=now() WHERE id=?',[Support::json($s),$store]);unset(self::$rows[$store]);
 }
 /** Measurement settings of the store (pixel IDs and the Conversions API token, encrypted). */
 public static function tracking(string $store): array {
  $r=self::row($store);$s=$r&&$r['tracking']!==null?json_decode((string)$r['tracking'],true):null;return is_array($s)?$s:[];
 }
 public static function saveTracking(string $store,array $settings): void {
  Database::query('UPDATE stores SET tracking=?::jsonb,updated_at=now() WHERE id=?',[Support::json($settings),$store]);unset(self::$rows[$store]);
 }

 private static function name(mixed $v): string {
  if(!is_string($v)||trim($v)===''||mb_strlen(trim($v))>80)throw new HttpError(422,'Escribe el nombre de la tienda (máximo 80 caracteres).');return trim($v);
 }
 /** Panel list: every store with its address and landings, the current one and the plan limit. */
 public static function view(string $owner): array {
  $current=self::current($owner);$base=Store::base();$out=[];
  $counts=[];foreach(Database::all("SELECT COALESCE(store_id,user_id) AS store,count(*) AS total,sum(CASE WHEN status='published' THEN 1 ELSE 0 END) AS published FROM landing_pages WHERE user_id=? GROUP BY COALESCE(store_id,user_id)",[$owner]) as $c)$counts[(string)$c['store']]=$c;
  foreach(self::all($owner) as $s){$id=(string)$s['id'];$out[]=['id'=>$id,'name'=>$s['name'],'subdomain'=>$s['subdomain'],'url'=>Store::origin($s['subdomain']),'primary'=>$id===$owner,'current'=>$id===$current,
   'landings'=>(int)($counts[$id]['total']??0),'published'=>(int)($counts[$id]['published']??0),'wompi'=>(bool)Database::one("SELECT id FROM wompi_accounts WHERE store_id=? AND status='connected'",[$id])];}
  return ['stores'=>$out,'current'=>$current,'limit'=>Entitlements::of($owner)['limits']['stores']??null,'base'=>$base];
 }
 /** Sent with the session: enough for the store switcher. */
 public static function session(string $owner): array {
  $current=self::current($owner);return ['current'=>$current,'list'=>array_map(fn($s)=>['id'=>(string)$s['id'],'name'=>$s['name'],'primary'=>(string)$s['id']===$owner],self::all($owner))];
 }
 public static function select(string $owner,string $id): array {
  $s=self::owned($owner,$id);$_SESSION['store_id']=(string)$s['id'];return self::view($owner)+['message'=>'Ahora trabajas en «'.$s['name'].'».'];
 }
 /** New store: name and optional subdomain. Starts with the default template, no pixels and no Wompi; becomes the current one. */
 public static function create(string $owner,array $b): array {
  if(array_diff(array_keys($b),['name','subdomain']))throw new HttpError(422,'Campo de tienda desconocido.');
  Entitlements::ensureRoom($owner,'stores');$name=self::name($b['name']??null);
  $sub=Store::validate($b['subdomain']??null);if($sub!==null){if(Store::base()===null)throw new HttpError(422,'El subdominio no está disponible en este entorno.');Store::check($sub,'');}
  $id=Support::uuid();
  try{Database::query('INSERT INTO stores(id,user_id,name,subdomain) VALUES(?,?,?,?)',[$id,$owner,$name,$sub]);}
  catch(\PDOException $e){if(in_array((string)$e->getCode(),['23505','23000'],true))throw new HttpError(409,'Ese subdominio ya está en uso. Elige otro nombre.');throw $e;}
  $_SESSION['store_id']=$id;
  return self::view($owner)+['message'=>'Tienda «'.$name.'» creada. Ahora trabajas en ella: configura su marca, sus píxeles y su Wompi.'];
 }
 public static function update(string $owner,string $id,array $b): array {
  if(array_diff(array_keys($b),['name','subdomain']))throw new HttpError(422,'Campo de tienda desconocido.');
  $s=self::owned($owner,$id);$name=array_key_exists('name',$b)?self::name($b['name']):$s['name'];$sub=$s['subdomain'];
  if(array_key_exists('subdomain',$b)){$sub=Store::validate($b['subdomain']);if($sub!==null&&$sub!==$s['subdomain']&&Store::base()===null)throw new HttpError(422,'El subdominio no está disponible en este entorno.');Store::check($sub,(string)$s['id']);}
  try{Database::query('UPDATE stores SET name=?,subdomain=?,updated_at=now() WHERE id=? AND user_id=?',[$name,$sub,$s['id'],$owner]);}
  catch(\PDOException $e){if(in_array((string)$e->getCode(),['23505','23000'],true))throw new HttpError(409,'Ese subdominio ya está en uso. Elige otro nombre.');throw $e;}
  unset(self::$rows[(string)$s['id']]);return self::view($owner)+['message'=>'Tienda guardada.'];
 }
 /**
  * Deletes an extra store without landings. Its orders stay and move to the primary store (they keep their data);
  * its pixels and template go with it, and its Wompi account is disconnected from Tinbana (in Wompi nothing changes).
  */
 public static function remove(string $owner,string $id): array {
  $s=self::owned($owner,$id);if((string)$s['id']===$owner)throw new HttpError(409,'La tienda principal no se puede eliminar.');
  $n=(int)(Database::one('SELECT count(*) AS n FROM landing_pages WHERE store_id=? AND user_id=?',[$s['id'],$owner])['n']??0);
  if($n>0)throw new HttpError(409,'Esta tienda tiene '.$n.' landing'.($n===1?'':'s').'. Muévelas a otra tienda o elimínalas antes de borrarla.');
  $db=Database::connection();$db->beginTransaction();
  try{
   Database::query('UPDATE orders SET store_id=? WHERE store_id=? AND user_id=?',[$owner,$s['id'],$owner]);
   Database::query('DELETE FROM wompi_accounts WHERE store_id=? AND user_id=?',[$s['id'],$owner]);
   Database::query('DELETE FROM stores WHERE id=? AND user_id=?',[$s['id'],$owner]);$db->commit();
  }catch(\Throwable $e){$db->rollBack();throw $e;}
  if(($_SESSION['store_id']??null)===$s['id'])unset($_SESSION['store_id']);unset(self::$rows[(string)$s['id']]);
  return self::view($owner)+['message'=>'Tienda «'.$s['name'].'» eliminada.'];
 }
 /** Moves a landing to another store of the account: from then on it uses that store's address, brand, pixels and Wompi. */
 public static function moveLanding(string $owner,string $landingId,array $b): array {
  $l=Api::owned('landing_pages',$landingId,$owner);$s=self::owned($owner,(string)($b['store_id']??''));
  Database::query('UPDATE landing_pages SET store_id=?,updated_at=now() WHERE id=? AND user_id=?',[$s['id'],$l['id'],$owner]);
  // The editor keeps working on the landing's store.
  $_SESSION['store_id']=(string)$s['id'];
  return ['landing'=>Store::decorate(Landing::decode(Api::owned('landing_pages',$l['id'],$owner))),'message'=>'La landing ahora es de «'.$s['name'].'».','stores'=>self::session($owner)];
 }
}
