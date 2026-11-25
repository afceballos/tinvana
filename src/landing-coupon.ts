// Coupons on a public landing (2026-11-25). The buyer types a code («Aplicar») or arrives with ?cupon=CODE; the server
// says whether it applies to this landing and the browser only estimates the discount on the goods. When the order is
// sent the server checks the coupon again (dates, uses, minimum purchase, one use per customer) and fixes the price.
type Applied={code:string;kind:'percent'|'fixed';value:number;min_purchase:number|null;label:string};
let applied:Applied|null=null;let lastGoods:number|null=null;
let render:()=>void=()=>{};

/** Discount of the applied coupon on these goods (0 below its minimum purchase), mirroring the server's rounding. */
export function couponOff(goods:number|null):number{
 lastGoods=goods;render();
 if(!applied||goods===null||goods<=0)return 0;if(applied.min_purchase!==null&&goods<applied.min_purchase)return 0;
 const off=applied.kind==='percent'?Math.round(goods*applied.value/100):Math.min(applied.value,goods);
 return off>=goods?0:off;
}

/** Wires the coupon field of the form. onChange recalculates the totals of the page. */
export function initCoupon(form:HTMLFormElement|null,money:(v:number|null)=>string,onChange:()=>void){
 const box=form?.querySelector<HTMLElement>('[data-coupon]');if(!form||!box)return;
 const input=box.querySelector<HTMLInputElement>('[name=coupon]')!,apply=box.querySelector<HTMLButtonElement>('[data-coupon-apply]')!;
 const toggle=box.querySelector<HTMLButtonElement>('[data-coupon-toggle]')!,row=box.querySelector<HTMLElement>('[data-coupon-row]')!,status=box.querySelector<HTMLElement>('[data-coupon-status]')!;
 const url=form.action.replace(/\/lead$/,'/coupon');let busy=false;
 const open=()=>{row.hidden=false;toggle.setAttribute('aria-expanded','true');};
 const say=(text:string,state:''|'ok'|'error'|'warn')=>{status.textContent=text;if(state)status.dataset.state=state;else delete status.dataset.state;};
 render=()=>{
  if(!applied)return;const g=lastGoods;
  if(applied.min_purchase!==null&&g!==null&&g<applied.min_purchase){say(`Cupón ${applied.code}: aplica en compras desde ${money(applied.min_purchase)}.`,'warn');return;}
  const off=g===null?0:(applied.kind==='percent'?Math.round(g*applied.value/100):Math.min(applied.value,g));
  say(`Cupón ${applied.code} aplicado: ${applied.label}`+(off>0&&g!==null&&off<g?` (−${money(off)})`:'')+'.','ok');
 };
 const set=(next:Applied|null)=>{applied=next;input.readOnly=!!next;apply.textContent=next?'Quitar':'Aplicar';box.classList.toggle('is-applied',!!next);if(!next)say('','');onChange();};
 async function check(){
  if(busy)return;if(applied){input.value='';set(null);input.focus();return;}
  const code=input.value.trim();if(!code){say('Escribe tu cupón.','error');input.focus();return;}
  busy=true;apply.disabled=true;say('Revisando el cupón…','');
  try{
   const csrf=form!.querySelector<HTMLInputElement>('[name=csrf]')?.value||'';
   const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf,Accept:'application/json'},body:JSON.stringify({code})});
   const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||'No pudimos revisar el cupón. Intenta de nuevo.');
   input.value=data.coupon.code;set(data.coupon);
  }catch(e){set(null);say((e as Error).message,'error');}
  finally{busy=false;apply.disabled=false;}
 }
 toggle.addEventListener('click',()=>{if(row.hidden){open();input.focus();}else if(!applied&&!input.value){row.hidden=true;toggle.setAttribute('aria-expanded','false');}});
 apply.addEventListener('click',()=>void check());
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();void check();}});
 input.addEventListener('input',()=>{input.value=input.value.toUpperCase().replace(/\s/g,'');if(status.dataset.state==='error')say('','');});
 form.addEventListener('lead-reset',()=>{if(applied){const keep=applied.code;applied=null;input.value=keep;void check();}});
 // Link from an ad or an influencer: ?cupon=CODE (or ?coupon=CODE) leaves the coupon applied.
 const fromLink=new URLSearchParams(location.search).get('cupon')||new URLSearchParams(location.search).get('coupon');
 if(fromLink){open();input.value=fromLink.toUpperCase().replace(/\s/g,'').slice(0,30);void check();}
}
