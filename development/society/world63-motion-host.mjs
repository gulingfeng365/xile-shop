// Private host composition. Do not mount on stateless Workers or accept a
// browser's position as a complete surface. Production needs a single
// regional scene owner, a committed external surface and a reviewed schema.
import {createWorld63BusOwner,createWorld63PaidBusOwner} from './world63-bus-service.mjs';

// Server-local capability: sibling services may read this particular owner's
// ground and validated snapshot; neither is accepted from HTTP or serialized.
const privateScene=new WeakMap();
export const readMotionHostScene=host=>privateScene.get(host)??null;

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const validId=id=>typeof id==='string'&&id.length>0&&id.length<=128&&!/\s/.test(id);
const groups=['vehicles','parked','pedestrians','closures','seats'];
const identity=a=>JSON.stringify([a?.uid,a?.cid,a?.generation]);
const keyValid=key=>key&&typeof key.epoch==='string'&&key.epoch.length>0&&
 natural(key.revision)&&natural(key.worldVersion)&&key.worldVersion>0&&
 natural(key.worldMs)&&natural(key.motionMs)&&
 (key.vehicleId===null||validId(key.vehicleId));

// This read is authoritative only for already admitted private motion actors.
// No client-supplied society_presence rows participate. A rider with a lease
// has no independently occupied foot position. Old identities do not occupy
// space for their successor. A future sample or corrupt current actor rejects.
export async function readPrivateBusFeet(db,key){
 if(!keyValid(key))return null;
 try{
  const {results}=await db.prepare(`WITH head AS (
   SELECT version FROM society_world WHERE singleton=1 AND version=?
  ), epoch AS (
   SELECT request_id||':'||world_ms AS id,command FROM society_receipts
    WHERE actor='' AND delta=0 AND (
      (request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
    ORDER BY version DESC LIMIT 1
  )
  SELECT head.version,epoch.id AS epoch_id,m.uid,m.cid,m.generation,
   m.revision,m.motion_ms,m.world_ms,m.x,m.y,
   p.revision AS person_revision,json_type(p.body) AS person_type,
   json_extract(p.body,'$.cid') AS person_cid,
   json_type(p.body,'$.generation') AS person_generation_type,
   json_extract(p.body,'$.generation') AS person_generation,
   json_type(p.body,'$.deceased') AS deceased_type,
   json_extract(p.body,'$.lifeStatus') AS life_status
  FROM head CROSS JOIN epoch
   LEFT JOIN world63_bus_motion m ON m.world_epoch=epoch.id AND m.lease IS NULL
   LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=m.uid
  WHERE epoch.command='initial-national-world' AND epoch.id=?
  ORDER BY m.uid,m.cid,m.generation`).bind(key.worldVersion,key.epoch).all();
  if(!Array.isArray(results)||!results.length)return null;
  const feet=[],actors=new Set();
  for(const r of results){
   if(r.version!==key.worldVersion||r.epoch_id!==key.epoch)return null;
   if(r.uid===null)continue; // proven current head and no independent feet
   if(r.person_type!=='object'||!natural(r.person_revision)||r.person_revision>key.worldVersion||
      !validId(r.person_cid)||![null,'null','integer','real'].includes(r.person_generation_type)||
      !Number.isSafeInteger(r.person_generation??1)||(r.person_generation??1)<1)return null;
   if(r.person_cid!==r.cid||(r.person_generation??1)!==r.generation||
      r.deceased_type==='true'||r.life_status==='deceased')continue;
   if(!validId(r.uid)||!validId(r.cid)||!natural(r.generation)||r.generation<1||
      !natural(r.revision)||r.revision>key.revision||
      !natural(r.motion_ms)||r.motion_ms>key.motionMs||
      !natural(r.world_ms)||r.world_ms>key.worldMs||
      !Number.isFinite(r.x)||!Number.isFinite(r.y))return null;
   const actor={uid:r.uid,cid:r.cid,generation:r.generation},id=identity(actor);
   if(actors.has(id))return null;
   actors.add(id);
   feet.push({id:'private-bus-foot:'+id,actor,x:r.x,y:r.y,c:1,s:0,
    halfLength:8.25,halfWidth:8.25,level:'surface'})
  }
  return feet;
 }catch{return null}
}

