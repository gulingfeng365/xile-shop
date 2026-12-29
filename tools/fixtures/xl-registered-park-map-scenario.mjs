// Uses the existing isolated SQLite World63 database, signed map snapshot,
// original actor store and real scene/parking commands. No network or live ID.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openMapSnapshot} from '../../site/city2d-map-reader.js';
import {nativeProjection} from '../../site/city2d-rebuild-native.js';
import {createOwnerScene} from '../../development/map-versioning/rebuild/owner-scene.mjs';
import {liveActor} from '../../development/map-versioning/rebuild/official/actor.mjs';
import {installRegisteredParkMap} from '../../development/map-versioning/rebuild/official/registered-park-handoff.mjs';

export async function openParkScenario({env,actor,door,world,clock}){
 const path='../../development/map-versioning/rebuild/',read=p=>readFile(new URL(path+'rail-map/'+p,import.meta.url));
 const pin=JSON.parse(await read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true});
 const original=nativeProjection(view).streets(world),point=[door.x,door.y],district=view.districtAt(...point);
 const anchor=(await view.district(district)).blocks().next().value.lots[0];
 const redirects=new Map([[district,[null,null,null,anchor.id,null,[]]]]);
 const source=await readFile(new URL(path+'official/journeys.sql',import.meta.url),'utf8');env.db.exec(source);
 const active='a'.repeat(64),bind={user:actor,pin,action:'pose',bundleDigest:'b'.repeat(64),releaseDigest:active};
 const base=liveActor({view,original,readClock:clock,activeRelease:()=>active,redirects});
 const call=async(body=null,override)=>{
  const openActor=async(e,c)=>{
   const a=await base(e,c);
   // The pre-existing test fixture registered this exact legal formal foot
   // at the depot door; use it as the isolated new-map starting save only.
   if(!a.record)return {...a,initialDoor:anchor.id,migration:{ok:true,pose:{mode:'national-63',version:2,
    mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:door.x,y:door.y}}};
   return override?override(a):a;
  };
  const host=createOwnerScene({view,original,openActor}),origin='https://parking-map.invalid';
  const r=await host(new Request(origin+'/scene/pose',{method:body?'POST':'GET',
   headers:{'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})}),env,bind);
  return {status:r.status,...await r.json()};
 };
 const initial=await call();assert.equal(initial.status,200);assert.deepEqual(initial.pose.point,point);
 installRegisteredParkMap(env.XILE_DB,async(e,user)=>(await base(e,{...bind,user})).parkingCheckpoint());
 return {call,pin,initial};
}
