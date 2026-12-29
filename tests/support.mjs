import {chromium,request} from '@playwright/test';
import {readFile,mkdir} from 'node:fs/promises';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';import assert from 'node:assert/strict';
// Support mode (SupportAccess): the superadmin enters a customer account, edits it, never reaches its credentials, every
// write is audited, it ends on exit or after 60 minutes, and the notice email switch starts off. Local isolated database only.
const base='http://127.0.0.1:8081',f=JSON.parse(await readFile('.tools/test-fixture.json','utf8')),run=promisify(execFile);let checks=0,browser;
const check=(name,value)=>{assert(value,name);checks++;console.log('PASS '+name);};
const helper=async(...a)=>(await run('.tools/php/php.exe',['backend/tests/orders-helper.php',...a])).stdout;
const consoleCmd=async(...a)=>(await run('.tools/php/php.exe',['backend/bin/console.php',...a])).stdout;
async function session(email){const ctx=await request.newContext({baseURL:base});const s=await(await ctx.get('/api/auth/session')).json();const r=await ctx.post('/api/auth/login',{headers:{'X-CSRF-Token':s.csrf},data:{email,password:f.password}});const csrf=(await(await ctx.get('/api/auth/session')).json()).csrf;return {ctx,status:r.status(),body:await r.json(),H:{'X-CSRF-Token':csrf}};}
const me=async s=>(await(await s.ctx.get('/api/auth/session')).json()).user;
const audit=async s=>(await(await s.ctx.get('/api/admin/users/'+f.owner)).json()).audit;
let admin,owner;
try{
 await helper('reset-limits');await helper('admin-reset');
 owner=await session(f.email);await consoleCmd('superadmin:grant',f.otherEmail);admin=await session(f.otherEmail);const A=admin.H;
 check('a normal account cannot open support mode',(await owner.ctx.post('/api/admin/users/'+f.otherOwner+'/support',{headers:owner.H,data:{reason:'Probar acceso'}})).status()===404);
 check('a reason is required',(await admin.ctx.post('/api/admin/users/'+f.owner+'/support',{headers:A,data:{reason:'no'}})).status()===422);
 check('no support mode into a superadmin account',(await admin.ctx.post('/api/admin/users/'+f.otherOwner+'/support',{headers:A,data:{reason:'Probar acceso'}})).status()===422);
 check('notice email starts off',(await(await admin.ctx.get('/api/admin/support')).json()).notify===false);
 let r=await admin.ctx.post('/api/admin/users/'+f.owner+'/support',{headers:A,data:{reason:'La landing no publica'}});let body=await r.json();
 check('support mode opens for 60 minutes, no email while off',r.status()===200&&body.notified===false&&new Date(body.expires_at).getTime()-Date.now()>59*60000);
 let u=await me(admin);
 check('the panel now works on the customer account',u.id===f.owner&&u.email===f.email&&u.role!=='superadmin'&&u.support?.reason==='La landing no publica'&&u.support.admin_email===f.otherEmail);
 check('customer data visible: products and the landing',(await admin.ctx.get('/api/products')).status()===200&&(await admin.ctx.get('/api/landings/'+f.landing)).status()===200);
 const l=(await(await admin.ctx.get('/api/landings/'+f.landing)).json()).landing;
 r=await admin.ctx.put('/api/landings/'+f.landing,{headers:A,data:{content:{...l.content,title:'Corregido por soporte'},slug:l.slug}});
 check('support can edit (landing saved)',r.status()===200&&(await(await owner.ctx.get('/api/landings/'+f.landing)).json()).landing.content.title==='Corregido por soporte');
 for(const [method,path,name] of [['get','/api/webhook-settings','GHL'],['put','/api/wompi/account','Wompi keys'],['get','/api/wompi/account','Wompi view'],['post','/api/integrations','new Dropi connection'],['get','/api/ai/connections','AI keys'],['get','/api/store/tracking/meta-capi','Conversions API token'],['get','/api/whatsapp/account','WhatsApp'],['put','/api/profile/password','password'],['put','/api/profile','profile'],['post','/api/billing/checkout','plan payment']]){
  r=await admin.ctx[method](path,{headers:A,...(method==='get'?{}:{data:{}})});check('blocked in support mode: '+name,r.status()===403&&(await r.json()).support_blocked===true);}
 check('Dropi catalog still readable (no secrets)',(await admin.ctx.get('/api/integrations')).status()===200);
 check('admin area closed until leaving support mode',(await admin.ctx.get('/api/admin/summary')).status()===404);
 check('the customer session is unchanged',(await me(owner)).id===f.owner&&!(await me(owner)).support);
 r=await admin.ctx.post('/api/support/exit',{headers:A});u=await me(admin);
 check('leaving returns to the superadmin',r.status()===200&&(await r.json()).target===f.owner&&u.id===f.otherOwner&&u.role==='superadmin'&&!u.support);
 let log=await audit(admin);
 check('audit: start with reason, the write with route and fields (no values), and the exit',log.some(a=>a.action==='support_started'&&a.data.reason==='La landing no publica')&&log.some(a=>a.action==='support_write'&&a.data.path==='/api/landings/'+f.landing&&a.data.fields.includes('content')&&!JSON.stringify(a.data).includes('Corregido'))&&log.some(a=>a.action==='support_ended'));
 check('blocked attempts are not recorded as changes',!log.some(a=>a.action==='support_write'&&a.data.path==='/api/wompi/account'));
 // One click turns the notice on (and off again); the start reports whether the email went out.
 r=await admin.ctx.put('/api/admin/support',{headers:A,data:{notify:true}});check('notice switch turns on',(await r.json()).notify===true);
 r=await admin.ctx.post('/api/admin/users/'+f.owner+'/support',{headers:A,data:{reason:'Revisar pedidos'}});body=await r.json();
 check('with the notice on the start says whether the email was sent',r.status()===200&&typeof body.notified==='boolean');
 // 60 minutes: an expired support session falls back to the superadmin.
 check('expiry simulated',Number(await helper('support-expire'))>=1);u=await me(admin);
 check('after 60 minutes the panel is the superadmin again',u.id===f.otherOwner&&!u.support);
 r=await admin.ctx.put('/api/admin/support',{headers:A,data:{notify:false}});check('notice switch turns off',(await r.json()).notify===false);
 log=await(await admin.ctx.get('/api/admin/audit')).json();check('switch changes audited',log.entries.some(a=>a.action==='support_notice_on')&&log.entries.some(a=>a.action==='support_notice_off'));
 await admin.ctx.put('/api/admin/users/'+f.owner,{headers:A,data:{status:'suspended'}});
 check('no support mode into a suspended account',(await admin.ctx.post('/api/admin/users/'+f.owner+'/support',{headers:A,data:{reason:'Revisar pedidos'}})).status()===409);
 await admin.ctx.put('/api/admin/users/'+f.owner,{headers:A,data:{status:'active'}});
 // Browser: enter from the account page, the bar, and leave.
 await mkdir('test-results',{recursive:true});browser=await chromium.launch({channel:'msedge',headless:true});const ctx=await browser.newContext({viewport:{width:1440,height:960}});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/login');await p.getByLabel('Email',{exact:true}).fill(f.otherEmail);await p.getByLabel('Contraseña',{exact:true}).fill(f.password);await p.getByRole('button',{name:/Iniciar sesión/}).click();await p.waitForURL('**/panel/**');
 await p.goto(base+'/panel/admin/cuentas/'+f.owner);const card=p.locator('.support-card');await card.waitFor();await card.scrollIntoViewIfNeeded();
 check('account page offers support mode with the switch off',await card.getByRole('button',{name:'Entrar como soporte'}).isDisabled()&&!(await card.locator('.support-notify input').isChecked()));
 await card.getByLabel('Motivo del soporte').fill('Ayudar con la landing');await card.screenshot({path:'test-results/support-card.png'});
 await card.getByRole('button',{name:'Entrar como soporte'}).click();await p.waitForURL('**/panel/productos');const bar=p.locator('.support-banner');await bar.waitFor();
 check('the bar says whose account and why',(await bar.textContent()).includes(f.email)&&(await bar.textContent()).includes('Ayudar con la landing'));
 await p.waitForTimeout(800);await p.screenshot({path:'test-results/support-banner.png'});
 await bar.getByRole('button',{name:'Salir del modo soporte'}).click();await p.waitForURL('**/panel/admin/cuentas/'+f.owner);await p.locator('.support-card').waitFor();
 check('leaving goes back to the account page',!(await p.locator('.support-banner').count()));check('no runtime errors',errors.length===0);
 console.log(`OK ${checks} checks passed`);
}finally{await admin?.ctx.put('/api/admin/support',{headers:admin.H,data:{notify:false}}).catch(()=>{});await helper('admin-reset').catch(()=>{});await helper('reset-limits').catch(()=>{});await browser?.close();await admin?.ctx.dispose();await owner?.ctx.dispose();}
