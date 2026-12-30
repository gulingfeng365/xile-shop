// An administrative frontage refresh is not an actor relocation receipt.
// The only possible short escape uses a player's explicit direction, the
// unchanged signed ground and the original ordinary movement owner.
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&
 a.every((v,i)=>Number.isFinite(v)&&v===b[i]);
export function frontageEscapePoint({point,input,obstacle,groundClear,trafficClear}){
 const magnitude=Math.hypot(...input);
 if(!Number.isFinite(magnitude)||magnitude<=.1||!obstacle(...point))return null;
 const prior=obstacle(...point);
 for(const distance of [1,2,3,4]){
  const next=point.map((v,i)=>Math.round(v+input[i]/magnitude*distance));
  if(same(next,point))continue;
  const samples=Math.ceil(Math.hypot(next[0]-point[0],next[1]-point[1])*2);
  if(samples>9||!groundClear(point,next)||!trafficClear(point,next))return null;
  // A tiny monotonic exit from the newly overlapping client obstacle, not
  // a jump to another lane, an unrelated building, or through a second solid.
  let cleared=false;
  for(let i=1;i<=samples;i++){
   const q=point.map((v,j)=>v+(next[j]-v)*i/samples),hit=obstacle(...q);
   if(hit&&(hit!==prior||cleared))return null;
   if(!hit)cleared=true;
  }
  if(cleared&&!obstacle(...next))return next;
 }
 return null;
}
export function confirmedFrontageEscape(session,receipt){
 const saved=session.saved();
 return !session.fault()&&!session.locked()&&saved?.scene==='street'&&
  saved.seq===receipt.seq+1&&same(saved.point,receipt.next)&&same(session.street(),receipt.next)?receipt.next:null;
}
export async function confirmFrontageEscape(session,point,next,stillCurrent){
 const before=session.saved();
 if(!stillCurrent()||session.locked()||before?.scene!=='street'||!same(before.point,point)||
    !same(session.street(),point)||same(point,next))return null;
 // Do not move the visible avatar before the existing original CAS accepts.
 session.mark(next);
 if(!await session.flush()||!stillCurrent())return null;
 return confirmedFrontageEscape(session,{seq:before.seq,next});
}
