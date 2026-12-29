import {useEffect,useState} from 'react';
import {api,post} from './api';
import {Icon} from './ui';
import {useFeedbackState} from './Notifications';
import type {SupportSession} from './types';

// Support mode (backend SupportAccess): the superadmin works inside a customer account, without its credentials.
const clock=(iso:string)=>new Date(iso).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'});

/** Fixed bar while in support mode: whose account, why, until when, and the way out. */
export function SupportBanner({support,email}:{support:SupportSession;email:string}){
 const [busy,setBusy]=useState(false);
 async function exit(){setBusy(true);try{const r=await post<{target:string}>('/api/support/exit');window.location.assign(r.target?'/panel/admin/cuentas/'+r.target:'/panel/admin');}catch{window.location.assign('/panel/admin');}}
 // The server closes it after 60 minutes; the bar sends the superadmin back when that time comes.
 useEffect(()=>{const left=new Date(support.expires_at).getTime()-Date.now();const t=window.setTimeout(()=>window.location.assign('/panel/admin'),Math.max(1000,left+1500));return()=>window.clearTimeout(t);},[support.expires_at]);
 return <div className="support-banner" role="status"><Icon name="lock"/><div><strong>Modo soporte · {email}</strong><span>Motivo: {support.reason} · hasta las {clock(support.expires_at)} · las claves y conexiones de la cuenta no se ven ni se cambian. Cada cambio queda registrado.</span></div><button type="button" className="secondary" disabled={busy} onClick={()=>void exit()}>{busy?'Saliendo…':'Salir del modo soporte'}</button></div>;
}

/** «Superadmin → Cuenta»: enter support mode with a reason, and the one-click notice email switch (starts off). */
export function SupportCard({userId,email,disabled}:{userId:string;email:string;disabled:string|null}){
 const [reason,setReason]=useState('');const [busy,setBusy]=useState(false);const [notify,setNotify]=useState<boolean|null>(null);
 const [,setError]=useFeedbackState('error');const [,setNotice]=useFeedbackState('success');
 useEffect(()=>{api<{notify:boolean}>('/api/admin/support').then(r=>setNotify(r.notify)).catch(()=>setNotify(null));},[]);
 async function enter(){setBusy(true);setError('');try{await post('/api/admin/users/'+userId+'/support',{reason});window.location.assign('/panel/productos');}catch(e){setError((e as Error).message);setBusy(false);}}
 async function toggle(on:boolean){setNotify(on);try{const r=await api<{notify:boolean}>('/api/admin/support',{method:'PUT',body:JSON.stringify({notify:on})});setNotify(r.notify);setNotice(r.notify?'El cliente recibirá un correo cada vez que soporte entre a su cuenta.':'Aviso por correo apagado.');}catch(e){setNotify(!on);setError((e as Error).message);}}
 return <section className="panel webhook-current admin-card support-card"><div className="webhook-head"><span className="webhook-logo" aria-hidden="true"><Icon name="users"/></span><div><span className="eyebrow">Soporte</span><h2>Entrar a la cuenta</h2></div></div>
  <p className="muted">Ves y editas el panel como lo ve {email}: productos, landings, pedidos, pendientes, plantilla y tiendas. No se ven ni se cambian sus conexiones y claves (Dropi, Wompi, WhatsApp, GHL, IA, API de Conversiones), su contraseña ni el pago del plan. Dura 60 minutos y cada cambio queda en el historial.</p>
  {disabled?<p className="store-warning" role="note">{disabled}</p>:<>
   <label>Motivo del soporte<input value={reason} maxLength={300} placeholder="Ej.: la landing no publica" onChange={e=>setReason(e.target.value)}/></label>
   <button className="primary" disabled={busy||reason.trim().length<5} onClick={()=>void enter()}>{busy?'Entrando…':'Entrar como soporte'}</button>
  </>}
  <label className="builder-toggle support-notify"><input type="checkbox" checked={notify===true} disabled={notify===null} onChange={e=>void toggle(e.target.checked)}/>Avisar al cliente por correo cuando soporte entre (aplica a todas las cuentas)</label>
 </section>;
}
