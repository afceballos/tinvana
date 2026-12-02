<?php
declare(strict_types=1);
namespace App;

/**
 * Coupons (2026-11-25). The store creates discount codes in «Cupones»: a percentage (1–90 %) or a fixed value, for the
 * whole store or for chosen products, with optional start/end dates, maximum uses, minimum purchase and one use per
 * customer (by phone). Decisions of the user: the buyer types the code in the form or arrives with ?cupon=CODE; the
 * coupon stacks on top of the pack or kit price, and the online payment discount stacks on top of the coupon.
 * The discount is applied on the server to the unit price of the landing order, so totals, Dropi and Wompi follow it.
 * A use counts while its order is not cancelled (an expired online payment frees it).
 */
final class Coupons {
 public const MAX=200;

 /** Code as stored: uppercase letters, digits, - and _, 3 to 30 characters; null when it is not a valid code. */
 public static function code(mixed $raw): ?string {
  if(!is_string($raw))return null;$c=strtoupper(trim($raw));
  return preg_match('/^[A-Z0-9_-]{3,30}$/D',$c)?$c:null;
 }

 private static function date(mixed $v): ?string {
  if($v===null||$v==='')return null;
  if(!is_string($v)||($t=strtotime($v))===false)throw new HttpError(422,'Fecha del cupón inválida.');
  return gmdate('Y-m-d\TH:i:s\Z',$t);
 }

 /** Validated settings from the panel form. */
 private static function settings(string $owner,array $b): array {
  $kind=$b['kind']??null;if(!in_array($kind,['percent','fixed'],true))throw new HttpError(422,'Elige si el cupón es un porcentaje o un valor fijo.');
  $value=$b['value']??null;if(!is_numeric($value))throw new HttpError(422,'Escribe el valor del descuento.');$value=(float)$value;
  if($kind==='percent'&&($value<1||$value>90||floor($value)!=$value))throw new HttpError(422,'El porcentaje debe ser un número entero entre 1 y 90.');
  if($kind==='fixed'&&($value<100||$value>99999999))throw new HttpError(422,'El descuento fijo debe ser de al menos $100.');
  $products=$b['product_ids']??null;
  if($products!==null){
   if(!is_array($products)||!array_is_list($products)||!$products||count($products)>100)throw new HttpError(422,'Elige al menos un producto, o aplica el cupón a toda la tienda.');
   $products=array_values(array_unique($products));
   foreach($products as $p)if(!is_string($p)||!Support::isUuid($p)||!Database::one('SELECT id FROM selected_products WHERE id=? AND user_id=?',[$p,$owner]))throw new HttpError(422,'Uno de los productos elegidos ya no existe.');
  }
  $start=self::date($b['starts_at']??null);$end=self::date($b['ends_at']??null);
  if($start&&$end&&strtotime($end)<=strtotime($start))throw new HttpError(422,'La fecha de fin debe ser posterior a la de inicio.');
  $max=$b['max_uses']??null;if($max!==null&&(!is_int($max)||$max<1||$max>1000000))throw new HttpError(422,'El número máximo de usos debe ser un número entero mayor que cero.');
  $min=$b['min_purchase']??null;if($min!==null&&$min!==''&&(!is_numeric($min)||(float)$min<0||(float)$min>9999999999))throw new HttpError(422,'La compra mínima no es válida.');
  $min=$min===null||$min===''||(float)$min==0.0?null:round((float)$min,2);
  $once=$b['once_per_customer']??false;if(!is_bool($once))throw new HttpError(422,'Opción de un uso por cliente inválida.');
  return ['kind'=>$kind,'value'=>round($value,2),'product_ids'=>$products,'starts_at'=>$start,'ends_at'=>$end,'max_uses'=>$max,'min_purchase'=>$min,'once_per_customer'=>$once];
 }

 /** Uses that count (orders not cancelled). */
 private static function uses(string $id): int {
  return (int)(Database::one("SELECT count(*) AS n FROM coupon_redemptions r JOIN orders o ON o.lead_id=r.lead_id WHERE r.coupon_id=? AND o.sale_status<>'cancelled'",[$id])['n']??0);
 }

 private static function view(array $r): array {
  $s=json_decode((string)$r['settings'],true)?:[];
  return ['id'=>$r['id'],'code'=>$r['code'],'active'=>(bool)(int)$r['active'],'uses'=>self::uses((string)$r['id']),'created_at'=>$r['created_at']]+$s+['label'=>self::label($s)];
 }

 /** «10 % de descuento» / «$10.000 de descuento». */
 public static function label(array $s): string {
  return ($s['kind']??'')==='percent'?((int)$s['value']).' % de descuento':'$'.number_format((float)($s['value']??0),0,',','.').' de descuento';
 }

