<?php
declare(strict_types=1);
namespace App;

/**
 * Where a landing sale came from (2026-12-16): the UTM parameters and ad click ids (fbclid, gclid, ttclid) of the visit,
 * kept by the landing for 30 days (last ad visit wins) and sent with the form. Saved with the lead and copied to its
 * order with a channel (Meta, Google, TikTok…) and the campaign, so orders can be filtered by campaign. Everything comes
 * from the buyer's browser: it is only a label, never trusted for prices or permissions, and invalid values are dropped.
 */
final class Attribution {
 public const UTM=['utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
 public const CLICKS=['fbclid','gclid','ttclid'];
 public const CHANNELS=['meta'=>'Meta','google'=>'Google','tiktok'=>'TikTok','other'=>'Otra fuente','referral'=>'Otro sitio','direct'=>'Directo'];
 private const DAYS=30;

 /** A clean attribution from the browser, or null when there is nothing (or it is not an object). */
 public static function clean(mixed $raw): ?array {
  if(!is_array($raw)||array_is_list($raw))return null;$out=[];
  foreach(self::UTM as $k){$v=self::text($raw[$k]??null,150);if($v!=='')$out[$k]=$v;}
  foreach(self::CLICKS as $k){$v=$raw[$k]??null;if(is_string($v)&&preg_match('/^[A-Za-z0-9_.~-]{8,255}$/D',$v))$out[$k]=$v;}
  // Only the host of an external referrer (no path or query: they can carry personal data).
  $ref=$raw['referrer']??null;if(is_string($ref)&&preg_match('/^[a-z0-9.-]{3,120}$/D',$ref=strtolower(trim($ref)))&&str_contains($ref,'.'))$out['referrer']=$ref;
  // When the ad visit happened (milliseconds), at most 30 days ago and never in the future.
  $at=$raw['landed_at']??null;$now=time()*1000;if(is_int($at)&&$at<=$now+60000&&$at>=$now-self::DAYS*86400000)$out['landed_at']=$at;
  if(!array_intersect_key($out,array_flip([...self::UTM,...self::CLICKS,'referrer'])))return null;
  $out['channel']=self::channel($out);
  return $out;
 }
 /** Meta, Google or TikTok by click id or source; any other UTM source; an external site; or direct. */
 public static function channel(?array $a): string {
  if(!$a)return 'direct';$s=strtolower((string)($a['utm_source']??''));$ref=(string)($a['referrer']??'');
  if(isset($a['fbclid'])||preg_match('/^(fb|facebook|ig|instagram|meta|messenger)\b/',$s)||preg_match('/(^|\.)(facebook|instagram|fb)\.com$/',$ref))return 'meta';
  if(isset($a['gclid'])||preg_match('/^(google|adwords|youtube|gads)\b/',$s)||preg_match('/(^|\.)google\.[a-z.]+$/',$ref))return 'google';
  if(isset($a['ttclid'])||str_starts_with($s,'tiktok')||preg_match('/(^|\.)tiktok\.com$/',$ref))return 'tiktok';
  if($s!=='')return 'other';
  return $ref!==''?'referral':'direct';
 }
 /** Meta's «fbc» click cookie rebuilt from fbclid when the browser did not keep _fbc (blocked or no pixel). */
 public static function fbc(?array $a): string {
  if(!$a||!isset($a['fbclid']))return '';return 'fb.1.'.(int)($a['landed_at']??time()*1000).'.'.$a['fbclid'];
 }
 /** Short label for the panel: «Meta · campaña». */
 public static function label(?array $a): string {
  $c=self::CHANNELS[$a['channel']??self::channel($a)]??'Directo';$camp=(string)($a['utm_campaign']??'');
  return $camp!==''?$c.' · '.$camp:$c;
 }
 private static function text(mixed $v,int $max): string {
  if(!is_string($v))return '';$v=trim(preg_replace('/[\x00-\x1F\x7F]+/u',' ',$v)??'');return mb_substr($v,0,$max);
 }
}
