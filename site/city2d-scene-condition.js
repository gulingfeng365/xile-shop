// Display only the last accepted server projection. No local refill, wear,
// damage, health prediction or new write is allowed on this surface.
const allowed=Object.freeze({health:100,shield:140,protection:100});
const injuryLabels=new Map([['minor','轻伤'],['major','重伤'],['requires-care','需要救助']]);
function reading(snapshot,key){
 const bar=Object.hasOwn(allowed,key)&&snapshot?.[key];
 return Number.isSafeInteger(bar?.value)&&Number.isSafeInteger(bar?.max)&&
  bar.max>0&&bar.max<=allowed[key]&&bar.value>=0&&bar.value<=bar.max?bar:null;
}

function injuryLabel(snapshot,health){
 return health?.max===100&&health.value>0&&health.value<100
  ?injuryLabels.get(snapshot?.injury)??'':'';
}

// Share the scene HUD's validated values, not the legacy life.health
// fallback or a locally predicted effect of a rest or care action.
export function privateRecoveryReadout(person){
 const condition=person?.sceneCondition,health=reading(condition,'health'),shield=reading(condition,'shield');
 const injury=injuryLabel(condition,health),energy=person?.energy;
 return [
  health?'生命 '+health.value+'/'+health.max+(injury?'（'+injury+'）':''):'生命未核对',
  shield?'护盾 '+shield.value+'/'+shield.max:'护盾未核对',
  Number.isFinite(energy)&&energy>=0&&energy<=100?'体力 '+Math.floor(energy*10)/10+'/100':'体力未核对'
 ].join(' · ');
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
   const label=injuryLabel(snapshot,health);
   if(injury.textContent!==label)injury.textContent=label;
   if(injury.hidden===!!label)injury.hidden=!label;
  }
  if(panel.hidden===any)panel.hidden=!any;
 };
}

// Readouts must not survive an unavailable identity or a suspended view.
export function sceneReadoutAllowed({hidden=false,formal=false,scope=null,rejected=false}={}){
 return !hidden&&!rejected&&(!formal||typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope));
}

// Only renders sampled map footing. Clearing a view never cancels a walking
// route, changes the character's location or deducts health, shield or gear.
export function bindLakeReadout(panel,status,control,dataset){
 function clear(){
  if(dataset?.water!==undefined)delete dataset.water;
  if(panel&&!panel.hidden)panel.hidden=true;
  if(status?.textContent)status.textContent='';
  if(control&&!control.disabled)control.disabled=true;
 }
 function update(footing,{trained=false,returning=false,interactive=false}={}){
  const kind=footing?.kind;
  if(kind!=='shore'&&kind!=='deep'){clear();return}
  if(dataset&&dataset.water!==kind)dataset.water=kind;
  if(panel?.hidden)panel.hidden=false;
  const depth=kind==='shore'?'湖边浅水':'湖中深水';
  const label=returning?depth+' · 辅助回岸中':kind==='shore'?depth:depth+(trained?' · 已具备游泳能力':' · 未确认游泳能力，建议回岸');
  if(status&&status.textContent!==label)status.textContent=label;
  const action=returning?'取消辅助':'辅助回岸';
  if(control&&control.textContent!==action)control.textContent=action;
  if(control&&control.disabled===interactive)control.disabled=!interactive;
 }
 return {clear,update};
}

// The ordinary map message area is reused without retaining a lake hint
// across a different surface, camera, background session or normal message.
export function bindLakeNotice(output,{now=()=>performance.now()}={}){
 let note=null;
 function forget(){note=null}
 function clear(){
  if(note&&output?.textContent===note.text)output.textContent='';
  forget()
 }
 function show(text,kind){
  if(!output||!text||!['land','shore','deep'].includes(kind))return;
  if(output.textContent!==text)output.textContent=text;
  note={text,kind,until:now()+4200};
 }
 function sync(kind,visible){
  if(!note)return;
  if(output?.textContent!==note.text){forget();return}
  if(!visible||kind!==note.kind||now()>=note.until)clear()
 }
 return {show,sync,clear,forget}
}

export function lakeBoundaryNotice(before,after,{trained=false,returning=false}={}){
 const prior=before?.kind??'land',next=after?.kind??'land';
 if(prior===next||!['land','shore','deep'].includes(prior))return null;
 if(next==='land')return '已回到岸上。';
 if(next==='shore')return returning?'已到浅水区，正在辅助回岸。':'湖边浅水 · 可以直接回岸。';
 if(next==='deep')return returning?'湖中深水 · 正在辅助回岸。':
  trained?'湖中深水 · 正在游泳。':'湖中深水 · 未确认游泳能力。';
 return null;
}

// The backpack reads the same authorized condition as the HUD; worn gear is
// not a shop or cabinet item. No local comparison invents a wear event.
export function bindWornProtection(row){
 let withheld,previous,previousScope;
 function update(snapshot,scope){
  if(snapshot===previous&&scope===previousScope)return;
  previous=snapshot;previousScope=scope;
  const readable=snapshot&&snapshot!==withheld&&typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope);
  const bar=readable?reading(snapshot.me?.sceneCondition,'protection'):null;
  if(readable)withheld=undefined;
  const value=bar?'已穿戴防具 · 耐久 '+bar.value+'/'+bar.max+
   (bar.value===0?' · 已耗尽，不再提供额外护盾':''):'';
  if(row.textContent!==value)row.textContent=value;
  if(row.hidden!==!value)row.hidden=!value;
 }
 const clear=()=>update(null,null);
 return {update,clear,suspend(snapshot){withheld=snapshot;clear()}};
}
