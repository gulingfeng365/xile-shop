// Only records attached to the current life may provide learned abilities.
// This is a read projection; neither location hints nor this module write life state.
const range=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
export function sceneCondition(actor,worldMs){
 const health=range(actor.health,0,100)?{value:actor.health,max:100}:null;
 const fitness=range(actor.fitness,0,100)?actor.fitness:50;
 const naturalMax=20+Math.floor(fitness/5),v=actor.vitals;
 const worn=v?.protection,validWorn=worn&&range(worn.max,1,100)&&range(worn.durability,0,worn.max);
 const shield=range(v?.natural,0,naturalMax)
  ?{value:v.natural+(validWorn?worn.durability:0),max:naturalMax+(validWorn?worn.max:0)}:null;
 const training=actor.swimming,currentLife=actor.generation??1;
 const swimTrained=typeof actor.cid==='string'&&actor.cid.length>0&&training?.actorCid===actor.cid&&
  training.generation===currentLife&&training.trained===true&&range(worldMs,0,Number.MAX_SAFE_INTEGER)&&range(training.certifiedAt,0,worldMs);
 return {health,shield,swimTrained}
}
