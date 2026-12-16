import {useContext,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {api,post} from './api';
import {AuthContext} from './access';
import {Icon} from './ui';
import {InlineLoading} from './Loading';
import {useFeedbackState} from './Notifications';
import type {StoreSession} from './types';
import './stores.css';

// Multi-store (2026-12-14). Each store has its own name, address, brand template, pixels and Wompi; landings and their
// orders belong to one store. The panel works on the «current» store (kept by the server in the session): the switcher in
// the sidebar changes it and reloads the page, so every screen shows that store's data.
type StoreRow={id:string;name:string;subdomain:string|null;url:string|null;primary:boolean;current:boolean;landings:number;published:number;wompi:boolean};
type View={stores:StoreRow[];current:string;limit:number|null;base:string|null;message?:string};

async function choose(id:string){await post('/api/stores/'+id+'/select');window.location.reload();}

/** Sidebar: the store the panel is working on, and a menu to change it or manage the stores. */
export function StoreSwitcher({stores,collapsed}:{stores?:StoreSession;collapsed:boolean}){
 const [open,setOpen]=useState(false);const [busy,setBusy]=useState(false);const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const close=(e:MouseEvent|KeyboardEvent)=>{if(e instanceof KeyboardEvent?e.key==='Escape':!root.current?.contains(e.target as Node))setOpen(false);};document.addEventListener('mousedown',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',close);};},[open]);
 const current=stores?.list.find(s=>s.id===stores.current)||stores?.list[0];const name=current?.name||'Mi espacio';
 return <div className="space-label store-switch" ref={root}>
  <button type="button" className="store-switch-button" aria-haspopup="menu" aria-expanded={open} title={collapsed?'Tienda: '+name:undefined} onClick={()=>setOpen(v=>!v)}>
   <span className="workspace-avatar"><img src="/brand/tinvana-origami.svg" alt=""/></span>
   <span className="store-switch-text">{name}<small>{(stores?.list.length||1)>1?'Cambiar de tienda':'Tu tienda'}</small></span>
   <Icon name="chevron" className="store-switch-chevron"/>
  </button>
  {open&&<div className="store-switch-menu" role="menu" aria-label="Tiendas">
   <span className="store-switch-title">Tus tiendas</span>
   {stores?.list.map(s=><button type="button" role="menuitemradio" aria-checked={s.id===current?.id} key={s.id} disabled={busy} onClick={async()=>{if(s.id===current?.id){setOpen(false);return;}setBusy(true);try{await choose(s.id);}catch{setBusy(false);}}}>
    <span className="store-switch-dot" aria-hidden="true">{s.name.slice(0,1).toUpperCase()}</span><span>{s.name}{s.primary&&<small>Principal</small>}</span>{s.id===current?.id&&<Icon name="check"/>}
   </button>)}
   <Link role="menuitem" to="/panel/tiendas" onClick={()=>setOpen(false)}><Icon name="store"/>Administrar tiendas</Link>
  </div>}
 </div>;
}

/** Note on screens whose settings belong to one store (template, pixels, Wompi, address) when the account has several. */
export function StoreScope({what}:{what:string}){
 const {user}=useContext(AuthContext);const s=user?.stores;if(!s||s.list.length<2)return null;
 const name=s.list.find(x=>x.id===s.current)?.name||'';
 return <p className="store-scope" role="note"><Icon name="store"/><span>{what} de la tienda <strong>«{name}»</strong>. Cada tienda tiene los suyos: cambia de tienda en el menú lateral.</span></p>;
}

/** «Mis tiendas»: create, rename, change the address of, switch to and delete stores. */
export function StoresPage(){
 const {user,setUser}=useContext(AuthContext);
 const [view,setView]=useState<View|null>(null);const [error,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');
 const [draft,setDraft]=useState<{id:string|null;name:string;subdomain:string}|null>(null);const [busy,setBusy]=useState(false);
 const load=()=>api<View>('/api/stores').then(setView).catch(e=>setError((e as Error).message));
 useEffect(()=>{void load();},[]);// eslint-disable-line react-hooks/exhaustive-deps
 // Keeps the switcher in the sidebar in step without reloading the page.
 const sync=(v:View)=>{setView(v);if(user)setUser({...user,stores:{current:v.current,list:v.stores.map(s=>({id:s.id,name:s.name,primary:s.primary}))}});};
 async function save(){if(!draft||busy)return;setBusy(true);setError('');
  try{const body={name:draft.name,subdomain:draft.subdomain.trim()||null};const v=await api<View>(draft.id?'/api/stores/'+draft.id:'/api/stores',{method:draft.id?'PUT':'POST',body:JSON.stringify(body)});
   if(!draft.id){window.location.assign('/panel/tiendas');return;}sync(v);setNotice(v.message||'Tienda guardada.');setDraft(null);}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function remove(s:StoreRow){if(!window.confirm('¿Eliminar la tienda «'+s.name+'»? Sus pedidos pasan a tu tienda principal; su marca, sus píxeles y su conexión con Wompi se borran.'))return;
  setBusy(true);setError('');try{const v=await api<View>('/api/stores/'+s.id,{method:'DELETE'});if(s.current){window.location.reload();return;}sync(v);setNotice(v.message||'Tienda eliminada.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 if(!view)return error?<p className="error" role="alert">{error}</p>:<InlineLoading title="Cargando tiendas"/>;
 const full=view.limit!==null&&view.stores.length>=view.limit;
 const form=(id:string|null)=>draft&&draft.id===id&&<form className="st-form" onSubmit={e=>{e.preventDefault();void save();}}><fieldset disabled={busy}>
  <label>Nombre de la tienda<input autoFocus required maxLength={80} value={draft.name} placeholder="Ej. Hogar Feliz" onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
  <label>Subdominio <span className="muted">(opcional)</span><span className="st-affix"><input value={draft.subdomain} maxLength={40} placeholder="hogar-feliz" spellCheck={false} autoComplete="off" onChange={e=>setDraft({...draft,subdomain:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,'')})}/>{view.base&&<b>.{view.base}</b>}</span>
   <small className="muted">{view.base?'Sus landings quedan en '+(draft.subdomain||'tu-tienda')+'.'+view.base+'/p/…':'Los subdominios solo funcionan en el dominio público de Tinbana.'}</small></label>
  <div className="st-actions"><button className="primary">{busy?'Guardando…':id?'Guardar cambios':'Crear tienda'}</button><button type="button" className="secondary" onClick={()=>setDraft(null)}>Cancelar</button></div>
 </fieldset></form>;
 return <div className="st-page">
  <div className="st-intro"><p className="muted">Cada tienda tiene su propio nombre, dirección, plantilla de marca, píxeles y cuenta de Wompi. Tus productos, Dropi, WhatsApp e IA se comparten entre todas.</p>
   <div className="st-count"><strong>{view.stores.length}{view.limit!==null?' de '+view.limit:''}</strong><span>{view.limit===null?'tiendas':'tiendas de tu plan'}</span></div>
   {!full&&!draft&&<button className="primary" onClick={()=>{setError('');setDraft({id:null,name:'',subdomain:''});}}><Icon name="plus"/>Nueva tienda</button>}</div>
  {full&&<div className="plan-lock" role="note"><Icon name="lock"/><span><strong>Llegaste al límite de tiendas de tu plan</strong><small>Para crear otra tienda, cambia a un plan con más tiendas.</small></span><Link className="secondary" to="/panel/mi-plan">Ver planes</Link></div>}
  {draft&&draft.id===null&&<section className="panel st-new" aria-label="Nueva tienda"><h2>Nueva tienda</h2>{form(null)}</section>}
  <ul className="st-list">{view.stores.map(s=><li key={s.id} className={'panel st-card'+(s.current?' is-current':'')}>
   <div className="st-head"><span className="st-avatar" aria-hidden="true">{s.name.slice(0,1).toUpperCase()}</span><div><h2>{s.name}</h2><span className="st-tags">{s.primary&&<span className="st-tag">Principal</span>}{s.current&&<span className="st-tag is-on">Trabajando aquí</span>}</span></div></div>
   {draft&&draft.id===s.id?form(s.id):<>
    <dl className="st-facts">
     <div><dt>Dirección</dt><dd>{s.url?<a href={s.url} target="_blank" rel="noreferrer">{s.url.replace(/^https?:\/\//,'')}<Icon name="external"/></a>:<span className="muted">Sin subdominio</span>}</dd></div>
     <div><dt>Landings</dt><dd>{s.landings} <span className="muted">({s.published} publicada{s.published===1?'':'s'})</span></dd></div>
     <div><dt>Wompi</dt><dd>{s.wompi?<span className="st-ok">Conectado</span>:<span className="muted">Sin conectar</span>}</dd></div>
    </dl>
    <div className="st-actions">
     {!s.current&&<button className="primary" disabled={busy} onClick={()=>void choose(s.id)}>Trabajar en esta tienda</button>}
     <button className="secondary" disabled={busy} onClick={()=>{setError('');setDraft({id:s.id,name:s.name,subdomain:s.subdomain||''});}}><Icon name="edit"/>Editar</button>
     {!s.primary&&<button className="secondary danger" disabled={busy} onClick={()=>void remove(s)}><Icon name="trash"/>Eliminar</button>}
    </div>
   </>}
  </li>)}</ul>
  <p className="muted st-help">Para que una landing pase a otra tienda, ábrela en el editor y cámbiala en «Tienda». Los pedidos siempre quedan en la tienda de la landing donde se hicieron.</p>
 </div>;
}

/** Stores of the account for the panel lists: «many» only when there is more than one, and the name of a store id. */
export function useStoreList(){
 const stores=useContext(AuthContext).user?.stores;const list=stores?.list??[];
 return {list,many:list.length>1,name:(id?:string|null)=>list.find(s=>s.id===id)?.name||''};
}
/** «Todas las tiendas» or one store, for lists of orders, leads and pendings. Nothing with a single store. */
export function StoreFilter({value,onChange}:{value:string;onChange:(id:string)=>void}){
 const {list,many}=useStoreList();if(!many)return null;
 return <label className="order-store"><Icon name="store"/><select aria-label="Tienda" value={value} onChange={e=>onChange(e.target.value)}><option value="">Todas las tiendas</option>{list.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>;
}
