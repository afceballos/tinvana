import {useEffect,useState} from 'react';

// Home → «Planes» (2026-12-02): the active plans of the superadmin (GET /api/public/plans), so prices and features
// change there without touching this page. Free plan → sign up; paid plans → «Mi plan» in the panel, paid with Wompi.
type Plan={id:string;name:string;description:string;price:number|null;currency:string;period:string;highlights:string[];features:{key:string;label:string;on:boolean}[];limits:{key:string;label:string;value:number|null}[];payable:boolean};
const price=(p:Plan)=>p.period==='free'||!p.price?'Gratis':new Intl.NumberFormat(p.currency==='USD'?'en-US':'es-CO',{style:'currency',currency:p.currency,maximumFractionDigits:0}).format(p.price);
const period=(p:Plan)=>p.period==='month'?(p.currency==='USD'?'USD al mes':'al mes'):p.period==='year'?'al año':p.period==='free'?'para siempre':'';
const soon=(h:string)=>/^Próximamente/i.test(h);
const Check=()=><svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const Clock=()=><svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;

export function Pricing(){
 const [plans,setPlans]=useState<Plan[]|null>(null);const [failed,setFailed]=useState(false);
 useEffect(()=>{fetch('/api/public/plans',{headers:{Accept:'application/json'}}).then(r=>r.ok?r.json():Promise.reject()).then(r=>setPlans(r.plans)).catch(()=>setFailed(true));},[]);
 if(failed)return <p className="pr-fallback">No pudimos cargar los planes. <a href="/registro">Crea tu cuenta gratis</a> y elige tu plan desde el panel.</p>;
 if(!plans)return <div className="pr-grid" aria-busy="true">{[0,1,2,3].map(i=><div key={i} className="pr-card pr-skeleton"/>)}</div>;
 if(!plans.length)return null;
 const featured=plans.find(p=>p.name==='Escala')?.id??plans[Math.min(2,plans.length-1)].id;
 return <>
  <div className="pr-grid">{plans.map(p=><article key={p.id} className={'pr-card'+(p.id===featured?' is-featured':'')} data-cursor="card">
   {p.id===featured&&<span className="pr-badge">Más completo</span>}
   <h3>{p.name}</h3><p className="pr-desc">{p.description}</p>
   <div className="pr-price"><strong>{price(p)}</strong><span>{period(p)}</span></div>
   <a className={'btn '+(p.id===featured?'btn-primary':'btn-ghost')+' pr-cta'} href={p.period==='free'?'/registro':'/panel/mi-plan?plan='+encodeURIComponent(p.id)} data-cursor="cta">{p.period==='free'?'Empezar gratis':'Elegir '+p.name}</a>
   <ul>{p.highlights.map(h=><li key={h} className={soon(h)?'is-soon':''}>{soon(h)?<Clock/>:<Check/>}<span>{h}</span></li>)}</ul>
  </article>)}</div>
  <p className="pr-trust"><span>Precio fijo, sin comisión por venta</span><span>Pago seguro con Wompi: tarjeta, PSE o Nequi</span><span>Sin permanencia: pagas mes a mes</span><span>WhatsApp: Meta cobra los mensajes aparte</span></p>
  <details className="pr-compare"><summary data-cursor="link">Ver la comparación completa</summary>
   <div className="pr-table-wrap"><table className="pr-table"><thead><tr><th>Función</th>{plans.map(p=><th key={p.id}>{p.name}</th>)}</tr></thead><tbody>
    {plans[0].limits.filter(l=>l.key!=='landings').map(l=><tr key={l.key}><td>{l.label}</td>{plans.map(p=>{const v=p.limits.find(x=>x.key===l.key)?.value;return <td key={p.id}>{v===null||v===undefined?'Ilimitado':v}</td>;})}</tr>)}
    {plans[0].features.filter(f=>plans.some(p=>!p.features.find(x=>x.key===f.key)?.on)).map(f=><tr key={f.key}><td>{f.label}</td>{plans.map(p=><td key={p.id}>{p.features.find(x=>x.key===f.key)?.on?<span className="pr-yes"><Check/><span className="sr-only">Incluido</span></span>:<span className="pr-no" aria-label="No incluido">—</span>}</td>)}</tr>)}
    <tr><td>Todo lo demás: landings con IA, contraentrega, píxeles, WhatsApp con IA, Dropi y correos</td>{plans.map(p=><td key={p.id}><span className="pr-yes"><Check/></span></td>)}</tr>
   </tbody></table></div>
  </details>
 </>;
}
