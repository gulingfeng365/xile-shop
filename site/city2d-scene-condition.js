// Display only the last accepted server projection. No local refill, wear,
// damage, health prediction or new write is allowed on this surface.
const allowed=Object.freeze({health:100,shield:140,protection:100});
const injuryLabels=new Map([['minor','轻伤'],['major','重伤'],['requires-care','需要救助']]);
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
 const injury=panel.querySelector?.('[data-scene-injury]');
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
  if(injury){
   const health=reading(snapshot,'health');
   const label=health?.max===100&&health.value>0&&health.value<100
    ?injuryLabels.get(snapshot?.injury)??'':'';
   if(injury.textContent!==label)injury.textContent=label;
   if(injury.hidden===!!label)injury.hidden=!label;
  }
  if(panel.hidden===any)panel.hidden=!any;
 };
}
