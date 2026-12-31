// Uses the existing isolated SQLite World63 database, signed map snapshot,
// original actor store and real scene/parking commands. No network or live ID.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openMapSnapshot} from '../../site/city2d-map-reader.js';
import {openRebuildSession} from '../../site/city2d-rebuild-session.js';
import {createNationalMap} from '../../site/city2d-map-reader.js';
import {createRebuildWorld} from '../../site/city2d-rebuild-world.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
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
 // Only the isolated test uses this browser adapter. A competing tab
 // consumes the exact same original parking proof through the real owner,
 // before this browser's one original POST reaches that owner.
 async function browserHandoff(t,expected,competing){
  const prefix='/world63-map/'+pin.revision+'/',counts={posts:0,reads:0},toResponse=({status,...data})=>Response.json(data,{status});
  let committed=null;
  const f=t.mock.method(globalThis,'fetch',async(url,options={})=>{
   assert.ok(url.startsWith(prefix));const path=url.slice(prefix.length);
   if(path!=='scene/pose')return new Response(await read(path));
   if(options.body){
    counts.posts++;const body=JSON.parse(options.body);
    assert.equal(body.action,'handoff');assert.deepEqual(body.points,[]);
    if(competing){committed=await call(body);assert.equal(committed.ok,true);}
    const actual=await call(body);assert.equal(actual.status,200);
    assert.equal(actual.ok,!competing);
    assert.equal(Object.hasOwn(actual,'journey'),false,'actual POST lacks full journey snapshot');
    if(!competing)committed=actual;
    return toResponse(actual);
   }
   counts.reads++;return toResponse(await call());
  });
  try{
   const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
   assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.equal(session.locked(),false);
   assert.deepEqual(session.street(),expected);assert.equal(session.saved().seq,initial.pose.seq+1);
   assert.deepEqual(counts,{posts:1,reads:2});assert.deepEqual(committed.pose.point,expected);
   return committed;
  }finally{f.mock.restore()}
 }
 // Reuse the browser's actual signed local map/drive hull, not the
 // underlying legacy parking owner's original road approximation alone.
 async function vehicleGeometry(q){
  const map=await createNationalMap({pin,read,acceptCandidate:true}),layer=createRebuildWorld(map),scene=layer.install(world,()=>{});
  const {x,y,angle}=q.pose,dim=models[fleet[q.title.model]?.[4]];
  return !!dim&&await layer.ensure(x,y)&&layer.ready(x,y)&&clearDriveHull(scene,dim,x,y,angle);
 }
 return {call,pin,initial,browserHandoff,vehicleGeometry};
}
