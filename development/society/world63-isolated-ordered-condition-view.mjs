// Isolated client contract; not an official route or native HUD edit.
const keys=['worldEpoch','scope','session','cid','generation'];
const same=(a,b)=>a&&b&&keys.every(k=>a[k]===b[k]);
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const order=x=>Number.isSafeInteger(x)&&x>0;
const valid=x=>x&&[x.worldEpoch,x.session,x.cid].every(key)&&order(x.generation)&&
 typeof x.scope==='string'&&/^[a-f0-9]{64}$/.test(x.scope);
const meter=(value,max)=>value&&Number.isSafeInteger(value.value)&&Number.isSafeInteger(value.max)&&
 value.max>0&&value.max<=max&&value.value>=0&&value.value<=value.max?
 Object.freeze({value:value.value,max:value.max}):null;
const rejected=mode=>Object.freeze({accepted:false,mode});

export function createIsolatedOrderedConditionView({owner,render}={}){
 let active=null,revision=0;
 function paint(value){render?.(value)}
 function activate(caller,next){
  if(!owner||caller!==owner)return false;
  if(!valid(next)){active=null;revision=0;paint(null);return false;}
  if(same(active,next))return true;
  active=Object.freeze(Object.fromEntries(keys.map(k=>[k,next[k]])));revision=0;paint(null);return true;
 }
 function receive(caller,packet){
  if(caller!==owner||!active||!same(active,packet?.active))return rejected('different-life');
  // Practice/skill/aid events belong to separate projections. They cannot
  // claim this surface's watermark or produce a numeric condition.
  if(packet.source!=='isolated-current-avatar-condition-v1'||packet.status!=='committed')
   return rejected('unrecognized-source');
  if(!order(packet.revision)||packet.revision<=revision)return rejected('not-newer');
  const base=packet.current,health=meter(base?.health,100),natural=meter(base?.naturalShield,40);
  if(!health||health.max!==100||health.value===0||!natural)return rejected('invalid-condition');
  let shield=natural,protect;
  const gear=packet.worn;
  if(gear?.source==='isolated-current-issued-slots-v1'&&same(gear.active,active)&&gear.revision===packet.revision&&
      ['not-worn','unknown','verified'].includes(gear.projection?.slots?.helmet)&&
      ['not-worn','unknown','verified'].includes(gear.projection?.slots?.vest)){
   const aggregated=meter(gear.projection?.sceneCondition?.protection,100);
   const total=meter(gear.projection?.sceneCondition?.shield,140);
   if(aggregated&&total&&(gear.projection.slots.helmet==='verified'||gear.projection.slots.vest==='verified')&&
      total.value===natural.value+aggregated.value&&total.max===natural.max+aggregated.max){
    shield=total;protect=aggregated;
   }
  }
  const injury=['minor','major','requires-care'].includes(base.injury)?base.injury:null;
  const view=Object.freeze({health,shield,swimTrained:base.swimTrained===true,
   ...(injury?{injury}:{}),...(protect?{protection:protect}:{})});
  // Advance only after an accepted snapshot. Never patch together half of a
  // prior display with this view and never treat local healing as armor wear.
  revision=packet.revision;paint(view);
  return Object.freeze({accepted:true,mode:'painted'});
 }
 return Object.freeze({activate,receive});
}
