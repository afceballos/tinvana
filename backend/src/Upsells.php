<?php
declare(strict_types=1);
namespace App;

/**
 * One-click upsell (2026-12-16): after the buyer fills the form and taps send, the landing offers extra units of the same
 * product at a special price («Lleva otra por $29.900»). One tap adds them to the same order (no new form, one shipment).
 * Decision of the user: same product only (orders carry one product). Configured per landing in commerce.upsell; plan
 * feature «offers». The browser only says yes (upsell=true); units and price come from the published landing.
 */
final class Upsells {
 public const DEFAULTS=['enabled'=>false,'units'=>1,'price'=>null,'title'=>'¡Espera! Agrega otra unidad','text'=>'Aprovecha este precio especial solo ahora, en el mismo envío.','accept'=>'Sí, agregarla','decline'=>'No, gracias','image'=>'','seconds'=>0];

 /** Validated commerce.upsell (called from Blocks::commerce). */
 public static function settings(mixed $value): array {
  if($value===null)return self::DEFAULTS;
  if(!is_array($value))throw new HttpError(422,'Configuración del upsell inválida.');
  $on=$value['enabled']??false;if(!is_bool($on))throw new HttpError(422,'Configuración del upsell inválida.');
  $units=$value['units']??1;if(!is_int($units)||$units<1||$units>10)throw new HttpError(422,'El upsell debe ofrecer entre 1 y 10 unidades.');
  $price=$value['price']??null;if($price==='')$price=null;
  if($price!==null&&(!is_numeric($price)||!is_finite((float)$price)||(float)$price<=0||(float)$price>999999999))throw new HttpError(422,'El precio del upsell no es válido.');
  if($on&&$price===null)throw new HttpError(422,'Escribe el precio especial del upsell o desactívalo.');
  $text=function(string $key,int $max,string $name)use($value):string{$v=$value[$key]??self::DEFAULTS[$key];if(!is_string($v)||mb_strlen($v)>$max)throw new HttpError(422,'El '.$name.' del upsell es muy largo (máximo '.$max.' caracteres).');$v=trim($v);return $v===''?self::DEFAULTS[$key]:$v;};
  $image=$value['image']??'';if(!is_string($image)||strlen($image)>2048||($image!==''&&!Support::url($image)))throw new HttpError(422,'La imagen del upsell no es válida.');
  $seconds=$value['seconds']??0;if(!is_int($seconds)||($seconds!==0&&($seconds<10||$seconds>300)))throw new HttpError(422,'La cuenta regresiva del upsell debe estar entre 10 y 300 segundos, o apagada.');
  return ['enabled'=>$on,'units'=>$units,'price'=>$price===null?null:round((float)$price,2),'title'=>$text('title',80,'título'),'text'=>$text('text',240,'texto'),'accept'=>$text('accept',40,'botón de aceptar'),'decline'=>$text('decline',40,'botón de rechazar'),'image'=>$image,'seconds'=>$seconds];
 }

 /** The upsell the landing shows, or null (off, plan without offers, «Arma tu kit», or no price). */
 public static function forLanding(array $r): ?array {
  $c=$r['content'];$u=$c['commerce']['upsell']??null;
  if(!is_array($u)||empty($u['enabled'])||$u['price']===null||$c['publicPrice']===null||Kits::block($c))return null;
  if(!empty($r['user_id'])&&!Entitlements::allows((string)$r['user_id'],'offers'))return null;
  // The image must be one of the landing's photos (the editor picks from them); otherwise the first one.
  $image=in_array($u['image'],$c['images']??[],true)?$u['image']:($c['images'][0]??'');
  return ['units'=>(int)$u['units'],'price'=>(float)$u['price'],'title'=>$u['title'],'text'=>$u['text'],'accept'=>$u['accept'],'decline'=>$u['decline'],'image'=>$image,'seconds'=>(int)$u['seconds']];
 }

 /**
  * Landing order: when the buyer accepted (upsell=true), adds the extra units at the special price after the pack, kit
  * and coupon prices. The order keeps one product: quantity grows and the unit price becomes the average (rounded to
  * cents, like coupons). Returns the new quantity, or $quantity when there is no upsell.
  */
 public static function apply(array $r,array &$data,array $b,int $quantity): int {
  if(($b['upsell']??false)!==true)return $quantity;
  $u=self::forLanding($r);
  if(!$u)throw new HttpError(409,'Esta oferta ya no está disponible. Envía tu pedido sin ella.',['upsell_unavailable'=>true]);
  $goods=$data['total']===null?null:(float)$data['total'];if($goods===null)throw new HttpError(409,'Esta oferta ya no está disponible. Envía tu pedido sin ella.',['upsell_unavailable'=>true]);
  $qty=$quantity+$u['units'];if($qty>100)throw new HttpError(422,'Cantidad inválida.');
  $unit=round(($goods+$u['price'])/$qty,2);
  $data['upsell']=['units'=>$u['units'],'price'=>$u['price'],'goods_before'=>$goods,'quantity_before'=>$quantity,'unit_before'=>(float)$data['unit_price']];
  $data['public_price']=$data['unit_price']=$data['inflated_price']=$unit;$data['quantity']=$qty;$data['total']=round($unit*$qty,2);
  return $qty;
 }

 /** One line for Dropi notes and the order ('' without upsell). */
 public static function text(array $productData): string {
  $u=$productData['upsell']??null;if(!is_array($u))return '';
  return 'Incluye upsell: +'.(int)$u['units'].' '.((int)$u['units']===1?'unidad':'unidades').' por $'.number_format((float)$u['price'],0,',','.');
 }
}
