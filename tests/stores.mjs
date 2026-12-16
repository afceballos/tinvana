// Multi-store (2026-12-14): an account has several stores (plan limit «stores»), each with its own name, template,
// pixels and Wompi; landings and their orders belong to one store and can move between them. The panel works on the
// «current» store of the session. Wompi is simulated on 8449. Isolated local test database only
// (tests/run-suites.ps1 -Only stores).
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8081',fixture=JSON.parse(await readFile('.tools/test-fixture.json','utf8'));let count=0;
const check=(name,value)=>{assert(value,name);count++;console.log('PASS '+name);};
const run=promisify(execFile);const helper=async(...a)=>(await run('.tools/php/php.exe',['backend/tests/orders-helper.php',...a])).stdout;
const K={public_key:'pub_test_FakePublicKey000000000001',private_key:'prv_test_FakePrivateKey00000000001',events_secret:'test_events_FakeEventsSecret0000001',integrity_secret:'test_integrity_FakeIntegrity00000001'};
const wompi=createServer({key:await readFile('.tools/test-key.pem'),cert:await readFile('.tools/test-cert.pem')},(req,res)=>{const json=(s,b)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(b));};
 if(req.url===`/v1/merchants/${K.public_key}`)return json(200,{data:{name:'Comercio simulado',accepted_payment_methods:['CARD']}});
 if(req.url.startsWith('/v1/transactions'))return json(req.headers.authorization===`Bearer ${K.private_key}`?200:401,{data:[]});json(404,{});});
