import {useEffect,useState} from 'react';
import {api} from './api';
import {Icon} from './ui';

// Where a sale came from (2026-12-16): the UTM and ad click ids of the landing visit (Attribution.php).
export type AttributionData={utm_source?:string;utm_medium?:string;utm_campaign?:string;utm_content?:string;utm_term?:string;fbclid?:string;gclid?:string;ttclid?:string;referrer?:string;landed_at?:number;channel?:string};
export type OriginFields={source?:string;ad_channel?:string|null;ad_campaign?:string|null;attribution?:AttributionData|null};
export const CHANNELS:Record<string,string>={meta:'Meta',google:'Google',tiktok:'TikTok',other:'Otra fuente',referral:'Otro sitio',direct:'Directo',whatsapp:'Chat de WhatsApp'};
/** Channel of an order; orders from before 2026-12-16 have none: chat orders are WhatsApp, the rest direct. */
export const channelOf=(o:OriginFields)=>o.ad_channel||(o.source==='whatsapp'?'whatsapp':'direct');

/** Small tag for the orders list: only when the sale came from an ad or a source (direct sales show nothing). */
export function OriginTag({o}:{o:OriginFields}){
 const c=channelOf(o);if(c==='direct'||c==='whatsapp')return null;
 return <span className={'order-origin origin-'+c} title={o.ad_campaign?'Campaña: '+o.ad_campaign:undefined}>{CHANNELS[c]||c}{o.ad_campaign?' · '+o.ad_campaign:''}</span>;
}

/** Channel and campaign filters of the orders list. */
export function OriginFilter({channel,campaign,onChange}:{channel:string;campaign:string;onChange:(channel:string,campaign:string)=>void}){
 const [campaigns,setCampaigns]=useState<{name:string;channel:string;orders:number}[]>([]);
 useEffect(()=>{api<{campaigns:{name:string;channel:string;orders:number}[]}>('/api/orders/campaigns').then(r=>setCampaigns(r.campaigns)).catch(()=>setCampaigns([]));},[]);
 const shown=campaigns.filter(c=>!channel||c.channel===channel);
 return <div className="order-origin-filter" role="group" aria-label="Filtrar por origen">
  <label className="order-store"><Icon name="growth"/><select aria-label="Origen" value={channel} onChange={e=>onChange(e.target.value,'')}><option value="">Todos los orígenes</option>{Object.entries(CHANNELS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
  {(shown.length>0||campaign)&&<label className="order-store"><select aria-label="Campaña" value={campaign} onChange={e=>onChange(channel,e.target.value)}><option value="">Todas las campañas</option>{campaign&&!shown.some(c=>c.name===campaign)&&<option value={campaign}>{campaign}</option>}{shown.map(c=><option key={c.channel+c.name} value={c.name}>{c.name} ({c.orders})</option>)}</select></label>}
 </div>;
}

/** «Origen de la venta» card of the order detail. */
export function OrderOrigin({o}:{o:OriginFields}){
 const c=channelOf(o);const a=o.attribution||{};
 const rows:[string,string|undefined][]=[['Campaña',a.utm_campaign],['Anuncio o contenido',a.utm_content],['Fuente',a.utm_source],['Medio',a.utm_medium],['Término',a.utm_term],['Sitio de origen',a.referrer]];
 const clicks=[a.fbclid&&'Meta (fbclid)',a.gclid&&'Google (gclid)',a.ttclid&&'TikTok (ttclid)'].filter(Boolean) as string[];
 return <section className="order-panel od-card od-origin">
  <header className="od-card-head"><span className="od-icon"><Icon name="growth"/></span><h2>Origen de la venta</h2><span className={'webhook-state '+(c==='direct'?'off':'on')}>{CHANNELS[c]||c}</span></header>
  {c==='whatsapp'&&!o.attribution?<p className="muted small">Pedido hecho en el chat de WhatsApp.</p>:!o.attribution?<p className="muted small">La visita no traía datos de anuncio (UTM ni identificador de clic). Agrega UTM a los enlaces de tus anuncios para ver aquí la campaña.</p>:
  <dl className="od-pay-facts">{rows.filter(r=>r[1]).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
   {clicks.length>0&&<div><dt>Clic de anuncio</dt><dd>{clicks.join(', ')}</dd></div>}
   {a.landed_at&&<div><dt>Llegó desde el anuncio</dt><dd>{new Date(a.landed_at).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})}</dd></div>}</dl>}
 </section>;
}
