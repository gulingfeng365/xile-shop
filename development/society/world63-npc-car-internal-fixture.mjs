// Worker-shaped service contract. This factory is deliberately not mounted by any
// release entry or public preview. Only an isolated caller may inject its bindings.
import {settleNpcCarPurchase} from './world63-npc-car-purchase.mjs';
import {applyNpcGarageProof} from './world63-npc-private-garage.mjs';

export const npcCarFixturePath='/internal-fixture/world63/npc-car';
const headers={'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'};
const json=(data,status)=>Response.json(data,{status,headers});
const key=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(v);
const operations=new Set(['purchase','status','depart','return']);
const statusSql=`SELECT a.vehicle_id AS vehicleId,a.bay_id AS bayId,a.status,a.trip_id AS tripId,a.revision
 FROM npc_garage_assignment a
 JOIN npc_garage_identity_proof n ON n.epoch=a.epoch AND n.npc_id=a.npc_id AND n.active=1
 JOIN npc_garage_title_proof t ON t.epoch=a.epoch AND t.vehicle_id=a.vehicle_id AND t.npc_id=a.npc_id AND t.active=1
 JOIN npc_garage_bay_proof b ON b.epoch=a.epoch AND b.bay_id=a.bay_id AND b.npc_id=a.npc_id AND b.active=1
 JOIN npc_garage_world w ON w.epoch=b.epoch AND w.map_rev=b.map_rev
 WHERE a.epoch=? AND a.npc_id=? AND a.vehicle_id=?`;

export function createNpcCarInternalFixture({env,origin,authorize,clock,resolve}={}){
 if(env?.SOCIETY!=='sandbox'||env.NPC_CAR_INTERNAL_FIXTURE!=='isolated-v1'||
    !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)||
    typeof env.XILE_DB?.prepare!=='function'||[authorize,clock,resolve].some(fn=>typeof fn!=='function'))
  throw new Error('NPC car service requires the isolated loopback fixture');
 const db=env.XILE_DB;
 return {
  async fetch(req){
   try{
    const u=new URL(req.url);
    if(u.origin!==origin||u.pathname!==npcCarFixturePath||u.search)return json({error:'no-route'},404);
    if(req.method!=='POST')return json({error:'method'},405);
    if(req.headers.has('Cookie')||req.headers.has('Origin')||req.headers.has('Sec-Fetch-Site'))
     return json({error:'internal-only'},403);
    // The private NPC identity comes solely from the service credential provider.
    const actor=await authorize(req);
    if(!key(actor?.epoch)||!key(actor?.npcId))return json({error:'internal-only'},403);
    if(req.headers.get('Content-Type')!=='application/json')return json({error:'invalid-request'},400);
    const raw=await req.text();
    if(raw.length>512)return json({error:'request-too-large'},413);
    let input;
    try{input=JSON.parse(raw)}catch{return json({error:'invalid-request'},400)}
    if(!input||Object.keys(input).sort().join()!=='action,decision'||
       !operations.has(input.action)||!key(input.decision))return json({error:'invalid-request'},400);
    const state=await clock();
    if(state?.paused||!Number.isSafeInteger(state?.worldMs)||state.worldMs<0)return json({error:'clock-unavailable'},503);
    const provider=await resolve({actor,action:input.action,decision:input.decision,worldNow:state.worldMs});
    if(!provider||provider.status==='unverified')return json({error:'provider-unverified'},409);
    const context={...actor,worldNow:state.worldMs};
    if(input.action==='status'){
     if(!key(provider.vehicleId))return json({error:'provider-unverified'},409);
     const row=await db.prepare(statusSql).bind(actor.epoch,actor.npcId,provider.vehicleId).first();
     return row?json({ok:true,vehicle:row},200):json({error:'no-owned-vehicle'},404);
    }
    if(input.action==='purchase'){
     if(!key(provider.orderId))return json({error:'provider-unverified'},409);
     const order=await settleNpcCarPurchase(db,{...context,orderId:provider.orderId});
     return order?json({ok:true,order},200):json({error:'no-owned-order'},404);
    }
    if(!key(provider.proofId))return json({error:'provider-unverified'},409);
    // Bind the actual requested action inside the same consume/read queries.
    const movement=await applyNpcGarageProof(db,{...context,proofId:provider.proofId},input.action);
    return movement?json({ok:true,movement},200):json({error:'provider-unverified'},409);
   }catch(e){
    if(/insufficient funds/.test(e.message))return json({error:'budget-insufficient-or-changed'},409);
    if(/NPC car sale:|npc garage:|UNIQUE constraint|FOREIGN KEY constraint|CHECK constraint/.test(e.message))
     return json({error:'purchase-or-movement-conflict'},409);
    return json({error:'fixture-unavailable'},503);
   }
  }
 };
}
