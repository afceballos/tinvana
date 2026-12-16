// Attribution (2026-12-16): UTM and ad click ids of the landing visit are kept by the browser for 30 days, sent with the
// form, cleaned on the server, saved with the lead and its order (channel + campaign), filterable in «Pedidos» and sent
// to the webhook. Isolated local test database only (tests/run-suites.ps1 -Only attribution).
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8081',fixture=JSON.parse(await readFile('.tools/test-fixture.json','utf8'));let count=0;
const check=(name,value)=>{assert(value,name);count++;console.log('PASS '+name);};
const run=promisify(execFile);const helper=async(...a)=>(await run('.tools/php/php.exe',['backend/tests/orders-helper.php',...a])).stdout;
class Client {
 cookie='';csrf='';
 async request(path,method='GET',body){const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':this.csrf}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {status:response.status,data,text};}
 async login(email){const s=await this.request('/api/auth/session');this.csrf=s.data.csrf;const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});assert.equal(r.status,200);if(r.data.csrf)this.csrf=r.data.csrf;}
}
const owner=new Client(),other=new Client(),visitor=new Client();
await helper('reset-limits');
await owner.login(fixture.email);await other.login(fixture.otherEmail);
check('publish the fixture landing',(await owner.request('/api/landings/'+fixture.landing+'/publish','POST')).status===200);

// Server rules, without network.
const u=JSON.parse(await helper('attribution-unit'));
check('Meta by source (facebook, ig), fbclid or a Facebook referrer',u.fb==='meta'&&u.ig==='meta'&&u.fbclid==='meta'&&u.fbref==='meta');
check('Google by gclid or source (youtube too); TikTok by ttclid',u.gclid==='google'&&u.yt==='google'&&u.tt==='tiktok');
check('another UTM source is «other», an external site «referral»',u.mail==='other'&&u.ref==='referral');
check('unknown keys alone are no attribution',u.none===null);
check('Meta fbc rebuilt from fbclid and the visit time',u.fbc==='fb.1.1765000000000.IwAR12345678');
check('the webhook gets the UTM, click ids and channel, not internal fields',u.hook.utm_campaign==='BF'&&u.hook.gclid&&u.hook.ad_channel==='google'&&!('landed_at' in u.hook)&&!('channel' in u.hook));

