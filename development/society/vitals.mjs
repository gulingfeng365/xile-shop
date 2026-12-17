// Internal life-state reducer shared by player and NPC actors. These are
// fictional game units, not a model of physical injuries or real equipment.
const maxHealth=100;
const int=(v,min,max,fallback=min)=>Number.isSafeInteger(v)?Math.min(max,Math.max(min,v)):fallback;
const maxNatural=actor=>20+Math.floor(int(actor.fitness,0,100,50)/5);
const protection=actor=>{
 const p=actor.vitals?.protection;
 if(!p||typeof p.key!=='string'||!p.key||p.key.length>100||!Number.isSafeInteger(p.max)||p.max<1||p.max>100)return null;
 return {key:p.key,durability:int(p.durability,0,p.max),max:p.max};
};
export function actorVitals(actor){
 const naturalMax=maxNatural(actor), health=int(actor.health,0,maxHealth,maxHealth);
 const worn=protection(actor), natural=int(actor.vitals?.natural,0,naturalMax,naturalMax);
 const injury=health===0?'dead':health<=35?'severe':health<85?'light':'none';
 return {health,healthMax:maxHealth,shield:natural+(worn?.durability??0),shieldMax:naturalMax+(worn?.max??0),
  injury,natural,naturalMax,protection:worn};
}
function store(actor,v){
 actor.health=v.health;
 actor.vitals={natural:v.natural, ...(v.protection?{protection:v.protection}:{})};
 return actorVitals(actor)
}
// Call only on server-resolved gear, after the authoritative item operation.
// Removing protection preserves its current durability for the inventory caller.
export function applyVitalProtection(actor,next){
 const v=actorVitals(actor),previous=v.protection;
 if(next!==null&&(!next||!Number.isSafeInteger(next.max)||next.max<1||next.max>100||
   !Number.isSafeInteger(next.durability)||next.durability<0||next.durability>next.max||
   typeof next.key!=='string'||!next.key||next.key.length>100))throw new TypeError('invalid game gear');
 if(previous&&previous.key===next?.key)return {previous,vitals:v};
 v.protection=next&&{key:next.key,max:next.max,durability:next.durability};
 return {previous,vitals:store(actor,v)}
}
export function recoverVitals(actor,{health=0,shield=0}={}){
 const v=actorVitals(actor);
 if(!v.health)return v; // Death is handled only by the separate successor flow.
 const originalHealth=v.health,originalNatural=v.natural;
 v.health=Math.min(maxHealth,v.health+int(health,0,maxHealth));
 v.natural=Math.min(v.naturalMax,v.natural+int(shield,0,100));
 return v.health!==originalHealth||v.natural!==originalNatural?store(actor,v):v
}
export function resetVitalLife(actor){
 actor.health=maxHealth;delete actor.vitals;
 return actorVitals(actor)
}
export function applyVitalEvent(actor,{kind,points,strength=50,healthFloor=0}){
 if(!['contact','environment','submersion','criticalScene'].includes(kind)||
    !Number.isSafeInteger(points)||points<1||points>100)throw new TypeError('invalid game harm');
 const before=actorVitals(actor), after=structuredClone(before);
 if(!before.health)return {before,after,transition:null,shieldLost:0,healthLost:0};
 let force=points, bypass=0;
 if(kind==='contact'){
  force=Math.max(1,Math.round(points*(.55+int(strength,0,100,50)/100)));
 }else if(kind==='submersion'){
  bypass=points;force=0;
 }else if(kind==='environment'){
  bypass=Math.floor(points/4);
  force=points-bypass;
 }else if(kind==='criticalScene'){
  // Explicitly authored severe encounters; no weapon-specific outcome.
  if(!after.protection?.durability){ force=before.natural; bypass=points; }
  else bypass=Math.floor(points/8);
 }
 const absorbed=Math.min(force,after.protection?.durability??0);
 if(after.protection)after.protection.durability-=absorbed;
 force-=absorbed;
 const blocked=Math.min(force,after.natural);
 after.natural-=blocked;
 const floor=int(healthFloor,0,before.health);
 after.health=Math.max(floor,before.health-bypass-(force-blocked));
 const result=store(actor,after);
 return {before,after:result,transition:before.injury===result.injury?null:result.injury,
  shieldLost:before.shield-result.shield,healthLost:before.health-result.health};
}
