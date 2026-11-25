import {useEffect,useState} from 'react';
import {api} from './api';
import {Icon} from './ui';
import {InlineLoading} from './Loading';
import {useFeedbackState} from './Notifications';
import './coupons.css';

// «Ventas → Cupones» (2026-11-25): discount codes for the store's landings. Percent or fixed value, for the whole store
// or chosen products, with optional dates, maximum uses, minimum purchase and one use per customer. The server applies
// and checks every coupon when an order arrives; this page only edits them.
type Coupon={id:string;code:string;active:boolean;uses:number;kind:'percent'|'fixed';value:number;product_ids:string[]|null;starts_at:string|null;ends_at:string|null;max_uses:number|null;min_purchase:number|null;once_per_customer:boolean;label:string};
type Product={id:string;name:string};
type Draft={code:string;active:boolean;kind:'percent'|'fixed';value:string;scope:'all'|'some';product_ids:string[];starts_at:string;ends_at:string;max_uses:string;min_purchase:string;once_per_customer:boolean};
const blank:Draft={code:'',active:true,kind:'percent',value:'',scope:'all',product_ids:[],starts_at:'',ends_at:'',max_uses:'',min_purchase:'',once_per_customer:false};
const money=(v:number)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(v);
const day=(iso:string)=>new Date(iso).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'});
// datetime-local works in the device's time zone; the server stores UTC.
const local=(iso:string|null)=>{if(!iso)return '';const d=new Date(iso);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16);};
function state(c:Coupon):[string,string]{
 if(!c.active)return ['is-off','Pausado'];const now=Date.now();
 if(c.ends_at&&Date.parse(c.ends_at)<=now)return ['is-off','Vencido'];
 if(c.max_uses!==null&&c.uses>=c.max_uses)return ['is-off','Agotado'];
 if(c.starts_at&&Date.parse(c.starts_at)>now)return ['is-wait','Programado'];
 return ['is-on','Activo'];
}