await new Promise(r=>wompi.listen(8449,'127.0.0.1',r));
class Client {
 cookie='';csrf='';
 async request(path,method='GET',body){const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':this.csrf}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {status:response.status,data,text};}
 async login(email){const s=await this.request('/api/auth/session');this.csrf=s.data.csrf;const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});assert.equal(r.status,200);if(r.data.csrf)this.csrf=r.data.csrf;return r;}
}
const owner=new Client(),other=new Client(),visitor=new Client();
await helper('reset-limits');await helper('seed-plans');
try{
 const login=await owner.login(fixture.email);await other.login(fixture.otherEmail);
 check('the session brings the stores: only the primary one, current',login.data.user.stores.list.length===1&&login.data.user.stores.current===fixture.owner&&login.data.user.stores.list[0].primary===true);
 let v=(await owner.request('/api/stores')).data;
 check('«Mis tiendas» lists the primary store with its landing',v.stores.length===1&&v.stores[0].id===fixture.owner&&v.stores[0].primary&&v.stores[0].current&&v.stores[0].landings>=1);

 // Plan limit: Emprende has 1 store, Escala 3.
 await helper('set-plan','Emprende');
 let r=await owner.request('/api/stores','POST',{name:'Segunda'});
 check('Emprende (1 store) cannot create a second store',r.status===403&&/límite/i.test(r.data.error));
 await helper('set-plan','Escala');
 r=await owner.request('/api/stores','POST',{name:''});check('a store needs a name',r.status===422);
 r=await owner.request('/api/stores','POST',{name:'Hogar Feliz',extra:1});check('unknown fields are refused',r.status===422);
 r=await owner.request('/api/stores','POST',{name:'Hogar Feliz'});
 const second=r.data.stores?.find(s=>s.name==='Hogar Feliz');
 check('Escala creates a second store and it becomes the current one',r.status===200&&second&&r.data.current===second.id&&r.data.limit===3);
 check('the session follows the new current store',(await owner.request('/api/auth/session')).data.user.stores.current===second.id);
 check('another account cannot select it',(await other.request('/api/stores/'+second.id+'/select','POST')).status===404);
 check('nor edit or delete it',(await other.request('/api/stores/'+second.id,'PUT',{name:'X'})).status===404&&(await other.request('/api/stores/'+second.id,'DELETE')).status===404);
 r=await owner.request('/api/stores/'+second.id,'PUT',{name:'Hogar Feliz CO'});check('rename the store',r.status===200&&r.data.stores.some(s=>s.name==='Hogar Feliz CO'));

 // Template and pixels belong to the current store.
 const t=(await owner.request('/api/template-settings')).data;
 check('the new store starts with no landings and the default template',t.landings===0&&t.store==='Hogar Feliz CO');
 r=await owner.request('/api/template-settings','PUT',{...t.settings,primaryColor:'#1a7f5a',brand:{logo:'',logoAlt:'Hogar Feliz',headerColor:'#1a7f5a'}});check('save the template of the second store',r.status===200);
 r=await owner.request('/api/store/tracking','PUT',{metaPixel:'123456789012345',ga4:'',googleAds:'',googleAdsLabel:'',gtm:'',metaVerify:'',googleVerify:''});check('save the Meta pixel of the second store',r.status===200);
 r=await owner.request('/api/wompi/account','PUT',K);check('connect Wompi in the second store',r.status===200&&r.data.account?.status==='connected');
 await owner.request('/api/stores/'+fixture.owner+'/select','POST');
 check('the primary store keeps its own template',(await owner.request('/api/template-settings')).data.brand.headerColor!=='#1a7f5a');
 check('and has no pixel nor Wompi',(await owner.request('/api/store/tracking')).data.tracking.metaPixel===''&&(await owner.request('/api/wompi/account')).data.account===null);
 v=(await owner.request('/api/stores')).data;check('the list shows Wompi connected only in the second store',v.stores.find(s=>s.id===second.id).wompi===true&&v.stores.find(s=>s.primary).wompi===false);

 // A landing moves to the second store: it takes that store's header color and pixel.
 const products=async()=>(await owner.request('/api/products')).data.products.map(p=>p.id);
 check('«Mis productos» of the primary store has the fixture product',(await products()).includes(fixture.product));
 r=await owner.request('/api/landings/'+fixture.landing+'/store','POST',{store_id:'00000000-0000-4000-8000-000000000000'});check('moving to an unknown store is refused',r.status===404);
 r=await owner.request('/api/landings/'+fixture.landing+'/store','POST',{store_id:second.id});
 check('move the landing to the second store',r.status===200&&r.data.landing.store_id===second.id&&r.data.stores.current===second.id);
 check('the products of each store follow their landings',(await products()).includes(fixture.product));
 await owner.request('/api/stores/'+fixture.owner+'/select','POST');check('the primary store no longer lists that product',!(await products()).includes(fixture.product));
 r=await owner.request('/api/landings/'+fixture.landing);check('opening the landing in the editor switches to its store',r.data.stores.current===second.id);
 r=await owner.request('/api/template-settings/apply','POST');check('«Aplicar a mis landings» reaches only the landings of the current store',r.status===200&&r.data.updated===1);
 await owner.request('/api/landings/'+fixture.landing+'/publish','POST');
 const html=(await visitor.request('/p/'+fixture.slug)).text;
 check('the published landing uses the second store header color',html.toLowerCase().includes('--header-bg:#1a7f5a'));
 check('and its Meta pixel',/id="tb-tracking"[^>]*>[^<]*123456789012345/.test(html));
 visitor.csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1]||'';

 // Orders belong to the store of their landing.
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',{country_code:'CO',department_code:'11',city_code:'11001',address:'Calle 123 # 45-67',address_details:'',postal_code:'110111',phone_country:'CO',first_name:'Ana',last_name:'Tiendas',email:'tiendas@example.test',phone:'3001234567',idempotency_key:randomUUID(),website:'',quantity:1,payment:'cod'});
 check('a buyer orders on the landing',r.status===202);
 const all=(await owner.request('/api/orders')).data.orders;const order=all.find(o=>o.customer.last_name==='Tiendas');
 check('the order belongs to the second store',order&&order.store_id===second.id);
 check('the store filter shows it in its store',(await owner.request('/api/orders?store='+second.id)).data.orders.some(o=>o.id===order.id));
 check('and not in the primary one',!(await owner.request('/api/orders?store='+fixture.owner)).data.orders.some(o=>o.id===order.id));
 check('another account cannot filter by it',(await other.request('/api/orders?store='+second.id)).status===404);

 // Leads and «Pendientes» follow the store of the landing too.
 const leads=async s=>(await owner.request('/api/leads'+(s?'?store='+s:''))).data.leads;
 const lead=(await leads()).find(l=>l.last_name==='Tiendas');
 check('the lead is listed with its store',lead&&lead.store_id===second.id);
 check('the leads store filter shows it in its store',(await leads(second.id)).some(l=>l.id===lead.id));
 check('and not in the primary one',!(await leads(fixture.owner)).some(l=>l.id===lead.id));
 check('another account cannot filter leads by it',(await other.request('/api/leads?store='+second.id)).status===404);
 check('a bad store filter is refused',(await owner.request('/api/leads?store=nada')).status===404);
 await helper('pending-dropi',order.id);
 const pend=async s=>(await owner.request('/api/pending'+(s?'?store='+s:''))).data;
 const has=v=>v.sections.find(x=>x.key==='dropi').items.some(i=>i.key==='dropi:'+order.id);
 check('«Pendientes» of every store has the order',has(await pend()));
 check('«Pendientes» of its store has it',has(await pend(second.id)));
 const primaryPending=await pend(fixture.owner);
 check('«Pendientes» of the primary store does not, and says which store it shows',!has(primaryPending)&&primaryPending.store===fixture.owner);
 check('the WhatsApp chats section is marked as shared by the whole account',primaryPending.sections.every(x=>x.key!=='chats'||x.shared===true));
 check('another account cannot filter pendings by it',(await other.request('/api/pending?store='+second.id)).status===404);

 // Deleting.
 r=await owner.request('/api/stores/'+fixture.owner,'DELETE');check('the primary store cannot be deleted',r.status===409);
 r=await owner.request('/api/stores/'+second.id,'DELETE');check('a store with landings cannot be deleted',r.status===409&&/landing/.test(r.data.error));
 await owner.request('/api/landings/'+fixture.landing+'/store','POST',{store_id:fixture.owner});
 r=await owner.request('/api/stores/'+second.id,'DELETE');
 check('without landings it is deleted and the primary store becomes current',r.status===200&&r.data.stores.length===1&&r.data.current===fixture.owner&&r.data.session.current===fixture.owner);
 check('its orders stay, now in the primary store',(await owner.request('/api/orders/'+order.id)).data.order.store_id===fixture.owner);
 check('its Wompi account was disconnected (the primary store still has none)',(await owner.request('/api/wompi/account')).data.account===null);
 check('back in the primary store, the landing no longer carries the second store pixel',!(await visitor.request('/p/'+fixture.slug)).text.includes('123456789012345'));
}finally{
 // Leave the fixture as it was: landing in the primary store, no extra stores, no plan.
 try{const v=(await owner.request('/api/stores')).data;await owner.request('/api/landings/'+fixture.landing+'/store','POST',{store_id:fixture.owner});for(const s of v?.stores||[])if(!s.primary)await owner.request('/api/stores/'+s.id,'DELETE');}catch{}
 await helper('set-plan','');wompi.close();
}
console.log(count+' checks passed');
