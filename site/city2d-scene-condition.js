// Display only the last accepted server projection. No local refill, wear,
// damage, health prediction or new write is allowed on this surface.
const allowed=Object.freeze({health:100,shield:140,protection:100});
function reading(snapshot,key){
 const bar=Object.hasOwn(allowed,key)&&snapshot?.[key];
 return Number.isSafeInteger(bar?.value)&&Number.isSafeInteger(bar?.max)&&
  bar.max>0&&bar.max<=allowed[key]&&bar.value>=0&&bar.value<=bar.max?bar:null;
}

export function bindSceneCondition(panel){
 if(!panel)return ()=>{};
 const rows=Array.from(panel.querySelectorAll('meter[data-vital]')).map(meter=>({
  key:meter.dataset.vital,meter,label:meter.parentElement,count:meter.parentElement.querySelector('[data-vital-value]')
 }));
 let previous=Symbol('unread');
 return snapshot=>{
  if(snapshot===previous)return;
  previous=snapshot;
  let any=false;
  for(const {key,meter,label,count} of rows){
   const bar=reading(snapshot,key),show=bar!==null;
   if(label.hidden===show)label.hidden=!show;
   if(show){
    any=true;
    if(meter.max!==bar.max)meter.max=bar.max;
   }
   const value=bar?.value??0,text=bar?bar.value+'/'+bar.max:'';
   if(meter.value!==value)meter.value=value;
   if(count&&count.textContent!==text)count.textContent=text;
  }
  if(panel.hidden===any)panel.hidden=!any;
 };
}
