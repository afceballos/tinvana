// Plan billing with Tinbana's Wompi account (2026-12-02): keys in the superadmin (checked with Wompi, secrets never
// returned), public plans in COP, «Mi plan», Web Checkout with the integrity signature, signed events that extend the
// plan one month (from the current end when renewing early), the check on return, the 5-day reminder and the lapse to the
// free plan. Wompi simulated on 8449 (WOMPI_API_URL). Isolated local test database only.
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8081',fixture=JSON.parse(await readFile('.tools/test-fixture.json','utf8'));let count=0;
const check=(name,value)=>{assert(value,name);count++;console.log('PASS '+name);};
const run=promisify(execFile);const helper=async(...a)=>(await run('.tools/php/php.exe',['backend/tests/orders-helper.php',...a])).stdout;
const consoleCmd=async(...a)=>(await run('.tools/php/php.exe',['backend/bin/console.php',...a])).stdout;
const sha=v=>createHash('sha256').update(v).digest('hex');
const K={public_key:'pub_test_FakePublicKey000000000001',private_key:'prv_test_FakePrivateKey00000000001',events_secret:'test_events_FakeEventsSecret0000001',integrity_secret:'test_integrity_FakeIntegrity00000001'};
const approvedByRef={};
const wompi=createServer({key:await readFile('.tools/test-key.pem'),cert:await readFile('.tools/test-cert.pem')},(req,res)=>{const json=(s,b)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(b));};
 if(req.url===`/v1/merchants/${K.public_key}`)return json(200,{data:{name:'Tinbana SAS (pruebas)',accepted_payment_methods:['CARD','PSE','NEQUI']}});
 if(req.url.startsWith('/v1/merchants/'))return json(404,{error:{type:'NOT_FOUND_ERROR'}});
 if(req.url.startsWith('/v1/transactions')){if(req.headers.authorization!==`Bearer ${K.private_key}`)return json(401,{error:{type:'INVALID_ACCESS_TOKEN'}});const ref=new URL(req.url,'https://x').searchParams.get('reference');return json(200,{data:approvedByRef[ref]?[approvedByRef[ref]]:[]});}
 json(404,{});});
