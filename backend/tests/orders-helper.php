<?php
declare(strict_types=1);
foreach(json_decode(file_get_contents(dirname(__DIR__,2).'/.tools/test-env.json'),true) as $k=>$v)$_ENV[$k]=(string)$v;
require dirname(__DIR__).'/bootstrap.php';
use App\{Support,Database};
if(!str_ends_with(Support::env('DB_DATABASE'),'_test')||Support::env('DB_HOST')!=='127.0.0.1')throw new RuntimeException('Local test database only.');
$fixture=json_decode(file_get_contents(dirname(__DIR__,2).'/.tools/test-fixture.json'),true);
if(($argv[1]??'')==='reset-limits')Database::query('DELETE FROM rate_limits');
// An order created before order numbers existed (it must get one when read).
if(($argv[1]??'')==='clear-number')Database::query('UPDATE orders SET order_number=NULL WHERE id=? AND user_id=?',[$argv[2]??'',$fixture['owner']]);
// The last stock check of the fixture product is old, so the next buy button asks Dropi again.
if(($argv[1]??'')==='stock-expire')Database::query('UPDATE selected_products SET stock_checked_at=NULL WHERE id=? AND user_id=?',[$fixture['product'],$fixture['owner']]);
if(in_array($argv[1]??'',['reset-orders','reset-editing'],true)){
 if($argv[1]==='reset-editing')Database::query('DELETE FROM product_offers WHERE selected_product_id=? AND user_id=?',[$fixture['product'],$fixture['owner']]);
 Database::query('DELETE FROM orders WHERE user_id=?',[$fixture['owner']]);
 foreach(Database::all('SELECT id FROM leads WHERE user_id=?',[$fixture['owner']]) as $lead)App\Orders::create($fixture['owner'],['lead_id'=>$lead['id']]);
}
if(($argv[1]??'')==='expire')Database::query("UPDATE orders SET quote_expires_at=now()-interval '1 minute' WHERE id=? AND user_id=?",[$argv[2],$fixture['owner']]);
if(in_array($argv[1]??'',['variants','simple'],true)){
 $row=Database::one('SELECT mapped_data FROM selected_products WHERE id=? AND user_id=?',[$fixture['product'],$fixture['owner']]);$p=json_decode($row['mapped_data'],true);
 $p['type']=($argv[1]==='variants')?'VARIABLE':'SIMPLE';$p['variations']=($argv[1]==='variants')?[['id'=>321,'name'=>'Rojo','sku'=>'TEST-RED'],['id'=>322,'name'=>'Azul','sku'=>'TEST-BLUE']]:[];
 Database::query('UPDATE selected_products SET mapped_data=?::jsonb WHERE id=? AND user_id=?',[Support::json($p),$fixture['product'],$fixture['owner']]);
}
if(($argv[1]??'')==='offer-history')echo Support::json(Database::all('SELECT version FROM product_offer_versions WHERE selected_product_id=? AND user_id=? ORDER BY version',[$fixture['product'],$fixture['owner']]));
if(($argv[1]??'')==='checks'){
 $r=Database::one('SELECT count(*) AS n FROM orders WHERE user_id=?',[$fixture['owner']]);
 // Row level security is PostgreSQL-only; on MySQL/MariaDB owner isolation is enforced in PHP only.
 echo Support::json(['orders'=>(int)$r['n'],'rls'=>Database::driver()==='mysql'?null:Database::all("SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('orders','order_events')")]);
}
if(in_array($argv[1]??'',['dropi-supplier','dropi-no-supplier'],true)){
 $row=Database::one('SELECT original_data FROM selected_products WHERE id=? AND user_id=?',[$fixture['product'],$fixture['owner']]);$raw=json_decode($row['original_data'],true);
 if($argv[1]==='dropi-supplier'){$raw['user_id']=55;$raw['user']['id']=55;}else{unset($raw['user_id'],$raw['user']['id']);}Database::query('UPDATE selected_products SET original_data=?::jsonb WHERE id=? AND user_id=?',[Support::json($raw),$fixture['product'],$fixture['owner']]);
}
if(($argv[1]??'')==='dropi-stale')Database::query("UPDATE orders SET integration_status='sending',integration_data=?::jsonb WHERE id=? AND user_id=?",[Support::json(['attempt_id'=>Support::uuid(),'started_at'=>gmdate('c',time()-600)]),$argv[2],$fixture['owner']]);
if(($argv[1]??'')==='shipping-setup'){
 // Product dispatched from Cali (as in the real probe) and Dropi freight enabled on the published fixture landing.
 $row=Database::one('SELECT original_data FROM selected_products WHERE id=? AND user_id=?',[$fixture['product'],$fixture['owner']]);$raw=json_decode($row['original_data'],true);
 $raw['warehouse_product']=[['stock'=>5,'warehouse'=>['id'=>1,'name'=>'Bodega Cali','city'=>['id'=>1221,'department_id'=>12,'name'=>'CALI','cod_dane'=>'76001000']]]];
 Database::query('UPDATE selected_products SET original_data=?::jsonb WHERE id=? AND user_id=?',[Support::json($raw),$fixture['product'],$fixture['owner']]);
 foreach(['content','published_content'] as $col){$l=Database::one("SELECT $col AS c FROM landing_pages WHERE id=? AND user_id=?",[$fixture['landing'],$fixture['owner']]);if(!$l||$l['c']===null)continue;$c=json_decode($l['c'],true);$c['commerce']['dropiShipping']=($argv[2]??'on')==='on';$c['publicPrice']=$c['publicPrice']??25000;Database::query("UPDATE landing_pages SET $col=?::jsonb WHERE id=? AND user_id=?",[Support::json($c),$fixture['landing'],$fixture['owner']]);}
 foreach(glob(dirname(__DIR__).'/storage/cache/shipping/*.json')?:[] as $file)unlink($file);
}
if(($argv[1]??'')==='mail-queue')echo Support::json(Database::all('SELECT kind,status,dedupe_key FROM order_mail WHERE user_id=? ORDER BY created_at,kind',[$fixture['owner']]));
if(($argv[1]??'')==='mail-reset'){Database::query('DELETE FROM order_mail WHERE user_id=?',[$fixture['owner']]);Database::query('UPDATE users SET mail_settings=NULL WHERE id=?',[$fixture['owner']]);}
if(($argv[1]??'')==='dropi-mark-sent')Database::query("UPDATE orders SET integration_status='sent',dropi_order_id=?,dropi_status=NULL,dropi_tracking=NULL,dropi_synced_at=NULL WHERE id=? AND user_id=?",[$argv[3],$argv[2],$fixture['owner']]);
if(($argv[1]??'')==='dropi-sync-due'){Database::query('UPDATE orders SET dropi_synced_at=NULL WHERE user_id=?',[$fixture['owner']]);echo Support::json(App\DropiTracking::syncDue(40));}
if(($argv[1]??'')==='order-created-at')Database::query('UPDATE orders SET created_at=? WHERE id=? AND user_id=?',[Database::timestamp($argv[3]),$argv[2],$fixture['owner']]);
if(($argv[1]??'')==='admin-reset'){
 // Plans, global defaults, audit and the account fields of both fixture users back to a clean state.
 $ids=[$fixture['owner'],$fixture['otherOwner']];
 Database::query("UPDATE users SET role=CASE WHEN role='superadmin' THEN 'admin' ELSE role END,status='active',plan_id=NULL,plan_expires_at=NULL,entitlement_overrides=NULL,admin_note=NULL WHERE id IN (?,?)",$ids);
 Database::query('DELETE FROM admin_audit');Database::query('DELETE FROM plans');Database::query("DELETE FROM app_settings WHERE setting_key='entitlements'");
 Database::query("DELETE FROM integrations WHERE user_id IN (?,?) AND name LIKE 'Admin test%'",$ids);
}

