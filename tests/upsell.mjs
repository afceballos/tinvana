// One-click upsell (Upsells): extra units of the same product at a special price, offered when the buyer taps send.
// API: settings validation, the offer on the landing, the order with and without it (quantity, average unit price,
// Purchase value, Dropi notes), online payment, offer turned off and plan without «offers». Browser (headless Edge):
// the offer window, accept, decline and countdown, against the real lead endpoint of the isolated local database.
// Wompi is simulated on 8449; nothing leaves the machine. Run: tests/run-suites.ps1 -Only upsell
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:https';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {chromium} from '@playwright/test';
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
const owner=new Client(),visitor=new Client();await owner.login(fixture.email);
const page=async()=>{const r=await visitor.request('/p/'+fixture.slug);visitor.csrf=r.text.match(/name="csrf" value="([^"]+)"/)?.[1]||visitor.csrf;return r.text;};
const lead=(extra={})=>({country_code:'CO',department_code:'11',city_code:'11001',address:'Calle 123 # 45-67',address_details:'',postal_code:'110111',phone_country:'CO',first_name:'Ana',last_name:'Upsell',email:'upsell@example.test',phone:'3001234567',idempotency_key:randomUUID(),website:'',quantity:1,...extra});
const order=async number=>{const o=(await owner.request('/api/orders')).data.orders.find(x=>x.order_number===number);return (await owner.request('/api/orders/'+o.id)).data.order;};
const current=async()=>(await owner.request('/api/landings/'+fixture.landing)).data.landing;
const landing=async(commerce,patch={})=>{const l=await current();const r=await owner.request('/api/landings/'+fixture.landing,'PUT',{content:{...l.content,...patch,commerce:{...l.content.commerce,...commerce}},slug:l.slug});if(r.response.status!==200)return r;await owner.request('/api/landings/'+fixture.landing+'/publish','POST',{});return r;};
const U={enabled:true,units:1,price:29900,title:'¡Espera! Lleva otra',text:'Solo ahora, en el mismo envío.',accept:'Sí, agregarla',decline:'No, gracias',image:'',seconds:0};
const original=(await current()).content;
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 await helper('reset-limits');await helper('set-plan','');
 await landing({quantityEnabled:true,maxQuantity:5,quantityOffers:false,paymentMode:'cod',onlineDiscount:0,dropiShipping:false},{publicPrice:59900});
 check('enabled without a price refused',(await landing({upsell:{...U,price:null}})).response.status===422);
 check('more than 10 units refused',(await landing({upsell:{...U,units:11}})).response.status===422);
 check('countdown under 10 seconds refused',(await landing({upsell:{...U,seconds:5}})).response.status===422);
 check('title over 80 characters refused',(await landing({upsell:{...U,title:'x'.repeat(81)}})).response.status===422);
 await landing({upsell:{...U,enabled:false}});let html=await page();
 check('turned off: no offer on the landing',!html.includes('data-upsell'));
 let r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({upsell:true}));
 check('turned off: a forged yes is refused and nothing is saved',r.response.status===409&&r.data.upsell_unavailable===true);
 await landing({upsell:U});html=await page();
 check('offer on the landing with units and price',/data-upsell="[^"]*&quot;price&quot;:29900/.test(html)&&html.includes('¡Espera! Lleva otra'));
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead());let o=await order(r.data.order_number);
 check('declined: the order stays as it was',o.quantity===1&&Number(o.unit_price)===59900&&!o.product_data.upsell);
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({upsell:true}));o=await order(r.data.order_number);
 check('accepted: one more unit in the same order',r.response.status===202&&o.quantity===2&&Number(o.unit_price)===44900);
 check('accepted: the order records the upsell',o.product_data.upsell?.units===1&&o.product_data.upsell.price===29900&&o.product_data.upsell.quantity_before===1&&o.product_data.upsell.unit_before===59900);
 check('accepted: Purchase value includes the upsell',r.data.purchase?.value===89800&&r.data.purchase.quantity===2);
 check('Dropi notes say what was added',(await helper('dropi-notes',o.id)).includes('Incluye upsell: +1 unidad por $29.900'));
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({quantity:2,upsell:true}));o=await order(r.data.order_number);
 check('2 units + upsell of 1 = 3 units, average price',o.quantity===3&&Math.abs(Number(o.unit_price)*3-(59900*2+29900))<1);
 await landing({upsell:{...U,units:2,price:49900}});
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({upsell:true,payment:'online'}));o=await order(r.data.order_number);
 check('upsell of 2 units',o.quantity===3&&o.product_data.upsell.units===2);
 // Online payment: the Wompi discount applies to the whole order, upsell included.
 await owner.request('/api/wompi/account','PUT',K);await helper('payment-setup','both','10');
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({upsell:true,payment:'online'}));
 check('online: goods + upsell, then 10 % discount',r.data.payment?.amount===Math.round((59900+49900)*0.9));
 await owner.request('/api/wompi/account','DELETE',{});await helper('payment-setup','cod','0');
 // The same request id sent again returns the same order (no second upsell).
 const again=lead({upsell:true});const a=await visitor.request('/p/'+fixture.slug+'/lead','POST',again);const b=await visitor.request('/p/'+fixture.slug+'/lead','POST',again);
 check('repeated send keeps one order',a.data.order_number===b.data.order_number&&(await order(a.data.order_number)).quantity===3);
 // Plan without «offers»: not shown and not applied.
 await helper('set-plan','Arranque');html=await page();r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({upsell:true}));
 check('plan without offers: hidden and refused',!html.includes('data-upsell')&&r.response.status===409);
 await helper('set-plan','');
 // Browser: the offer window over the purchase form.
 await landing({upsell:U});await mkdir('test-results',{recursive:true});
 const shop=async(options={viewport:{width:1280,height:860}})=>{const context=await browser.newContext(options);await context.route('https://example.test/**',x=>x.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'}));const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/p/'+fixture.slug);await p.locator('[data-buy]').first().click();const m=p.locator('#purchase-dialog');await m.locator('.iti').waitFor();
  await m.locator('[name=first_name]').fill('Ana');await m.locator('[name=last_name]').fill('Navegador');await m.locator('[name=email]').fill('upsell@example.test');await m.locator('[name=phone]').fill('3001234567');
  await m.locator('[name=department_code]').selectOption('05');await m.locator('[name=city_code]').selectOption('05001');await m.locator('[name=address]').fill('Calle 10 # 20-30');
  const saved=p.waitForResponse(x=>x.url().endsWith('/lead')&&x.request().method()==='POST',{timeout:30000});await m.getByRole('button',{name:/Enviar solicitud/}).click();return {p,context,errors,saved};};
 let {p,context,errors,saved}=await shop();const offer=p.getByRole('dialog',{name:'¡Espera! Lleva otra'});await offer.waitFor();
 check('offer window opens before saving',await offer.evaluate(d=>d.open&&d.matches(':modal'))&&await p.evaluate(()=>document.activeElement?.hasAttribute('data-up-yes')));
 check('offer shows price, regular price and savings',(await offer.textContent()).includes('+1 unidad')&&(await offer.locator('.up-price').textContent()).includes('29.900')&&(await offer.locator('.up-price').textContent()).includes('Ahorras'));
 await p.waitForTimeout(400);await p.screenshot({path:'test-results/upsell-offer-desktop.png'});
 await offer.getByRole('button',{name:'Sí, agregarla'}).click();let res=await(await saved).json();
 await p.getByRole('dialog',{name:'¡Listo, la recibimos!'}).waitFor();o=await order(res.order_number);
 check('browser: accepted adds the unit',o.quantity===2&&o.product_data.upsell?.units===1);check('no runtime errors (accept)',errors.length===0);await context.close();
 ({p,context,errors,saved}=await shop({viewport:{width:390,height:844},isMobile:true,hasTouch:true}));const mobile=p.getByRole('dialog',{name:'¡Espera! Lleva otra'});await mobile.waitFor();await p.waitForTimeout(400);
 check('offer fits on mobile',await mobile.evaluate(d=>{const x=d.getBoundingClientRect();return x.left>=0&&x.right<=innerWidth&&x.top>=0&&x.bottom<=innerHeight;}));await p.screenshot({path:'test-results/upsell-offer-mobile.png'});
 await mobile.getByRole('button',{name:'No, gracias'}).click();res=await(await saved).json();await p.getByRole('dialog',{name:'¡Listo, la recibimos!'}).waitFor();o=await order(res.order_number);
 check('browser: declined keeps one unit',o.quantity===1&&!o.product_data.upsell);check('no runtime errors (decline)',errors.length===0);await context.close();
 await landing({upsell:{...U,seconds:10}});({p,context,errors,saved}=await shop());const timed=p.getByRole('dialog',{name:'¡Espera! Lleva otra'});await timed.waitFor();
 check('countdown shown',(await timed.locator('.up-timer').textContent()).includes('10'));res=await(await saved).json();o=await order(res.order_number);
 check('countdown over: the order goes on without the offer',o.quantity===1&&!o.product_data.upsell);await context.close();
 console.log(`OK ${count} checks passed`);
}finally{
 await browser.close();await helper('set-plan','').catch(()=>{});await owner.request('/api/wompi/account','DELETE',{}).catch(()=>{});await helper('payment-setup','cod','0').catch(()=>{});
 const l=await current();await owner.request('/api/landings/'+fixture.landing,'PUT',{content:{...original,commerce:{...original.commerce,upsell:{...U,enabled:false}}},slug:l.slug}).catch(()=>{});await owner.request('/api/landings/'+fixture.landing+'/publish','POST',{}).catch(()=>{});wompi.close();
}
