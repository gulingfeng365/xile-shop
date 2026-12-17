// Authenticated read-only candidate. The live map does not enable it until
// its existing paid/free boarding adapter returns an authoritative seat.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {describeConfirmedApricotRide} from './confirmed-bus-rides.mjs';
import {readAuthority} from './authority-read.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
const path='/api/world/world63/society/confirmed-ride';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const reply=(value,status=200)=>Response.json(value,{status,headers});
export function confirmedRideEntry({approved=false,route=null,verifiedCurb=null}={}){
 return {async fetch(request,env){
  const url=new URL(request.url);
  if(!approved||url.pathname!==path||url.search)return reply({code:'not-open'},404);
  if(request.method!=='GET')return reply({code:'read-only'},405);
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({code:'wrong-map'},403);
  try{
   const uid=await authorizeWorld63(request,env);
   if(typeof uid!=='string')return uid;
   const auth=await readAuthority(env,uid);
   if(!auth.ok)return reply({code:auth.code},409);
   const epoch=await readWorld63Epoch(env.XILE_DB);
   const row=await env.XILE_DB.prepare(`SELECT COALESCE(json_extract(body,'$.generation'),1) AS generation,
    json_extract(body,'$.armory.case.stage') AS legal, json_extract(body,'$.incident') AS incident
    FROM society_entities WHERE kind='people' AND entity_id=? AND revision<=?`)
    .bind(uid,auth.world.version).first();
   if(!row||!epoch)return reply({code:'player-not-initialized'},409);
   const actor={uid,generation:row.generation,worldEpoch:epoch.request_id+':'+epoch.world_ms,clock:auth.clock,
    restricted:!!row.incident||['custody','criminalHold','sentence'].includes(row.legal)};
   const info=await describeConfirmedApricotRide(env.XILE_DB,actor,{route,verifiedCurb});
   // Recheck the authoritative actor/world snapshot after projecting and
   // checking the curb. An in-flight redo must not surface a previous life.
   const guard=await env.XILE_DB.prepare(`SELECT w.version
    FROM society_world w JOIN society_entities p ON p.kind='people' AND p.entity_id=?
    WHERE w.singleton=1 AND w.version=? AND p.revision<=w.version AND
      COALESCE(json_extract(p.body,'$.generation'),1)=?`).bind(uid,auth.world.version,row.generation).first();
   if(!guard)return reply({code:'world-snapshot-changed'},409);
   return reply(info,info.ok?200:409)
  }catch{return reply({code:'ride-unavailable'},503)}
 }}
}
