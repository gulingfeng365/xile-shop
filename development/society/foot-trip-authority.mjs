// Private reducer, intentionally not mounted in world63-owner-entry.
// Inputs are constructed by server-owned identity, clock, route and sweep
// adapters. Never map presence, browser bookmarks or a request body into them.
const realSecond=50_000;
const stepMs=5_000, stride=3.6, maxSegments=128, maxRouteUnits=2600;
const maxTicks=300, horizon=300*realSecond;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER/100);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const ident=(s,c)=>s?.uid===c?.uid&&s?.generation===c?.generation;
const snapshot=c=>c&&typeof c.uid==='string'&&c.uid.length>0&&
 natural(c.generation)&&natural(c.mapRevision)&&natural(c.clock?.revision)&&
 natural(c.clock?.worldMs)&&typeof c.clock.paused==='boolean'&&
 (c.clock.paused?c.clock.rate===0:c.clock.rate===50);
const error=code=>({ok:false,code});
const result=(trip,ticks)=>({ok:true,trip,ticks});
const protect=t=>Object.freeze({...t,position:Object.freeze([...t.position]),path:t.path});
function terminate(t,phase,code){
 return protect({...t,phase,reason:code});
}

// The planner is injected by the server. It must route using the same actual
// topology as the validated sweep provider, not caller paths or raw client GPS.
export function beginFootTrip({anchor,c,destination,plan}){
 if(!snapshot(c)||c.clock.paused)return error('clock-unavailable');
 if(!ident(anchor,c)||anchor?.room!=='street'||anchor.mapRevision!==c.mapRevision||
    !natural(anchor.at)||anchor.at>c.clock.worldMs||!point(anchor.position)||
    anchor.motion!=='stationary')return error('server-anchor-unavailable');
 if(!point(destination)||typeof plan!=='function')return error('invalid-destination');
 const points=plan({from:[...anchor.position],to:[...destination],mapRevision:c.mapRevision});
 if(!Array.isArray(points)||points.length<2||points.length>maxSegments||
    !points.every(point)||!same(points[0],anchor.position)||!same(points.at(-1),destination))
  return error('no-verified-route');
 let length=0;
 for(let k=1;k<points.length;k++){
  const d=distance(points[k-1],points[k]);if(d<.01)return error('invalid-route');length+=d
 }
 if(length>maxRouteUnits)return error('route-limit');
 const path=Object.freeze(points.map(p=>Object.freeze([...p])));
 return result(protect({uid:c.uid,generation:c.generation,mapRevision:c.mapRevision,clockRevision:c.clock.revision,
  createdAt:c.clock.worldMs,checkedAt:c.clock.worldMs,phase:'walking',position:path[0],path,next:1}),0)
}

// Validation is all-or-nothing for each historical 100ms movement quantum.
// A provider may supply:
//   clear   — entire swept movement at that historical time is safe;
//   blocked — known obstacle, advance time while staying in place;
//   unknown — missing historical evidence, advance nothing and ask for proof.
// An empty present-time snapshot does not prove a historical interval clear.
// No IO, presence, claims of actual onboard state, account effects or route
// updates occur in this reducer. Persistence must CAS private state/UID.
export function materializeFootTrip(trip,c,verifySweep){
 if(!snapshot(c)||!ident(trip,c))return error('identity-or-clock-mismatch');
 if(!['walking','waiting'].includes(trip.phase))return result(trip,0);
 if(c.clock.worldMs<trip.checkedAt)return error('clock-regression');
 if(c.clock.revision!==trip.clockRevision||c.mapRevision!==trip.mapRevision)
  return result(terminate(trip,'stopped','revision-changed'),0);
 if(c.clock.paused)return result(trip,0);
 if(typeof verifySweep!=='function')return error('sweep-provider-required');
 const deadline=trip.createdAt+horizon;
 if(c.clock.worldMs>deadline&&trip.checkedAt===deadline)
  return result(terminate(trip,'stopped','trip-expired'),0);
 let cur=trip,checks=0;
 const until=Math.min(c.clock.worldMs,deadline);
 while(cur.checkedAt+stepMs<=until&&checks<maxTicks){
  const old=cur,at=old.checkedAt+stepMs, parts=[];
  let p=old.position,remaining=stride,next=old.next;
  // Preserve the actual corners. Never interpolate a shortcut across them.
  while(remaining>1e-7&&next<old.path.length){
   const q=old.path[next],d=distance(p,q);
   if(d<=remaining+1e-7){parts.push([p,q]);p=q;remaining-=d;next++}
   else {const r=[p[0]+(q[0]-p[0])*remaining/d,p[1]+(q[1]-p[1])*remaining/d];parts.push([p,r]);p=r;remaining=0}
  }
  let covered=0,proof='clear';
  for(const [from,to] of parts){
   const startWorldMs=old.checkedAt+Math.floor(covered/stride*stepMs);
   covered+=distance(from,to);
   const endWorldMs=Math.min(at,old.checkedAt+Math.max(1,Math.ceil(covered/stride*stepMs)));
   const status=verifySweep({uid:c.uid,generation:c.generation,mapRevision:c.mapRevision,
    from:[...from],to:[...to],startWorldMs,endWorldMs});
   if(status!=='clear'){proof=status==='blocked'?'blocked':'unknown';break}
  }
  if(proof==='unknown')return result(protect({...old,phase:'waiting',reason:'clearance-unverified'}),checks);
  checks++;
  cur=proof==='blocked'
   ?protect({...old,checkedAt:at,phase:'waiting',reason:'obstacle'})
   :protect({...old,checkedAt:at,position:p,next,phase:next===old.path.length?'arrived':'walking',reason:undefined});
  if(cur.phase==='arrived')return result(cur,checks);
 }
 return result(cur.checkedAt===deadline?terminate(cur,'stopped','trip-expired'):cur,checks)
}
