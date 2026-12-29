<?php
declare(strict_types=1);
namespace App;
final class Api {
 public static function body(): array { if((int)($_SERVER['CONTENT_LENGTH']??0)>1000000)throw new HttpError(413,'Solicitud demasiado grande.');$raw=file_get_contents('php://input',false,null,0,1000001);if(strlen($raw)>1000000)throw new HttpError(413,'Solicitud demasiado grande.');try{$b=json_decode($raw,true,64,JSON_THROW_ON_ERROR);}catch(\JsonException){throw new HttpError(400,'JSON inválido.');}if(!is_array($b))throw new HttpError(400,'Se requiere un objeto JSON.');return $b; }
 public static function owned(string $table,string $id,string $owner): array { if(!in_array($table,['integrations','selected_products','landing_pages','leads'],true)||!Support::isUuid($id))throw new HttpError(404,'Registro no encontrado.');$r=Database::one("SELECT * FROM $table WHERE id=? AND user_id=?",[$id,$owner]);if(!$r)throw new HttpError(404,'Registro no encontrado.');return $r; }
 public static function integrationView(array $r): array {return ['id'=>$r['id'],'name'=>$r['name'],'configured'=>true,'created_at'=>$r['created_at'],'updated_at'=>$r['updated_at']];}
 public static function handle(string $path,string $method): array {
  if($path==='/api/auth/session'&&$method==='GET'){$user=null;if(isset($_SESSION['user_id'])){try{$user=Auth::user();}catch(HttpError $e){if($e->status!==401)throw $e;unset($_SESSION['user_id'],$_SESSION['session_version']);session_regenerate_id(true);$_SESSION['csrf']=bin2hex(random_bytes(32));}}return ['user'=>$user?$user+['access'=>Entitlements::view($user['id']),'stores'=>Stores::session($user['id'])]:null,'csrf'=>$_SESSION['csrf']];}
  // Public pricing (home page): active plans only, nothing private.
  if($path==='/api/public/plans'&&$method==='GET'){header('Cache-Control: public, max-age=300');return Billing::publicPlans();}
  if(!in_array($method,['GET','HEAD'],true))Auth::csrf();
  if($path==='/api/auth/login'&&$method==='POST')return Auth::login(self::body());
  if($method==='POST'){
   if($path==='/api/auth/register')return AccountRecovery::request('verify',self::body(),true);
   if($path==='/api/auth/resend-verification')return AccountRecovery::request('verify',self::body());
   if($path==='/api/auth/forgot-password')return AccountRecovery::request('reset',self::body());
   if($path==='/api/auth/verify-email')return AccountRecovery::complete('verify',self::body());
   if($path==='/api/auth/reset-password')return AccountRecovery::complete('reset',self::body());
  }
  // Support mode (SupportAccess): leaving it uses the superadmin's own session; inside it, closed routes and an audit trail.
  if($path==='/api/support/exit'&&$method==='POST')return SupportAccess::stop(Auth::real());
  $u=Auth::user();$owner=$u['id'];if(isset($u['support']))SupportAccess::guard($u,$path,$method);
  if(str_starts_with($path,'/api/admin/'))return Admin::handle($u,$path,$method);
  if(str_starts_with($path,'/api/whatsapp/'))return WhatsAppApi::handle($owner,$path,$method);
  if($path==='/api/access'&&$method==='GET')return Entitlements::view($owner);
  // Multi-store: the account's stores and the one the panel works on (Stores). Never behind a feature.
  if($path==='/api/stores'){if($method==='GET')return Stores::view($owner);if($method==='POST'){Auth::limit('stores:'.$owner,20,600);return Stores::create($owner,self::body());}}
  if(preg_match('~^/api/stores/([^/]+)(/select)?$~',$path,$m)){
   if($method==='POST'&&isset($m[2]))return Stores::select($owner,$m[1])+['session'=>Stores::session($owner)];
   if($method==='PUT'&&!isset($m[2])){Auth::limit('stores:'.$owner,30,600);return Stores::update($owner,$m[1],self::body());}
   if($method==='DELETE'&&!isset($m[2]))return Stores::remove($owner,$m[1])+['session'=>Stores::session($owner)];
  }
  $store=Stores::current($owner);
  // «Mi plan»: never behind a feature, so a locked account can always see and pay its plan.
  if($path==='/api/billing'&&$method==='GET')return Billing::view($owner);
  if($path==='/api/billing/checkout'&&$method==='POST'){Auth::limit('billing:'.$owner,20,600);return Billing::checkout($owner,self::body());}
  if($path==='/api/billing/verify'&&$method==='GET'){Auth::limit('billing-verify:'.$owner,60,600);return Billing::verify($owner,(string)($_GET['ref']??''));}
  if($path==='/api/notifications'&&$method==='GET')return Notifications::feed($owner,$_GET);
  if($path==='/api/notifications/read'&&$method==='POST')return Notifications::markRead($owner,self::body());
  if($path==='/api/notifications/settings'){if($method==='GET')return Notifications::view($owner);if($method==='PUT'){Auth::limit('notification-settings:'.$owner,30,600);return Notifications::save($owner,self::body());}}
  // Plan features, enforced for the whole module here; the panel only hides what this would refuse. [pattern, feature, writes only]
  foreach([['~^/api/orders/[^/]+/dropi~','dropi_orders',false],['~^/api/orders~','orders',false],['~^/api/pending~','orders',false],['~^/api/landings/[^/]+/ai$~','ai',false],['~^/api/ai/~','ai',true],
   ['~^/api/integrations/[^/]+/(products|categories)$~','catalog',false],['~^/api/webhook-settings$~','ghl',true],['~^/api/mail-settings~','mail',true],['~^/api/profile/store$~','store',false],['~^/api/wompi/~','payments',false],['~^/api/store/tracking/meta-capi~','meta_capi',true],['~^/api/store/tracking~','landings',true],['~^/api/coupons~','coupons',true],
   ['~^/api/landings/[^/]+/(publish)$~','publish',false],['~^/api/landings/~','landings',true],['~^/api/builder-templates$~','landings',true],['~^/api/products/[^/]+/offers$~','offers',true],['~^/api/products/[^/]+/(landing|offers)$~','landings',true]] as [$pattern,$feature,$writes])
   if(preg_match($pattern,$path)&&(!$writes||!in_array($method,['GET','HEAD'],true))){Entitlements::require($owner,$feature);break;}
  if(preg_match('~^/api/products/([^/]+)/offers$~',$path,$m)){
   if($method==='GET')return ProductOffers::view($owner,$m[1]);
   if($method==='PUT')return ProductOffers::save($owner,$m[1],self::body());
  }
  if(preg_match('~^/api/orders/([^/]+)/shipping$~',$path,$m)&&$method==='POST')return OwnProducts::ship($owner,$m[1],self::body());
  if(preg_match('~^/api/orders/([^/]+)/payment-link$~',$path,$m)&&$method==='POST')return Payments::sendLink($owner,$m[1],self::body());
  if($path==='/api/orders/campaigns'&&$method==='GET')return Orders::campaigns($owner);
 if($path==='/api/orders'){
   if($method==='GET')return Orders::listing($owner,$_GET);
   if($method==='POST')return Orders::create($owner,self::body());
  }
  if(preg_match('~^/api/orders/([^/]+)/dropi/sync$~',$path,$m)&&$method==='POST'){Auth::limit('dropi-sync:'.$owner,30,600);return DropiTracking::refresh($owner,$m[1]);}
  if(preg_match('~^/api/orders/([^/]+)/whatsapp$~',$path,$m)&&$method==='POST')return WhatsAppOrderConfirm::sendFromOrder($owner,$m[1],self::body());
  if(preg_match('~^/api/orders/([^/]+)/dropi(/resolve)?$~',$path,$m)&&$method==='POST')return isset($m[2])?DropiOrders::resolve($owner,$m[1],self::body()):DropiOrders::submit($owner,$m[1],self::body());
  if(preg_match('~^/api/orders/([^/]+)(?:/(quote|confirm|cancel|customer|reopen))?$~',$path,$m)){
   if($method==='GET'&&!isset($m[2]))return Orders::detail($owner,$m[1]);
   if($method==='POST'&&isset($m[2]))return Orders::change($owner,$m[1],self::body(),$m[2]);
  }
  if($path==='/api/media'){if($method==='DELETE')return Media::remove($owner,self::body());if($method==='GET')return Media::listing($owner,$_GET);if($method==='POST')return ['image'=>Media::upload(null,$owner)];}
  if($path==='/api/profile'){if($method==='GET')return ['profile'=>Profile::view($owner)];if($method==='PUT')return ['profile'=>Profile::save($owner,self::body())];}
  // The guided tour was shown (started by itself or opened with «?»): it does not start by itself again on any device.
  if($path==='/api/profile/tour'&&$method==='POST'){Database::query('UPDATE users SET tour_seen_at=COALESCE(tour_seen_at,now()) WHERE id=?',[$owner]);return ['ok'=>true];}
  if($path==='/api/profile/store'&&$method==='PUT')return ['profile'=>Store::save($owner,self::body())];
  if($path==='/api/wompi/account'){
   if($method==='GET')return WompiAccount::view($owner,$store);
   if($method==='PUT'){Auth::limit('wompi-save:'.$owner,20,600);return WompiAccount::save($owner,$store,self::body());}
   if($method==='DELETE')return WompiAccount::delete($owner,$store);
  }
  if($path==='/api/wompi/account/settings'&&$method==='PUT')return WompiAccount::settings($owner,$store,self::body());
  if($path==='/api/wompi/account/test'&&$method==='POST'){Auth::limit('wompi-test:'.$owner,30,600);return WompiAccount::test($owner,$store);}
  if($path==='/api/wompi/account/test-payment'&&$method==='POST'){Auth::limit('wompi-test-payment:'.$owner,20,600);return WompiAccount::testPayment($owner,$store);}
  // Coupons (Coupons): the store's discount codes for its landings.
  if($path==='/api/coupons'){if($method==='GET')return Coupons::listing($owner);if($method==='POST'){Auth::limit('coupons:'.$owner,60,600);return Coupons::save($owner,null,self::body());}}
  if(preg_match('~^/api/coupons/([^/]+)$~',$path,$m)){if($method==='PUT'){Auth::limit('coupons:'.$owner,60,600);return Coupons::save($owner,$m[1],self::body());}if($method==='DELETE')return Coupons::remove($owner,$m[1]);}
  if($path==='/api/store/tracking/meta-capi'){if($method==='GET')return MetaCapi::view($owner,$store);if($method==='PUT'){Auth::limit('meta-capi:'.$owner,20,600);return MetaCapi::save($owner,$store,self::body());}}
  if($path==='/api/store/tracking/meta-capi/test'&&$method==='POST'){Auth::limit('meta-capi-test:'.$owner,10,600);return MetaCapi::test($store);}
  if($path==='/api/store/tracking'){if($method==='GET')return StoreTracking::view($store);if($method==='PUT'){Auth::limit('store-tracking:'.$owner,30,600);return StoreTracking::save($store,self::body());}}
  // Stage 6C: «Pendientes» (read-only list, reviewed marks and the menu counter).
  if($path==='/api/pending'&&$method==='GET')return Pending::view($owner,Stores::filter($owner,$_GET['store']??null));
  if($path==='/api/pending/count'&&$method==='GET')return Pending::count($owner);
  if($path==='/api/pending/review'&&$method==='POST'){$b=self::body();return Pending::review($owner,$b,Stores::filter($owner,$b['store']??null));}
  if($path==='/api/mail-settings'){if($method==='GET')return OrderMail::view($owner);if($method==='PUT')return OrderMail::save($owner,self::body());}
  if(preg_match('~^/api/mail-settings/preview/([a-z_]+)$~',$path,$m)&&$method==='POST'){$draft=self::body()['settings']??null;return OrderMail::preview($owner,$m[1],is_array($draft)?$draft:null);}
  if($path==='/api/mail-settings/test'&&$method==='POST'){Auth::limit('mail-test:'.$owner,5,3600);return OrderMail::test($owner,(string)(self::body()['kind']??''));}
  if($path==='/api/profile/password'&&$method==='POST')return Profile::password($owner,self::body());
  if($path==='/api/profile/avatar'&&in_array($method,['POST','DELETE'],true))return ['profile'=>Profile::photo($owner,$method==='DELETE')];
  if($path==='/api/ai/connections'&&$method==='GET')return AiConnections::view($owner);
  if(preg_match('~^/api/ai/connections/(openai|anthropic)(?:/(test|activate))?$~',$path,$m)){
   $provider=$m[1];$action=$m[2]??'';
   if($method==='PUT'&&$action==='')return AiConnections::save($owner,$provider,self::body());
   if($method==='DELETE'&&$action==='')return AiConnections::remove($owner,$provider);
   if($method==='POST'&&$action==='test')return AiConnections::test($owner,$provider);
   if($method==='POST'&&$action==='activate')return AiConnections::activate($owner,$provider);
  }
  if($path==='/api/ai/status'&&$method==='GET')return ['status'=>AiLanding::status($owner)];
  if($path==='/api/ai/preferences'){
   if($method==='GET'){$row=Database::one('SELECT settings FROM template_settings WHERE user_id=?',[$owner]);$settings=$row?json_decode($row['settings'],true):[];return ['preferences'=>AiLanding::preferences($settings['ai']??[])];}
   if($method==='PUT'){$preferences=AiLanding::preferences(self::body());Database::query('INSERT INTO template_settings(user_id,settings) VALUES(?,?::jsonb) ON CONFLICT(user_id) DO UPDATE SET settings=template_settings.settings||excluded.settings,updated_at=now()',[$owner,Support::json(['ai'=>$preferences])]);return ['preferences'=>$preferences];}
  }
  if(preg_match('~^/api/landings/([^/]+)/ai$~',$path,$m)&&$method==='GET'){$row=self::owned('landing_pages',$m[1],$owner);return ['brief'=>AiLanding::brief($row)];}
  if(preg_match('~^/api/landings/([^/]+)/ai$~',$path,$m)&&$method==='POST'){$row=self::owned('landing_pages',$m[1],$owner);return ['proposal'=>AiLanding::generate($row,self::body())];}
  if($path==='/api/webhook-settings'){
   if($method==='GET')return ['settings'=>Webhooks::view($owner)];
   if($method==='PUT')return ['settings'=>Webhooks::save($owner,self::body())];
   if($method==='DELETE')return ['settings'=>Webhooks::remove($owner)];
  }
  if($path==='/api/auth/logout'&&$method==='POST'){Auth::logout();return ['ok'=>true];}
  if($path==='/api/integrations'){
   if($method==='GET')return ['integrations'=>array_map([self::class,'integrationView'],Database::all('SELECT id,name,created_at,updated_at FROM integrations WHERE user_id=? ORDER BY created_at',[$owner]))];
   if($method==='POST'){Entitlements::ensureRoom($owner,'integrations');$b=self::body();$id=Support::uuid();$name=Support::text($b['name']??null,120);$token=Support::text($b['token']??null,4096);if(preg_match('/[\r\n]/',$token))throw new HttpError(422,'Token inválido.');$cipher=Crypto::encrypt($token,$id.':'.$owner);$r=Database::one('INSERT INTO integrations(id,user_id,name,token_ciphertext) VALUES(?,?,?,?) RETURNING id,name,created_at,updated_at',[$id,$owner,$name,$cipher]);return ['integration'=>self::integrationView($r)];}
  }
  if(preg_match('~^/api/integrations/([^/]+)(?:/(test|products|categories))?$~',$path,$m)){
   $r=self::owned('integrations',$m[1],$owner);$action=$m[2]??'';
   if($method==='PATCH'&&$action===''){$b=self::body();$token=Support::text($b['token']??null,4096);if(preg_match('/[\r\n]/',$token))throw new HttpError(422,'Token inválido.');Database::query('UPDATE integrations SET token_ciphertext=?,updated_at=now() WHERE id=?',[Crypto::encrypt($token,$r['id'].':'.$owner),$r['id']]);unset($_SESSION['catalog_pages'][$r['id']]);return ['ok'=>true];}
   if($method==='POST'&&$action==='test'){Dropi::request($r,['pageSize'=>1,'startData'=>0,'no_count'=>true,'order_by'=>'id','order_type'=>'asc','keywords'=>'','favorite'=>false]);return ['ok'=>true,'message'=>'Dropi respondió correctamente desde este servidor.'];}
   if($method==='GET'&&$action==='categories')return Dropi::request($r,[],true);
   if($method==='GET'&&$action==='products'){
    $params=Dropi::parameters($_GET);$result=Dropi::catalog($r,$params);$objects=array_slice($result['objects'],0,$params['pageSize']);
    // Bounded, server-side cache for selecting exact products without undocumented Dropi filters.
    $_SESSION['catalog_pages'][$r['id']]??=[];$_SESSION['catalog_pages'][$r['id']][]=['at'=>time(),'objects'=>$objects];$_SESSION['catalog_pages'][$r['id']]=array_slice($_SESSION['catalog_pages'][$r['id']],-3);
    $selected=Database::all('SELECT id,dropi_id FROM selected_products WHERE user_id=? AND integration_id=?',[$owner,$r['id']]);$lookup=[];foreach($selected as $s)$lookup[(string)$s['dropi_id']]=$s['id'];
    return ['products'=>array_map(function($p)use($lookup){$p=Product::map($p);$p['selectedId']=$lookup[$p['id']]??null;return $p;},$objects),'hasNext'=>count($result['objects'])>=$params['pageSize'],'page'=>(int)($_GET['page']??1)];
   }
  }
  // Own products (created from scratch, without Dropi): OwnProducts.
  if($path==='/api/products/own'&&$method==='POST')return OwnProducts::create($owner,self::body());
  if(preg_match('~^/api/products/([^/]+)/own$~',$path,$m)){if($method==='GET')return ['product'=>OwnProducts::form(OwnProducts::owned($owner,$m[1]))];if($method==='PUT')return OwnProducts::update($owner,$m[1],self::body());}
  if($path==='/api/products'){
   if($method==='GET'){$rows=Database::all('SELECT p.*,l.id AS landing_id,COALESCE(l.published_slug,l.slug) AS slug,l.status AS publication_status,l.archived_at AS landing_archived_at,(SELECT count(*) FROM leads x WHERE x.landing_page_id=l.id) AS landing_leads FROM selected_products p LEFT JOIN landing_pages l ON l.selected_product_id=p.id WHERE p.user_id=? AND (l.id IS NULL OR COALESCE(l.store_id,l.user_id)=?) ORDER BY p.created_at DESC',[$owner,$store]);$sub=Store::subdomainOf($store);foreach($rows as &$p){$p['product']=json_decode($p['mapped_data'],true);$p['public_url']=$p['publication_status']==='published'?Store::landingUrl((string)$p['slug'],$sub):null;unset($p['original_data'],$p['mapped_data']);}return ['products'=>$rows];}
   if($method==='POST'){
    Entitlements::require($owner,'catalog');$b=self::body();$integration=self::owned('integrations',(string)($b['integration_id']??''),$owner);$id=(string)($b['dropi_id']??'');if(!preg_match('/^[1-9][0-9]{0,17}$/',$id))throw new HttpError(422,'ID de producto inválido.');
    $raw=null;foreach($_SESSION['catalog_pages'][$integration['id']]??[] as $page)if($page['at']>time()-900)foreach($page['objects'] as $p)if((string)$p['id']===$id)$raw=$p;
    if(!Database::one('SELECT id FROM selected_products WHERE integration_id=? AND dropi_id=? AND user_id=?',[$integration['id'],$id,$owner]))Entitlements::ensureRoom($owner,'products');
    if(!$raw)$raw=Dropi::find($integration,$id);
    if(Product::soldOut(Product::map($raw)))throw new HttpError(409,'Este producto está agotado en Dropi. Elige otro o vuelve cuando tenga stock.');
    $r=Database::one('INSERT INTO selected_products(id,user_id,integration_id,dropi_id,original_data,mapped_data) VALUES(?,?,?,?,?::jsonb,?::jsonb) ON CONFLICT(integration_id,dropi_id) DO UPDATE SET updated_at=selected_products.updated_at RETURNING id',[Support::uuid(),$owner,$integration['id'],$id,Support::json($raw),Support::json(Product::map($raw))]);return ['id'=>$r['id']];
   }
  }
  if(preg_match('~^/api/products/([^/]+)(?:/(landing|refresh))?$~',$path,$m)){
   $p=self::owned('selected_products',$m[1],$owner);$action=$m[2]??'';
   if($method==='DELETE'&&$action===''){if(Database::one('SELECT id FROM landing_pages WHERE selected_product_id=?',[$p['id']]))throw new HttpError(409,'El producto tiene una landing. Conserva su selección para mantener el historial.');Database::query('DELETE FROM selected_products WHERE id=? AND user_id=?',[$p['id'],$owner]);return ['ok'=>true];}
   if($method==='POST'&&$action==='landing'){$r=Database::one('SELECT * FROM landing_pages WHERE selected_product_id=? AND user_id=?',[$p['id'],$owner]);if(!$r){Entitlements::ensureRoom($owner,'landings');$r=Landing::create($p,$owner,$store);}return ['landing'=>Landing::decode($r)];}
   if($method==='POST'&&$action==='refresh'){
    if(OwnProducts::isOwn($p))throw new HttpError(409,'Este producto es propio: edítalo para cambiar sus datos o su stock.');
    $integration=self::owned('integrations',$p['integration_id'],$owner);try{$raw=Dropi::find($integration,(string)$p['dropi_id']);}catch(HttpError $e){if($e->status===422&&str_contains($e->getMessage(),'no devolvió ese ID')){LandingStock::unavailable($p);return ['ok'=>true,'unavailable'=>true,'message'=>'Dropi ya no ofrece este producto. Sus landings muestran «Producto no disponible» y no reciben pedidos hasta que vuelva.'];}throw $e;}
    // Published landings take the new variants, prices and stock too; the store's content stays as it is.
    LandingStock::store($p,$raw,true);return ['ok'=>true,'message'=>'Datos originales actualizados; contenido comercial conservado.'];
   }
  }
  if($path==='/api/template-settings'){
   // Brand template of the current store (Stores); AI preferences and saved layouts stay in template_settings (account).
   if($method==='GET'){$s=Stores::template($store);unset($s['brand']);return ['settings'=>array_replace($s,Landing::visual($s)),'brand'=>StoreBrand::get($store),'landings'=>(int)(Database::one('SELECT count(*) AS n FROM landing_pages WHERE user_id=? AND COALESCE(store_id,user_id)=?',[$owner,$store])['n']??0),'store'=>Stores::row($store)['name']??null];}
   if($method==='PUT'){$b=self::body();$s=Landing::visual($b);$save=$s;if(array_key_exists('brand',$b))$save['brand']=StoreBrand::validate($b['brand'],$owner);Stores::saveTemplate($store,$save);return ['settings'=>$s,'brand'=>$save['brand']??StoreBrand::get($store)];}
  }
  if($path==='/api/template-settings/apply'&&$method==='POST'){Auth::limit('brand-apply:'.$owner,10,600);return StoreBrand::applyAll($owner,$store);
  }
  if($path==='/api/builder-templates'){
   $stored=Database::one('SELECT settings FROM template_settings WHERE user_id=?',[$owner]);$settings=$stored?json_decode($stored['settings'],true):Landing::defaults();$templates=$settings['layouts']??[];
   if($method==='GET')return ['templates'=>$templates];
   if($method==='POST'){$b=self::body();if(count($templates)>=10)throw new HttpError(422,'Máximo 10 plantillas guardadas.');$blocks=Blocks::validate($b['blocks']??[]);foreach($blocks as &$block){$d=&$block['data'];if(isset($d['image'])&&preg_match('~/media/[a-f0-9-]+\.webp~',$d['image']))$d['image']='';if(isset($d['images']))$d['images']=array_values(array_filter($d['images'],fn($url)=>!preg_match('~/media/[a-f0-9-]+\.webp~',$url)));foreach($d['items']??[] as $i=>$item)if(preg_match('~/media/[a-f0-9-]+\.webp~',$item['image']))$d['items'][$i]['image']='';if(isset($d['relatedIds']))$d['relatedIds']=[];if(isset($d['selectedProductIds']))$d['selectedProductIds']=[];}unset($block,$d);$header=LandingHeader::validate($b['header']??[],$blocks);if(preg_match('~/media/[a-f0-9-]+\\.webp~',$header['logo']))$header['logo']='';$templates[]=['id'=>Support::uuid(),'name'=>Support::text($b['name']??null,100),'blocks'=>$blocks,'header'=>$header];}
   elseif($method==='DELETE'){$b=self::body();$templates=array_values(array_filter($templates,fn($template)=>$template['id']!==($b['id']??'')));}
   else throw new HttpError(405,'Método no permitido.');
   $settings['layouts']=$templates;Database::query('INSERT INTO template_settings(user_id,settings) VALUES(?,?::jsonb) ON CONFLICT(user_id) DO UPDATE SET settings=excluded.settings,updated_at=now()',[$owner,Support::json($settings)]);return ['templates'=>$templates];
  }
  if(preg_match('~^/api/landings/([^/]+)/store$~',$path,$m)&&$method==='POST')return Stores::moveLanding($owner,$m[1],self::body());
  if(preg_match('~^/api/landings/([^/]+)(?:/(publish|unpublish|preview-link|images|render|archive|restore))?$~',$path,$m)){
   $r=self::owned('landing_pages',$m[1],$owner);$action=$m[2]??'';
   if($method==='POST'&&$action==='images')return ['image'=>Media::upload($r,$owner)];
   // The editor works on the landing's store (brand, pixels, Wompi): opening it makes that store the current one.
   if($method==='GET'&&$action===''){if(Stores::of($r)!==$store&&Stores::row(Stores::of($r)))$_SESSION['store_id']=Stores::of($r);return ['landing'=>Store::decorate(Landing::decode($r)),'stores'=>Stores::session($owner)];}
   if($method==='PUT'&&$action===''){$b=self::body();$c=Landing::content($b['content']??[]);Blocks::ownedProducts($c['blocks'],$owner);$db=Database::connection();$db->beginTransaction();try{Database::query('SELECT id FROM landing_pages WHERE id=? AND user_id=? FOR UPDATE',[$r['id'],$owner]);Media::validateReferences(Blocks::imageUrls($c),$owner,$r['id']);$slug=Landing::slug($b['slug']??'');Landing::checkSlug($slug,$r['id']);Database::query('UPDATE landing_pages SET slug=?,content=?::jsonb,updated_at=now() WHERE id=? AND user_id=?',[$slug,Support::json($c),$r['id'],$owner]);$db->commit();}catch(\Throwable $e){$db->rollBack();throw $e;}return ['landing'=>Store::decorate(Landing::decode(self::owned('landing_pages',$r['id'],$owner)))];}
   if($method==='POST'&&$action==='render'){$b=self::body();$c=Landing::content($b['content']??[]);Blocks::ownedProducts($c['blocks'],$owner);Media::validateReferences(Blocks::imageUrls($c),$owner,$r['id']);$r['content']=$c;$r['slug']=Landing::slug($b['slug']??$r['slug']);$_GET['expires']=time()+900;$_GET['signature']=hash_hmac('sha256',$r['id'].':'.$_GET['expires'],base64_decode(Support::env('TOKEN_ENCRYPTION_KEY'),true));return ['html'=>Landing::render($r,true)];}
   if($method==='DELETE'&&$action==='')return LandingLifecycle::remove($owner,$r['id']);
   if($method==='POST'&&$action==='archive')return LandingLifecycle::archive($owner,$r['id']);
   if($method==='POST'&&$action==='restore')return LandingLifecycle::restore($owner,$r['id']);
   if($method==='POST'&&$action==='publish'){if(!empty($r['archived_at']))throw new HttpError(409,'Restaura la landing desde «Archivadas» antes de publicarla.');if($r['status']!=='published')Entitlements::ensureRoom($owner,'published_landings');Landing::publish($r);return ['ok'=>true];}
   if($method==='POST'&&$action==='unpublish'){Database::query("UPDATE landing_pages SET status='draft',published_at=null,updated_at=now() WHERE id=? AND user_id=?",[$r['id'],$owner]);return ['ok'=>true];}
   if($method==='POST'&&$action==='preview-link'){
    $expires=time()+900;$payload=$r['id'].':'.$expires;$key=base64_decode(Support::env('TOKEN_ENCRYPTION_KEY'),true);if(!$key)throw new \RuntimeException('Falta clave de cifrado.');$signature=hash_hmac('sha256',$payload,$key);return ['url'=>'/preview/'.$r['id'].'?expires='.$expires.'&signature='.$signature,'expires_at'=>gmdate('c',$expires)];
   }
  }
  if($path==='/api/leads'&&$method==='GET'){
   $page=max(1,min(100000,(int)($_GET['page']??1)));
   // Multi-store: a lead belongs to the store of its landing (every store by default, or «?store=» for one).
   $sf=Stores::filter($owner,$_GET['store']??null);$args=[$owner];if($sf!==null)$args[]=$sf;
   $rows=Database::all('SELECT l.*,COALESCE(lp.store_id,l.user_id) AS store_id,d.attempts,d.last_http_status,d.last_error,d.history,d.next_attempt_at FROM leads l LEFT JOIN landing_pages lp ON lp.id=l.landing_page_id LEFT JOIN webhook_deliveries d ON d.lead_id=l.id WHERE l.user_id=?'.($sf!==null?' AND COALESCE(lp.store_id,l.user_id)=?':'').' ORDER BY l.created_at DESC LIMIT 26 OFFSET '.(($page-1)*25),$args);$next=count($rows)>25;$rows=array_slice($rows,0,25);foreach($rows as &$r){$r['product_data']=json_decode($r['product_data'],true);$r['delivery_address']=$r['delivery_address']?json_decode($r['delivery_address'],true):null;$r['history']=json_decode($r['history']??'[]',true);}return ['leads'=>$rows,'hasNext'=>$next];
  }
  if(preg_match('~^/api/leads/([^/]+)/retry$~',$path,$m)&&$method==='POST'){
   $l=self::owned('leads',$m[1],$owner);if($l['status']!=='failed')throw new HttpError(409,'Solo se reintentan manualmente envíos fallidos.');
   $db=Database::connection();$db->beginTransaction();try{
    $delivery=Database::one("UPDATE webhook_deliveries SET status='pending',attempts=0,next_attempt_at=now(),updated_at=now() WHERE lead_id=? AND status='failed' RETURNING id",[$l['id']]);
    if(!$delivery)throw new HttpError(409,'El estado del envío ya cambió. Actualiza la lista.');
    Database::query("UPDATE leads SET status='pending',updated_at=now() WHERE id=?",[$l['id']]);$db->commit();
   }catch(\Throwable $e){$db->rollBack();throw $e;}return ['ok'=>true];
  }
  throw new HttpError(404,'Ruta no encontrada.');
 }
}
