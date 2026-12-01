import {useEffect,useState} from 'react';
import {api} from './api';
import {useFeedbackState} from './Notifications';
import './store-tracking.css';

// Store-wide pixels (Meta, Google Analytics 4, Google Ads, Tag Manager) and domain verification. Saved apart from the
// landing draft because they apply to every published landing of the store.
type Tracking={metaPixel:string;ga4:string;googleAds:string;googleAdsLabel:string;gtm:string;metaVerify:string;googleVerify:string};
const empty:Tracking={metaPixel:'',ga4:'',googleAds:'',googleAdsLabel:'',gtm:'',metaVerify:'',googleVerify:''};
const fields:[keyof Tracking,string,string,string][]=[
 ['metaPixel','Píxel de Meta','123456789012345','Facebook e Instagram. Lo encuentras en el Administrador de eventos.'],
 ['ga4','Google Analytics 4','G-XXXXXXXXXX','ID de medición del flujo web.'],
 ['googleAds','Google Ads','AW-123456789','ID de la etiqueta de Google Ads.'],
 ['googleAdsLabel','Etiqueta de conversión de Google Ads','AbCdEfGh123','Lo que va después de la barra en AW-123456789/…'],
 ['gtm','Google Tag Manager','GTM-XXXXXXX','Solo si ya manejas tus etiquetas desde GTM.'],
 ['metaVerify','Verificación de dominio de Meta','Código o etiqueta completa','Puedes pegar la etiqueta meta entera; guardamos solo el código.'],
 ['googleVerify','Verificación de Google Search Console','Código o etiqueta completa','Método «Etiqueta HTML».'],
];

type Capi={configured:boolean;pixel:boolean;testCode:string;stats:{sent:number;pending:number;waiting:number;failed:number;lastSentAt:string|null;lastError:string|null}};

/**
 * Meta Conversions API: the store pastes its access token (encrypted on the server, never shown again) and an optional
 * test event code. The server sends the same Purchase as the pixel (cash on delivery when the order is created, Wompi
 * when the payment is approved) and Meta counts it once.
 */
