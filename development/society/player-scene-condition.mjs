// Read projection shared by the official scene and the trusted domain reducer.
const range=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const highestNaturalShield=40; // 20 + floor(100 / 5)
function validPiece(worn){
 return typeof worn?.key==='string'&&worn.key.length>0&&range(worn.max,1,100)&&range(worn.durability,0,worn.max)?worn:null;
}
function stackedArmor(v){
 const bag=v?.armor,pieces=[];
 if(bag&&typeof bag==='object'&&!Array.isArray(bag)){
  for(const slot of ['head','torso','legs']){
   const piece=validPiece(bag[slot]);
   if(piece)pieces.push(piece);
  }
 }
 const riot=validPiece(v?.riotShield);
 if(riot)pieces.push(riot);
 return pieces;
}
export function sceneVitals(actor){
 const fitness=range(actor.fitness,0,100)?actor.fitness:50;
 const naturalMax=20+Math.floor(fitness/5),v=actor.vitals;
 const worn=v?.protection;
 const protection=validPiece(worn);
 // An absent value is the original healthy default. A malformed saved value
 // must not refill a meter or silently become a valid damage state.
 const health=actor.health===undefined?100:range(actor.health,0,100)?actor.health:null;
 const natural=v?.natural===undefined?naturalMax:range(v.natural,0,highestNaturalShield)?Math.min(v.natural,naturalMax):null;
 return {health,natural,naturalMax,protection,armorPieces:stackedArmor(v)};
}
// A persisted zero is not a fresh injury (it can belong to historical life
// data). Do not infer severity from an absent or malformed health value.
export function sceneInjury(health){
 if(!range(health,1,100))return null;
 return health===1?'requires-care':health<=40?'major':health<100?'minor':'none';
}
export function sceneCondition(actor,worldMs){
 const {health,natural,naturalMax,protection,armorPieces}=sceneVitals(actor);
 const extra=armorPieces?.length?armorPieces:protection?[protection]:[];
 // Location armor and a legacy torso vest never stack twice for the same save.
 const extraValue=extra.reduce((n,p)=>n+p.durability,0),extraMax=extra.reduce((n,p)=>n+p.max,0);
 const shield=natural===null?null:{value:Math.min(140,natural+extraValue),max:Math.min(140,naturalMax+extraMax)};
 const training=actor.swimming,currentLife=actor.generation??1;
 const swimTrained=typeof actor.cid==='string'&&actor.cid.length>0&&training?.actorCid===actor.cid&&
  training.generation===currentLife&&training.trained===true&&range(worldMs,0,Number.MAX_SAFE_INTEGER)&&range(training.certifiedAt,0,worldMs);
 const terminal=actor.incident?.stage==='dead'||actor.lifeStatus==='deceased'||actor.deceased===true;
 const injury=terminal?null:sceneInjury(actor.health);
 // Only present the committed, identity-bound server flag. Do not expose
 // internal timing, actor IDs, proof sequence, or raw hazard records.
 const hazard=actor.sceneHazard,rescue=hazard?.rescue;
 const waterRescue=!terminal&&health===1&&typeof actor.cid==='string'&&actor.cid.length>0&&
  range(currentLife,1,Number.MAX_SAFE_INTEGER)&&hazard?.cid===actor.cid&&hazard.generation===currentLife&&
  rescue?.kind==='water'&&rescue.stage==='assisted-return'&&rescue.cid===actor.cid&&
  rescue.generation===currentLife&&range(worldMs,0,Number.MAX_SAFE_INTEGER)&&range(rescue.at,0,worldMs)
  ?'assisted-return':null;
 return {health:health===null?null:{value:health,max:100},shield,swimTrained,
  ...(injury&&injury!=='none'?{injury}:{}),
  ...(waterRescue?{waterRescue}:{}),
  ...(protection?{protection:{value:protection.durability,max:protection.max}}:{})};
}