 public static function listing(string $owner): array {
  $rows=Database::all('SELECT * FROM coupons WHERE user_id=? ORDER BY created_at DESC',[$owner]);
  $products=array_map(fn($p)=>['id'=>$p['id'],'name'=>(string)((json_decode((string)$p['mapped_data'],true)?:[])['name']??'Producto')],Database::all('SELECT id,mapped_data FROM selected_products WHERE user_id=? ORDER BY created_at DESC',[$owner]));
  return ['coupons'=>array_map([self::class,'view'],$rows),'products'=>$products];
 }

 private static function owned(string $owner,string $id): array {
  if(!Support::isUuid($id))throw new HttpError(404,'Cupón no encontrado.');
  $r=Database::one('SELECT * FROM coupons WHERE id=? AND user_id=?',[$id,$owner]);if(!$r)throw new HttpError(404,'Cupón no encontrado.');return $r;
 }

 public static function save(string $owner,?string $id,array $b): array {
  $code=self::code($b['code']??null);if($code===null)throw new HttpError(422,'El código debe tener de 3 a 30 caracteres: letras, números, guion o guion bajo, sin espacios.');
  $active=$b['active']??true;if(!is_bool($active))throw new HttpError(422,'Estado del cupón inválido.');
  $s=self::settings($owner,$b);
  $same=Database::one('SELECT id FROM coupons WHERE user_id=? AND code=?',[$owner,$code]);
  if($same&&$same['id']!==$id)throw new HttpError(409,'Ya tienes un cupón con el código '.$code.'.');
  if($id===null){
   if((int)(Database::one('SELECT count(*) AS n FROM coupons WHERE user_id=?',[$owner])['n']??0)>=self::MAX)throw new HttpError(422,'Puedes tener hasta '.self::MAX.' cupones. Elimina los que ya no uses.');
   $id=Support::uuid();Database::query('INSERT INTO coupons(id,user_id,code,active,settings) VALUES(?,?,?,?,?::jsonb)',[$id,$owner,$code,$active?1:0,Support::json($s)]);
  }else{
   self::owned($owner,$id);Database::query('UPDATE coupons SET code=?,active=?,settings=?::jsonb,updated_at=now() WHERE id=? AND user_id=?',[$code,$active?1:0,Support::json($s),$id,$owner]);
  }
  return ['coupon'=>self::view(self::owned($owner,$id)),'message'=>'Cupón '.$code.' guardado.'];
 }

 public static function remove(string $owner,string $id): array {
  $r=self::owned($owner,$id);Database::query('DELETE FROM coupons WHERE id=? AND user_id=?',[$r['id'],$owner]);
  return ['ok'=>true,'message'=>'Cupón '.$r['code'].' eliminado. Los pedidos que ya lo usaron conservan su descuento.'];
 }

 /** The store has at least one active coupon that could apply to this landing (the form shows the coupon field). */
 public static function offered(array $r): bool {
  if(empty($r['user_id'])||!Entitlements::allows((string)$r['user_id'],'coupons'))return false;
  foreach(Database::all('SELECT settings FROM coupons WHERE user_id=? AND active=?',[$r['user_id'],1]) as $row){
   $s=json_decode((string)$row['settings'],true)?:[];
   if(self::forProduct($s,$r)&&(empty($s['ends_at'])||strtotime($s['ends_at'])>time()))return true;
  }
  return false;
 }

 /** Coupon field of the landing form (landing-coupon.ts opens it, applies the code and follows ?cupon=CODE). */
 public static function field(): string {
  return '<div class="coupon-field" data-coupon><button type="button" class="coupon-toggle" data-coupon-toggle aria-expanded="false" aria-controls="coupon-row"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z M7.5 7.5h.01"/></svg>¿Tienes un cupón de descuento?</button>'
   .'<div class="coupon-row" id="coupon-row" data-coupon-row hidden><input name="coupon" maxlength="30" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Escribe tu cupón" aria-label="Cupón de descuento"><button type="button" class="coupon-apply" data-coupon-apply>Aplicar</button></div>'
   .'<p class="coupon-status" data-coupon-status role="status" aria-live="polite"></p></div>';
 }

 private static function forProduct(array $s,array $r): bool {return !is_array($s['product_ids']??null)||in_array((string)($r['selected_product_id']??''),$s['product_ids'],true);}

