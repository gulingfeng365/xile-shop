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
 const body=await request.json(),{user,clock,enable,req,op,pose}=body;
 const e={...bindings,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},[existingWorld63]:true};
 if(enable)e.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE=JSON.stringify(enable);
 if(op==='person'){const person=(await readState(e.XILE_DB)).state.people[user];return Response.json({person,scope:await world63VisualReturnScope(e.XILE_DB,user,person)})}
 const {pin,view,original,door,anchor,redirects}=await getView(bindings.FIXTURE_MAP),active='a'.repeat(64);
 const bind={user,pin,action:'pose',bundleDigest:'b'.repeat(64),releaseDigest:active},base=liveActor({view,original,readClock:async()=>clock,activeRelease:()=>active,redirects});
 installRegisteredParkMap(e.XILE_DB,async(env,id)=>(await base(env,{...bind,user:id})).parkingCheckpoint());
 if(op==='business')return app.fetch(new Request(req.url,{method:req.body?'POST':'GET',headers:req.headers,...req.body?{body:JSON.stringify(req.body)}:{}}),e);
 if(op==='map'){const openActor=async(env,b)=>{const a=await base(env,b);return a.record?a:{...a,initialDoor:anchor.id,migration:{ok:true,pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:door[0],y:door[1]}}}};
 const host=createOwnerScene({view,original,openActor}),origin='https://parking-map.invalid';return host(new Request(origin+'/scene/pose',{method:pose?'POST':'GET',headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json'},...pose?{body:JSON.stringify(pose)}:{}}),e,bind)}
 return new Response(null,{status:404})
 }catch(error){return Response.json({fixtureFault:String(error.stack??error)},{status:500})}}};