// Orders through the real form endpoint.
const html=(await visitor.request('/p/'+fixture.slug)).text;visitor.csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1]||'';
const send=(last,attribution)=>visitor.request('/p/'+fixture.slug+'/lead','POST',{country_code:'CO',department_code:'11',city_code:'11001',address:'Calle 123 # 45-67',address_details:'',postal_code:'110111',phone_country:'CO',first_name:'Ana',last_name:last,email:last.toLowerCase()+'@example.test',phone:'3001234567',idempotency_key:randomUUID(),website:'',quantity:1,payment:'cod',...(attribution!==undefined?{attribution}:{})});
const now=Date.now();
check('order from a Meta ad',(await send('Meta',{utm_source:'facebook',utm_medium:'paid',utm_campaign:'Black Friday',utm_content:'video-1',fbclid:'IwAR0abcDEF123',landed_at:now-3600000,referrer:'l.facebook.com'})).status===202);
check('order with junk attribution is still saved',(await send('Basura',{utm_source:'x'.repeat(400),utm_campaign:{a:1},fbclid:'bad id!',landed_at:now+86400000,referrer:'https://evil.example/path?email=a@b.c'})).status===202);
check('order without attribution',(await send('Directo')).status===202);
check('a list instead of an object is ignored',(await send('Lista',['utm_source','google'])).status===202);
const orders=(await owner.request('/api/orders')).data.orders;const by=n=>orders.find(o=>o.customer.last_name===n);
const meta=by('Meta'),junk=by('Basura'),direct=by('Directo'),list=by('Lista');
check('the Meta order has its channel and campaign',meta.ad_channel==='meta'&&meta.ad_campaign==='Black Friday');
check('and the cleaned visit data',meta.attribution.utm_content==='video-1'&&meta.attribution.fbclid==='IwAR0abcDEF123'&&meta.attribution.referrer==='l.facebook.com'&&meta.attribution.landed_at===now-3600000);
check('junk is trimmed or dropped (no bad click id, future time or full URL)',junk.attribution.utm_source.length===150&&!('utm_campaign' in junk.attribution)&&!('fbclid' in junk.attribution)&&!('landed_at' in junk.attribution)&&!('referrer' in junk.attribution)&&junk.ad_channel==='other');
check('without attribution the order is direct',direct.attribution===null&&direct.ad_channel==='direct'&&direct.ad_campaign===null&&list.ad_channel==='direct');
const detail=(await owner.request('/api/orders/'+meta.id)).data.order;check('the order detail brings the attribution',detail.attribution.utm_campaign==='Black Friday');
const ids=async q=>(await owner.request('/api/orders?'+q)).data.orders.map(o=>o.id);
check('filter by channel Meta',(await ids('channel=meta')).includes(meta.id)&&!(await ids('channel=meta')).includes(direct.id));
check('filter by channel direct',(await ids('channel=direct')).includes(direct.id)&&!(await ids('channel=direct')).includes(meta.id));
check('filter by campaign',(await ids('campaign='+encodeURIComponent('Black Friday'))).join()===meta.id);
check('an unknown channel is refused',(await owner.request('/api/orders?channel=radio')).status===422);
const camps=(await owner.request('/api/orders/campaigns')).data;
check('campaigns list with channel and orders',camps.campaigns.some(c=>c.name==='Black Friday'&&c.channel==='meta'&&c.orders>=1)&&camps.channels.meta==='Meta');
check('another account sees none of them',!(await other.request('/api/orders/campaigns')).data.campaigns.some(c=>c.name==='Black Friday')&&!(await other.request('/api/orders?campaign=Black%20Friday')).data.orders.length);

// The landing keeps the ad visit for later and sends it with the form (lead endpoint mocked in the browser).
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const context=await browser.newContext();await context.route('https://example.test/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'}));
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));let sent=null;
 await page.route('**/lead',r=>{sent=JSON.parse(r.request().postData()||'{}');r.fulfill({status:202,json:{saved:true,message:'Tu consulta fue guardada.'}});});
 await page.goto(base+'/p/'+fixture.slug+'?utm_source=google&utm_campaign=Navidad&gclid=Cj0KCQiAtest1234');
 const kept=await page.evaluate(()=>JSON.parse(localStorage.getItem('tb_attribution')||'null'));
 check('the landing keeps the ad visit in the browser',kept?.utm_campaign==='Navidad'&&kept?.gclid==='Cj0KCQiAtest1234'&&typeof kept?.landed_at==='number');
 await page.goto(base+'/p/'+fixture.slug);
 const buy=page.locator('[data-buy]').first();await buy.click();const m=page.locator('#purchase-dialog');await m.locator('.iti').waitFor();
 await m.locator('[name=first_name]').fill('Ana');await m.locator('[name=last_name]').fill('Volvió');await m.locator('[name=email]').fill('ana@example.test');await m.locator('[name=phone]').fill('3001234567');
 await m.locator('[name=department_code]').selectOption('05');await m.locator('[name=city_code]').selectOption('05001');await m.locator('[name=address]').fill('Calle 10 # 20-30');
 await m.getByRole('button',{name:/Enviar solicitud/}).click();await page.getByRole('dialog',{name:'¡Listo, la recibimos!'}).waitFor();
 check('coming back later without UTM, the form still sends the ad visit',sent?.attribution?.utm_campaign==='Navidad'&&sent?.attribution?.gclid==='Cj0KCQiAtest1234');
 check('no JavaScript errors on the landing',errors.length===0);
 await context.close();
}finally{await browser.close();}
console.log(count+' checks passed');
