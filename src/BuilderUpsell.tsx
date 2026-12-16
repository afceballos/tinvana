import {money} from './api';
import type {Commerce,UpsellSettings} from './types';

// One-click upsell (backend Upsells): extra units of the same product at a special price, offered when the buyer taps send.
export const upsellDefaults:UpsellSettings={enabled:false,units:1,price:null,title:'¡Espera! Agrega otra unidad',text:'Aprovecha este precio especial solo ahora, en el mismo envío.',accept:'Sí, agregarla',decline:'No, gracias',image:'',seconds:0};

export function BuilderUpsell({commerce,publicPrice,images,hasKit,onChange}:{commerce:Commerce;publicPrice:number|null;images:string[];hasKit:boolean;onChange:(c:Commerce)=>void}){
 const u={...upsellDefaults,...(commerce.upsell||{})};const set=(patch:Partial<UpsellSettings>)=>onChange({...commerce,upsell:{...u,...patch}});
 const regular=publicPrice!==null?publicPrice*u.units:null;const save=regular!==null&&u.price!==null&&regular>u.price?regular-u.price:0;
 return <div className="builder-upsell">
  <label className="builder-toggle"><input type="checkbox" checked={u.enabled} onChange={e=>set({enabled:e.target.checked})}/>Ofrecer un upsell de un clic al enviar el pedido</label>
  <p className="builder-hint">Cuando el comprador toca enviar, aparece la oferta. Si acepta, las unidades se suman al mismo pedido y al mismo envío, sin llenar nada otra vez.</p>
  {u.enabled&&<>
   {hasKit&&<p className="builder-hint builder-warn" role="note">Esta landing tiene «Arma tu kit»: el upsell no se muestra con kits.</p>}
   {publicPrice===null&&<p className="builder-hint builder-warn" role="note">La landing no tiene precio público: el upsell no se muestra.</p>}
   <div className="builder-field-pair">
    <label>Unidades extra<select value={u.units} onChange={e=>set({units:Number(e.target.value)})}>{[1,2,3,4,5,6,7,8,9,10].map(n=><option key={n} value={n}>+{n} {n===1?'unidad':'unidades'}</option>)}</select></label>
    <label>Precio especial (COP)<input type="number" min="1" max="999999999" step="100" required value={u.price??''} placeholder="Ej. 29900" onChange={e=>set({price:e.target.value===''?null:Number(e.target.value)})}/></label>
   </div>
   <p className="builder-hint">{u.price===null?'Escribe el precio total de las unidades extra.':save>0?'El comprador ve «'+money(u.price)+'» en vez de '+money(regular)+' (ahorra '+money(save)+').':'Precio total de las unidades extra'+(regular!==null?'; a precio normal valen '+money(regular):'')+'.'}</p>
   <label>Título<input value={u.title} maxLength={80} onChange={e=>set({title:e.target.value})}/></label>
   <label>Texto<textarea rows={2} value={u.text} maxLength={240} onChange={e=>set({text:e.target.value})}/></label>
   <div className="builder-field-pair">
    <label>Botón para aceptar<input value={u.accept} maxLength={40} onChange={e=>set({accept:e.target.value})}/></label>
    <label>Botón para rechazar<input value={u.decline} maxLength={40} onChange={e=>set({decline:e.target.value})}/></label>
   </div>
   <div className="builder-field-pair">
    <label>Imagen<select value={images.includes(u.image)?u.image:''} onChange={e=>set({image:e.target.value})}><option value="">Principal</option>{images.slice(1).map((url,i)=><option key={url+'-'+i} value={url}>Imagen {i+2}</option>)}</select></label>
    <label>Cuenta regresiva<select value={u.seconds} onChange={e=>set({seconds:Number(e.target.value)})}><option value={0}>Apagada</option>{[15,30,45,60,90,120].map(s=><option key={s} value={s}>{s} s</option>)}</select></label>
   </div>
   {(images.includes(u.image)?u.image:images[0])&&<img className="builder-upsell-image" src={images.includes(u.image)?u.image:images[0]} alt="Imagen del upsell"/>}
   <p className="builder-hint">Si la cuenta regresiva llega a cero, el pedido sigue sin la oferta. El precio especial lo fija el servidor y no se combina con el cupón: el cupón descuenta solo el pedido original.</p>
  </>}
 </div>;
}