function MetaCapiFields(){
 const [capi,setCapi]=useState<Capi|null>(null);const [token,setToken]=useState('');const [code,setCode]=useState('');const [replace,setReplace]=useState(false);const [busy,setBusy]=useState('');
 const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');
 const load=(r:{capi:Capi})=>{setCapi(r.capi);setCode(r.capi.testCode);setToken('');setReplace(false);};
 useEffect(()=>{api<{capi:Capi}>('/api/store/tracking/meta-capi').then(load).catch(e=>setError(e.message));},[setError]);
 if(!capi)return null;
 const editing=!capi.configured||replace;const dirty=token.trim()!==''||code.trim().toUpperCase()!==capi.testCode;
 async function run(kind:'save'|'remove'|'test'){
  if(kind==='remove'&&!window.confirm('¿Desconectar la API de Conversiones? Se borra el token guardado; el píxel del navegador sigue funcionando.'))return;
  setBusy(kind);setError('');
  try{
   if(kind==='test'){const r=await api<{message:string}>('/api/store/tracking/meta-capi/test',{method:'POST'});setNotice(r.message);}
   else{const r=await api<{capi:Capi;message:string}>('/api/store/tracking/meta-capi',{method:'PUT',body:JSON.stringify(kind==='remove'?{remove:true}:{token:token.trim(),testCode:code.trim()})});load(r);setNotice(r.message);}
  }catch(e){setError((e as Error).message);}finally{setBusy('');}
 }
 const st=capi.stats;
 return <div className="st-capi" role="group" aria-labelledby="st-capi-title">
  <div className="st-head"><strong id="st-capi-title">API de Conversiones de Meta</strong><span className={'st-badge'+(capi.configured&&capi.pixel?' is-on':'')}>{capi.configured?(capi.pixel?(capi.testCode?'Activa · modo prueba':'Activa'):'Falta el píxel'):'Sin conectar'}</span></div>
  <p className="small muted">Envía la compra también desde el servidor, para que Meta no pierda ventas por bloqueadores o iPhone. Contraentrega cuenta al crearse el pedido; Wompi, cuando el pago se aprueba. Meta une ambos envíos y la compra cuenta una sola vez.</p>
  {capi.configured&&!replace?<div className="st-capi-saved"><span>Token guardado y cifrado.</span><button type="button" className="text-button" onClick={()=>setReplace(true)}>Reemplazar token</button><button type="button" className="text-button st-danger" disabled={busy!==''} onClick={()=>void run('remove')}>Desconectar</button></div>:null}
  <div className="st-grid">
   {editing&&<div className="st-field"><label>Token de acceso<input type="password" value={token} autoComplete="off" spellCheck={false} placeholder="EAAB…" aria-describedby="st-help-capi-token" onChange={e=>setToken(e.target.value)}/></label><span id="st-help-capi-token" className="small muted">Meta → Administrador de eventos → tu píxel → Configuración → API de Conversiones → «Generar token de acceso». No lo vuelves a ver aquí: se guarda cifrado.</span></div>}
   <div className="st-field"><label>Código de eventos de prueba (opcional)<input value={code} placeholder="TEST12345" spellCheck={false} autoComplete="off" aria-describedby="st-help-capi-test" onChange={e=>setCode(e.target.value)}/></label><span id="st-help-capi-test" className="small muted">Administrador de eventos → «Probar eventos». Mientras esté puesto, los eventos solo aparecen ahí y no cuentan para tus campañas. Bórralo cuando termines de probar.</span></div>
  </div>
  {capi.configured&&<p className="small st-capi-stats">Compras enviadas: <b>{st.sent}</b> · En cola: <b>{st.pending}</b> · Esperando pago: <b>{st.waiting}</b>{st.failed>0&&<> · Con error: <b className="st-danger">{st.failed}</b></>}{st.lastSentAt&&<> · Último envío: {new Date(st.lastSentAt).toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short'})}</>}</p>}
  {capi.configured&&st.lastError&&<p className="small st-capi-error" role="status">Último error: {st.lastError}</p>}
  {error&&<p className="error" role="alert">{error}</p>}
  <div className="st-actions"><button type="button" className="secondary" disabled={busy!==''||!dirty} onClick={()=>void run('save')}>{busy==='save'?'Guardando…':capi.configured?'Guardar cambios':'Conectar API de Conversiones'}</button>{capi.configured&&<button type="button" className="secondary" disabled={busy!==''||!capi.testCode||dirty} title={capi.testCode?'':'Agrega y guarda un código de eventos de prueba'} onClick={()=>void run('test')}>{busy==='test'?'Enviando…':'Enviar evento de prueba'}</button>}</div>
 </div>;
}

export function StoreTrackingFields(){
 const [value,setValue]=useState<Tracking|null>(null);const [saved,setSaved]=useState<Tracking>(empty);const [busy,setBusy]=useState(false);
 const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');
 useEffect(()=>{api<{tracking:Tracking}>('/api/store/tracking').then(r=>{setValue(r.tracking);setSaved(r.tracking);}).catch(e=>setError(e.message));},[setError]);
 if(!value)return <p className="small muted">{error||'Cargando píxeles…'}</p>;
 const dirty=fields.some(([k])=>value[k]!==saved[k]);
 async function save(){if(!value)return;setBusy(true);setError('');try{const r=await api<{tracking:Tracking;message:string}>('/api/store/tracking',{method:'PUT',body:JSON.stringify(value)});setValue(r.tracking);setSaved(r.tracking);setNotice(r.message);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="st-tracking" role="group" aria-labelledby="st-tracking-title">
  <div className="st-head"><strong id="st-tracking-title">Píxeles y medición</strong><span className="st-badge">Toda la tienda</span></div>
  <p className="small muted">Se aplican a todas tus landings publicadas. Enviamos solos la visita, la apertura del formulario y la compra (Purchase) cuando el pedido queda guardado. La vista previa no cuenta.</p>
  <div className="st-grid">{fields.map(([key,label,placeholder,help])=><div className="st-field" key={key}><label>{label}<input value={value[key]} placeholder={placeholder} spellCheck={false} autoComplete="off" aria-describedby={'st-help-'+key} onChange={e=>setValue({...value,[key]:e.target.value})}/></label><span id={'st-help-'+key} className="small muted">{help}</span></div>)}</div>
  {error&&<p className="error" role="alert">{error}</p>}
  <div className="st-actions"><button type="button" className="secondary" disabled={busy||!dirty} onClick={save}>{busy?'Guardando…':'Guardar píxeles'}</button>{!dirty&&<span className="small muted">Sin cambios por guardar</span>}</div>
  <MetaCapiFields/>
 </div>;
}
