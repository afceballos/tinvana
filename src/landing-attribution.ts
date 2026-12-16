// Where the visit came from (2026-12-16): UTM parameters and ad click ids (fbclid, gclid, ttclid) of the landing URL,
// kept in this browser for 30 days so a buyer who comes back later still counts for the ad (the last ad visit wins).
// Without ad data, the host of an external referrer. Sent with the form; the server cleans it (Attribution.php).
const KEY='tb_attribution';const DAYS=30;
const FIELDS=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'] as const;
export type Attribution=Partial<Record<(typeof FIELDS)[number]|'referrer',string>>&{landed_at?:number};

function stored():Attribution|null{
 try{const v=JSON.parse(localStorage.getItem(KEY)||'null') as Attribution|null;return v&&typeof v.landed_at==='number'&&Date.now()-v.landed_at<DAYS*86400000?v:null;}catch{return null;}
}
function referrer():string{
 try{if(!document.referrer)return '';const host=new URL(document.referrer).hostname.toLowerCase();return host&&host!==location.hostname?host:'';}catch{return '';}
}
/** Reads the URL once on load: a visit with UTM or a click id replaces what was kept. */
export function initAttribution():void{
 const q=new URLSearchParams(location.search);const found:Attribution={};
 for(const k of FIELDS){const v=q.get(k)?.trim();if(v)found[k]=v.slice(0,255);}
 if(!Object.keys(found).length)return;
 const ref=referrer();if(ref)found.referrer=ref;found.landed_at=Date.now();
 try{localStorage.setItem(KEY,JSON.stringify(found));}catch{/* private mode: it is still sent from memory */}
 current=found;
}
let current:Attribution|null=null;
/** What goes with the form: this visit's ad data, the kept one, or only the external referrer. */
export function attribution():Attribution|null{
 const v=current||stored();if(v)return v;const ref=referrer();return ref?{referrer:ref}:null;
}