// The external provider must account for all non-private bus actors,
// vehicles, parking, closures and other-service seats in a single committed
// scene. It MUST NOT relabel browser hints or missing categories as complete.
// The database read adds the actual private committed walkers; it never
// promotes the external coverage bit from false to true.
export function withPrivateBusFeet(db,readExternalSnapshot){
 if(typeof readExternalSnapshot!=='function')throw TypeError('external committed snapshot required');
 return async key=>{
  if(!keyValid(key))return null;
  let external;
  try{external=await readExternalSnapshot(key)}catch{return null}
  if(!external||Object.keys(key).some(k=>external[k]!==key[k])||
     !natural(external.version)||groups.some(g=>external.coverage?.[g]!==true)||
     !['vehicles','parked','pedestrians','closures','occupiedSeats'].every(g=>Array.isArray(external[g])))
   return null;
  // Copy before the database await. Never let an external source change the
  // snapshot behind the host after it has returned.
  let snapshot;
  try{snapshot=structuredClone(external)}catch{return null}
  const feet=await readPrivateBusFeet(db,key);
  if(feet===null)return null;
  const known=new Map(feet.map(f=>[identity(f.actor),f])),seen=new Set(),pedestrians=[];
  for(const p of snapshot.pedestrians){
   const id=p?.actor===undefined?null:identity(p.actor),foot=id&&known.get(id);
   if(foot){
    // One physical actor, not two. If both sources disagree where it is,
    // fail closed instead of choosing a convenient location.
    if(seen.has(id)||p.x!==foot.x||p.y!==foot.y||p.level!==foot.level||
       p.halfLength!==foot.halfLength||p.halfWidth!==foot.halfWidth||p.c!==foot.c||p.s!==foot.s)return null;
    seen.add(id);continue
   }
   pedestrians.push(p)
  }
  return {...snapshot,pedestrians:pedestrians.concat(feet)};
 }
}

const sleep=(ms,signal)=>new Promise(resolve=>{
 if(signal.aborted)return resolve();
 const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve()};
 const timer=setTimeout(finish,ms);
 signal.addEventListener('abort',finish,{once:true});
});

// One private owner instance for this region. A real host can call onFrame
// per committed observation, or runContinuous from its process lifecycle.
// The loop never creates a world time, invents frames or runs catch-up
// iterations after a delay; #333 reads and rechecks the external world clock.
// Disable the host entirely if no authoritative external source was provided.
export function createWorld63MotionHost({world,db,numbers,readExternalSnapshot,makeTickets,verifyAdminDuty,actorScope}){
 if(typeof readExternalSnapshot!=='function')return null;
 const options={world,db,numbers,readSnapshot:withPrivateBusFeet(db,readExternalSnapshot),verifyAdminDuty,actorScope};
 const owner=makeTickets===undefined?createWorld63BusOwner(options):createWorld63PaidBusOwner(options,makeTickets);
 if(!owner)return null;
 let running=false;
 const onFrame=env=>owner.onFrame(env);
 const host=Object.freeze({handle:owner.handle,...(owner.ticket?{ticket:owner.ticket}:{}),onFrame,
  async runContinuous(env,{signal,intervalMs=100,onObservation}={}){
   if(running)return {ok:false,code:'host-running'};
   if(env?.XILE_DB!==db||!signal||typeof signal.addEventListener!=='function'||
      !Number.isSafeInteger(intervalMs)||intervalMs<40||intervalMs>200||
      (onObservation!==undefined&&typeof onObservation!=='function'))
    return {ok:false,code:'invalid-host'};
   running=true;
   let samples=0;
   try{
    while(!signal.aborted){
     const start=performance.now();
     const result=await onFrame(env);
     samples++;
     if(onObservation)await onObservation(result);
     if(signal.aborted)break;
     // If a frame takes too long, do not replay missing historical samples.
     const elapsed=performance.now()-start;
     await sleep(Math.max(40,intervalMs-elapsed),signal);
    }
    return {ok:true,samples};
   }finally{running=false}
  }
 })
 privateScene.set(host,Object.freeze({world,readSnapshot:options.readSnapshot}));
 return host
}
