import {useEffect,useState} from 'react';
import {api} from './api';
import {Icon} from './ui';
import {useFeedbackState} from './Notifications';
import {InlineLoading} from './Loading';

// Superadmin → «Cobros (Wompi)» (2026-12-02): Tinbana's own Wompi account, used to charge the plans in COP. The three
// secret keys are encrypted on the server and never shown again; the public key is shown shortened.
type Wompi={configured:boolean;environment:'test'|'prod'|null;public_key:string|null;merchant:string|null;methods:string[];updated_at:string|null;last_event_at:string|null;events_url:string;active:number;month_payments:number;month_total:number};
const fields:[keyof Body,string,string,string][]=[
 ['public_key','Llave pública','pub_prod_… o pub_test_…','Desarrolladores → Llaves del API.'],
 ['private_key','Llave privada','prv_prod_…','Se guarda cifrada.'],
 ['events_secret','Secreto de eventos','prod_events_…','Desarrolladores → Secretos para integración técnica.'],
 ['integrity_secret','Secreto de integridad','prod_integrity_…','Firma cada pago para que nadie cambie el valor.']];
type Body={public_key:string;private_key:string;events_secret:string;integrity_secret:string};
const empty:Body={public_key:'',private_key:'',events_secret:'',integrity_secret:''};
const cop=(n:number)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);

export function AdminBilling(){
 const [w,setW]=useState<Wompi|null>(null);const [body,setBody]=useState<Body>(empty);const [busy,setBusy]=useState('');const [copied,setCopied]=useState(false);
 const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');
 useEffect(()=>{api<{wompi:Wompi}>('/api/admin/billing').then(r=>setW(r.wompi)).catch(e=>setError(e.message));},[setError]);
 if(!w)return <InlineLoading title="Cargando la cuenta de Wompi"/>;
 const filled=Object.values(body).some(v=>v.trim()!=='');
 async function run(remove=false){
  if(remove&&!window.confirm('¿Desconectar Wompi de los cobros de planes? Los planes ya pagados siguen activos hasta su fecha, pero nadie podrá pagar en línea hasta que lo conectes de nuevo.'))return;
  setBusy(remove?'remove':'save');setError('');
  try{const r=await api<{wompi:Wompi;message:string}>('/api/admin/billing',{method:'PUT',body:JSON.stringify(remove?{remove:true}:Object.fromEntries(Object.entries(body).map(([k,v])=>[k,v.trim()])))});setW(r.wompi);setBody(empty);setNotice(r.message);}
  catch(e){setError((e as Error).message);}finally{setBusy('');}
 }
 async function copy(){try{await navigator.clipboard.writeText(w!.events_url);setCopied(true);setTimeout(()=>setCopied(false),1800);}catch{/* the URL stays selectable */}}
 return <div className="as-wrap">
  <section className="panel webhook-current admin-card as-card">
   <div className="webhook-head"><span className="webhook-logo" aria-hidden="true"><Icon name="card"/></span><div><span className="eyebrow">Cobro de los planes</span><h2>Wompi de Tinbana</h2></div>
    <span className={'webhook-state '+(w.configured?'on':'off')}>{w.configured?(w.environment==='prod'?'Cobrando en real':'Modo prueba'):'Sin conectar'}</span></div>
   <p className="muted">Las tiendas pagan su plan cada mes en la página segura de Wompi (tarjeta, PSE, Nequi o Bancolombia), en pesos. Cuando Wompi aprueba el pago, el plan queda activo un mes más. Cinco días antes de vencer, Tinbana le avisa a la tienda; si no renueva, pasa al plan gratis sin perder datos. Esta es la cuenta de Wompi de Tinbana, no la de las tiendas.</p>
   {w.configured&&<dl className="as-facts"><div><dt>Comercio</dt><dd>{w.merchant||'—'}</dd></div><div><dt>Llave pública</dt><dd>{w.public_key}</dd></div><div><dt>Planes pagos activos</dt><dd>{w.active}</dd></div><div><dt>Cobrado este mes</dt><dd>{cop(w.month_total)} · {w.month_payments} {w.month_payments===1?'pago':'pagos'}</dd></div></dl>}
   {w.configured&&w.environment==='test'&&<p className="as-note"><Icon name="bell"/>Modo prueba: los pagos no son reales. Usa las tarjetas y datos de prueba de Wompi. Cuando todo funcione, pega las cuatro llaves de producción.</p>}
   {w.configured&&!w.last_event_at&&<p className="as-note"><Icon name="bell"/>Aún no llega ningún evento de Wompi. Configura la URL de eventos del paso 2 para que los pagos activen los planes solos.</p>}
   <div className="as-grid">{fields.map(([k,label,ph,help])=><label key={k}>{label}{w.configured&&k!=='public_key'&&<small>(vacío conserva la actual)</small>}<input type={k==='public_key'?'text':'password'} value={body[k]} autoComplete="off" spellCheck={false} placeholder={w.configured&&k!=='public_key'?'••••••••':ph} onChange={e=>setBody({...body,[k]:e.target.value})}/><span className="small muted">{help}</span></label>)}</div>
   {error&&<p className="error" role="alert">{error}</p>}
   <div className="admin-actions"><button className="primary" disabled={busy!==''||!filled} onClick={()=>void run()}>{busy==='save'?'Comprobando con Wompi…':w.configured?'Guardar cambios':'Conectar Wompi'}</button>{w.configured&&<button className="secondary" disabled={busy!==''} onClick={()=>void run(true)}>Desconectar</button>}</div>
  </section>
  <section className="panel admin-card as-steps">
   <h2>Cómo dejarlo listo en Wompi</h2>
   <ol>
    <li><b>Llaves.</b> En el panel de comercios de Wompi, entra a Desarrolladores y copia las cuatro llaves del mismo ambiente (prueba o producción). Pégalas arriba: Tinbana las comprueba con Wompi antes de guardarlas.</li>
    <li><b>URL de eventos.</b> En Desarrolladores → «URL de eventos», pega esta dirección:
     <div className="as-url"><code>{w.events_url}</code><button type="button" className="secondary" onClick={()=>void copy()}><Icon name={copied?'check':'link'}/>{copied?'Copiada':'Copiar'}</button></div>
     Así cada pago aprobado activa el plan al instante. Si un aviso se pierde, Tinbana también consulta el pago cuando la tienda vuelve de Wompi.</li>
    <li><b>Precios.</b> Salen de la pestaña Planes: cada plan pago necesita precio en <b>COP</b> y periodo mensual o anual.</li>
    <li><b>Prueba.</b> Con las llaves de prueba, paga un plan desde «Mi plan» con una tarjeta de prueba de Wompi y revisa que se active. Después cambia a las llaves de producción.</li>
   </ol>
  </section>
 </div>;
}
