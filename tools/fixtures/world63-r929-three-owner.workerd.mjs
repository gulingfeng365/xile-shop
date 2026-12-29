import {attachNational} from './world63-map296-runtime.mjs';
import {processWorld} from './world63-society-owner-candidate.mjs';
import {hasVehicleWaterMap,readVehicleWaterWorld} from './world63-vehicle-water-map-shared.mjs';
import {readReviewedMapParkingFoot,readParkMapArrival} from './world63-reviewed-park-handoff.mjs';
import {bundle,bundleDigest,releaseDigest} from './bundle.mjs';
const ensure=(yes,msg)=>{if(!yes)throw Error(msg)};
const origin='https://xn--fjqs1p.shop';
const baseEnv=()=>({SOCIETY:'enabled',XILE_DB:{prepare(){throw Error('unexpected SQL before authorized owner')}},WORLD_CLOCK:{fetch(){throw Error('unexpected clock read')}},XL_MAP_296_ASSETS:{fetch(){throw Error('unexpected asset read before requested world')}}});
const request=(path,method='GET')=>new Request(origin+path,{method});
function worker(prior,active=true){return attachNational(prior,{bundle,bundleDigest,releaseDigest,names:[],patched:{},prior:[],readRelease:()=>active?releaseDigest:null})}
export const singleInstance={async test(){
 ensure(typeof processWorld==='function','compiled original society owner missing');
 const env=baseEnv(),other=baseEnv(),prior={fetch:async (r,e)=>{
  ensure(e.XILE_DB===env.XILE_DB,'physical binding changed');
  ensure(hasVehicleWaterMap(env.XILE_DB),'water provider not same external instance');
  ensure(!hasVehicleWaterMap(other.XILE_DB),'cross binding leak');
  const denied=await readReviewedMapParkingFoot(env,'wrong',{type:'vehicleParking',op:'preparePickup'},null,null,null,null);
  ensure(denied===null,'invalid parking actor admitted');return new Response('prior');
 }};
 const w=worker(prior);const r=await w.fetch(request('/api/world/world63/society','POST'),env,{});
 ensure(r.status===200&&await r.text()==='prior','original owner routing changed');
 const presence=await w.fetch(request('/api/world/world63/society/presence','POST'),env,{});
 ensure(presence.status===200,'presence original routing changed');
}};
export const privateMap={async test(){
 const env=baseEnv(),prior={fetch:async()=>new Response('prior')};const w=worker(prior);
 const r=await w.fetch(request(bundle.prefix+'scene/pose'),env,{});
 ensure(r.status===401,'anonymous route returned '+r.status);
 ensure(!hasVehicleWaterMap(env.XILE_DB),'anonymous read installed water provider');
 const denied=await readParkMapArrival(env.XILE_DB,{user:'invalid',scope:'bad',generation:0},null,null);ensure(denied===null,'invalid park receipt');
 const inactive=worker(prior,false);
 const q=await inactive.fetch(request(bundle.prefix+'scene/pose'),env,{});ensure(q.status===404,'inactive route opened');
 const p=await inactive.fetch(request('/api/world/world63/society','POST'),env,{});ensure(p.status===200&&!hasVehicleWaterMap(env.XILE_DB),'inactive provider installed');
}};
