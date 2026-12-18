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

const apparelLabel=Object.freeze({helmet:'头盔',vest:'防弹衣'});

function wornLines(state){
 const rows=state?.protectionSlots,summary=reading(state,'protection');
 if(!summary||!Array.isArray(rows)||rows.length<1||rows.length>2)return null;
 const seen=new Set(),lines=[];
 let value=0,max=0;
 for(const p of rows){
  if(!Object.hasOwn(apparelLabel,p?.slot)||seen.has(p.slot)||
     !Number.isInteger(p.grade)||p.grade<1||p.grade>5||!reading({protection:p},'protection'))return null;
  seen.add(p.slot);value+=p.value;max+=p.max;
  lines.push(apparelLabel[p.slot]+' · 游戏等级 '+p.grade+' · 耐久 '+p.value+'/'+p.max+
   (p.value===0?'（已耗尽）':''))
 }
 return value===summary.value&&max===summary.max?lines:null
}

// The backpack reads the same authorized condition as the HUD; worn gear is
// not a shop or cabinet item. No local comparison invents a wear event.
export function bindWornProtection(row){
 let withheld,previous,previousScope;
 function update(snapshot,scope){
  if(snapshot===previous&&scope===previousScope)return;
  previous=snapshot;previousScope=scope;
  const readable=snapshot&&snapshot!==withheld&&typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope);
  const condition=readable?snapshot.me?.sceneCondition:null,bar=reading(condition,'protection');
  if(readable)withheld=undefined;
  const lines=wornLines(condition);
  const value=lines?'已穿戴防具 · '+lines.join('；'):bar?'已穿戴防具 · 耐久 '+bar.value+'/'+bar.max+
   (bar.value===0?' · 已耗尽，不再提供额外护盾':''):'';
  if(row.textContent!==value)row.textContent=value;
  if(row.hidden!==!value)row.hidden=!value;
 }
 const clear=()=>update(null,null);
 return {update,clear,suspend(snapshot){withheld=snapshot;clear()}};
}
