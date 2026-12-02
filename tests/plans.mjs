// Tinbana plans (2026-12-01): Arranque, Emprende, Escala and Pro created by migration (USD, none default), and the new
// switches: offers (quantity offers and kits), coupons, meta_capi and white_label. Isolated local test database only.
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8081',fixture=JSON.parse(await readFile('.tools/test-fixture.json','utf8'));let count=0;
const check=(name,value)=>{assert(value,name);count++;console.log('PASS '+name);};
const run=promisify(execFile);const helper=async(...a)=>(await run('.tools/php/php.exe',['backend/tests/orders-helper.php',...a])).stdout;
class Client {
 cookie='';csrf='';
 async request(path,method='GET',body){const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':this.csrf}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {status:response.status,data,text};}
 async login(email){const s=await this.request('/api/auth/session');this.csrf=s.data.csrf;const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});assert.equal(r.status,200);if(r.data.csrf)this.csrf=r.data.csrf;}
}
const owner=new Client(),visitor=new Client();
await helper('reset-limits');await helper('seed-plans');await owner.login(fixture.email);
const plans=JSON.parse(await helper('plans'));const by=n=>plans.find(p=>p.name===n);const f=n=>JSON.parse(by(n).features),l=n=>JSON.parse(by(n).limits);
check('the four plans exist in order',['Arranque','Emprende','Escala','Pro'].every(n=>by(n))&&plans.findIndex(p=>p.name==='Arranque')<plans.findIndex(p=>p.name==='Pro'));
check('fixed prices in COP (paid with Wompi): free, 159.000, 359.000 and 799.000',by('Arranque').period==='free'&&Number(by('Arranque').price)===0&&Number(by('Emprende').price)===159000&&Number(by('Escala').price)===359000&&Number(by('Pro').price)===799000&&plans.filter(p=>['Arranque','Emprende','Escala','Pro'].includes(p.name)).every(p=>p.currency==='COP'));
check('none is the default plan (no account changes by itself)',plans.filter(p=>['Arranque','Emprende','Escala','Pro'].includes(p.name)).every(p=>Number(p.is_default)===0&&Number(p.active)===1));
check('Arranque: 1 published landing, 1 product, 30 AI conversations; no Wompi, offers, coupons, CAPI or white label',l('Arranque').published_landings===1&&l('Arranque').products===1&&l('Arranque').whatsapp_ai_conversations===30&&!f('Arranque').payments&&!f('Arranque').offers&&!f('Arranque').coupons&&!f('Arranque').meta_capi&&!f('Arranque').white_label&&f('Arranque').whatsapp_ai);
check('Emprende: 5 published landings and every switch on',l('Emprende').published_landings===5&&Object.values(f('Emprende')).every(Boolean));
check('Escala and Pro: unlimited published landings, 3 and 8 Dropi accounts',l('Escala').published_landings===null&&l('Escala').integrations===3&&l('Pro').integrations===8);

// Without a plan: everything as before (the Tinbana footer stays).
let s=(await owner.request('/api/auth/session')).data.user.access;
check('an account without a plan keeps offers, coupons and CAPI',s.features.offers&&s.features.coupons&&s.features.meta_capi&&s.features.white_label===false);
await owner.request('/api/landings/'+fixture.landing+'/publish','POST');
check('and its landing still says «Página creada con Tinbana»',(await visitor.request('/p/'+fixture.slug)).text.includes('Página creada con Tinbana'));

// Arranque.
check('assign Arranque',(await helper('set-plan','Arranque'))==='ok');
s=(await owner.request('/api/auth/session')).data.user.access;
check('Arranque locks offers, coupons, CAPI and Wompi, and says which plan unlocks them',s.plan.name==='Arranque'&&!s.features.offers&&!s.features.coupons&&!s.features.meta_capi&&!s.features.payments&&s.unlock.offers==='Emprende'&&s.unlock.coupons==='Emprende'&&s.unlock.meta_capi==='Emprende');
let r=await owner.request('/api/coupons','POST',{code:'PLAN10',kind:'percent',value:10,product_ids:null,starts_at:null,ends_at:null,max_uses:null,min_purchase:null,once_per_customer:false,active:true});
check('creating a coupon is refused',r.status===403&&/Cupones/.test(r.data.error));
r=await owner.request('/api/products/'+fixture.product+'/offers','PUT',{enabled:true,tiers:[{quantity:2,price:20000}]});check('editing quantity offers is refused',r.status===403);
r=await owner.request('/api/store/tracking/meta-capi','PUT',{token:'EAAB'+'x9Yz'.repeat(20),testCode:''});check('connecting the Conversions API is refused',r.status===403);
r=await owner.request('/api/store/tracking');check('pixels still work in Arranque',r.status===200);
check('the landing keeps the Tinbana footer',(await visitor.request('/p/'+fixture.slug)).text.includes('Página creada con Tinbana'));

// Emprende.
await helper('set-plan','Emprende');s=(await owner.request('/api/auth/session')).data.user.access;
check('Emprende turns everything on',s.plan.name==='Emprende'&&s.features.offers&&s.features.coupons&&s.features.meta_capi&&s.features.white_label&&!s.unlock.offers);
r=await owner.request('/api/coupons','POST',{code:'PLAN10',kind:'percent',value:10,product_ids:null,starts_at:null,ends_at:null,max_uses:null,min_purchase:null,once_per_customer:false,active:true});
check('coupons can be created',r.status===200||r.status===201);
check('the landing no longer shows «Página creada con Tinbana»',!(await visitor.request('/p/'+fixture.slug)).text.includes('Página creada con Tinbana'));
check('and offers the coupon field',(await visitor.request('/p/'+fixture.slug)).text.includes('data-coupon'));
await helper('set-plan','Arranque');check('back on Arranque the coupon field disappears',!(await visitor.request('/p/'+fixture.slug)).text.includes('data-coupon'));
await helper('set-plan','');
console.log(count+' checks passed');
