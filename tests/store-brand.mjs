// Store brand (2026-11-30, header color 2026-12-01): «Plantilla de marca» keeps the store logo, brand name and header color
// ('' = the primary color). Landings without their own logo or header color follow the store; «Aplicar a mis landings»
// copies colors, header color and logo to existing landings (draft and published). Isolated local test database only.
import {readFile,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8081',fixture=JSON.parse(await readFile('.tools/test-fixture.json','utf8'));let count=0;
const check=(name,value)=>{assert(value,name);count++;console.log('PASS '+name);};
class Client {
 cookie='';csrf='';
 async request(path,method='GET',body){const form=body instanceof FormData;const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:this.cookie,...(body!==undefined&&!form?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':this.csrf}:{})},...(body!==undefined?{body:form?body:JSON.stringify(body)}:{})});for(const c of response.headers.getSetCookie?.()||[]){const pair=c.split(';')[0];const name=pair.split('=')[0];this.cookie=[...this.cookie.split('; ').filter(x=>x&&!x.startsWith(name+'=')),pair].join('; ');}const text=await response.text();let data=null;try{data=JSON.parse(text);}catch{}return {status:response.status,data,text};}
 async login(email){const s=await this.request('/api/auth/session');this.csrf=s.data.csrf;const r=await this.request('/api/auth/login','POST',{email,password:fixture.password});assert.equal(r.status,200);if(r.data.csrf)this.csrf=r.data.csrf;}
}
const owner=new Client(),other=new Client(),visitor=new Client();await owner.login(fixture.email);await other.login(fixture.otherEmail);

let r=await owner.request('/api/template-settings');
check('brand starts empty, header follows the primary color',r.status===200&&r.data.brand.logo===''&&r.data.brand.headerColor===''&&r.data.landings>=1);
const visual=r.data.settings;
const png=await readFile('.tools/upload-test.png');const form=new FormData();form.append('image',new Blob([png],{type:'image/png'}),'logo.png');
r=await owner.request('/api/media','POST',form);check('logo uploaded to the media library',r.status===200&&/\/media\/[a-f0-9-]{36}\.webp$/.test(r.data.image.url));
const logo=r.data.image.url,logoPath=new URL(logo).pathname;
const put=(client,brand,extra={})=>client.request('/api/template-settings','PUT',{...visual,...extra,brand});
r=await put(owner,{logo,logoAlt:'Casa Prueba',headerColor:'rojo'});check('invalid header color rejected',r.status===422);
r=await put(owner,{logo:'javascript:alert(1)',logoAlt:'',headerColor:'#112233'});check('logo must be an http(s) URL',r.status===422);
r=await put(other,{logo,logoAlt:'Ajena',headerColor:'#112233'});check('another store cannot use this store logo',r.status===422);
r=await put(owner,{logo,logoAlt:'Casa Prueba',headerColor:'#112233'},{primaryColor:'#0b62c4',backgroundColor:'#f1f7ff'});
check('brand saved with colors',r.status===200&&r.data.brand.logo===logo&&r.data.brand.logoAlt==='Casa Prueba'&&r.data.brand.headerColor==='#112233');
r=await owner.request('/api/template-settings');check('brand read back',r.data.brand.logo===logo&&r.data.settings.primaryColor==='#0b62c4'&&!('brand' in r.data.settings));
r=await other.request('/api/template-settings');check('other store keeps its own empty brand',r.data.brand.logo==='');

// Existing published landing without its own logo shows the store logo.
let landing=(await owner.request('/api/landings/'+fixture.landing)).data.landing;
if(landing.content.header.logo!==''){landing.content.header.logo='';await owner.request('/api/landings/'+fixture.landing,'PUT',{slug:landing.slug,content:landing.content});await owner.request('/api/landings/'+fixture.landing+'/publish','POST');}
let html=(await visitor.request('/p/'+fixture.slug)).text;
check('published landing shows the store logo in its menu',html.includes(logoPath));
r=await visitor.request(logoPath);check('store logo is public while a landing is published',r.status===200);

// Apply to existing landings.
r=await owner.request('/api/template-settings/apply','POST');check('apply updates existing landings',r.status===200&&r.data.updated>=1);
landing=(await owner.request('/api/landings/'+fixture.landing)).data.landing;
check('draft takes colors, header color and follows the store logo',landing.content.visual.primaryColor==='#0b62c4'&&landing.content.visual.backgroundColor==='#f1f7ff'&&landing.content.header.backgroundColor===''&&landing.content.header.logo==='');
html=(await visitor.request('/p/'+fixture.slug)).text;check('published version updated too',html.includes('--header-bg:#112233')&&html.includes(logoPath)&&html.includes('alt="Casa Prueba"'));
r=await other.request('/api/landings/'+fixture.landing);check('other store cannot see the landing',r.status===404||r.status===403);

// A landing with its own logo keeps it.
landing.content.header.logo='https://example.com/propio.png';r=await owner.request('/api/landings/'+fixture.landing,'PUT',{slug:landing.slug,content:landing.content});
r=await owner.request('/api/landings/'+fixture.landing+'/render','POST',{slug:landing.slug,content:landing.content});check('own landing logo wins over the store logo',r.data.html.includes('https://example.com/propio.png')&&!r.data.html.includes(logoPath));

// New landing takes the header color and follows the store logo.
await writeFile('.tools/test-session.txt',owner.cookie.split('; ').find(c=>c.startsWith('zenzales_session='))?.split('=')[1]||'');await promisify(execFile)('.tools/php/php.exe',['backend/tests/cache.php']);
const selected=await owner.request('/api/products','POST',{integration_id:fixture.integration,dropi_id:'987654322'});
if(selected.status===200){const created=await owner.request('/api/products/'+selected.data.id+'/landing','POST',{});check('new landing starts with the store header color and logo',created.status===200&&created.data.landing.content.header.backgroundColor===''&&created.data.landing.content.header.logo===''&&created.data.landing.content.visual.primaryColor==='#0b62c4');
 r=await owner.request('/api/landings/'+created.data.landing.id+'/render','POST',{slug:created.data.landing.slug,content:created.data.landing.content});check('new landing preview shows the store logo',r.data.html.includes(logoPath));}
else console.log('SKIP new landing (catalog cache not available: '+selected.status+')');

// The logo is protected from deletion while it is the store logo.
r=await owner.request('/api/media','DELETE',{ids:[logoPath.match(/[a-f0-9-]{36}/)[0]]});check('store logo cannot be deleted while in use',r.status===200&&r.data.blocked.length===1&&r.data.deleted.length===0);

// Removing the store logo brings the Tinbana logo back on landings without their own.
landing.content.header.logo='';await owner.request('/api/landings/'+fixture.landing,'PUT',{slug:landing.slug,content:landing.content});
r=await put(owner,{logo:'',logoAlt:'',headerColor:'#112233'});html=(await owner.request('/api/landings/'+fixture.landing+'/render','POST',{slug:landing.slug,content:landing.content})).data.html;
check('without store logo the Tinbana logo returns',r.status===200&&html.includes('/brand/tinvana-light.svg'));
// Header color follows the primary color by default; a light color gets dark menu text; a landing color wins.
const render=async c=>(await owner.request('/api/landings/'+fixture.landing+'/render','POST',{slug:landing.slug,content:c})).data.html;
r=await put(owner,{logo:'',logoAlt:'',headerColor:''},{primaryColor:'#0b62c4',backgroundColor:'#f1f7ff'});html=await render(landing.content);
check('header takes the template primary color when the store has no header color',r.status===200&&html.includes('--header-bg:#0b62c4')&&!/class="landing-header[^"]*is-light/.test(html));
html=await render({...landing.content,visual:{...landing.content.visual,primaryColor:'#990000'}});check('a landing with another primary color still shows the template color',html.includes('--header-bg:#0b62c4'));
r=await put(owner,{logo:'',logoAlt:'',headerColor:''},{primaryColor:'#ffd400',backgroundColor:'#f1f7ff'});html=await render(landing.content);
check('changing the template primary color updates the landing header, light color gets dark menu text',r.status===200&&html.includes('--header-bg:#ffd400')&&/class="landing-header[^"]*is-light/.test(html));
html=await render({...landing.content,header:{...landing.content.header,backgroundColor:'#330033'}});check('a landing header color wins over the store',html.includes('--header-bg:#330033'));
html=await render({...landing.content,header:{...landing.content.header,backgroundColor:'#06444a'}});check('old default header color now follows the store',html.includes('--header-bg:#ffd400'));
console.log(count+' checks passed');
