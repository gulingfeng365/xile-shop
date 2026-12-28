// Dormant #333 seat owner candidate. Do not mount on public World63 routes.
// The ordinary movement authority is not yet unified with this isolated DB.
// No deployment, production migration, fare, public route or formal player
// storage change. Only a locally provisioned synthetic DB and exact env may
// be used. Existing paid owner/ticket gate is preserved for future integration.
import {createWorld63BusOwner} from './world63-bus-service.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
const fixtureMarker='synthetic-private-seat-owner-v1';
const key=a=>JSON.stringify([a.uid,a.cid,a.generation]);
const valid=a=>typeof a?.uid==='string'&&a.uid.length>0&&typeof a.cid==='string'&&a.cid.length>0&&
 Number.isSafeInteger(a.generation)&&a.generation>=1;
const denied=(code,status=403)=>Response.json({ok:false,code},{status,
 headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
/**
 * A server-side isolated fixture can create the real, old seat owner against
 * its own native/D1-compatible database. The approved actor list and the exact
 * fixture binding are provided by the test supervisor, never by a request.
 * Absent the shared authoritative real movement contract, this function has
 * no production mode. Do not use this free pilot as a public paid transit path.
 */
export function createProtectedIsolatedSeatOwner({env,db,world,numbers,readSnapshot,approvedActors,fixture}) {
 if(fixture!==fixtureMarker||env?.WORLD63_SEAT_OWNER_FIXTURE!==fixtureMarker||env.XILE_DB!==db||
  !db?.prepare||!Array.isArray(approvedActors)||!approvedActors.length||
  approvedActors.some(a=>!valid(a))||new Set(approvedActors.map(key)).size!==approvedActors.length||
  typeof readSnapshot!=='function')return null;
 const allowed=new Set(approvedActors.map(key));
 const owner=createWorld63BusOwner({world,db,numbers,readSnapshot});
 if(!owner)return null;
 const exact=runtime=>runtime===env&&runtime.XILE_DB===db&&runtime.WORLD63_SEAT_OWNER_FIXTURE===fixtureMarker;
 async function gate(request,runtime){
  if(!exact(runtime))return false;
  try{
   const actor=await sessionActor(request,runtime);
   return actor.ok===true&&allowed.has(key(actor))
  }catch{return false}
 }
 return Object.freeze({
  // Existing HTTP intent handler is available only to the synthetic fixture.
  // No HTTP route is installed; no request can expose the owner onFrame hook.
  async handle(request,runtime){
   return await gate(request,runtime)?owner.handle(request,runtime):denied('isolated-seat-owner-denied');
  },
  async passengerLoad(request,runtime,route){
   return await gate(request,runtime)?owner.passengerLoad(request,runtime,route):{ok:false,code:'isolated-seat-owner-denied'};
  },
  onFrame(runtime){
   return exact(runtime)?owner.onFrame(runtime):Promise.resolve({ok:false,code:'isolated-seat-owner-denied'});
  }
 });
}