// Wompi phase 2: payment mode and online discount on the fixture landing; a due date in the past; the 48 h expiry run.
if(($argv[1]??'')==='payment-setup'){
 foreach(['content','published_content'] as $col){$l=Database::one("SELECT $col AS c FROM landing_pages WHERE id=? AND user_id=?",[$fixture['landing'],$fixture['owner']]);if(!$l||$l['c']===null)continue;$c=json_decode($l['c'],true);$c['commerce']['paymentMode']=$argv[2]??'cod';$c['commerce']['onlineDiscount']=(int)($argv[3]??0);Database::query("UPDATE landing_pages SET $col=?::jsonb WHERE id=? AND user_id=?",[Support::json($c),$fixture['landing'],$fixture['owner']]);}
 echo 'ok';
}
if(($argv[1]??'')==='payment-due')Database::query("UPDATE orders SET payment_due_at=? WHERE id=? AND user_id=?",[Database::timestamp(gmdate('c',time()-60)),$argv[2],$fixture['owner']]);
if(($argv[1]??'')==='payment-expire')echo Support::json(App\Payments::expire(20));
// Meta Conversions API (tests/meta-capi.mjs): run the cron sender, read the queue, make retries due now.
if(($argv[1]??'')==='meta-work')echo Support::json(App\MetaCapi::work(50));
if(($argv[1]??'')==='meta-events')echo Support::json(array_map(fn($e)=>['status'=>$e['status'],'event_id'=>$e['event_id'],'attempts'=>(int)$e['attempts'],'last_error'=>$e['last_error'],'payload'=>json_decode((string)$e['payload'],true)],Database::all('SELECT * FROM meta_events WHERE user_id=? ORDER BY created_at',[$fixture['owner']])));
if(($argv[1]??'')==='meta-due')Database::query("UPDATE meta_events SET next_attempt_at=now() WHERE user_id=? AND status='pending'",[$fixture['owner']]);
// Plans (tests/plans.mjs): assign a plan by name to the fixture owner, or remove it.
if(($argv[1]??'')==='set-plan'){$p=Database::one('SELECT id FROM plans WHERE name=?',[$argv[2]??'']);Database::query('UPDATE users SET plan_id=?,plan_expires_at=NULL WHERE id=?',[$p['id']??null,$fixture['owner']]);echo $p?'ok':'none';}
if(($argv[1]??'')==='plans')echo Support::json(Database::all('SELECT name,price,currency,period,is_default,active,features,limits FROM plans ORDER BY sort_order,name'));
// The admin suite empties plans; the plans suite runs the seed migration again (it only adds missing plans).
// Multi-store test: a confirmed order not sent to Dropi yet shows in «Pendientes».
if(($argv[1]??'')==='pending-dropi')Database::query("UPDATE orders SET sale_status='confirmed',fulfillment='dropi',integration_status='not_sent' WHERE id=?",[$argv[2]]);
// Attribution test: channel rules, the rebuilt Meta fbc and the webhook fields, without network.
if(($argv[1]??'')==='attribution-unit'){$c=fn(array $a)=>App\Attribution::channel(App\Attribution::clean($a));echo json_encode(['fb'=>$c(['utm_source'=>'facebook']),'ig'=>$c(['utm_source'=>'ig']),'fbclid'=>$c(['fbclid'=>'IwAR12345678']),'gclid'=>$c(['gclid'=>'Cj0KCQ12345678']),'yt'=>$c(['utm_source'=>'youtube']),'tt'=>$c(['ttclid'=>'E.C.P.12345678']),'mail'=>$c(['utm_source'=>'newsletter']),'ref'=>$c(['referrer'=>'blog.example.com']),'fbref'=>$c(['referrer'=>'l.facebook.com']),'none'=>App\Attribution::clean(['foo'=>'bar']),'fbc'=>App\Attribution::fbc(['fbclid'=>'IwAR12345678','landed_at'=>1765000000000]),'hook'=>App\Leads::attributionFields(['attribution'=>json_encode(['utm_campaign'=>'BF','gclid'=>'Cj0KCQ12345678','channel'=>'google','landed_at'=>1])])]);}
if(($argv[1]??'')==='seed-plans'){Database::connection()->exec(file_get_contents(dirname(__DIR__).(Database::driver()==='mysql'?'/mysql/migrations/074_tinbana_plans.sql':'/migrations/048_tinbana_plans.sql')));
 // Stores per plan (multi-store, migration 086 / 050).
 Database::connection()->exec(Database::driver()==='mysql'?file_get_contents(dirname(__DIR__).'/mysql/migrations/086_plan_stores.sql'):"UPDATE plans SET limits=limits||jsonb_build_object('stores',CASE name WHEN 'Escala' THEN 3 WHEN 'Pro' THEN 8 ELSE 1 END) WHERE name IN ('Arranque','Emprende','Escala','Pro')");}
