// Landing lifecycle (2026-12-01): a published landing is unpublished first («Borradores»); a draft without orders or
// inquiries can be deleted for good; one with orders is archived («Archivadas») and can be restored. Isolated test DB only.
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8081',fixture=JSON.parse(await readFile('.tools/test-fixture.json','utf8'));let count=0;
const check=(name,value)=>{assert(value,name);count++;console.log('PASS '+name);};
class Client {
 cookie='';csrf='';
 async request(path,method='GET',body,token=this.csrf){const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {status:response.status,data,text};}
 async login(email){const s=await this.request('/api/auth/session');this.csrf=s.data.csrf;const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});assert.equal(r.status,200);if(r.data.csrf)this.csrf=r.data.csrf;}
}
const owner=new Client(),other=new Client(),visitor=new Client();await owner.login(fixture.email);await other.login(fixture.otherEmail);
const product=async id=>(await owner.request('/api/products')).data.products.find(p=>p.id===id);
const L='/api/landings/'+fixture.landing;

// Published landing with an order.
let r=await owner.request(L+'/publish','POST');check('fixture landing published',r.status===200);
const page=(await visitor.request('/p/'+fixture.slug)).text;const token=page.match(/name="csrf" value="([^"]+)"/)[1];
r=await visitor.request('/p/'+fixture.slug+'/lead','POST',{csrf:token,idempotency_key:randomUUID(),first_name:'Ana',last_name:'Ciclo',email:'ciclo@example.test',phone:'3001234567',phone_country:'CO',country_code:'CO',department_code:'11',city_code:'11001',address:'Calle 123 # 45-67',address_details:'',postal_code:'110111',quantity:1,website:''},token);
check('an order arrives on the landing',r.status===202||r.status===200);
let p=await product(fixture.product);check('panel counts its orders or inquiries',Number(p.landing_leads)>=1&&p.publication_status==='published'&&!p.landing_archived_at);

r=await owner.request(L,'DELETE');check('a published landing cannot be deleted (unpublish first)',r.status===409&&/Despublica/.test(r.data.error));
r=await owner.request(L+'/archive','POST');check('a published landing cannot be archived (unpublish first)',r.status===409);
r=await other.request(L,'DELETE');check('another store cannot delete it',r.status===404||r.status===403);
r=await owner.request(L+'/unpublish','POST');p=await product(fixture.product);check('unpublish sends it to drafts',r.status===200&&p.publication_status==='draft');
check('the unpublished page is no longer public',(await visitor.request('/p/'+fixture.slug)).status===404);
r=await owner.request(L,'DELETE');check('a draft with orders cannot be deleted: it asks to archive',r.status===409&&/archívala/.test(r.data.error));
r=await owner.request(L+'/archive','POST');p=await product(fixture.product);check('archive hides it in «Archivadas»',r.status===200&&!!p.landing_archived_at);
r=await owner.request(L+'/publish','POST');check('an archived landing cannot be published before restoring',r.status===409&&/Restaura/.test(r.data.error));
r=await other.request(L+'/restore','POST');check('another store cannot restore it',r.status===404||r.status===403);
r=await owner.request(L+'/restore','POST');p=await product(fixture.product);check('restore brings it back to drafts',r.status===200&&!p.landing_archived_at&&p.publication_status==='draft');
const orders=(await owner.request('/api/orders')).data.orders||[];check('its order history is intact',orders.length>=1);

// A landing created by mistake (no orders): delete for good, then the product can be removed too.
await writeFile('.tools/test-session.txt',owner.cookie.split('; ').find(c=>c.startsWith('zenzales_session='))?.split('=')[1]||'');await promisify(execFile)('.tools/php/php.exe',['backend/tests/cache.php']);
const selected=await owner.request('/api/products','POST',{integration_id:fixture.integration,dropi_id:'987654322'});check('second product selected',selected.status===200);
const created=(await owner.request('/api/products/'+selected.data.id+'/landing','POST',{})).data.landing;
p=await product(selected.data.id);check('new landing starts as a draft without orders',p.landing_id===created.id&&Number(p.landing_leads)===0);
r=await owner.request('/api/products/'+selected.data.id,'DELETE');check('the product cannot be removed while it has a landing',r.status===409);
r=await other.request('/api/landings/'+created.id,'DELETE');check('another store cannot delete the new landing',r.status===404||r.status===403);
r=await owner.request('/api/landings/'+created.id,'DELETE');check('a draft without orders is deleted for good',r.status===200);
check('the deleted landing is gone',(await owner.request('/api/landings/'+created.id)).status===404&&!(await product(selected.data.id)).landing_id);
r=await owner.request('/api/products/'+selected.data.id,'DELETE');check('then the product can be removed',r.status===200);
console.log(count+' checks passed');
