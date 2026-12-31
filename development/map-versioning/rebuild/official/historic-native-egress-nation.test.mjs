import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {historicNativePreflightAuthority,nativeProjection,historicNativeDoor,nativeHistoricStoredOrigin,nativeHistoricExit} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
const root=process.env.XILE_SIGNED_MAP_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url)),read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true,limit:24}),lot=await view.locate('district-0-4',pin);
const raw=expand(region(simulate(0)),0,()=>{});
const oldNative=nativeProjection(view).streets(raw);
const nowNative=nativeProjection(view,{historicNativePreflight:historicNativePreflightAuthority}).streets(raw);
const proofs=JSON.parse(readFileSync(new URL('../../../../tools/fixtures/world63-historic-520-original-doors.json',import.meta.url),'utf8'));
const rows=proofs.map(r=>({...r,geometry:historicNativeDoor(nowNative.at(...r.p),r.id)})).filter(r=>r.geometry);
assert.equal(rows.length,240);
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),base='https://isolated-historic-native-nation.invalid';
const stats={sites:0,inside:0,centerExact:0,edge:0,outdoor:0,cold:0,actualPosts:0,steps:0,wrongIn:0,wrongDoor:0,rightsCreated:0};
const grounds=new Map();
async function fixture(t,origin,caseName){
 const {db,d1,set}=database(t),user='isolated-historic-'+caseName;set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const redirects=new Map([[lot.district,[null,null,null,lot.id,null,[]]]]);
 function owner(original,seed=false){
  const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects});
  const openActor=async(e,c)=>{const a=await open(e,c);return !seed||a.record?a:{...a,initialDoor:lot.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:origin[0],y:origin[1]}}}};
  return createOwnerScene({view,original,openActor});
 }
 async function send(original,body=null,seed=false){
  const res=await owner(original,seed)(new Request(base+'/scene/pose',{method:body?'POST':'GET',headers:{
   'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:base},...(body?{body:JSON.stringify(body)}:{})}),env,{user,action:'pose',pin,bundleDigest,releaseDigest});
  return {status:res.status,body:await res.json()};
 }
 const row=()=>db.prepare('SELECT seq,state_json FROM world63_map_journeys_v1').get();
 const first=await send(oldNative,null,true);
 assert.equal(first.status,200,JSON.stringify(first));assert.deepEqual(first.body.pose.point,origin);
 const committed=row(),switched=await send(nowNative);assert.equal(switched.status,200,JSON.stringify(switched));
 assert.deepEqual(switched.body.pose,first.body.pose);assert.deepEqual(row(),committed);stats.cold++;
 let last=switched.body.pose;
 async function step(points){
  clock.motionMs+=Math.max(1000,points.length*1000);clock.worldMs+=Math.round(Math.max(1000,points.length*1000)*clock.rate);
  const got=await send(nowNative,{pin,action:'move',seq:last.seq,points,acceptPrefix:true});
  assert.equal(got.status,200,JSON.stringify(got));assert.equal(got.body.ok,true,JSON.stringify({last,points,got}));
  assert.deepEqual(got.body.pose.point,points.at(-1));assert.equal(got.body.pose.seq,last.seq+1);
  last=got.body.pose;stats.steps+=points.length;stats.actualPosts++;
  const fresh=await send(nowNative);assert.deepEqual(fresh.body.pose,last);assert.equal(row().seq,last.seq);stats.cold++;
 }
 async function denied(fields){
  clock.motionMs+=1000;clock.worldMs+=1500;
  const got=await send(nowNative,{pin,seq:last.seq,...fields});assert(got.status===409||got.body.ok===false,JSON.stringify(got));
  const cold=await send(nowNative);assert.deepEqual(cold.body.pose,last);assert.equal(row().seq,last.seq);stats.cold++;
 }
 function end(){assert.equal(db.prepare('SELECT count(*) n FROM world63_formal_motion_heads').get().n,0);}
 return {step,denied,end,pose:()=>last};
}
function path(a,b){
 let p=[...a],out=[];
 for(let axis=0;axis<2;axis++)while(p[axis]!==b[axis]){
  p=[...p];p[axis]+=Math.sign(b[axis]-p[axis])*Math.min(4,Math.abs(b[axis]-p[axis]));out.push(p)
 }return out;
}
test('All 240 exact historic current-map geometry sites preserve actual original street owner and cold exit, margin, outside; old room remains unavailable',async t=>{
 for(const [n,r] of rows.entries())await t.test(r.id,async t=>{
  let g=grounds.get(r.d);if(!g){const area=await view.district(r.d,pin);g={old:streetGround(area,oldNative),now:streetGround(area,nowNative)};grounds.set(r.d,g);}
  const [x,y,w,h]=r.geometry.collisionHull,p=r.geometry.point,c=[Math.floor(x+w/2),Math.floor(y+h/2)];
  assert(g.old.clear(p,p,8)&&g.now.clear(p,p,8));
  // Any valid previous saved point must really be valid under the old
  // source, including the old vegetation. Do not invent a center position
  // occupied by an old tree; use a real open central interior point instead.
  const inside=[c,...[8,16,24,32,40].flatMap(d=>[[c[0]-d,c[1]],[c[0]+d,c[1]],[c[0],c[1]-d],[c[0],c[1]+d]])]
    .find(q=>g.old.clear(q,q,8)&&nativeHistoricStoredOrigin(nowNative.at(...q),q));
  assert(inside,JSON.stringify(r.id));if(JSON.stringify(inside)===JSON.stringify(c))stats.centerExact++;
  const i=await fixture(t,inside,n+'-inside'),steps=path(inside,p);
  assert(steps.length>4);const mid=Math.ceil(steps.length/2);
  await i.step(steps.slice(0,mid));await i.step(steps.slice(mid));assert.deepEqual(i.pose().point,p);
  await i.denied({action:'move',points:[[p[0],p[1]-40]]});stats.wrongIn++;
  await i.denied({action:'enter',door:r.id});stats.wrongDoor++;i.end();stats.inside++;
  // Previous publicly open side of newly restored wall, in its new margin.
  const edge=[p[0],y+h+2];
  assert(g.old.clear(edge,edge,8)&&nativeHistoricStoredOrigin(nowNative.at(...edge),edge));
  const e=await fixture(t,edge,n+'-edge'),ep=path(edge,p);
  await e.step(ep);assert.deepEqual(e.pose().point,p);e.end();stats.edge++;
  // An original exterior position is ordinary walkable ground. It must
  // not get the confined escape behaviour or acquire any new rights.
  const q=[[p[0]+4,p[1]],[p[0]-4,p[1]],[p[0],p[1]+4]].find(a=>g.old.clear(p,a,8)&&g.now.clear(p,a,8));
  assert(q&&!nativeHistoricExit(nowNative.at(...p),p,q));
  const o=await fixture(t,p,n+'-outside');await o.step([q]);await o.step([p]);o.end();stats.outdoor++;stats.sites++;
 });
 assert.equal(stats.sites,240);assert.equal(stats.inside,240);assert.equal(stats.edge,240);assert.equal(stats.outdoor,240);
 console.log(JSON.stringify(stats));
});
