<?php
declare(strict_types=1);
namespace App;
/**
 * Removing landings (2026-12-01). A published landing is first unpublished (it goes back to «Borradores»).
 * From there it can be deleted for good when no order or inquiry points to it, or archived when one does: orders
 * keep their landing (foreign key), so their history, Dropi sends and payments stay intact.
 */
final class LandingLifecycle {
 private static function lock(string $owner,string $id):array {
  $r=Database::one('SELECT id,status,archived_at,selected_product_id FROM landing_pages WHERE id=? AND user_id=? FOR UPDATE',[$id,$owner]);
  if(!$r)throw new HttpError(404,'Landing no encontrada.');return $r;
 }
 public static function leads(string $owner,string $id):int {
  return (int)(Database::one('SELECT count(*) AS n FROM leads WHERE landing_page_id=? AND user_id=?',[$id,$owner])['n']??0);
 }
 /** Deletes a draft landing without orders or inquiries. Its uploaded images stay in «Mis archivos». */
 public static function remove(string $owner,string $id):array {
  $db=Database::connection();$db->beginTransaction();
  try{
   $r=self::lock($owner,$id);
   if($r['status']==='published')throw new HttpError(409,'Despublica la landing antes de eliminarla.');
   $n=self::leads($owner,$id);
   if($n>0)throw new HttpError(409,'Esta landing tiene '.$n.($n===1?' pedido o consulta':' pedidos o consultas').'. Para conservar su historial no se puede eliminar: archívala.');
   Database::query('DELETE FROM landing_pages WHERE id=? AND user_id=?',[$id,$owner]);
   $db->commit();
  }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
  return ['ok'=>true,'message'=>'Landing eliminada. Sus imágenes siguen en «Mis archivos».'];
 }
 /** Archives a landing: it stops being public and leaves the main list. */
 public static function archive(string $owner,string $id):array {
  $db=Database::connection();$db->beginTransaction();
  try{
   $r=self::lock($owner,$id);
   if($r['status']==='published')throw new HttpError(409,'Despublica la landing antes de archivarla.');
   Database::query("UPDATE landing_pages SET archived_at=now(),updated_at=now() WHERE id=? AND user_id=?",[$id,$owner]);
   $db->commit();
  }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
  return ['ok'=>true,'message'=>'Landing archivada. La encuentras en «Archivadas».'];
 }
 public static function restore(string $owner,string $id):array {
  $db=Database::connection();$db->beginTransaction();
  try{self::lock($owner,$id);Database::query('UPDATE landing_pages SET archived_at=NULL,updated_at=now() WHERE id=? AND user_id=?',[$id,$owner]);$db->commit();}
  catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
  return ['ok'=>true,'message'=>'Landing restaurada en «Borradores».'];
 }
}
