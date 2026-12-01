<?php
declare(strict_types=1);
namespace App;

/**
 * Stock of a landing's product. The page renders with the saved copy; the buy button and the form ask Dropi for the
 * current stock (the same read-only catalog search as «Actualizar desde Dropi»). A check is reused for 10 minutes per
 * product, the form always checks again. The fresh copy is saved in the product and its landings, so the panel and
 * the next visitors see it too. If Dropi does not answer, the saved copy decides and the sale is not blocked.
 */
final class LandingStock {
 public const TTL=600;
 private const TIMEOUT=6;
 private const RETRY=60; // after a Dropi failure, wait a minute before asking again
 public const SOLD_OUT='Este producto no tiene unidades disponibles por ahora.';
 public const UNAVAILABLE='Este producto ya no está disponible.';
 /** Message for the buyer: sold out, or no longer offered by Dropi. */
 public static function message(array $s):string {return !empty($s['unavailable'])?self::UNAVAILABLE:self::SOLD_OUT;}

 /**
  * Availability from a product copy. Only an explicit 0 means sold out (unknown stock sells). With variants, the
  * landing sells while one visible variant has stock.
  * @return array{available:bool,variants:array<string,bool>}
  */
 public static function availability(array $content,array $snapshot): array {
  // Dropi stopped offering the product (inactive or removed): nothing can be sold until it comes back.
  if(!empty($snapshot['unavailable']))return ['available'=>false,'variants'=>[],'unavailable'=>true];
  if(is_array($snapshot['variants']??null)&&$snapshot['variants']){
   $map=[];foreach(LandingVariants::visible($content,$snapshot) as $v)$map[$v['id']]=$v['available'];
   return ['available'=>in_array(true,$map,true),'variants'=>$map,'unavailable'=>false];
  }
  return ['available'=>!Product::soldOut($snapshot),'variants'=>[],'unavailable'=>false];
 }
 /** Marks the saved product and its landings as no longer offered by Dropi. */
 public static function unavailable(array $product): void {
  $m=json_decode((string)$product['mapped_data'],true);if(!is_array($m))$m=[];$m['unavailable']=true;$json=Support::json($m);
  $db=Database::connection();$own=!$db->inTransaction();if($own)$db->beginTransaction();
  try{
   Database::query('UPDATE selected_products SET mapped_data=?::jsonb,stock_checked_at=now(),updated_at=now() WHERE id=?',[$json,$product['id']]);
   Database::query('UPDATE landing_pages SET product_snapshot=?::jsonb,published_product_snapshot=CASE WHEN published_product_snapshot IS NULL THEN NULL ELSE ?::jsonb END WHERE selected_product_id=? AND user_id=?',[$json,$json,$product['id'],$product['user_id']]);
   if($own)$db->commit();
  }catch(\Throwable $e){if($own&&$db->inTransaction())$db->rollBack();throw $e;}
 }
 /** Saves a fresh Dropi copy in the saved product and its landings (draft and, when published, the live one). */
 public static function store(array $product,array $raw,bool $checked=false): array {
  $mapped=Product::map($raw);$json=Support::json($mapped);
  // Joins the caller's transaction when there is one (stock of own orders, OwnProducts).
  $db=Database::connection();$own=!$db->inTransaction();if($own)$db->beginTransaction();
  try{
   Database::query('UPDATE selected_products SET original_data=?::jsonb,mapped_data=?::jsonb'.($checked?',stock_checked_at=now()':'').',updated_at=now() WHERE id=?',[Support::json($raw),$json,$product['id']]);
   Database::query('UPDATE landing_pages SET product_snapshot=?::jsonb,published_product_snapshot=CASE WHEN published_product_snapshot IS NULL THEN NULL ELSE ?::jsonb END,updated_at=now() WHERE selected_product_id=? AND user_id=?',[$json,$json,$product['id'],$product['user_id']]);
   if($own)$db->commit();
  }catch(\Throwable $e){if($own&&$db->inTransaction())$db->rollBack();throw $e;}
  return $mapped;
 }
 /**
  * Current availability of a published landing ($landing as Landing::published returns it). $fresh skips the
  * 10-minute reuse (the form). source: dropi (just asked), saved (reused copy) or saved_fallback (Dropi failed).
  */
 public static function check(array $landing,bool $fresh=false): array {
  $snapshot=is_array($landing['product_snapshot']??null)?$landing['product_snapshot']:[];$source='saved';
  $p=Database::one('SELECT * FROM selected_products WHERE id=? AND user_id=?',[$landing['selected_product_id']??'',$landing['user_id']??'']);
  // Own products (OwnProducts) have no Dropi: their saved copy is the stock.
  if($p&&OwnProducts::isOwn($p))$p=null;
  if($p&&($fresh||!$p['stock_checked_at']||strtotime((string)$p['stock_checked_at'])<time()-self::TTL)){
   $integration=Database::one('SELECT * FROM integrations WHERE id=? AND user_id=?',[$p['integration_id'],$p['user_id']]);
   if($integration){
    try{$snapshot=self::store($p,Dropi::find($integration,(string)$p['dropi_id'],self::TIMEOUT),true);$source='dropi';}
    catch(HttpError $e){
     if($e->status===422&&str_contains($e->getMessage(),'no devolvió ese ID')){
      // Dropi answered and no longer offers the product (inactive or removed): it cannot be sold.
      // Saved in the product and its landings, so the page and the panel show it right away (a later check that finds it again clears it).
      self::unavailable($p);
      return ['available'=>false,'variants'=>[],'unavailable'=>true,'source'=>'dropi'];
     }
     error_log('Stock check '.$p['id'].': HTTP '.$e->status);$source='saved_fallback';
     Database::query('UPDATE selected_products SET stock_checked_at=? WHERE id=?',[Database::timestamp(gmdate('c',time()-self::TTL+self::RETRY)),$p['id']]);
    }
    catch(\Throwable $e){error_log('Stock check '.$p['id'].': '.get_class($e));$source='saved_fallback';}
   }
  }
  return self::availability(is_array($landing['content']??null)?$landing['content']:[],$snapshot)+['source'=>$source];
 }
}
