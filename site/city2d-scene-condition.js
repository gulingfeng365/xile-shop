// Display only the last accepted server projection. No local refill, wear,
// damage, health prediction or new write is allowed on this surface.
// Three armor slots and one equipped shield can each contribute up to 100.
const allowed=Object.freeze({health:100,shield:140,protection:400});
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
   if(show&&meter.style&&key==='shield')meter.style.accentColor='#6ec8ff';
   if(show&&meter.style&&key==='health')meter.style.accentColor='#7ee08a';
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

// The backpack reads the same authorized condition as the HUD; worn gear is
// not a shop or cabinet item. No local comparison invents a wear event.
function describeShield(parts,bar){
 const valid=(v,limit)=>Number.isSafeInteger(v?.value)&&Number.isSafeInteger(v.max)&&
  v.value>=0&&v.value<=v.max&&v.max>0&&v.max<=limit;
 if(!bar||!valid(parts?.base,40))return '';
 const lines=['基础护盾 '+parts.base.value+'/'+parts.base.max];
 let sum=0,capacity=0;
 for(const [slot,name] of [['head','头部'],['torso','躯干'],['legs','腿部'],['riotShield','防暴盾']]){
  if(!Object.hasOwn(parts,slot))continue;
  const piece=parts[slot];
  if(!valid(piece,100))return '';
  sum+=piece.value;capacity+=piece.max;
  lines.push(name+' '+piece.value+'/'+piece.max);
 }
 return sum===bar.value&&capacity===bar.max?lines.join(' · ')+'。护具按部位生效。':'';
}
export function bindWornProtection(row,details){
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
  if(details){
   const text=bar?describeShield(snapshot.me.sceneCondition.shieldDetails,bar):'';
   if(details.textContent!==text)details.textContent=text;
   if(details.hidden!==!text)details.hidden=!text;
  }
 }
 const clear=()=>update(null,null);
 return {update,clear,suspend(snapshot){withheld=snapshot;clear()}};
}
