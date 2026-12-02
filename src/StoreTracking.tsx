import {useEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {api} from './api';
import {Icon} from './ui';
import {useFeedbackState} from './Notifications';
import {useAllowed,PlanLock} from './access';
import './store-tracking.css';

// Store-wide pixels (Meta, Google Analytics 4, Google Ads, Tag Manager), domain verification and the Meta Conversions
// API. Saved apart from the landing draft because they apply to every published landing of the store. The landing
// editor shows a summary; everything is edited in a dialog with a Meta tab and a Google tab (2026-12-01).
type Tracking={metaPixel:string;ga4:string;googleAds:string;googleAdsLabel:string;gtm:string;metaVerify:string;googleVerify:string};
type Key=keyof Tracking;
type Capi={configured:boolean;pixel:boolean;testCode:string;stats:{sent:number;pending:number;waiting:number;failed:number;lastSentAt:string|null;lastError:string|null}};
type Platform='meta'|'google';
const empty:Tracking={metaPixel:'',ga4:'',googleAds:'',googleAdsLabel:'',gtm:'',metaVerify:'',googleVerify:''};
const keys=Object.keys(empty) as Key[];

/** Same formats the server checks (StoreTracking::RULES); a pasted <meta> tag counts by its content. */
const rules:Record<Key,RegExp>={metaPixel:/^[0-9]{10,20}$/,ga4:/^G-[A-Z0-9]{4,16}$/,googleAds:/^AW-[0-9]{6,14}$/,googleAdsLabel:/^[A-Za-z0-9_-]{6,40}$/,gtm:/^GTM-[A-Z0-9]{4,12}$/,metaVerify:/^[A-Za-z0-9]{20,64}$/,googleVerify:/^[A-Za-z0-9_-]{20,100}$/};
const upper:Key[]=['ga4','googleAds','gtm'];
function clean(key:Key,raw:string){let v=raw.trim();const tag=v.match(/content=["']([^"']+)["']/i);if(tag)v=tag[1].trim();return upper.includes(key)?v.toUpperCase():v;}
type State='empty'|'ok'|'bad';
const stateOf=(key:Key,raw:string):State=>{const v=clean(key,raw);return v===''?'empty':rules[key].test(v)?'ok':'bad';};

type Field={key:Key;label:string;placeholder:string;help:ReactNode;error:string};
type Card={id:string;title:string;what:string;icon:string;fields:Field[]};
const cards:Record<Platform,Card[]>={
 meta:[
  {id:'pixel',title:'Píxel de Meta',what:'Mide visitas, formularios abiertos y compras de Facebook e Instagram para optimizar tus anuncios.',icon:'growth',fields:[
   {key:'metaPixel',label:'ID del píxel',placeholder:'123456789012345',help:<>Administrador de eventos → <b>Orígenes de datos</b> → tu píxel. Son solo números.</>,error:'Son solo números (entre 10 y 20).'}]},
  {id:'verify',title:'Verificación de dominio',what:'Confirma ante Meta que el dominio de tu tienda es tuyo. Necesario para algunos eventos y anuncios.',icon:'check',fields:[
   {key:'metaVerify',label:'Código de verificación',placeholder:'Código o etiqueta <meta> completa',help:<>Configuración del negocio → <b>Seguridad de la marca → Dominios</b> → «Etiqueta meta». Puedes pegarla entera.</>,error:'No parece un código de verificación de Meta.'}]},
 ],
 google:[
  {id:'ga4',title:'Google Analytics 4',what:'Estadísticas de visitas y compras de tus landings.',icon:'growth',fields:[
   {key:'ga4',label:'ID de medición',placeholder:'G-XXXXXXXXXX',help:<>Administrar → <b>Flujos de datos</b> → tu flujo web.</>,error:'Empieza por G- (por ejemplo G-AB12CD34EF).'}]},
  {id:'ads',title:'Google Ads',what:'Cuenta las compras como conversiones de tus campañas de Google.',icon:'tag',fields:[
   {key:'googleAds',label:'ID de conversión',placeholder:'AW-123456789',help:<>Objetivos → Conversiones → tu acción → <b>Configuración de etiqueta</b>.</>,error:'Empieza por AW- seguido de números.'},
   {key:'googleAdsLabel',label:'Etiqueta de conversión',placeholder:'AbCdEfGh123',help:<>Lo que va después de la barra en <code>AW-123456789/…</code>.</>,error:'Solo letras, números, - y _.'}]},
  {id:'gtm',title:'Google Tag Manager',what:'Solo si ya administras tus etiquetas desde un contenedor de GTM.',icon:'layout',fields:[
   {key:'gtm',label:'ID del contenedor',placeholder:'GTM-XXXXXXX',help:<>Arriba a la derecha en tagmanager.google.com.</>,error:'Empieza por GTM- (por ejemplo GTM-AB12CD3).'}]},
  {id:'console',title:'Search Console',what:'Verifica tu dominio para ver cómo aparecen tus landings en Google.',icon:'search',fields:[
   {key:'googleVerify',label:'Código de verificación',placeholder:'Código o etiqueta <meta> completa',help:<>Agregar propiedad → <b>Etiqueta HTML</b>. Puedes pegarla entera.</>,error:'No parece un código de verificación de Google.'}]},
 ],
};
const platformKeys:Record<Platform,Key[]>={meta:['metaPixel','metaVerify'],google:['ga4','googleAds','googleAdsLabel','gtm','googleVerify']};

/** Brand marks drawn with plain shapes (no official logo files): a blue M for Meta, a four-colour G for Google. */
function Mark({platform}:{platform:Platform}){
 return platform==='meta'?<span className="stp-mark is-meta" aria-hidden="true">M</span>:<span className="stp-mark is-google" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4"/><path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853"/><path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.2 1.1 4.6L6.4 14z" fill="#FBBC05"/><path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z" fill="#EA4335"/></svg></span>;
}

function FieldRow({field,value,onChange}:{field:Field;value:string;onChange:(v:string)=>void}){
 const s=stateOf(field.key,value);const id='stp-'+field.key;
 return <div className={'stp-field is-'+s}><label htmlFor={id}>{field.label}</label>
  <div className="stp-input"><input id={id} value={value} placeholder={field.placeholder} spellCheck={false} autoComplete="off" aria-invalid={s==='bad'} aria-describedby={id+'-help'} onChange={e=>onChange(e.target.value)}/>{s!=='empty'&&<span className="stp-check" aria-hidden="true">{s==='ok'?<Icon name="check"/>:'!'}</span>}</div>
  <span id={id+'-help'} className={'small '+(s==='bad'?'stp-error':'muted')}>{s==='bad'?field.error:field.help}</span>
 </div>;
}

function CardBox({card,value,onChange,children}:{card:Card;value:Tracking;onChange:(k:Key,v:string)=>void;children?:ReactNode}){
 const states=card.fields.map(f=>stateOf(f.key,value[f.key]));const on=states.every(s=>s==='ok');const some=states.some(s=>s!=='empty');const bad=states.includes('bad');
 return <section className={'stp-card'+(on?' is-on':'')} aria-labelledby={'stp-card-'+card.id}>
  <header><span className="stp-card-icon"><Icon name={card.icon}/></span><div><h3 id={'stp-card-'+card.id}>{card.title}</h3><p>{card.what}</p></div><span className={'stp-pill'+(bad?' is-bad':on?' is-on':some?' is-half':'')}>{bad?'Revisa el formato':on?'Activo':some?'Incompleto':'Sin configurar'}</span></header>
  <div className="stp-fields">{card.fields.map(f=><FieldRow key={f.key} field={f} value={value[f.key]} onChange={v=>onChange(f.key,v)}/>)}</div>
  {children}
 </section>;
}

/**
 * Meta Conversions API: the store pastes its access token (encrypted on the server, never shown again) and an optional
 * test event code. The server sends the same Purchase as the pixel (cash on delivery when the order is created, Wompi
 * when the payment is approved) and Meta counts it once.
 */
function MetaCapiCard({capi,onChange,pixelReady}:{capi:Capi;onChange:(c:Capi)=>void;pixelReady:boolean}){
 const [token,setToken]=useState('');const [code,setCode]=useState(capi.testCode);const [replace,setReplace]=useState(false);const [busy,setBusy]=useState('');
 const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');
 const editing=!capi.configured||replace;const dirty=token.trim()!==''||code.trim().toUpperCase()!==capi.testCode;
 async function run(kind:'save'|'remove'|'test'){
  if(kind==='remove'&&!window.confirm('¿Desconectar la API de Conversiones? Se borra el token guardado; el píxel del navegador sigue funcionando.'))return;
  setBusy(kind);setError('');
  try{
   if(kind==='test'){const r=await api<{message:string}>('/api/store/tracking/meta-capi/test',{method:'POST'});setNotice(r.message);}
   else{const r=await api<{capi:Capi;message:string}>('/api/store/tracking/meta-capi',{method:'PUT',body:JSON.stringify(kind==='remove'?{remove:true}:{token:token.trim(),testCode:code.trim()})});onChange(r.capi);setCode(r.capi.testCode);setToken('');setReplace(false);setNotice(r.message);}
  }catch(e){setError((e as Error).message);}finally{setBusy('');}
 }
 const st=capi.stats;const status=!capi.configured?['Sin conectar','']:!capi.pixel?['Falta el píxel','is-bad']:capi.testCode?['Modo prueba','is-half']:['Activa','is-on'];
 return <section className={'stp-card stp-capi'+(status[1]==='is-on'?' is-on':'')} aria-labelledby="stp-card-capi">
  <header><span className="stp-card-icon"><Icon name="send"/></span><div><h3 id="stp-card-capi">API de Conversiones <span className="stp-tag">Recomendado</span></h3><p>Envía la compra también desde el servidor: Meta no pierde ventas por bloqueadores o iPhone. Contraentrega cuenta al crearse el pedido; Wompi, cuando el pago se aprueba. Meta une ambos envíos y la cuenta una sola vez.</p></div><span className={'stp-pill '+status[1]}>{status[0]}</span></header>
  {!pixelReady&&<p className="stp-note"><Icon name="lock"/>Primero guarda el ID del píxel de Meta: la API de Conversiones envía los eventos a ese píxel.</p>}
  {capi.configured&&!replace&&<div className="stp-saved"><span><Icon name="lock"/>Token guardado y cifrado</span><button type="button" className="text-button" onClick={()=>setReplace(true)}>Reemplazar</button><button type="button" className="text-button stp-danger" disabled={busy!==''} onClick={()=>void run('remove')}>Desconectar</button></div>}
  <div className="stp-fields">
   {editing&&<div className="stp-field"><label htmlFor="stp-capi-token">Token de acceso</label><div className="stp-input"><input id="stp-capi-token" type="password" value={token} autoComplete="off" spellCheck={false} placeholder="EAAB…" aria-describedby="stp-capi-token-help" onChange={e=>setToken(e.target.value)}/></div><span id="stp-capi-token-help" className="small muted">Administrador de eventos → tu píxel → <b>Configuración → API de Conversiones</b> → «Generar token de acceso». No lo vuelves a ver aquí.</span></div>}
   <div className="stp-field"><label htmlFor="stp-capi-test">Código de eventos de prueba <small>(opcional)</small></label><div className="stp-input"><input id="stp-capi-test" value={code} placeholder="TEST12345" spellCheck={false} autoComplete="off" aria-describedby="stp-capi-test-help" onChange={e=>setCode(e.target.value)}/></div><span id="stp-capi-test-help" className="small muted">Administrador de eventos → <b>Probar eventos</b>. Mientras esté puesto, los eventos no cuentan para tus campañas: bórralo al terminar de probar.</span></div>
  </div>
  {capi.configured&&<dl className="stp-stats"><div><dt>Enviadas</dt><dd>{st.sent}</dd></div><div><dt>En cola</dt><dd>{st.pending}</dd></div><div><dt>Esperando pago</dt><dd>{st.waiting}</dd></div><div className={st.failed?'is-bad':''}><dt>Con error</dt><dd>{st.failed}</dd></div></dl>}
  {capi.configured&&st.lastSentAt&&<p className="small muted stp-last">Último envío: {new Date(st.lastSentAt).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})}</p>}
  {capi.configured&&st.lastError&&<p className="stp-note is-warn" role="status"><Icon name="bell"/>Último error de Meta: {st.lastError}</p>}
  {error&&<p className="error" role="alert">{error}</p>}
  <div className="stp-card-actions"><button type="button" className="primary" disabled={busy!==''||!dirty} onClick={()=>void run('save')}>{busy==='save'?'Guardando…':capi.configured?'Guardar cambios':'Conectar'}</button>{capi.configured&&<button type="button" className="secondary" disabled={busy!==''||!capi.testCode||dirty} title={capi.testCode?'':'Agrega y guarda un código de eventos de prueba'} onClick={()=>void run('test')}><Icon name="send"/>{busy==='test'?'Enviando…':'Enviar evento de prueba'}</button>}</div>
 </section>;
}

