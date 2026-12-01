<?php
declare(strict_types=1);
namespace App;
/**
 * Store brand from «Plantilla de marca»: logo, brand name and header color ('' = same as the primary color).
 * Stored in template_settings.settings.brand. A landing whose header logo is empty shows the store logo,
 * so changing it here updates every landing that follows the store brand.
 */
final class StoreBrand {
 public const HEADER='';
 public static function defaults():array {return ['logo'=>'','logoAlt'=>'','headerColor'=>self::HEADER];}
 public static function validate(mixed $v,string $owner):array {
  if(!is_array($v))throw new HttpError(422,'Datos de marca inválidos.');
  $logo=Support::text($v['logo']??'',2000,false);if($logo!==''&&!Support::url($logo))throw new HttpError(422,'El logo requiere una URL HTTP o HTTPS.');
  if($logo!=='')Media::validateReferences([$logo],$owner,'');
  $color=$v['headerColor']??self::HEADER;if(!is_string($color)||($color!==''&&!preg_match('/^#[0-9a-f]{6}$/i',$color)))throw new HttpError(422,'Color del encabezado inválido.');
  return ['logo'=>$logo,'logoAlt'=>Support::text($v['logoAlt']??'',100,false),'headerColor'=>strtolower($color)];
 }
 /** Stored brand; never throws on old or partial data. */
 public static function get(string $owner):array {
  static $cache=[];if(isset($cache[$owner]))return $cache[$owner];
  $row=$owner!==''?Database::one('SELECT settings FROM template_settings WHERE user_id=?',[$owner]):null;$s=$row?json_decode((string)$row['settings'],true):[];$b=is_array($s['brand']??null)?$s['brand']:[];
  $out=self::defaults();
  if(is_string($b['logo']??null)&&($b['logo']===''||Support::url($b['logo'])))$out['logo']=Media::rebase($b['logo']);
  if(is_string($b['logoAlt']??null))$out['logoAlt']=mb_substr($b['logoAlt'],0,100);
  if(is_string($b['headerColor']??null)&&preg_match('/^#[0-9a-f]{6}$/i',$b['headerColor']))$out['headerColor']=$b['headerColor'];
  return $cache[$owner]=$out;
 }
 /**
  * Store header color: the custom color of «Plantilla de marca», or else its primary color (not the landing's copy,
  * so changing the template updates every landing). $fallback only when the store never saved a template.
  */
 public static function color(string $owner,string $fallback):string {
  static $cache=[];if(isset($cache[$owner]))return $cache[$owner];
  $b=self::get($owner);if($b['headerColor']!=='')return $cache[$owner]=$b['headerColor'];
  $row=$owner!==''?Database::one('SELECT settings FROM template_settings WHERE user_id=?',[$owner]):null;$s=$row?json_decode((string)$row['settings'],true):null;
  if(!is_array($s))return $fallback;
  try{return $cache[$owner]=Landing::visual($s)['primaryColor'];}catch(HttpError){return $fallback;}
 }
 public static function saved(string $owner):bool {
  $row=Database::one('SELECT settings FROM template_settings WHERE user_id=?',[$owner]);$s=$row?json_decode((string)$row['settings'],true):[];return is_array($s['brand']??null);
 }
 /** Header of a new landing: logo and color empty (both follow the store), brand name from the store. */
 public static function header(string $owner):array {
  if(!self::saved($owner))return [];$b=self::get($owner);return ['logo'=>'','logoAlt'=>$b['logoAlt']?:'Logo de la tienda','backgroundColor'=>''];
 }
 /** At render time: an empty header color takes the store header color, or else the landing primary color; an empty logo takes the store logo. */
 public static function fill(array $header,string $owner,string $primary):array {
  $b=self::get($owner);if(($header['backgroundColor']??'')==='')$header['backgroundColor']=self::color($owner,$primary);
  if(($header['logo']??'')!==''||$b['logo']==='')return $header;
  $header['logo']=$b['logo'];$alt=(string)($header['logoAlt']??'');if($alt===''||$alt==='ZenZales'||$alt==='Logo de la tienda')$header['logoAlt']=$b['logoAlt']?:'Logo de la tienda';return $header;
 }
 /** The store logo is public while the store has a published landing. */
 public static function publicLogo(string $owner,string $path):bool {
  $b=self::get($owner);if($b['logo']===''||parse_url($b['logo'],PHP_URL_PATH)!==$path)return false;
  return (bool)Database::one("SELECT id FROM landing_pages WHERE user_id=? AND status='published' LIMIT 1",[$owner]);
 }
 /** «Aplicar a mis landings»: colors, header color and store logo on every landing (draft and published version). */
 public static function applyAll(string $owner):array {
  $row=Database::one('SELECT settings FROM template_settings WHERE user_id=?',[$owner]);$s=$row?json_decode((string)$row['settings'],true):[];
  $visual=Landing::visual(is_array($s)?$s:[]);$b=self::get($owner);$updated=0;
  $db=Database::connection();$db->beginTransaction();
  try{
   foreach(Database::all('SELECT id,content,published_content FROM landing_pages WHERE user_id=? FOR UPDATE',[$owner]) as $l){
    $set=[];
    foreach(['content','published_content'] as $key){
     if($l[$key]===null||$l[$key]==='')continue;$c=json_decode((string)$l[$key],true);if(!is_array($c))continue;
     $c['visual']=array_replace(is_array($c['visual']??null)?$c['visual']:[],['primaryColor'=>$visual['primaryColor'],'backgroundColor'=>$visual['backgroundColor']]);
     $h=is_array($c['header']??null)?$c['header']:[];$h['logo']='';$h['logoAlt']=$b['logoAlt']?:'Logo de la tienda';$h['backgroundColor']='';$c['header']=$h;
     if($key==='content'){try{$c=Landing::content($c);}catch(HttpError){$set=[];break;}}
     $set[$key]=$c;
    }
    if(!$set)continue;
    Database::query('UPDATE landing_pages SET content=?::jsonb'.(isset($set['published_content'])?',published_content=?::jsonb':'').',updated_at=now() WHERE id=? AND user_id=?',array_merge([Support::json($set['content']??json_decode((string)$l['content'],true))],isset($set['published_content'])?[Support::json($set['published_content'])]:[],[$l['id'],$owner]));
    $updated++;
   }
   $db->commit();
  }catch(\Throwable $e){$db->rollBack();throw $e;}
  return ['updated'=>$updated];
 }
}
