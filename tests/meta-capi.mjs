// Meta Conversions API (2026-12-01): token saved encrypted and never returned, test event with the test code, cash on
// delivery Purchase queued when the order is created, Wompi Purchase released when the payment is approved, same
// event_id as the browser pixel, hashed customer data, retries and a token Meta refuses. Meta Graph simulated on 8446,
// Wompi on 8449. Isolated local test database only (tests/run-suites.ps1 -Only meta-capi).
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {randomUUID,createHash} from 'node:crypto';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8081',fixture=JSON.parse(await readFile('.tools/test-fixture.json','utf8'));let count=0;
const check=(name,value)=>{assert(value,name);count++;console.log('PASS '+name);};
const run=promisify(execFile);const helper=async(...a)=>(await run('.tools/php/php.exe',['backend/tests/orders-helper.php',...a])).stdout;
const sha=v=>createHash('sha256').update(v).digest('hex');
const tls={key:await readFile('.tools/test-key.pem'),cert:await readFile('.tools/test-cert.pem')};
// Meta Graph: records every events call; mode 'ok' | 'down' (503) | 'bad-token' (401, code 190).
const calls=[];let mode='ok';
const graph=createServer(tls,(req,res)=>{let raw='';req.on('data',c=>raw+=c);req.on('end',()=>{calls.push({url:req.url,auth:req.headers.authorization,body:JSON.parse(raw||'{}')});const json=(s,b)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(b));};
 if(mode==='down')return json(503,{error:{message:'Service unavailable',code:2}});
 if(mode==='bad-token')return json(401,{error:{message:'Invalid OAuth access token.',code:190}});
 json(200,{events_received:(JSON.parse(raw||'{}').data||[]).length,fbtrace_id:'trace'});});});
await new Promise(r=>graph.listen(8446,'127.0.0.1',r));
const K={public_key:'pub_test_FakePublicKey000000000001',private_key:'prv_test_FakePrivateKey00000000001',events_secret:'test_events_FakeEventsSecret0000001',integrity_secret:'test_integrity_FakeIntegrity00000001'};
const wompi=createServer(tls,(req,res)=>{const json=(s,b)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(b));};
 if(req.url===`/v1/merchants/${K.public_key}`)return json(200,{data:{name:'Comercio simulado',accepted_payment_methods:['CARD','NEQUI']}});
 if(req.url.startsWith('/v1/transactions'))return json(200,{data:[]});json(404,{});});
