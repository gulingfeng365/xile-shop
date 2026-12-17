// Read projection shared by the official scene and the trusted domain reducer.
const range=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const highestNaturalShield=40; // 20 + floor(100 / 5)
export function sceneVitals(actor){
 const fitness=range(actor.fitness,0,100)?actor.fitness:50;
 const naturalMax=20+Math.floor(fitness/5),v=actor.vitals;
 const worn=v?.protection;
 const protection=typeof worn?.key==='string'&&worn.key.length>0&&range(worn.max,1,100)&&range(worn.durability,0,worn.max)?worn:null;
 // An absent value is the original healthy default. A malformed saved value
 // must not refill a meter or silently become a valid damage state.
 const health=actor.health===undefined?100:range(actor.health,0,100)?actor.health:null;
 const natural=v?.natural===undefined?naturalMax:range(v.natural,0,highestNaturalShield)?Math.min(v.natural,naturalMax):null;
 return {health,natural,naturalMax,protection};
}
// A persisted zero is not a fresh injury (it can belong to historical life
// data). Do not infer severity from an absent or malformed health value.
export function sceneInjury(health){
 if(!range(health,1,100))return null;
 return health===1?'requires-care':health<=40?'major':health<100?'minor':'none';
}
export function sceneCondition(actor,worldMs){
 const {health,natural,naturalMax,protection}=sceneVitals(actor);
 const shield=natural===null?null:{value:natural+(protection?.durability??0),max:naturalMax+(protection?.max??0)};
 const training=actor.swimming,currentLife=actor.generation??1;
 const swimTrained=typeof actor.cid==='string'&&actor.cid.length>0&&training?.actorCid===actor.cid&&
  training.generation===currentLife&&training.trained===true&&range(worldMs,0,Number.MAX_SAFE_INTEGER)&&range(training.certifiedAt,0,worldMs);
 const injury=actor.incident?.stage==='dead'||actor.lifeStatus==='deceased'||actor.deceased===true
  ?null:sceneInjury(actor.health);
 return {health:health===null?null:{value:health,max:100},shield,swimTrained,
  ...(injury&&injury!=='none'?{injury}:{}),
  ...(protection?{protection:{value:protection.durability,max:protection.max}}:{})};
}