export function CouponsPage(){
 const [rows,setRows]=useState<Coupon[]|null>(null);const [products,setProducts]=useState<Product[]>([]);
 const [draft,setDraft]=useState<Draft|null>(null);const [editing,setEditing]=useState<string|null>(null);const [busy,setBusy]=useState(false);
 const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');const [copied,setCopied]=useState('');
 const load=()=>api<{coupons:Coupon[];products:Product[]}>('/api/coupons').then(r=>{setRows(r.coupons);setProducts(r.products);}).catch(e=>setError((e as Error).message));
 useEffect(()=>{void load();},[]);// eslint-disable-line react-hooks/exhaustive-deps
 const name=(id:string)=>products.find(p=>p.id===id)?.name||'Producto eliminado';
 const set=(patch:Partial<Draft>)=>setDraft(d=>d?{...d,...patch}:d);
 function edit(c:Coupon|null){setError('');setEditing(c?.id||null);setDraft(c?{code:c.code,active:c.active,kind:c.kind,value:String(c.value),scope:c.product_ids?'some':'all',product_ids:c.product_ids||[],starts_at:local(c.starts_at),ends_at:local(c.ends_at),max_uses:c.max_uses===null?'':String(c.max_uses),min_purchase:c.min_purchase===null?'':String(c.min_purchase),once_per_customer:c.once_per_customer}:{...blank});requestAnimationFrame(()=>document.getElementById('coupon-code')?.focus());}
 const body=(d:Draft)=>({code:d.code,active:d.active,kind:d.kind,value:Number(d.value),product_ids:d.scope==='all'?null:d.product_ids,starts_at:d.starts_at?new Date(d.starts_at).toISOString():null,ends_at:d.ends_at?new Date(d.ends_at).toISOString():null,max_uses:d.max_uses===''?null:Number(d.max_uses),min_purchase:d.min_purchase===''?null:Number(d.min_purchase),once_per_customer:d.once_per_customer});
 async function save(){if(!draft||busy)return;setBusy(true);setError('');try{const r=await api<{coupon:Coupon;message:string}>(editing?'/api/coupons/'+editing:'/api/coupons',{method:editing?'PUT':'POST',body:JSON.stringify(body(draft))});setNotice(r.message);setDraft(null);setEditing(null);await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function toggle(c:Coupon){setBusy(true);try{const d=body({code:c.code,active:!c.active,kind:c.kind,value:String(c.value),scope:c.product_ids?'some':'all',product_ids:c.product_ids||[],starts_at:c.starts_at||'',ends_at:c.ends_at||'',max_uses:c.max_uses===null?'':String(c.max_uses),min_purchase:c.min_purchase===null?'':String(c.min_purchase),once_per_customer:c.once_per_customer});await api('/api/coupons/'+c.id,{method:'PUT',body:JSON.stringify(d)});setNotice(c.active?'Cupón '+c.code+' pausado.':'Cupón '+c.code+' activado.');await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function remove(c:Coupon){if(!window.confirm('¿Eliminar el cupón '+c.code+'? Los pedidos que ya lo usaron conservan su descuento.'))return;setBusy(true);try{const r=await api<{message:string}>('/api/coupons/'+c.id,{method:'DELETE'});setNotice(r.message);if(editing===c.id){setDraft(null);setEditing(null);}await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function copy(code:string){try{await navigator.clipboard.writeText('?cupon='+code);setCopied(code);setTimeout(()=>setCopied(''),2200);}catch{setError('No se pudo copiar. Escribe ?cupon='+code+' al final del enlace de tu landing.');}}
 if(!rows)return error?<p className="error" role="alert">{error}</p>:<InlineLoading title="Cargando cupones"/>;
 const form=draft&&<section className="panel cp-form" aria-labelledby="cp-form-title">
  <div className="cp-form-head"><h2 id="cp-form-title">{editing?'Editar cupón':'Nuevo cupón'}</h2><button type="button" className="secondary" onClick={()=>{setDraft(null);setEditing(null);}}>Cancelar</button></div>
  <form onSubmit={e=>{e.preventDefault();void save();}}><fieldset disabled={busy}>
   <div className="cp-grid">
    <label>Código<input id="coupon-code" required maxLength={30} value={draft.code} placeholder="NAVIDAD10" spellCheck={false} autoComplete="off" onChange={e=>set({code:e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g,'')})}/><small className="muted">Lo que escribe el cliente. Letras, números, guion o guion bajo.</small></label>
    <div className="cp-field"><span className="cp-label">Tipo de descuento</span><div className="cp-seg" role="radiogroup" aria-label="Tipo de descuento">{([['percent','Porcentaje'],['fixed','Valor fijo']] as const).map(([k,l])=><button type="button" role="radio" aria-checked={draft.kind===k} key={k} onClick={()=>set({kind:k})}>{l}</button>)}</div></div>
    <label>{draft.kind==='percent'?'Porcentaje de descuento':'Descuento en pesos (COP)'}<span className="cp-affix"><input type="number" required min={draft.kind==='percent'?1:100} max={draft.kind==='percent'?90:99999999} step={draft.kind==='percent'?1:100} value={draft.value} onChange={e=>set({value:e.target.value})}/><b>{draft.kind==='percent'?'%':'COP'}</b></span><small className="muted">{draft.kind==='percent'?'Entre 1 % y 90 %, sobre el valor de los productos (sin envío).':'Se descuenta del valor de los productos (sin envío).'}</small></label>
   </div>
   <div className="cp-field"><span className="cp-label">¿Dónde aplica?</span><div className="cp-seg" role="radiogroup" aria-label="Dónde aplica">{([['all','Toda la tienda'],['some','Productos específicos']] as const).map(([k,l])=><button type="button" role="radio" aria-checked={draft.scope===k} key={k} onClick={()=>set({scope:k})}>{l}</button>)}</div>
    {draft.scope==='some'&&(products.length?<div className="cp-products">{products.map(p=><label className="cp-product" key={p.id}><input type="checkbox" checked={draft.product_ids.includes(p.id)} onChange={e=>set({product_ids:e.target.checked?[...draft.product_ids,p.id]:draft.product_ids.filter(x=>x!==p.id)})}/><span>{p.name}</span></label>)}</div>:<p className="muted">Aún no tienes productos en «Mis productos».</p>)}</div>
   <h3 className="cp-sub">Límites <span className="muted">(opcionales)</span></h3>
   <div className="cp-grid">
    <label>Desde<input type="datetime-local" value={draft.starts_at} onChange={e=>set({starts_at:e.target.value})}/></label>
    <label>Hasta<input type="datetime-local" value={draft.ends_at} onChange={e=>set({ends_at:e.target.value})}/></label>
    <label>Usos máximos<input type="number" min={1} step={1} value={draft.max_uses} placeholder="Sin límite" onChange={e=>set({max_uses:e.target.value})}/><small className="muted">Pedidos que pueden usarlo. Un pedido cancelado libera su uso.</small></label>
    <label>Compra mínima (COP)<input type="number" min={0} step={100} value={draft.min_purchase} placeholder="Sin mínimo" onChange={e=>set({min_purchase:e.target.value})}/><small className="muted">Valor de los productos, sin envío.</small></label>
   </div>
   <label className="cp-check"><input type="checkbox" checked={draft.once_per_customer} onChange={e=>set({once_per_customer:e.target.checked})}/><span><strong>Un uso por cliente</strong><small className="muted">Se reconoce por el número de celular del pedido.</small></span></label>
   <label className="cp-check"><input type="checkbox" checked={draft.active} onChange={e=>set({active:e.target.checked})}/><span><strong>Cupón activo</strong><small className="muted">Si lo pausas, deja de aceptarse sin borrarlo.</small></span></label>
   {error&&<p className="error" role="alert">{error}</p>}
   <div className="cp-actions"><button className="primary">{busy?'Guardando…':editing?'Guardar cambios':'Crear cupón'}</button></div>
  </fieldset></form>
 </section>;
 return <div className="cp-page">
  <div className="cp-intro"><p className="muted">Crea códigos de descuento para tus landings. El cliente lo escribe en el formulario o llega con un enlace que ya lo trae puesto. Se suma a los paquetes, a los kits y al descuento por pagar en línea.</p>{!draft&&<button type="button" className="primary" onClick={()=>edit(null)}><Icon name="plus"/>Nuevo cupón</button>}</div>
  {!editing&&form}
  {!rows.length&&!draft?<section className="panel cp-empty"><span className="cp-empty-icon" aria-hidden="true"><Icon name="tag"/></span><h2>Aún no tienes cupones</h2><p className="muted">Por ejemplo, «NAVIDAD10» con 10 % de descuento en toda la tienda, o «BIENVENIDA» con $10.000 en un producto.</p><button type="button" className="primary" onClick={()=>edit(null)}><Icon name="plus"/>Crear mi primer cupón</button></section>:
  <ul className="cp-list">{rows.map(c=>{const [cls,label]=state(c);return <li key={c.id} className={'panel cp-card'+(editing===c.id?' is-editing':'')}>
   {editing===c.id?form:<>
    <div className="cp-card-main"><span className="cp-code"><Icon name="tag"/>{c.code}</span><span className={'cp-state '+cls}>{label}</span></div>
    <p className="cp-value">{c.label}</p>
    <ul className="cp-facts">
     <li>{c.product_ids?(c.product_ids.length===1?name(c.product_ids[0]):c.product_ids.length+' productos'):'Toda la tienda'}</li>
     <li>{c.uses}{c.max_uses!==null?' de '+c.max_uses:''} {c.uses===1?'uso':'usos'}</li>
     {c.min_purchase!==null&&<li>Desde {money(c.min_purchase)}</li>}
     {c.once_per_customer&&<li>Un uso por cliente</li>}
     {(c.starts_at||c.ends_at)&&<li>{c.starts_at?'Desde '+day(c.starts_at):''}{c.starts_at&&c.ends_at?' · ':''}{c.ends_at?'Hasta '+day(c.ends_at):''}</li>}
    </ul>
    <div className="cp-card-actions">
     <button type="button" className="secondary" onClick={()=>void copy(c.code)} title="Agrégalo al final del enlace de tu landing">{copied===c.code?'¡Copiado!':'Copiar ?cupon='+c.code}</button>
     <button type="button" className="secondary" disabled={busy} onClick={()=>edit(c)}><Icon name="edit"/>Editar</button>
     <button type="button" className="secondary" disabled={busy} onClick={()=>void toggle(c)}>{c.active?'Pausar':'Activar'}</button>
     <button type="button" className="secondary cp-danger" disabled={busy} onClick={()=>void remove(c)} aria-label={'Eliminar cupón '+c.code}><Icon name="trash"/></button>
    </div>
   </>}
  </li>;})}</ul>}
 </div>;
}
