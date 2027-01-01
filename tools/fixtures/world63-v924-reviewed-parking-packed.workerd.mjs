import {attachNational} from './world63-map296-runtime.mjs';
import {readReviewedMapParkingFoot,readParkMapArrival,installRegisteredParkMap} from './world63-reviewed-park-handoff.mjs';
import {bundle,bundleDigest,releaseDigest} from './bundle.mjs';
const ok=(yes,msg)=>{if(!yes)throw Error(msg)};
const origin='https://xn--fjqs1p.shop', prior={fetch:async r=>new Response('prior:'+new URL(r.url).pathname)};
const worker=active=>attachNational(prior,{bundle,bundleDigest,releaseDigest,names:[],patched:{},prior:[],readRelease:()=>active?releaseDigest:null});
const request=(path,headers={})=>new Request(origin+path,{headers});
export const inactive={async test(){
 const w=worker(false);
 const r=await w.fetch(request('/health'),{},{});ok(r.status===200&&await r.text()==='prior:/health','prior delegation broken');
 const h=await w.fetch(request(bundle.prefix+'scene/pose'),{},{});ok(h.status===404,'inactive private map route not closed');
}};
export const activeAnonymous={async test(){
 const w=worker(true);let reads=0;
 const env={SOCIETY:'enabled',XILE_DB:{prepare(){reads++;throw Error('unexpected DB read without cookie')}},WORLD_CLOCK:{fetch(){throw Error('clock authorization bypass')}}};
 const r=await w.fetch(request(bundle.prefix+'scene/pose'),env,{});ok(r.status===401,'anonymous route status '+r.status);ok(reads===0,'unexpected DB read');
}};
export const wrongIdentity={async test(){
 const fakeDb={prepare(){throw Error('unexpected SQL before identity check')}};
 let provided=0;
 installRegisteredParkMap(fakeDb,async()=>{provided++;throw Error('invalid identity consulted owner')});
 const r=await readReviewedMapParkingFoot({XILE_DB:fakeDb},'unknown',{type:'vehicleParking',op:'preparePickup'},null,null,null,null);
 ok(r===null&&provided===0,'invalid input entered registered map owner');
 const h=await readParkMapArrival(fakeDb,{user:'unknown',scope:'wrong',generation:0},null,null);
 ok(h===null,'wrong identity received parking arrival');
}};
