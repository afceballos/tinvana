<?php
declare(strict_types=1);
namespace App;
final class Leads {
 public static function productData(array $landing,int $quantity=1): array {
  $r=Landing::decode($landing);$c=$r['content'];$p=$r['product_snapshot'];
  $own=($p['source']??'dropi')==='own';
  return ['source'=>$own?'own':'dropi','product_id'=>$p['id'],'product_name'=>$c['title'],'dropi_product_name'=>$own?null:$p['name'],
   'sku'=>$p['sku']??null,'dropi_price'=>$own?null:($p['price']??null),'public_price'=>$c['publicPrice'],
   'inflated_price'=>$c['publicPrice'],'image'=>$c['images'][0]??null,
   'landing_url'=>Store::landingUrl((string)($landing['published_slug']??$r['slug']),isset($landing['user_id'])?Store::subdomainOf(Stores::of($landing)):null),
   'quantity'=>$quantity,'unit_price'=>$c['publicPrice'],'total'=>$c['publicPrice']===null?null:round($c['publicPrice']*$quantity,2),
   'dropi_id'=>$own?null:$p['id'],'category'=>array_values(array_filter(array_column($p['categories']??[],'name'))),
   'tags'=>[$own?'own-product-lead':'dropi-product-lead','product-'.$p['id']]];
 }
 /** $chat: the order comes from the WhatsApp chat (WhatsAppChatOrder), where the email is optional. */
 public static function validate(array $b,bool $chat=false): array {
  $key=$b['idempotency_key']??'';if(!is_string($key)||!Support::isUuid($key))throw new HttpError(422,'Identificador de consulta inválido.');
  if(($b['website']??'')!=='')throw new HttpError(422,'No fue posible aceptar la consulta.');
  $first=Support::text($b['first_name']??null,100);$last=Support::text($b['last_name']??null,100);$email=$chat&&($b['email']??'')===''?'':Support::text($b['email']??null,254);$phone=Support::text($b['phone']??null,30);
  if(!($chat&&$email==='')&&!filter_var($email,FILTER_VALIDATE_EMAIL))throw new HttpError(422,'Verifica el email y el teléfono.');
  if(!preg_match('/^\+?[0-9 ()-]{7,30}$/',$phone)||strlen(preg_replace('/\D/','',$phone))<7)throw new HttpError(422,'Verifica el email y el teléfono.');
  $number=DeliveryAddress::phone($phone,$b['phone_country']??'CO');$delivery=DeliveryAddress::validate($b);return ['key'=>$key,'first'=>$first,'last'=>$last,'email'=>strtolower($email),'phone'=>$number['phone'],'phone_country'=>$number['phone_country'],'delivery'=>$delivery];
 }
 /**
  * Saves a buyer request and its draft order. $chat (WhatsAppChatOrder) marks an order made in the WhatsApp chat:
  * ['conversation_id', 'offer' => null|['name','code','units','unit_price'], 'fingerprint']. The offer of the chat fixes
  * the quantity and the unit price; the WhatsApp template confirmation is not queued (the chat asks «1 SÍ / 2 NO»).
  */
 public static function save(array $landing,array $b,?array $chat=null): array {
  $v=self::validate($b,$chat!==null);$r=Landing::decode($landing);$c=$r['content'];$p=$r['product_snapshot'];
  // Live stock with Dropi before saving (the buyer may have spent minutes on the form); a failure keeps the saved copy.
  $stock=LandingStock::check($r,true);if(!$stock['available'])throw new HttpError(409,LandingStock::message($stock),['sold_out'=>true,'unavailable'=>!empty($stock['unavailable'])]);
  $quantity=filter_var($b['quantity']??1,FILTER_VALIDATE_INT);$max=isset($chat['offer'])?100:($c['commerce']['quantityEnabled']?$c['commerce']['maxQuantity']:1);if($quantity===false||$quantity<1||$quantity>$max)throw new HttpError(422,'Cantidad inválida.');
  // The chosen variant sets the unit price (its own or the landing price); the browser only sends its id.
  $variant=LandingVariants::chosen($c,$p,$b);
  if($variant&&($stock['variants'][$variant['id']]??true)===false)throw new HttpError(409,'Esa opción se agotó. Elige otra, por favor.',['sold_out_variant'=>$variant['id']]);
  // Own product with stock control: no more units than are left.
  if(($p['source']??'')==='own'&&($left=OwnProducts::left($p,$variant?(string)$variant['id']:null))!==null&&$quantity>$left)throw new HttpError(409,$left===1?'Solo queda 1 unidad disponible.':'Solo quedan '.$left.' unidades disponibles.');$data=self::productData($r,$quantity);
  if($variant){$data['variant']=['id'=>$variant['id'],'label'=>$variant['label'],'options'=>$variant['options']];$data['variant_id']=$variant['id'];$data['variant_label']=$variant['label'];if($variant['price']!==null){$data['public_price']=$data['unit_price']=$data['inflated_price']=$variant['price'];$data['total']=round($variant['price']*$quantity,2);}if($variant['image'])$data['image']=$variant['image'];}
  if($chat!==null){
   $data['origin']='whatsapp';$data['conversation_id']=$chat['conversation_id'];$data['chat_fingerprint']=$chat['fingerprint']??null;
   if(isset($chat['offer'])){$unit=(float)$chat['offer']['unit_price'];$data['public_price']=$data['unit_price']=$data['inflated_price']=$unit;$data['total']=round($unit*$quantity,2);$data['whatsapp_offer']=['name'=>$chat['offer']['name'],'code'=>$chat['offer']['code'],'units'=>$chat['offer']['units']];$variant=$variant?['price'=>$unit]+$variant:null;}
  }
  // Phase A: the quantity offer of the landing sets the unit price (server-side; it wins over a variant's price).
  // Phase B: a landing with «Arma tu kit» sells one kit at the price of its size (quantity offers do not apply).
  if($chat===null&&Kits::apply($r,$data,$b,$quantity)===null)QuantityOffers::apply($r,$data,$quantity);
  // Coupons: the buyer's code lowers the goods after the pack or kit price (checked again and recorded in the transaction).
  $coupon=$chat===null?Coupons::apply($r,$data,$b,$quantity,$v['phone']):null;
  // One-click upsell (Upsells): extra units of the same product at the landing's special price, when the buyer said yes.
  if($chat===null){$quantity=Upsells::apply($r,$data,$b,$quantity);if(isset($data['upsell'])&&($p['source']??'')==='own'&&($left=OwnProducts::left($p,$variant?(string)$variant['id']:null))!==null&&$quantity>$left)throw new HttpError(409,'Esta oferta ya no está disponible: '.($left===1?'solo queda 1 unidad':'solo quedan '.$left.' unidades').'. Envía tu pedido sin ella.',['upsell_unavailable'=>true]);}
  // Freight is quoted again on the server (never trusted from the browser); without a quote the lead is still saved.
  if(($c['commerce']['dropiShipping']??false)===true&&($p['source']??'')!=='own'){$q=DropiShipping::forLanding($r,$v['delivery']['city_code'],$quantity,isset($data['quantity_offer'])||$coupon||isset($data['upsell'])?(float)$data['unit_price']:($variant['price']??(isset($chat['offer'])?(float)$chat['offer']['unit_price']:null)));$data['shipping_source']='dropi';$data['shipping_price']=$q['amount']??null;$data['shipping_carrier']=$q['carrier']??null;$data['grand_total']=$q!==null&&$data['total']!==null?round($data['total']+$q['amount'],2):null;}
  // Online payment (Payments) is decided here, after the price and before saving; chat orders are always cash on delivery.
  $pay=$chat===null?Payments::prepare($r,$data,$b,$v,$quantity,$variant):['method'=>'cod'];
  // Where the visit came from (Attribution): UTM and ad click ids kept by the landing; only for landing orders.
  $v['attribution']=$chat===null?Attribution::clean($b['attribution']??null):null;
  $db=Database::connection();$db->beginTransaction();try{
   $lead=Database::one('INSERT INTO leads(id,user_id,landing_page_id,idempotency_key,first_name,last_name,email,phone,phone_country,delivery_address,product_data,attribution) VALUES(?,?,?,?,?,?,?,?,?,?::jsonb,?::jsonb,?::jsonb) ON CONFLICT(landing_page_id,idempotency_key) DO NOTHING RETURNING id,status',[Support::uuid(),$r['user_id'],$r['id'],$v['key'],$v['first'],$v['last'],$v['email'],$v['phone'],$v['phone_country'],Support::json($v['delivery']),Support::json($data),$v['attribution']?Support::json($v['attribution']):null]);
   if($lead){Database::query('INSERT INTO webhook_deliveries(id,lead_id) VALUES(?,?)',[Support::uuid(),$lead['id']]);Orders::fromLead($r['user_id'],$lead['id']);if($coupon)Coupons::redeem($r,$coupon,$lead['id'],$v['phone']);$order=Database::one('SELECT * FROM orders WHERE lead_id=? AND user_id=?',[$lead['id'],$r['user_id']]);if($order&&$pay['method']==='online')$order=Payments::attach($order,$pay);elseif($order){OrderMail::queue($order,'buyer_received');OrderMail::queue($order,'owner_new_order');if($chat===null)$whatsapp=WhatsAppOrderConfirm::queue($order);}
    // Meta Conversions API: same event_id as the browser pixel (idempotency key; payment reference on Wompi, sent when approved).
    if($order&&$chat===null){$online=$order['payment_method']==='online';$paid=json_decode((string)($order['payment']??'null'),true)?:[];MetaCapi::queue($r,$lead['id'],$online?(string)$order['payment_reference']:$v['key'],$online?(float)($paid['amount']??0):round((float)$order['unit_price']*(int)$order['quantity'],2),(int)$order['quantity'],$v,$online);}}
   else $lead=Database::one('SELECT id,status FROM leads WHERE landing_page_id=? AND idempotency_key=?',[$r['id'],$v['key']]);
   $db->commit();$o=Database::one('SELECT * FROM orders WHERE lead_id=? AND user_id=?',[$lead['id'],$r['user_id']]);$number=$o['order_number']??null;
   // Online: the buyer goes to Wompi now (a repeated submit gets a new attempt of the same pending order).
   if($chat===null&&$o&&$o['payment_method']==='online'){
    $back=Store::landingUrl((string)($landing['published_slug']??$r['slug']),Store::subdomainOf(Stores::of($r)));$p=json_decode((string)$o['payment'],true)?:[];
    return ['saved'=>true,'order_number'=>$number,'payment'=>['checkout_url'=>Payments::checkout($o,$back),'amount'=>(float)($p['amount']??0),'currency'=>'COP','reference'=>$o['payment_reference']],'message'=>'Tu pedido quedó reservado. Te llevamos a Wompi para pagarlo.'];
   }
   if($chat!==null)return ['order_id'=>$o['id']??null,'order_number'=>$number];
   // Value of the goods for the store's pixels (Purchase); freight is left out.
   $value=isset($o['unit_price'])?round((float)$o['unit_price']*(int)$o['quantity'],2):null;
   return ['saved'=>true,'order_number'=>$number,'purchase'=>['value'=>$value,'currency'=>'COP','quantity'=>(int)($o['quantity']??$quantity)],'tracking_url'=>$number?OrderLookup::url(Stores::of($r),$number):null,'whatsapp_confirmation'=>isset($whatsapp),'whatsapp'=>isset($whatsapp)&&$whatsapp['link']?$whatsapp:null,'delivery_status'=>$lead['status'],'message'=>$lead['status']==='delivered'?'Tu consulta fue guardada y enviada.':'Tu consulta fue guardada. El envío al equipo está pendiente.'];
  }catch(\Throwable $e){$db->rollBack();throw $e;}
 }
 /** UTM, click ids and channel of the visit for the webhook (GHL custom fields); empty when the lead has none. */
 public static function attributionFields(array $lead): array {
  $a=json_decode((string)($lead['attribution']??''),true);if(!is_array($a))return [];
  return array_intersect_key($a,array_flip([...Attribution::UTM,...Attribution::CLICKS]))+['ad_channel'=>(string)($a['channel']??'direct')];
 }
 public static function deliver(int $limit=20,?callable $sender=null): array {
  // Injectable transport for isolated tests; HTTP callers cannot supply a sender.
  $sender??=[Webhooks::class,'send'];
  $done=0;$failed=0;
  for($i=0;$i<$limit;$i++){
   $db=Database::connection();$db->beginTransaction();
   $d=Database::one("SELECT d.*,w.user_id AS destination_owner,w.url_ciphertext FROM webhook_deliveries d
    JOIN leads l ON l.id=d.lead_id JOIN webhook_settings w ON w.user_id=l.user_id AND w.enabled=true
    WHERE (d.status='pending' AND d.next_attempt_at<=now()) OR (d.status='processing' AND d.locked_at<now()-interval '5 minutes')
    ORDER BY d.next_attempt_at FOR UPDATE OF d SKIP LOCKED LIMIT 1");
   if(!$d){$db->commit();break;}
   // GHL disabled for the account (plan or override): the delivery waits, without spending attempts, until it is enabled again.
   if(!Entitlements::allows((string)$d['destination_owner'],'ghl')){Database::query("UPDATE webhook_deliveries SET status='pending',locked_at=null,next_attempt_at=now()+interval '1 hour',updated_at=now() WHERE id=?",[$d['id']]);$db->commit();continue;}
   Database::query("UPDATE webhook_deliveries SET status='processing',locked_at=now(),updated_at=now() WHERE id=?",[$d['id']]);$db->commit();
   $l=Database::one('SELECT * FROM leads WHERE id=?',[$d['lead_id']]);$payload=array_merge(json_decode($l['product_data'],true),['lead_id'=>$l['id'],'idempotency_key'=>$l['id'],'first_name'=>$l['first_name'],'last_name'=>$l['last_name'],'email'=>$l['email'],'phone'=>$l['phone']],self::attributionFields($l));
   $address=json_decode($l['delivery_address']??'{}',true);foreach(['country_code','country','department_code','state','city_code','city','address','address_details','postal_code'] as $field)$payload[$field]=$address[$field]??null;$payload['phone_country']=$l['phone_country']??null;
   $payload['dropi_price']??=null;$payload['inflated_price']??=$payload['public_price']??null;
   try{
    $url=Crypto::decrypt($d['url_ciphertext'],'webhook-url:'.$d['destination_owner']);
    $result=$sender($url,$payload,$l['id']);
   }catch(\Throwable){$result=['http'=>0,'ok'=>false,'error'=>'No fue posible preparar el envío del webhook.'];}
   $http=(int)$result['http'];$ok=(bool)$result['ok'];
   $attempt=(int)$d['attempts']+1;$status=$ok?'delivered':($attempt>=8?'failed':'pending');$error=$result['error'];$delay=min(21600,60*(2**min($attempt-1,8)));
   $event=Support::json([['attempt'=>$attempt,'at'=>gmdate('c'),'http_status'=>$http,'error'=>$error,'result'=>$status]]);
   $db->beginTransaction();try{Database::query("UPDATE webhook_deliveries SET attempts=?,status=?,last_http_status=?,last_error=?,history=history||?::jsonb,next_attempt_at=now()+(? * interval '1 second'),locked_at=null,updated_at=now() WHERE id=?",[$attempt,$status,$http,$error,$event,$delay,$d['id']]);Database::query('UPDATE leads SET status=?,updated_at=now() WHERE id=?',[$status==='delivered'?'delivered':($status==='failed'?'failed':'pending'),$l['id']]);$db->commit();}catch(\Throwable $e){$db->rollBack();throw $e;}
   if($ok)$done++;else $failed++;
  }
  $waiting=Database::one("SELECT count(*) AS total FROM webhook_deliveries d JOIN leads l ON l.id=d.lead_id
   LEFT JOIN webhook_settings w ON w.user_id=l.user_id WHERE d.status IN ('pending','processing') AND (w.user_id IS NULL OR w.enabled=false)");
  return ['delivered'=>$done,'pending_or_failed'=>$failed,'waiting_for_configuration'=>(int)$waiting['total']];
 }
}
