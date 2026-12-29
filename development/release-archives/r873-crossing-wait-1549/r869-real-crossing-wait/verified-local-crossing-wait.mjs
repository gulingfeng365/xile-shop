
// A known, swept painted-crossing exit may be temporarily occupied. Keep
// that physical obstruction separate from a failed route search. Never
// assign a position, open a crossing, skip a vehicle check or start a ride.
// The route's existing tick probes the original ground/collision predicate
// at most twice a second. Any route, scene, origin or target change drops it.
export function createVerifiedCrossingWait({now=()=>performance.now(),probeMs=500}={}){
 let job=null;
 const period=Math.max(500,Number.isFinite(probeMs)?probeMs:500);
 const valid=c=>!!c?.owner&&!!c.scene&&Array.isArray(c.from)&&c.from.length===2&&c.from.every(Number.isFinite)&&Number.isFinite(c.target?.x)&&Number.isFinite(c.target?.y);
 const matches=c=>!!job&&valid(c)&&job.owner===c.owner&&job.scene===c.scene&&job.from[0]===c.from[0]&&job.from[1]===c.from[1]&&job.target.x===c.target.x&&job.target.y===c.target.y;
 const current=c=>matches(c)?job:(job=null);
 return {
  hold(c,probe){
   if(!valid(c)||typeof probe!=='function'){job=null;return false}
   job={owner:c.owner,scene:c.scene,from:[...c.from],target:{x:c.target.x,y:c.target.y},probe,nextAt:now()+period};
   return true
  },
  pending:c=>!!current(c),
  advance(c){
   const j=current(c);if(!j)return true;
   const t=now();if(!Number.isFinite(t)||t<j.nextAt)return false;
   j.nextAt=t+period;
   let stillWaiting=false;
   try{stillWaiting=j.probe()===true}catch{/* normal planner must re-verify all movement */}
   if(stillWaiting)return false;
   job=null;return true
  },
  reset(){job=null}
 }
}