 /**
  * The coupon for this landing, checked against its switch, dates, products and maximum uses; $lock takes the row
  * lock (inside the order transaction). Throws a message for the buyer when it does not apply.
  */
 public static function find(array $r,string $raw,bool $lock=false): array {
  $code=self::code($raw);$none=new HttpError(422,'El cupón «'.mb_substr(trim($raw),0,30).'» no existe o ya no está disponible.');
  if($code===null||empty($r['user_id'])||!Entitlements::allows((string)$r['user_id'],'coupons'))throw $none;
  $row=Database::one('SELECT * FROM coupons WHERE user_id=? AND code=?'.($lock?' FOR UPDATE':''),[$r['user_id'],$code]);
  if(!$row||!(int)$row['active'])throw $none;
  $s=json_decode((string)$row['settings'],true)?:[];
  if(!empty($s['starts_at'])&&strtotime($s['starts_at'])>time())throw new HttpError(422,'El cupón '.$code.' todavía no está activo.');
  if(!empty($s['ends_at'])&&strtotime($s['ends_at'])<=time())throw new HttpError(422,'El cupón '.$code.' ya venció.');
  if(!self::forProduct($s,$r))throw new HttpError(422,'El cupón '.$code.' no aplica a este producto.');
  if(!empty($s['max_uses'])&&self::uses((string)$row['id'])>=(int)$s['max_uses'])throw new HttpError(422,'El cupón '.$code.' ya alcanzó su límite de usos.');
  return ['id'=>$row['id'],'code'=>$code]+$s;
 }

 /** What the landing shows after «Aplicar» (the browser estimates; the server decides when the order is sent). */
 public static function preview(array $r,array $b): array {
  $c=self::find($r,(string)($b['code']??''));
  return ['code'=>$c['code'],'kind'=>$c['kind'],'value'=>(float)$c['value'],'min_purchase'=>$c['min_purchase']??null,'label'=>self::label($c)];
 }

 /**
  * Landing order: applies the buyer's coupon to the goods (after variant, pack or kit price) and lowers the unit price.
  * Returns the coupon summary stored in the order, or null without a coupon.
  */
 public static function apply(array $r,array &$data,array $b,int $quantity,string $phone): ?array {
  $raw=$b['coupon']??'';if(!is_string($raw)||trim($raw)==='')return null;
  if(!Entitlements::allows((string)$r['user_id'],'coupons'))return null;
  // A repeated send of an order already saved (same request id) gets that order back: its coupon was already counted.
  if(Database::one('SELECT id FROM leads WHERE landing_page_id=? AND idempotency_key=?',[$r['id'],(string)($b['idempotency_key']??'')]))return null;
  $c=self::find($r,$raw);
  if($c['once_per_customer']&&self::usedBy($c['id'],$phone))throw new HttpError(422,'Ya usaste el cupón '.$c['code'].' en otro pedido.');
  $goods=$data['total']===null?null:(float)$data['total'];
  if($goods===null||$goods<=0)throw new HttpError(409,'Este producto no tiene precio para aplicar el cupón. Quita el cupón o escríbenos.');
  if(!empty($c['min_purchase'])&&$goods<(float)$c['min_purchase'])throw new HttpError(422,'El cupón '.$c['code'].' aplica en compras desde $'.number_format((float)$c['min_purchase'],0,',','.').'.');
  $off=$c['kind']==='percent'?round($goods*(float)$c['value']/100):min((float)$c['value'],$goods);
  if($goods-$off<=0)throw new HttpError(422,'El cupón '.$c['code'].' es mayor que el valor de tu pedido.');
  $unit=round(($goods-$off)/$quantity,2);$total=round($unit*$quantity,2);
  $data['public_price']=$data['unit_price']=$data['inflated_price']=$unit;$data['total']=$total;
  $data['coupon']=['id'=>$c['id'],'code'=>$c['code'],'kind'=>$c['kind'],'value'=>(float)$c['value'],'goods_before'=>$goods,'discount'=>round($goods-$total,2)];
  return $data['coupon'];
 }

 private static function usedBy(string $id,string $phone): bool {
  return (bool)Database::one("SELECT r.id FROM coupon_redemptions r JOIN orders o ON o.lead_id=r.lead_id WHERE r.coupon_id=? AND r.phone=? AND o.sale_status<>'cancelled'",[$id,$phone]);
 }

 /**
  * Inside the order transaction, after the lead and its order exist: locks the coupon, checks again its uses and the
  * customer's use (two buyers at once cannot pass the limit) and records the use.
  */
 public static function redeem(array $r,array $coupon,string $leadId,string $phone): void {
  $c=self::find($r,$coupon['code'],true);
  if($c['id']!==$coupon['id'])throw new HttpError(409,'El cupón cambió mientras enviabas el pedido. Aplícalo de nuevo.');
  if($c['once_per_customer']&&self::usedBy($c['id'],$phone))throw new HttpError(422,'Ya usaste el cupón '.$c['code'].' en otro pedido.');
  Database::query('INSERT INTO coupon_redemptions(id,coupon_id,lead_id,phone) VALUES(?,?,?,?)',[Support::uuid(),$c['id'],$leadId,$phone]);
 }
}