/** Summary in the landing editor plus the «Píxeles y medición» dialog. */
export function StoreTrackingFields(){
 const [value,setValue]=useState<Tracking|null>(null);const [saved,setSaved]=useState<Tracking>(empty);const [capi,setCapi]=useState<Capi|null>(null);
 const [open,setOpen]=useState(false);const [tab,setTab]=useState<Platform>('meta');const [busy,setBusy]=useState(false);
 const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');const dialog=useRef<HTMLDialogElement>(null);const canCapi=useAllowed('meta_capi');
 useEffect(()=>{api<{tracking:Tracking}>('/api/store/tracking').then(r=>{setValue(r.tracking);setSaved(r.tracking);}).catch(e=>setError(e.message));if(canCapi)api<{capi:Capi}>('/api/store/tracking/meta-capi').then(r=>setCapi(r.capi)).catch(()=>{});},[setError,canCapi]);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(open&&!d.open)d.showModal();if(!open&&d.open)d.close();},[open]);
 if(!value)return <p className="small muted">{error||'Cargando píxeles…'}</p>;
 const dirty=keys.some(k=>clean(k,value[k])!==saved[k]);const invalid=keys.filter(k=>stateOf(k,value[k])==='bad');
 const dirtyOf=(p:Platform)=>platformKeys[p].some(k=>clean(k,value[k])!==saved[k]);
 const activeOf=(p:Platform)=>platformKeys[p].filter(k=>k!=='googleAdsLabel'&&saved[k]!=='').length+(p==='meta'&&capi?.configured&&capi.pixel?1:0);
 function close(){if(dirty&&!window.confirm('Tienes cambios sin guardar en los píxeles. ¿Cerrar y descartarlos?'))return;setValue(saved);setOpen(false);}
 async function save(){if(!value||invalid.length)return;setBusy(true);setError('');try{const body=Object.fromEntries(keys.map(k=>[k,clean(k,value[k])]));const r=await api<{tracking:Tracking;message:string}>('/api/store/tracking',{method:'PUT',body:JSON.stringify(body)});setValue(r.tracking);setSaved(r.tracking);setNotice(r.message);api<{capi:Capi}>('/api/store/tracking/meta-capi').then(x=>setCapi(x.capi)).catch(()=>{});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const summary:[Platform,string,string[]][]=[['meta','Meta',[saved.metaPixel&&'Píxel',capi?.configured&&capi.pixel&&'API de Conversiones',saved.metaVerify&&'Dominio'].filter(Boolean) as string[]],['google','Google',[saved.ga4&&'Analytics',saved.googleAds&&'Ads',saved.gtm&&'Tag Manager',saved.googleVerify&&'Search Console'].filter(Boolean) as string[]]];
 return <div className="st-tracking" role="group" aria-labelledby="st-tracking-title">
  <div className="st-head"><strong id="st-tracking-title">Píxeles y medición</strong><span className="st-badge">Toda la tienda</span></div>
  <p className="small muted">Se aplican a todas tus landings publicadas. La vista previa no cuenta.</p>
  <ul className="stp-summary">{summary.map(([p,name,on])=><li key={p}><button type="button" onClick={()=>{setTab(p);setOpen(true);}}><Mark platform={p}/><span><strong>{name}</strong><small>{on.length?on.join(' · '):'Sin configurar'}</small></span><span className={'stp-dot'+(on.length?' is-on':'')} aria-label={on.length?'Activo':'Sin configurar'}/></button></li>)}</ul>
  <button type="button" className="secondary stp-open" onClick={()=>setOpen(true)}><Icon name="growth"/>Configurar píxeles</button>
  <dialog ref={dialog} className="bd is-wide stp-dialog" aria-labelledby="stp-title" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}>
   {open&&<><header className="bd-head"><div><h2 id="stp-title">Píxeles y medición</h2><p>Conecta tus herramientas de anuncios y analítica. Aplican a todas tus landings publicadas.</p></div><button type="button" className="bd-close" aria-label="Cerrar" onClick={close}><Icon name="close"/></button></header>
    <div className="stp-tabs" role="tablist" aria-label="Plataforma">{(['meta','google'] as Platform[]).map(p=><button key={p} type="button" role="tab" id={'stp-tab-'+p} aria-selected={tab===p} aria-controls={'stp-panel-'+p} onClick={()=>setTab(p)}><Mark platform={p}/>{p==='meta'?'Meta':'Google'}<span className="stp-count">{activeOf(p)}</span>{dirtyOf(p)&&<i className="stp-unsaved" aria-label="Cambios sin guardar"/>}</button>)}</div>
    <div className="bd-body stp-body" role="tabpanel" id={'stp-panel-'+tab} aria-labelledby={'stp-tab-'+tab}>
     <p className="stp-intro">{tab==='meta'?'Facebook e Instagram. Enviamos solos la visita (PageView y ViewContent), la apertura del formulario (InitiateCheckout) y la compra (Purchase).':'Analytics, Ads, Tag Manager y Search Console. Enviamos la visita, el inicio de compra (begin_checkout) y la compra (purchase), y la conversión de Ads si pones su etiqueta.'}</p>
     <div className="stp-cards">
      {cards[tab].slice(0,1).map(c=><CardBox key={c.id} card={c} value={value} onChange={(k,v)=>setValue({...value,[k]:v})}/>)}
      {tab==='meta'&&(canCapi?capi&&<MetaCapiCard capi={capi} onChange={setCapi} pixelReady={saved.metaPixel!==''}/>:<section className="stp-card"><header><span className="stp-card-icon"><Icon name="send"/></span><div><h3>API de Conversiones</h3><p>Envía la compra también desde el servidor para que Meta no pierda ventas.</p></div></header><PlanLock feature="meta_capi"/></section>)}
      {cards[tab].slice(1).map(c=><CardBox key={c.id} card={c} value={value} onChange={(k,v)=>setValue({...value,[k]:v})}/>)}
     </div>
    </div>
    <footer className="bd-foot stp-foot"><span role="status">{invalid.length?<b className="stp-error">Corrige {invalid.length===1?'el campo marcado':'los '+invalid.length+' campos marcados'} para guardar.</b>:dirty?<b>Cambios sin guardar{dirtyOf(tab==='meta'?'google':'meta')?' (también en la otra pestaña)':''}.</b>:'Todo guardado. La API de Conversiones se guarda en su propia tarjeta.'}</span><div><button type="button" className="secondary" onClick={close}>{dirty?'Cancelar':'Cerrar'}</button><button type="button" className="primary" disabled={busy||!dirty||invalid.length>0} onClick={()=>void save()}>{busy?'Guardando…':'Guardar píxeles'}</button></div></footer>
   </>}
  </dialog>
 </div>;
}
