// Main-thread pathfinding budgets. Exhaustion never proves a route; it only
// stops the current slice so Find Place and walking stay responsive.
export const UI_PATH_SLICE_MS=14;
export const UI_PATH_MAX_NODES=900;
export const UI_PATH_RETRY_SLICES=4;

export function createPathBudget({sliceMs=UI_PATH_SLICE_MS,maxProbes=9000,now=()=>performance.now()}={}){
 const started=now();
 let probes=0,exhausted=false;
 const deadline=started+Math.max(1,sliceMs);
 return {
  deadline,
  sliceMs,
  started,
  exhausted:()=>exhausted||probes>=maxProbes||now()>=deadline,
  remainingMs:()=>Math.max(0,deadline-now()),
  probe(){
   if(exhausted||probes>=maxProbes||now()>=deadline){exhausted=true;return false}
   probes++;
   return true;
  },
  wrap(walkable){
   return (x,y)=>{
    if(!this.probe())return false;
    return walkable(x,y);
   };
  }
 };
}

export function budgetExpired(budget){
 return !!budget&&(typeof budget.exhausted==='function'?budget.exhausted():false);
}
