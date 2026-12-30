import {qa6DriveWriteAllowed,qa6DriveMapAuthorize,QA6_DRIVE_ORIGIN,qa6BindCurrentDatabase} from '../../development/society/world63-qa6-native-egress.mjs';
// Local-only Workerd/D1 integration fixture. Not referenced by production.
import {world63OwnerEntry} from '../../development/society/world63-owner-entry.mjs';
import {existingWorld63} from '../../development/society/world63-boundary.mjs';
import {readState} from '../../development/society/storage.mjs';
import {world63VisualReturnScope} from '../../development/society/world63-visual-return.mjs';
import {openMapSnapshot} from '../../site/city2d-map-reader.js';
import {nativeProjection} from '../../site/city2d-rebuild-native.js';
import {createOwnerScene} from '../../development/map-versioning/rebuild/owner-scene.mjs';
import {liveActor} from '../../development/map-versioning/rebuild/official/actor.mjs';
import {installRegisteredParkMap} from '../../development/map-versioning/rebuild/official/registered-park-handoff.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
const app=world63OwnerEntry({});let snapshot;
function getView(assets){
 const read=async p=>new Uint8Array(await(await assets.fetch('https://fixture-assets.invalid/'+p)).arrayBuffer());
 return snapshot??=(async()=>{const pin=JSON.parse(new TextDecoder().decode(await read('pin.json'))),view=await openMapSnapshot({pin,read,acceptCandidate:true});
 const world=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(m=>m[4]==='v-bean'),bay=chooseRegisteredDepotBay(world,{city:0,model}).pickup,door=[Math.round(bay.door.x),Math.round(bay.door.y)];
 const original=nativeProjection(view).streets(world),district=view.districtAt(...door),anchor=(await view.district(district)).blocks().next().value.lots[0];
 return {pin,view,original,door,anchor,redirects:new Map([[district,[null,null,null,anchor.id,null,[]]]])}})()
}
export default {async fetch(request,bindings){try{
 const body=await request.json(),{user,clock,enable,req,op,pose,token,qa6Active,late}=body;
 let e={...bindings,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},[existingWorld63]:true};
 if(enable)e.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE=JSON.stringify(enable);
 e.XILE_OWNER_UID='isolated-admin';if(qa6Active)e.WORLD63_QA6_EGRESS_ACTIVE='qa6-native-egress-v1';
 // The only test injection: after all async prechecks, immediately before
 // the actual D1 transaction that begins with our SQL authorization guard.
 // Synthetic disposable roles only, no production service or credentials.
 let injected=false;
 if(late){
  const native=bindings.XILE_DB,guards=new WeakSet();
  e.XILE_DB={prepare(sql){const q=native.prepare(sql);
    if(!sql.includes('qa6_stale_authority'))return q;
    return {bind(...params){const stmt=q.bind(...params);guards.add(stmt);return stmt}}
   },
   async batch(stmts){
    if(!injected&&guards.has(stmts[0])){
     injected=true;
     if(late==='cid')await native.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','late-replacement-cid','$.generation',2) WHERE kind='people' AND entity_id=?").bind(user).run();
     else if(late==='title')await native.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.vehicleInstanceId','late-replacement-instance') WHERE kind='people' AND entity_id=?").bind(user).run();
     else if(late==='session')await native.prepare('DELETE FROM sessions WHERE user_id=?').bind(user).run();
     else if(late==='expiry')await new Promise(r=>setTimeout(r,Math.max(0,enable.expiresAt-Date.now()+200)));
     else throw Error('unknown isolated injection');
    }
    return native.batch(stmts)
   }};
 }
 const mark=r=>{if(!late)return r;const h=new Headers(r.headers);h.set('X-Fixture-Commit-Guard-Race',injected?'1':'0');return new Response(r.body,{status:r.status,headers:h})};
 const auth=async r=>{const token=r.headers.get('cookie')?.split(/; */).find(c=>c.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);if(!token)return null;
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
  return (await e.XILE_DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').bind(hash,new Date().toISOString()).first())?.user_id??null};

 if(op==='person'){const person=(await readState(e.XILE_DB)).state.people[user];return Response.json({person,scope:await world63VisualReturnScope(e.XILE_DB,user,person)})}
 const {pin,view,original,door,anchor,redirects}=await getView(bindings.FIXTURE_MAP),active='a'.repeat(64);
 const bind={user,pin,action:'pose',bundleDigest:'b'.repeat(64),releaseDigest:active},base=liveActor({view,original,readClock:async()=>clock,activeRelease:()=>active,redirects});
 if(op==='business'){
   const r=new Request(req.url,{method:req.body?'POST':'GET',headers:req.headers,...req.body?{body:JSON.stringify(req.body)}:{}});
   if(new URL(r.url).origin===QA6_DRIVE_ORIGIN&&r.method==='POST'){
    if(!await qa6DriveWriteAllowed(r,e,auth))return Response.json({error:'qa6 scope denied'},{status:403});
    e=await qa6BindCurrentDatabase(r,e,pin);if(!e)return Response.json({error:'qa6 db denied'},{status:403})
   }
   installRegisteredParkMap(e.XILE_DB,async(env,id)=>(await base(env,{...bind,user:id})).parkingCheckpoint());
   return mark(await app.fetch(r,e));
 }
 if(op==='map'){const openActor=async(env,b)=>{const a=await base(env,b);return a.record?a:{...a,initialDoor:anchor.id,migration:{ok:true,pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:door[0],y:door[1]}}}};
 const host=createOwnerScene({view,original,openActor}),origin=QA6_DRIVE_ORIGIN;
 const r=new Request(origin+'/world63-map/test/scene/pose',{method:pose?'POST':'GET',headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json',Cookie:'__Host-xile_session='+token},...pose?{body:JSON.stringify(pose)}:{}});
 const actual=await qa6DriveMapAuthorize(auth)(r,e);if(actual!==user)return Response.json({error:'qa6 map denied'},{status:403});
 e=await qa6BindCurrentDatabase(r,e,pin);if(!e)return Response.json({error:'qa6 map db denied'},{status:403});
 return mark(await host(r,e,{...bind,user:actual}))}
 return new Response(null,{status:404})
 }catch(error){return Response.json({fixtureFault:String(error.stack??error)},{status:500})}}};
