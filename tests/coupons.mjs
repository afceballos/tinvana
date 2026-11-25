// Coupons (2026-11-25): created in «Cupones», shown as a field on the landing form, previewed with «Aplicar» and applied
// on the server to the landing order (after the pack price, before the Wompi online discount), with dates, products,
// maximum uses (a cancelled order frees its use), minimum purchase and one use per customer. Wompi is simulated on 8449.
// Runs only against the isolated local test database (tests/run-suites.ps1 -Only coupons).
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
 async request(path,method='GET',body,token=this.csrf){const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {response,data,text};}
 async init(){const r=await this.request('/api/auth/session');this.csrf=r.data.csrf;return r;}
 async login(email){await this.init();const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});if(r.data.csrf)this.csrf=r.data.csrf;assert.equal(r.response.status,200);return r;}
}
const owner=new Client(),visitor=new Client(),other=new Client();await owner.login(fixture.email);
const page=async()=>{const r=await visitor.request('/p/'+fixture.slug);visitor.csrf=r.text.match(/name="csrf" value="([^"]+)"/)?.[1]||visitor.csrf;return r.text;};
const lead=(extra={})=>({country_code:'CO',department_code:'11',city_code:'11001',address:'Calle 123 # 45-67',address_details:'',postal_code:'110111',phone_country:'CO',first_name:'Ana',last_name:'Cupón',email:'cupon@example.test',phone:'3001234567',idempotency_key:randomUUID(),website:'',quantity:1,...extra});
const order=async number=>{const o=(await owner.request('/api/orders')).data.orders.find(x=>x.order_number===number);return (await owner.request('/api/orders/'+o.id)).data.order;};
const landing=async(commerce)=>{const l=(await owner.request('/api/landings/'+fixture.landing)).data.landing;await owner.request('/api/landings/'+fixture.landing,'PUT',{content:{...l.content,commerce:{...l.content.commerce,...commerce}},slug:l.slug});await owner.request('/api/landings/'+fixture.landing+'/publish','POST',{});return l;};
const offers=async(active,tiers)=>{const v=(await owner.request('/api/products/'+fixture.product+'/offers')).data;return owner.request('/api/products/'+fixture.product+'/offers','PUT',{version:v.version,settings:{active,tiers,starts_at:null,ends_at:null}});};
const coupon=(extra={})=>({code:'NAVIDAD10',active:true,kind:'percent',value:10,product_ids:null,starts_at:null,ends_at:null,max_uses:null,min_purchase:null,once_per_customer:false,...extra});
const create=b=>owner.request('/api/coupons','POST',coupon(b));
const send=extra=>visitor.request('/p/'+fixture.slug+'/lead','POST',lead(extra));
const preview=code=>visitor.request('/p/'+fixture.slug+'/coupon','POST',{code});
const ids=[];
try{
 await helper('reset-limits');await helper('payment-setup','cod','0');
 const l=await landing({quantityEnabled:true,maxQuantity:5,quantityOffers:false});const price=Number(l.content.publicPrice);
 check('landing has a price for the test',price>1000);
 // Panel: validation and isolation.
 check('code with spaces refused',(await create({code:'NO VALE'})).response.status===422);
 check('percent above 90 refused',(await create({value:95})).response.status===422);
 check('fixed below $100 refused',(await create({kind:'fixed',value:50})).response.status===422);
 check('foreign product refused',(await create({product_ids:[randomUUID()]})).response.status===422);
 check('end before start refused',(await create({starts_at:'2030-01-02T00:00:00Z',ends_at:'2030-01-01T00:00:00Z'})).response.status===422);
 let html=await page();check('no coupon field without coupons',!html.includes('data-coupon'));
 let r=await create({code:'navidad10'});ids.push(r.data?.coupon?.id);
 check('coupon created, code stored in uppercase',r.response.status===200&&r.data.coupon.code==='NAVIDAD10'&&r.data.coupon.label==='10 % de descuento'&&r.data.coupon.uses===0);
 check('duplicate code refused',(await create()).response.status===409);
 await other.login(fixture.otherEmail);check('another store cannot see the coupon',(await other.request('/api/coupons')).data.coupons.length===0);
 check('another store cannot edit it',(await other.request('/api/coupons/'+ids[0],'PUT',coupon({value:50}))).response.status===404);
 check('panel lists products for the selector',(await owner.request('/api/coupons')).data.products.some(p=>p.id===fixture.product));
 // Landing: field, preview and order.
 html=await page();check('coupon field on the landing form',html.includes('data-coupon')&&html.includes('¿Tienes un cupón de descuento?')&&html.includes('name="coupon"'));
 r=await preview('navidad10');check('«Aplicar» accepts the code in lowercase',r.response.status===200&&r.data.coupon.code==='NAVIDAD10'&&r.data.coupon.kind==='percent'&&r.data.coupon.value===10);
 r=await preview('NOEXISTE');check('unknown code explained',r.response.status===422&&/no existe/.test(r.data.error));
 check('preview needs CSRF',(await visitor.request('/p/'+fixture.slug+'/coupon','POST',{code:'NAVIDAD10'},'bad')).response.status===419);
 r=await send({coupon:'navidad10'});let o=await order(r.data.order_number);
 check('order takes 10 % off the unit price',r.response.status===202&&Number(o.unit_price)===Math.round(price*0.9*100)/100&&o.product_data.coupon?.code==='NAVIDAD10'&&o.product_data.coupon.discount===Math.round(price*0.1));
 check('Purchase value is the discounted goods',r.data.purchase?.value===Math.round(price*0.9*100)/100);
 r=await send({coupon:'NOEXISTE'});check('unknown code at submit refused, no order',r.response.status===422&&!r.data.order_number);
 check('use counted in the panel',(await owner.request('/api/coupons')).data.coupons[0].uses===1);
 // Fixed value, minimum purchase and quantity.
 r=await create({code:'BIENVENIDA',kind:'fixed',value:10000,min_purchase:price*2,product_ids:[fixture.product]});ids.push(r.data.coupon.id);
 check('fixed coupon for one product created',r.response.status===200&&r.data.coupon.product_ids[0]===fixture.product);
 r=await send({coupon:'BIENVENIDA'});check('below the minimum purchase refused',r.response.status===422&&/compras desde/.test(r.data.error));
 r=await send({coupon:'BIENVENIDA',quantity:2});const fixedNumber=r.data.order_number;o=await order(fixedNumber);
 check('fixed $10.000 spread over 2 units',Number(o.unit_price)===Math.round((price*2-10000)/2*100)/100&&o.quantity===2);
 // One use per customer (by phone) and maximum uses; a cancelled order frees its use.
 r=await create({code:'UNAVEZ',once_per_customer:true,max_uses:2});ids.push(r.data.coupon.id);
 r=await send({coupon:'UNAVEZ'});const first=await order(r.data.order_number);check('first use accepted',r.response.status===202);
 r=await send({coupon:'UNAVEZ'});check('same phone cannot use it twice',r.response.status===422&&/Ya usaste/.test(r.data.error));
 r=await send({coupon:'UNAVEZ',phone:'3109876543'});check('another customer can',r.response.status===202);
 r=await send({coupon:'UNAVEZ',phone:'3151112233'});check('maximum uses reached',r.response.status===422&&/límite de usos/.test(r.data.error));
 check('the same request sent twice counts once',(await (async()=>{const k=randomUUID();await owner.request('/api/coupons/'+ids[0],'PUT',coupon({max_uses:2}));const a=await send({coupon:'NAVIDAD10',idempotency_key:k,phone:'3200000001'});const b=await send({coupon:'NAVIDAD10',idempotency_key:k,phone:'3200000001'});return a.data.order_number===b.data.order_number&&(await owner.request('/api/coupons')).data.coupons.find(c=>c.code==='NAVIDAD10').uses===2;})()));
 await owner.request('/api/orders/'+first.id+'/cancel','POST',{version:first.version,reason:'Prueba de cupón'});
 r=await send({coupon:'UNAVEZ'});check('a cancelled order frees the use (and the customer can use it again)',r.response.status===202);
 // Stacking: pack price, then coupon, then the online payment discount.
 await offers(true,[{min_quantity:1,unit_price:'120000.00'},{min_quantity:2,unit_price:'100000.00'}]);await landing({quantityOffers:true,offerHighlight:null});
 await owner.request('/api/wompi/account','PUT',K);await helper('payment-setup','both','10');await owner.request('/api/coupons/'+ids[0],'PUT',coupon({max_uses:null}));
 r=await send({coupon:'NAVIDAD10',quantity:2,payment:'online',phone:'3200000002'});
 check('online: pack 200.000 − 10 % coupon − 10 % online = 162.000',r.data.payment?.amount===162000);
 // Dates and pause.
 await owner.request('/api/coupons/'+ids[0],'PUT',coupon({starts_at:'2099-01-01T00:00:00Z'}));
 r=await preview('NAVIDAD10');check('future coupon not active yet',r.response.status===422&&/todavía no/.test(r.data.error));
 await owner.request('/api/coupons/'+ids[0],'PUT',coupon({ends_at:'2020-01-01T00:00:00Z'}));
 r=await preview('NAVIDAD10');check('expired coupon refused',r.response.status===422&&/venció/.test(r.data.error));
 for(const id of ids)await owner.request('/api/coupons/'+id,'PUT',{...coupon(),...(await owner.request('/api/coupons')).data.coupons.find(c=>c.id===id),active:false});
 html=await page();r=await send({coupon:'BIENVENIDA',quantity:2,payment:'cod'});
 check('paused coupons: no field and refused',!html.includes('data-coupon')&&r.response.status===422);
 r=await owner.request('/api/coupons/'+ids[1],'DELETE');check('coupon deleted, orders keep their discount',r.response.status===200&&(await owner.request('/api/coupons')).data.coupons.length===ids.length-1&&Number((await order(fixedNumber)).unit_price)===Math.round((price*2-10000)/2*100)/100);
 console.log(`OK ${count} checks passed`);
}finally{
 for(const id of ids)await owner.request('/api/coupons/'+id,'DELETE').catch(()=>{});
 await owner.request('/api/wompi/account','DELETE',{});await helper('payment-setup','cod','0');await offers(false,[{min_quantity:1,unit_price:'120000.00'}]).catch(()=>{});await landing({quantityOffers:false,offerHighlight:null}).catch(()=>{});wompi.close();
}
