import {useCallback,useEffect,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {api} from './api';
import {Icon} from './ui';
import {useFeedbackState} from './Notifications';
import {InlineLoading} from './Loading';
import type {Access} from './types';
import './my-plan.css';

// «Mi plan» (2026-12-02): the plan in force, its usage and end date, the plans to choose from and the payment history.
// Plans are paid month by month in Wompi (card, PSE, Nequi, Bancolombia); renewing early adds a month to the end date.
export type PublicPlan={id:string;name:string;description:string;price:number|null;currency:string;period:'free'|'month'|'year'|'once';highlights:string[];features:{key:string;label:string;on:boolean}[];limits:{key:string;label:string;value:number|null}[];payable:boolean};
type Payment={reference:string;plan:string;amount:number;status:'approved'|'declined'|'error'|'voided';method:string|null;paid_at:string|null;plan_until:string|null;created_at:string};
type Billing={status:string|null;expires_at:string|null;days_left:number|null;online:boolean;payments:Payment[]};
const usageKeys:[string,string][]=[['published_landings','Landings publicadas'],['products','Productos'],['whatsapp_ai_conversations','Conversaciones con IA este mes'],['integrations','Cuentas de Dropi'],['stores','Tiendas']];
export const priceText=(p:PublicPlan)=>p.period==='free'||!p.price?'Gratis':new Intl.NumberFormat(p.currency==='USD'?'en-US':'es-CO',{style:'currency',currency:p.currency,maximumFractionDigits:0}).format(p.price);
export const periodText=(p:PublicPlan)=>p.period==='month'?'al mes':p.period==='year'?'al año':p.period==='free'?'para siempre':'';
const cop=(n:number)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
const date=(v:string|null)=>v?new Date(v).toLocaleDateString('es-CO',{dateStyle:'long'}):'—';
const payState={approved:['Aprobado','is-on'],declined:['Rechazado','is-bad'],error:['Error','is-bad'],voided:['Anulado','is-bad']} as const;
const methods:Record<string,string>={CARD:'Tarjeta',PSE:'PSE',NEQUI:'Nequi',BANCOLOMBIA_TRANSFER:'Bancolombia',BANCOLOMBIA_QR:'QR Bancolombia',DAVIPLATA:'Daviplata'};

export function MyPlanPage(){
 const [data,setData]=useState<({billing:Billing;access:Access;plans:PublicPlan[]})|null>(null);const [busy,setBusy]=useState('');
 const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');const [params,setParams]=useSearchParams();
 const load=useCallback(()=>api<{billing:Billing;access:Access;plans:PublicPlan[]}>('/api/billing').then(setData).catch(e=>setError(e.message)),[setError]);
 useEffect(()=>{void load();},[load]);
 // Back from Wompi (?pago=tbp-…): ask for the result, in case Wompi's event has not arrived yet.
 useEffect(()=>{const ref=params.get('pago');if(!ref)return;params.delete('pago');setParams(params,{replace:true});
  if(!/^tbp-[a-f0-9]{16}$/.test(ref))return;
  void api<{status:string;plan:string}>('/api/billing/verify?ref='+ref).then(r=>{if(r.status==='approved')setNotice('Pago aprobado. Tu plan '+r.plan+' ya está activo.');else if(r.status==='pending')setNotice('Wompi está procesando tu pago. Tu plan se activa en cuanto lo apruebe; recarga en unos minutos.');else setError('Wompi no aprobó el pago. Tu plan no cambió; puedes intentarlo de nuevo.');void load();}).catch(e=>setError(e.message));
 },[]);// eslint-disable-line react-hooks/exhaustive-deps
 if(!data)return <InlineLoading title="Cargando tu plan"/>;
 const {billing,access,plans}=data;const current=plans.find(p=>p.id===access.plan?.id)||null;const wanted=params.get('plan');
 const paid=billing.status==='active'&&!!billing.expires_at;const soon=paid&&billing.days_left!==null&&billing.days_left<=5;
 async function pay(p:PublicPlan){setBusy(p.id);setError('');try{const r=await api<{url:string}>('/api/billing/checkout',{method:'POST',body:JSON.stringify({plan_id:p.id})});location.assign(r.url);}catch(e){setError((e as Error).message);setBusy('');}}
 return <div className="mp">
  <div className="section-heading"><div><span className="eyebrow">Tu cuenta</span><h1>Mi plan</h1></div></div>
  <section className="panel mp-current">
   <div className="mp-current-head"><div><span className="eyebrow">Plan actual</span><h2>{access.plan?.name||'Acceso completo'}</h2><p className="muted">{current?current.description:'Tu cuenta no tiene un plan asignado: tiene todas las funciones activas.'}</p></div>
    <div className="mp-current-price">{current&&<><strong>{priceText(current)}</strong><span>{periodText(current)}</span></>}</div></div>
   {paid&&<p className={'mp-status'+(soon?' is-warn':'')}><Icon name={soon?'bell':'check'}/>{soon?'Tu plan vence en '+billing.days_left+(billing.days_left===1?' día':' días')+' ('+date(billing.expires_at)+'). Renuévalo para no perder sus funciones.':'Pagado hasta el '+date(billing.expires_at)+'. Puedes renovar antes y se suma un mes más.'}</p>}
   {billing.status==='expired'&&<p className="mp-status is-warn"><Icon name="bell"/>Tu plan anterior venció y la cuenta pasó al plan gratis. No se borró nada: renueva y todo vuelve a quedar activo.</p>}
   <div className="mp-usage">{usageKeys.map(([k,label])=>{const max=access.limits[k];const used=access.usage[k]??0;const pct=max===null||max===undefined?0:Math.min(100,max===0?100:used/max*100);return <div key={k} className={'mp-meter'+(pct>=100?' is-full':pct>=80?' is-near':'')}><div className="mp-meter-top"><span>{label}</span><b>{used}{max===null||max===undefined?' · sin límite':' de '+max}</b></div><div className="mp-bar"><i style={{width:(max===null||max===undefined?100:pct)+'%'}} className={max===null||max===undefined?'is-free':''}/></div></div>;})}</div>
   {paid&&current?.payable&&<div className="mp-current-actions"><button type="button" className={soon?'primary':'secondary'} disabled={busy!==''||!billing.online} onClick={()=>void pay(current)}><Icon name="card"/>{busy===current.id?'Abriendo Wompi…':'Renovar un mes · '+priceText(current)}</button><span className="small muted">Tarjeta, PSE, Nequi o Bancolombia, en la página segura de Wompi.</span></div>}
  </section>
  <h2 className="mp-title">Planes</h2>
  {!billing.online&&<p className="mp-note"><Icon name="lock"/>El pago en línea de los planes todavía no está activo. Escríbenos y te activamos el plan que elijas.</p>}
  <div className="mp-plans">{plans.map((p,i)=>{const isCurrent=p.id===access.plan?.id;const higher=current?plans.indexOf(current)<i:true;return <article key={p.id} className={'panel mp-plan'+(isCurrent?' is-current':'')+(wanted===p.id||wanted===p.name?' is-wanted':'')+(p.name==='Escala'?' is-featured':'')}>
   {isCurrent?<span className="mp-badge">Tu plan</span>:p.name==='Escala'?<span className="mp-badge is-hot">Más completo</span>:null}
   <h3>{p.name}</h3><p className="muted">{p.description}</p>
   <div className="mp-price"><strong>{priceText(p)}</strong><span>{periodText(p)}</span></div>
   <ul>{p.highlights.map(h=><li key={h} className={/^Próximamente/.test(h)?'is-soon':''}><Icon name={/^Próximamente/.test(h)?'clock':'check'}/>{h}</li>)}</ul>
   {isCurrent?<button type="button" className="secondary" disabled>Plan actual</button>:p.payable?<button type="button" className={higher?'primary':'secondary'} disabled={busy!==''||!billing.online} onClick={()=>void pay(p)}>{busy===p.id?'Abriendo Wompi…':(higher?'Pasar a ':'Cambiar a ')+p.name}</button>:<span className="small muted mp-free">{p.period==='free'?'Si no renuevas un plan pago, tu cuenta vuelve aquí sin perder datos.':'Escríbenos para activarlo.'}</span>}
  </article>;})}</div>
  <p className="small muted mp-foot">Cada pago activa el plan por un mes desde hoy; si renuevas el mismo plan antes de que venza, el mes se suma a la fecha actual. Cinco días antes de vencer te avisamos en la campana y por correo.</p>
  {billing.payments.length>0&&<section className="panel mp-history"><h2>Pagos</h2><table><thead><tr><th>Fecha</th><th>Plan</th><th>Valor</th><th>Medio</th><th>Estado</th><th>Activo hasta</th></tr></thead><tbody>{billing.payments.map(p=><tr key={p.reference}><td>{date(p.paid_at||p.created_at)}</td><td>{p.plan}</td><td>{cop(p.amount)}</td><td>{p.method?methods[p.method]||p.method:'—'}</td><td><span className={'mp-pill '+payState[p.status][1]}>{payState[p.status][0]}</span></td><td>{p.status==='approved'?date(p.plan_until):'—'}</td></tr>)}</tbody></table></section>}
 </div>;
}
