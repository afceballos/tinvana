// One-click upsell (backend Upsells): after the buyer taps send, the landing offers extra units of the same product at a
// special price. One tap adds them to the same order; the server takes units and price from the published landing.
// The offer window reuses the success popup look (lead-success); Web Animations API only, no library.
export type Upsell={units:number;price:number;title:string;text:string;accept:string;decline:string;image:string;seconds:number};

export function readUpsell():Upsell|null{
 try{const u=JSON.parse(document.body.dataset.upsell||'null');return u&&typeof u.price==='number'&&u.units>0?u as Upsell:null;}catch{return null;}
}

const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

/**
 * Shows the offer and resolves true (add it) or false (no thanks, closed, or the countdown ended).
 * $unit is the unit price the buyer sees now (pack, variant): the regular value of the extra units, shown as «Antes».
 */
export function askUpsell(u:Upsell,unit:number|null,money:(v:number|null)=>string,reduced:boolean):Promise<boolean>{
 return new Promise(resolve=>{
  const regular=unit!==null?Math.round(unit*u.units*100)/100:null;const save=regular!==null&&regular>u.price?regular-u.price:0;
  const dialog=document.createElement('dialog');dialog.className='lead-success upsell-offer';dialog.setAttribute('aria-labelledby','upsell-title');dialog.setAttribute('aria-describedby','upsell-text');
  dialog.innerHTML=`<div class="ls-card up-card">${u.image?`<img class="up-image" src="${esc(u.image)}" alt="" loading="eager">`:''}<span class="up-eyebrow">Oferta solo ahora</span><h2 id="upsell-title">${esc(u.title)}</h2><p id="upsell-text">${esc(u.text)}</p>`
   +`<div class="up-price"><span>+${u.units} ${u.units===1?'unidad':'unidades'}</span><strong>${esc(money(u.price))}</strong>${save>0?`<s>${esc(money(regular))}</s><em>Ahorras ${esc(money(save))}</em>`:''}</div>`
   +(u.seconds?`<p class="up-timer" aria-live="off">La oferta termina en <strong data-up-left>${u.seconds}</strong> s</p>`:'')
   +`<button type="button" class="ls-button" data-up-yes>${esc(u.accept)}</button><button type="button" class="ls-later" data-up-no>${esc(u.decline)}</button></div>`;
  document.body.append(dialog);let done=false;let timer=0;
  const finish=(yes:boolean)=>{if(done)return;done=true;window.clearInterval(timer);const end=()=>{dialog.close();dialog.remove();resolve(yes);};
   if(reduced){end();return;}dialog.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(12px)'}],{duration:180,easing:'ease-in'}).finished.then(end,end);};
  dialog.querySelector('[data-up-yes]')!.addEventListener('click',()=>finish(true));
  dialog.querySelector('[data-up-no]')!.addEventListener('click',()=>finish(false));
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
  dialog.showModal();dialog.querySelector<HTMLElement>('[data-up-yes]')?.focus();
  if(!reduced)dialog.animate([{opacity:0,transform:'translateY(24px) scale(.96)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'});
  // Optional countdown: when it ends the order goes on without the offer.
  if(u.seconds){let left=u.seconds;const out=dialog.querySelector<HTMLElement>('[data-up-left]');timer=window.setInterval(()=>{left--;if(out)out.textContent=String(Math.max(0,left));if(left<=0)finish(false);},1000);}
 });
}