await new Promise(r=>wompi.listen(8449,'127.0.0.1',r));
class Client {
 cookie='';csrf='';
 async request(path,method='GET',body,extra={}){const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':this.csrf}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {status:response.status,data,text};}
 async login(email){const s=await this.request('/api/auth/session');this.csrf=s.data.csrf;const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});assert.equal(r.status,200);if(r.data.csrf)this.csrf=r.data.csrf;}
}
const owner=new Client(),other=new Client(),visitor=new Client();
try{
 await helper('reset-limits');await owner.login(fixture.email);await other.login(fixture.otherEmail);
 const C='/api/store/tracking/meta-capi',TOKEN='EAAB'+'x9Yz'.repeat(20);
 let r=await owner.request(C);check('starts disconnected',r.status===200&&r.data.capi.configured===false);
 r=await owner.request(C,'PUT',{token:'abc',testCode:''});check('malformed token refused',r.status===422);
 r=await owner.request(C,'PUT',{token:TOKEN,testCode:'nope'});check('test code must start with TEST',r.status===422);
 r=await owner.request(C,'PUT',{token:TOKEN,testCode:'test123'});
 check('token saved without a pixel warns to add it',r.status===200&&r.data.capi.configured&&!r.data.capi.pixel&&/píxel/.test(r.data.message));
 check('the token is never returned',!r.text.includes(TOKEN)&&!(await owner.request(C)).text.includes(TOKEN)&&!(await owner.request('/api/store/tracking')).text.includes(TOKEN));
 r=await owner.request('/api/store/tracking','PUT',{metaPixel:'1234567890123',ga4:'',googleAds:'',googleAdsLabel:'',gtm:'',metaVerify:'',googleVerify:''});
 r=await owner.request(C);check('saving the pixels keeps the token; test code in upper case',r.data.capi.configured&&r.data.capi.pixel&&r.data.capi.testCode==='TEST123');
 check('another store sees nothing',(await other.request(C)).data.capi.configured===false);

 // Test event.
 calls.length=0;r=await owner.request(C+'/test','POST');
 check('test event reaches Meta with the token and the test code',r.status===200&&calls.length===1&&calls[0].url==='/1234567890123/events'&&calls[0].auth==='Bearer '+TOKEN&&calls[0].body.test_event_code==='TEST123'&&calls[0].body.data[0].event_name==='PageView');

 // Cash on delivery: queued when the order is created, sent by the cron with the browser's event_id.
 await owner.request('/api/landings/'+fixture.landing+'/publish','POST');
 const page=(await visitor.request('/p/'+fixture.slug)).text;const token=page.match(/name="csrf" value="([^"]+)"/)[1];visitor.csrf=token;
 const key=randomUUID();const fbp='fb.1.1733000000000.1234567890';const fbc='fb.1.1733000000000.IwAR0abcDEF';visitor.cookie+='; _fbp='+fbp+'; _fbc='+fbc;
 const lead=extra=>({csrf:token,country_code:'CO',department_code:'11',city_code:'11001',address:'Calle 123 # 45-67',address_details:'',postal_code:'110111',phone_country:'CO',first_name:'Ana María',last_name:'Pérez',email:'Ana.Perez@Example.test',phone:'300 123 4567',idempotency_key:randomUUID(),website:'',quantity:1,...extra});
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({idempotency_key:key}),{'User-Agent':'TestBrowser/1.0'});
 check('cash on delivery order saved',r.status===202||r.status===200);const value=r.data.purchase.value;
 let ev=JSON.parse(await helper('meta-events'));check('its Purchase waits in the queue (not sent during the order)',ev.length===1&&ev[0].status==='pending'&&ev[0].event_id===key);
 calls.length=0;let w=JSON.parse(await helper('meta-work'));const sent=calls[0]?.body.data[0];
 check('the cron sends it',w.sent===1&&calls.length===1&&sent.event_name==='Purchase'&&sent.event_id===key&&sent.action_source==='website');
 check('same value, currency and product as the pixel',sent.custom_data.value===value&&sent.custom_data.currency==='COP'&&sent.custom_data.num_items===1&&sent.custom_data.content_ids.length===1);
 check('customer data hashed with SHA-256 (normalized)',sent.user_data.em[0]===sha('ana.perez@example.test')&&sent.user_data.ph[0]===sha('573001234567')&&sent.user_data.fn[0]===sha('anamaría')&&sent.user_data.ln[0]===sha('pérez')&&sent.user_data.country[0]===sha('co'));
 check('IP, browser and Meta cookies included for matching',sent.user_data.fbp===fbp&&sent.user_data.fbc===fbc&&sent.user_data.client_user_agent==='TestBrowser/1.0'&&!!sent.user_data.client_ip_address);
 check('test code goes along while it is set',calls[0].body.test_event_code==='TEST123');
 ev=JSON.parse(await helper('meta-events'));check('after Meta accepts it, the hashed data is erased',ev[0].status==='sent'&&!ev[0].payload.user_data);
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({idempotency_key:key}));check('a repeated submit does not queue it twice',JSON.parse(await helper('meta-events')).length===1);

 // Meta down: retries later; a refused token stops retrying.
 mode='down';await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({email:'reintento@example.test'}));
 w=JSON.parse(await helper('meta-work'));ev=JSON.parse(await helper('meta-events'));
 check('Meta down: it stays queued with the error to retry',w.retry===1&&ev[1].status==='pending'&&ev[1].attempts===1&&/503/.test(ev[1].last_error));
 mode='ok';await helper('meta-due');w=JSON.parse(await helper('meta-work'));check('the retry is sent when Meta is back',w.sent===1&&JSON.parse(await helper('meta-events'))[1].status==='sent');
 mode='bad-token';await visitor.request('/p/'+fixture.slug+'/lead','POST',lead({email:'token@example.test'}));w=JSON.parse(await helper('meta-work'));
 ev=JSON.parse(await helper('meta-events'));check('a token Meta refuses fails without endless retries',w.failed===1&&ev[2].status==='failed'&&/190|OAuth|401/.test(ev[2].last_error));
 r=await owner.request(C);check('the panel shows counts and the last error',r.data.capi.stats.sent===2&&r.data.capi.stats.failed===1&&/OAuth/.test(r.data.capi.stats.lastError||''));
 mode='ok';

 // Wompi: waits until the payment is approved.
 await helper('payment-setup','both','10');await owner.request('/api/wompi/account','PUT',K);const eventsUrl=(await owner.request('/api/wompi/account')).data.account.events_url;
 const page2=(await visitor.request('/p/'+fixture.slug)).text;visitor.csrf=page2.match(/name="csrf" value="([^"]+)"/)[1];
 r=await visitor.request('/p/'+fixture.slug+'/lead','POST',{...lead({email:'wompi@example.test'}),csrf:visitor.csrf,payment:'online'});
 const pay=r.data.payment;check('online order goes to Wompi',r.status===200||r.status===202&&!!pay);
 ev=JSON.parse(await helper('meta-events'));let e=ev.find(x=>x.event_id===pay.reference);
 check('its Purchase waits for the payment, with the payment reference as event_id',e&&e.status==='waiting');
 calls.length=0;await helper('meta-work');check('nothing is sent before the payment',calls.length===0);
 const ref=new URL(pay.checkout_url).searchParams.get('reference');const t={id:'777-9',status:'APPROVED',amount_in_cents:Math.round(pay.amount*100),reference:ref,currency:'COP',payment_method_type:'NEQUI'};
 const ts=Math.floor(Date.now()/1000);const checksum=sha(t.id+t.status+t.amount_in_cents+ts+K.events_secret);
 r=await fetch(eventsUrl.replace(/^https?:\/\/[^/]+/,base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'transaction.updated',data:{transaction:t},environment:'test',signature:{properties:['transaction.id','transaction.status','transaction.amount_in_cents'],checksum},timestamp:ts})});
 check('Wompi approves the payment',r.status===200);
 e=JSON.parse(await helper('meta-events')).find(x=>x.event_id===pay.reference);check('approval releases the Purchase',e.status==='pending'&&!!e.payload.event_time);
 calls.length=0;await helper('meta-work');const paid=calls[0]?.body.data[0];
 check('sent with the paid amount and the same event_id as the browser',paid&&paid.event_id===pay.reference&&paid.custom_data.value===pay.amount);

 // Disconnect.
 r=await owner.request(C,'PUT',{remove:true});check('disconnect removes the token',r.status===200&&r.data.capi.configured===false);
 await visitor.request('/p/'+fixture.slug+'/lead','POST',{...lead({email:'sin@example.test'}),csrf:visitor.csrf,payment:'cod'});
 check('without the Conversions API nothing new is queued',JSON.parse(await helper('meta-events')).every(x=>!x.payload||x.payload.user_data?.em?.[0]!==sha('sin@example.test')));
 console.log(count+' checks passed');
}finally{graph.close();wompi.close();}
