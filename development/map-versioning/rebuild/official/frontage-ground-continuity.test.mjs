// Actual signed district, original procedural frontage and real isolated
// actor/pose owner. The dynamic storefront is a synthetic legal business
// fixture in the existing original front; no production data or writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {createNationalMap} from '../../../../site/city2d-map-reader.js';
import {createRebuildWorld} from '../../../../site/city2d-rebuild-world.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {frontage} from '../../../../site/city2d-jobs.js';
import {blocker} from '../../../../site/city2d-geometry.js';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {frontageEscapePoint,confirmFrontageEscape,confirmedFrontageEscape} from '../../../../site/city2d-reviewed-frontage-hold.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const {pin,view,original}=await linksFixture(),folder=new URL('../rail-map/',import.meta.url);
const read=p=>readFileSync(new URL(p,folder));
const point=[7894280,8353108],north=[0,-1],target=[7894280,8353106];
const lot=await view.locate('district-0-4',pin),binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-frontage.invalid',user='isolated-frontage';
async function physical(){
 const map=await createNationalMap({pin,read,acceptCandidate:true}),native=expand(region(simulate(0)),0,()=>{});
 const layer=createRebuildWorld(map),world=layer.install(native,()=>{}),{i,j}=frontage(0,0);
 assert.equal(i,9397);assert.equal(j,11601);
 assert.ok(await layer.ensure(...point));const old=world.at(...point);
 assert.equal(old.key,241656626);assert.equal(blocker('street',...point,world,true),undefined);
 assert.equal(layer.ground().lookup(i,j).changed,false);
 assert.ok(layer.ground().clear(point,point));
 // The owner's immutable original terrain does not gain a second wall from
 // a dynamic browser shop overlay; the client nevertheless sees metal now.
 native.syncFronts([{city:0,sites:[0],name:'隔离测试服务',form:1,sector:6,open:true}]);
 const fresh=world.at(...point),stop=fresh.stops['stop'+fresh.key];
 assert.equal(fresh.changed,true);assert.equal(blocker('street',...point,world,true),'metal');
 assert.deepEqual(stop.slice(0,2),[7893780,8352929]);assert.ok(Math.hypot(point[0]-stop[0],point[1]-stop[1])>500);
 const options={point,input:north,obstacle:(u,v)=>blocker('street',u,v,world,true),
  groundClear:(a,b)=>layer.ground().clear(a,b),trafficClear:()=>true};
 return {world,layer,options};
}
test('actual original frontier wall update must not choose the unrelated bus stop; only explicit signed local exit',async()=>{
 const {options}=await physical();
 assert.deepEqual(frontageEscapePoint(options),target);
 assert.equal(frontageEscapePoint({...options,input:[0,0]}),null);
 assert.equal(frontageEscapePoint({...options,input:[0,1]}),null);
 assert.equal(frontageEscapePoint({...options,groundClear:()=>false}),null);
 assert.equal(frontageEscapePoint({...options,trafficClear:()=>false}),null);
});
async function owner(t){
 const {db,d1,set}=database(t);set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[lot.district,[null,null,null,lot.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:lot.id,migration:{ok:true,
  pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:point[0],y:point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 async function call(action='pose',body=null,extra={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
  for(const [k,v] of Object.entries(extra))h.set(k,v);
  return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 let posts=0;const base='/world63-map/'+pin.revision+'/';
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null;
  if(action==='pose'&&body?.action==='move')posts++;
  return call(action,body,Object.fromEntries(new Headers(options.headers)));
 });
 const session=await openRebuildSession(binding),before=session.saved();assert.deepEqual(before.point,point);
 return {session,before,clock,posts:()=>posts,read:async()=>(await call()).json(),db};
}
test('explicit escape uses original owner once and publishes only exact signed adjacent confirmed foot',async t=>{
 const {options}=await physical(),o=await owner(t);let shown=[...point];
 const next=frontageEscapePoint(options);assert.deepEqual(next,target);
 o.clock.motionMs+=300;o.clock.worldMs+=450;
 const pending=confirmFrontageEscape(o.session,point,next,()=>true);
 assert.deepEqual(shown,point,'no initial visual relocation');
 const result=await pending;assert.deepEqual(result,target);shown=result;
 assert.deepEqual(shown,(await o.read()).pose.point);
 assert.equal((await o.read()).pose.seq,o.before.seq+1);assert.equal(o.posts(),1);
});
test('no explicit permission or original owner speed budget means no relocation',async t=>{
 const o=await owner(t);assert.equal(await confirmFrontageEscape(o.session,point,target,()=>false),null);
 assert.equal(o.posts(),0);
 assert.equal(await confirmFrontageEscape(o.session,point,target,()=>true),null);
 assert.deepEqual((await o.read()).pose.point,point);assert.equal(o.posts(),1);
});

test('original committed adjacent result arriving after tab hidden reconciles exact receipt without a second write',async t=>{
 const o=await owner(t),receipt={seq:o.before.seq,from:point,next:target};
 o.clock.motionMs+=300;o.clock.worldMs+=450;let checks=0;
 assert.equal(await confirmFrontageEscape(o.session,point,target,()=>++checks===1),null);
 assert.equal(o.posts(),1);
 assert.deepEqual(confirmedFrontageEscape(o.session,receipt),target);
 assert.equal(confirmedFrontageEscape(o.session,{...receipt,seq:receipt.seq+1}),null);
 assert.equal(confirmedFrontageEscape(o.session,{...receipt,next:point}),null);
 assert.equal(o.posts(),1);
});