// Billing (tests/billing.mjs): Wompi billing settings, payments and the fixture accounts' plan fields back to clean.
if(($argv[1]??'')==='billing-reset'){Database::query("DELETE FROM app_settings WHERE setting_key='billing_wompi'");Database::query('DELETE FROM billing_payments WHERE user_id IN (?,?)',[$fixture['owner'],$fixture['otherOwner']]);Database::query('UPDATE users SET plan_id=NULL,plan_expires_at=NULL,billing_status=NULL,plan_reminded_at=NULL WHERE id IN (?,?)',[$fixture['owner'],$fixture['otherOwner']]);Database::query("DELETE FROM notifications WHERE user_id=? AND kind='plan'",[$fixture['owner']]);}
if(($argv[1]??'')==='billing-user')echo Support::json(Database::one('SELECT u.plan_id,u.plan_expires_at,u.billing_status,u.plan_reminded_at,p.name AS plan FROM users u LEFT JOIN plans p ON p.id=u.plan_id WHERE u.id=?',[$fixture['owner']]));
// Moves the fixture owner's paid plan end to N days from now (negative: already lapsed).
if(($argv[1]??'')==='billing-expire-in')Database::query('UPDATE users SET plan_expires_at=? WHERE id=?',[Database::timestamp(gmdate('c',time()+(int)($argv[2]??0)*86400+60)),$fixture['owner']]);
if(($argv[1]??'')==='billing-work')echo Support::json(\App\Billing::work(50));
if(($argv[1]??'')==='billing-notes')echo Support::json(Database::all("SELECT title FROM notifications WHERE user_id=? AND kind='plan' ORDER BY created_at",[$fixture['owner']]));
// One-click upsell: the notes Tinbana would send to Dropi for an order (nothing is sent).
if(($argv[1]??'')==='dropi-notes'){$r=Database::one('SELECT * FROM orders WHERE id=? AND user_id=?',[$argv[2]??'',$fixture['owner']]);$r['shipping_price']??='0.00';echo App\DropiOrders::payload($r,App\ProductOffers::forOrder($r))['notes'];}
// Support mode: every local test session in support mode expires now (the 60-minute limit without waiting).
if(($argv[1]??'')==='support-expire'){$n=0;foreach(glob(dirname(__DIR__).'/storage/sessions/sess_*')?:[] as $file){$s=(string)file_get_contents($file);if(!str_contains($s,'"target_id"'))continue;file_put_contents($file,preg_replace('/("expires_at";i:)\d+/','${1}'.(time()-5),$s));$n++;}echo $n;}