await new Promise(r=>wompi.listen(8449,'127.0.0.1',r));
class Client {
 cookie='';csrf='';
 async request(path,method='GET',body){const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':this.csrf}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {status:response.status,data,text};}
 async login(email){const s=await this.request('/api/auth/session');this.csrf=s.data.csrf;const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});assert.equal(r.status,200);if(r.data.csrf)this.csrf=r.data.csrf;}
}
const tx=(reference,status,amount_in_cents,id='tx-'+Math.random().toString(36).slice(2))=>({id,status,amount_in_cents,reference,currency:'COP',payment_method_type:'PSE'});
const event=(t,secret=K.events_secret)=>{const timestamp=Math.floor(Date.now()/1000);const checksum=sha(t.id+t.status+t.amount_in_cents+timestamp+secret);return fetch(base+'/wompi/billing-events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'transaction.updated',data:{transaction:t},environment:'test',signature:{properties:['transaction.id','transaction.status','transaction.amount_in_cents'],checksum},timestamp})});};
const user=async()=>JSON.parse(await helper('billing-user'));
const days=iso=>(new Date(iso.replace(' ','T')+(/[zZ+]/.test(iso)?'':'Z'))-Date.now())/86400000;
const owner=new Client(),admin=new Client(),visitor=new Client();
try{
 await helper('reset-limits');await helper('billing-reset');await helper('seed-plans');await consoleCmd('superadmin:grant',fixture.otherEmail);
 await owner.login(fixture.email);await admin.login(fixture.otherEmail);
 const plans=(await visitor.request('/api/public/plans')).data.plans;const by=n=>plans.find(p=>p.name===n);
 check('public plans in COP without a session: Emprende 159.000 can be paid, Arranque is free',by('Emprende').price===159000&&by('Emprende').currency==='COP'&&by('Emprende').payable&&!by('Arranque').payable&&by('Pro').price===799000);
 check('the billing settings are superadmin only',(await owner.request('/api/admin/billing')).status===404);
 let r=await admin.request('/api/admin/billing');check('Wompi billing starts disconnected and shows the events URL',r.status===200&&!r.data.wompi.configured&&r.data.wompi.events_url.endsWith('/wompi/billing-events'));
 r=await owner.request('/api/billing');check('«Mi plan» works without Wompi and says online payment is not active',r.status===200&&r.data.billing.online===false&&r.data.plans.length>=4);
 r=await owner.request('/api/billing/checkout','POST',{plan_id:by('Emprende').id});check('checkout refused while Wompi is not configured',r.status===503);
 r=await admin.request('/api/admin/billing','PUT',{public_key:K.public_key});check('the four keys are required',r.status===422);
 r=await admin.request('/api/admin/billing','PUT',{...K,private_key:'prv_prod_FakePrivateKey00000000001'});check('keys of different environments are refused',r.status===422);
 r=await admin.request('/api/admin/billing','PUT',{...K,public_key:'pub_test_UnknownKey0000000000001'});check('a public key Wompi does not know is refused',r.status===422);
 r=await admin.request('/api/admin/billing','PUT',K);
 check('valid keys are checked with Wompi and saved (test mode, merchant name)',r.status===200&&r.data.wompi.configured&&r.data.wompi.environment==='test'&&r.data.wompi.merchant==='Tinbana SAS (pruebas)');
 const view=JSON.stringify((await admin.request('/api/admin/billing')).data);check('the secrets are never returned',!view.includes(K.private_key)&&!view.includes(K.events_secret)&&!view.includes(K.integrity_secret));

 // Checkout.
 r=await owner.request('/api/billing/checkout','POST',{plan_id:by('Arranque').id});check('the free plan cannot be paid',r.status===422);
 r=await owner.request('/api/billing/checkout','POST',{plan_id:by('Emprende').id});const u1=new URL(r.data.url);const ref1=u1.searchParams.get('reference');
 check('checkout opens Wompi with the plan price in COP and the integrity signature',r.status===200&&u1.origin==='https://checkout.wompi.co'&&u1.searchParams.get('currency')==='COP'&&u1.searchParams.get('amount-in-cents')==='15900000'&&/^tbp-[a-f0-9]{16}$/.test(ref1)&&u1.searchParams.get('signature:integrity')===sha(ref1+'15900000'+'COP'+K.integrity_secret)&&u1.searchParams.get('public-key')===K.public_key);

 // Events.
 let w=await event(tx(ref1,'APPROVED',15900000),'test_events_WrongSecret00000000000');check('an event with a wrong checksum is refused',w.status===401);
 w=await event(tx(ref1,'APPROVED',100));check('an approved event with another amount does not activate the plan',w.status===200&&(await user()).plan===null);
 w=await event(tx(ref1,'APPROVED',15900000,'tx-ok-1'));let u=await user();
 check('approved payment: Emprende active for one month',w.status===200&&u.plan==='Emprende'&&u.billing_status==='active'&&days(u.plan_expires_at)>27&&days(u.plan_expires_at)<32);
 const firstEnd=u.plan_expires_at;w=await event(tx(ref1,'APPROVED',15900000,'tx-ok-1'));check('the same event twice changes nothing',(await user()).plan_expires_at===firstEnd);
 let a=(await owner.request('/api/auth/session')).data.user.access;check('its features open right away',a.plan.name==='Emprende'&&a.features.coupons&&a.features.white_label);
 // Renew early: the month is added to the current end.
 r=await owner.request('/api/billing/checkout','POST',{plan_id:by('Emprende').id});const ref2=new URL(r.data.url).searchParams.get('reference');
 await event(tx(ref2,'APPROVED',15900000));u=await user();check('renewing the same plan early adds a month to the end date',days(u.plan_expires_at)>57&&days(u.plan_expires_at)<63);
 // Declined payment.
 r=await owner.request('/api/billing/checkout','POST',{plan_id:by('Escala').id});const ref3=new URL(r.data.url).searchParams.get('reference');
 await event(tx(ref3,'DECLINED',35900000));check('a declined payment does not change the plan',(await user()).plan==='Emprende');
 // Check on return (event late): another plan starts today.
 r=await owner.request('/api/billing/checkout','POST',{plan_id:by('Escala').id});const ref4=new URL(r.data.url).searchParams.get('reference');approvedByRef[ref4]=tx(ref4,'APPROVED',35900000,'tx-ret-1');
 const stranger=new Client();await stranger.login(fixture.otherEmail);
 check('another account cannot check this payment',(await stranger.request('/api/billing/verify?ref='+ref4)).status===404);
 r=await owner.request('/api/billing/verify?ref='+ref4);u=await user();
 check('back from Wompi the payment is checked and Escala starts today for a month',r.status===200&&r.data.status==='approved'&&u.plan==='Escala'&&days(u.plan_expires_at)>27&&days(u.plan_expires_at)<32);
 r=await owner.request('/api/billing');check('«Mi plan» lists the payments with their state',r.data.billing.payments.some(p=>p.status==='approved'&&p.plan==='Escala')&&r.data.billing.payments.some(p=>p.status==='declined')&&r.data.billing.days_left>=28);
 // Reminder and lapse.
 await helper('billing-expire-in','3');let wk=JSON.parse(await helper('billing-work'));
 check('5 days before the end the store gets a reminder, once',wk.reminded===1&&JSON.parse(await helper('billing-work')).reminded===0&&JSON.parse(await helper('billing-notes')).some(n=>/vence en/.test(n.title)));
 await helper('billing-expire-in','-1');wk=JSON.parse(await helper('billing-work'));u=await user();a=(await owner.request('/api/auth/session')).data.user.access;
 check('when it lapses the account moves to Arranque, with a notice',wk.expired===1&&u.plan==='Arranque'&&u.billing_status==='expired'&&!u.plan_expires_at&&a.plan.name==='Arranque'&&!a.features.coupons&&JSON.parse(await helper('billing-notes')).some(n=>/venció/.test(n.title)));
 r=await admin.request('/api/admin/audit');check('payments and the lapse are in the audit log',JSON.stringify(r.data).includes('billing_plan_paid')&&JSON.stringify(r.data).includes('billing_plan_ended'));
 r=await admin.request('/api/admin/billing');check('the superadmin sees this month\'s payments',r.data.wompi.month_payments>=3&&r.data.wompi.month_total>=159000);
 r=await admin.request('/api/admin/billing','PUT',{remove:true});check('disconnect removes the keys',r.status===200&&!r.data.wompi.configured);
 check('without Wompi configured billing events are not accepted',(await event(tx(ref1,'APPROVED',15900000))).status===404);
 console.log(count+' checks passed');
}finally{wompi.close();await helper('billing-reset').catch(()=>{});await consoleCmd('superadmin:revoke',fixture.otherEmail).catch(()=>{});}
