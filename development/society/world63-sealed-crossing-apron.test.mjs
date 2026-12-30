import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {streetGround} from '../../site/city2d-rebuild-ground.js';
import {clip} from '../../site/city2d-rebuild-physics.js';
import {covered} from '../map-versioning/rebuild/population/geometry.mjs';
import {readStreetProjection} from '../map-versioning/rebuild/population/scene.mjs';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {ANON_STREET_CAPS} from './world63-current-anonymous-street-reader.mjs';
const FIXTURE=process.env.XILE_ANON_STREET_RETURN_FULL_FIXTURE,pinPath=process.env.REBUILD_PIN,mapPath=process.env.REBUILD_DISTRICT;
const sha=b=>createHash('sha256').update(b).digest('hex'),epochId='national-initial-world.formal.v2',epochAt=1802479753842;
const district='YD-XL-XLC-YX',seal=1805061030409,left=seal+43433,viewer='isolated-apron-proof';
const id='anon-model-d0a951d3a6c60c9b65404cb1c60d77930a25def9123b1e62172c2f6df344aab6';
const path=[[7937772,8443379],[7937736,8443379],[7937736,8443156],[7937736,8442844],[7938264,8442844],[7938576,8442844],[7939104,8442844],[7939104,8442596.5],[7939068,8442596.5]];
const a=path[2],b=path[3];
function fixture(){
 const raw=readFileSync(mapPath),pin=JSON.parse(readFileSync(pinPath));assert.equal(sha(raw),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');
 const map=openDistrict(JSON.parse(raw)),ground=streetGround(map),lot=map.locate('xlb-yd-xl-xlc-main-0001-12bh');
 assert.equal(lot.name,'喜乐城沿街店铺 49661号');assert.deepEqual(lot.point,path.at(-1));
 const index=JSON.parse(readFileSync(join(FIXTURE,'index.json'))),objects=new Map();
 for(const [k,v] of Object.entries(index)){const raw=readFileSync(join(FIXTURE,k+'.bin'));assert.equal(raw.length,v.len);assert.equal(sha(raw),v.sha);objects.set(v.key,raw)}
 const head=JSON.parse(readFileSync(join(FIXTURE,'head.bin')));assert.equal(head.sequence,2);assert.equal(head.target,seal);
 const reads=[],archive={async get(k){reads.push(k);const v=objects.get(k);return v?{size:v.length,arrayBuffer:async()=>v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength)}:null}};
 const context={ownerScope:viewer},subject={cid:'isolated-qa-apron',generation:1,epochId,epochAt},view={pin,districtAt:()=>district,district:async()=>map,locate:async id=>map.locate(id)};
 const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',
  XILE_CURRENT_LIFE_R2:archive,WORLD63_NATIONAL_LIFE_INPUTS:archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);
   return {bind(...args){return {all:async()=>({success:true,results:materialize?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
 let materialize=false;
 const read=async(t,mode='live-v1',shift=0,omit=false)=>{
  materialize=omit;const owner={verified:true,scope:viewer,version:1,worldVersion:6644,subject,mobility:{},releaseDigest:'fixture',
   clock:{worldMs:t,paused:false,rate:50},record:{scope:viewer,subject,pin,ground:{pose:{pin,scene:'street',district,point:lot.point.slice()}}}};
  const readOwner=process.env.XILE_RETURN_SCENE_BUNDLE?(await import(pathToFileURL(process.env.XILE_RETURN_SCENE_BUNDLE))).readStreetProjection:readStreetProjection;
  return readOwner({env,context,body:{mode},owner,view,recheck:async()=>({...owner,record:{...owner.record,ground:{pose:{...owner.record.ground.pose,point:[lot.point[0]+shift,lot.point[1]]}}}})});
 };
 return {map,ground,lot,read,reads,bytes:()=>reads.reduce((n,k)=>n+(objects.get(k)?.length??0),0)};
}
function surfaces(map,u,v){
 const blocks=map.around([Math.min(u[0],v[0])-8,Math.min(u[1],v[1])-8,Math.abs(v[0]-u[0])+16,Math.abs(v[1]-u[1])+16]);
 return {blocks,walks:blocks.flatMap(t=>t.walks),crossings:blocks.flatMap(t=>t.crossings),aprons:blocks.flatMap(t=>t.aprons??[]),bays:blocks.flatMap(t=>t.lots.flatMap(l=>l.bays))};
}
test('original signed pair of measured crossing aprons exactly closes this real path, never permits adjacent unmarked driving-lane or parking strip',{skip:!FIXTURE||!pinPath||!mapPath},()=>{
 const f=fixture(),s=surfaces(f.map,a,b);
 assert.ok(s.aprons.some(r=>r.join()=== '7937712,8442868,48,60'));
 assert.ok(s.aprons.some(r=>r.join()=== '7937712,8443072,48,60'));
 assert.equal(covered(a,b,[...s.walks,...s.crossings]),false,'old omitted both signed pedestrian connectors');
 assert.equal(covered(a,b,[...s.walks,...s.crossings,...s.aprons]),true);
 assert.ok(f.ground.clear(a,b));assert.ok(!s.bays.some(r=>clip(r,a,b,8)));
 const other=[a[0]+48,a[1]],otherEnd=[b[0]+48,b[1]],surface=surfaces(f.map,other,otherEnd);
 assert.equal(covered(other,otherEnd,[...surface.walks,...surface.crossings,...surface.aprons]),false,'parallel unmarked shortcut remains forbidden');
 assert.ok(!s.aprons.some(r=>r[0]<=other[0]&&r[0]+r[2]>=other[0]));
 // Verify an actual signed parking bay center remains distinct from public
 // pedestrian rectangles (not widened into a parking-strip permission).
 const bay=f.map.around([a[0]-300,a[1]-500,600,1000]).flatMap(t=>t.lots.flatMap(l=>l.bays)).find(r=>r[2]>0&&r[3]>0);
 assert.ok(bay);const point=[bay[0]+bay[2]/2,bay[1]+bay[3]/2],ss=surfaces(f.map,point,point);
 assert.ok(clip(bay,point,point,8));assert.equal(covered(point,point,[...ss.walks,...ss.crossings,...ss.aprons]),false);
});
test('genuine sealed model shopping return becomes eligible on the exact original nine-point public route without additional R2 reads or actual identity',{skip:!FIXTURE||!pinPath||!mapPath,timeout:30000},async()=>{
 const f=fixture(),r=await f.read(left);assert.ok(r.ok&&r.available,JSON.stringify({reason:r.reason}));
 const p=r.plans.find(p=>p.modelId===id);assert.ok(p,'old reader omitted a real sealed route at measured apron gap');
 assert.equal(p.direction,'return');assert.equal(p.intent,'shopping');assert.deepEqual(p.pathPoints,path);assert.deepEqual(p.routeSegments,[5,8]);
 assert.ok(r.plans.some(q=>q.modelId.startsWith('anon-model-19d32cd'))&&r.plans.some(q=>q.modelId.startsWith('anon-model-9475428')),'previous already eligible routes retained');
 for(let k=1;k<path.length;k++){
  const a=path[k-1],b=path[k],s=surfaces(f.map,a,b);
  assert.ok(f.ground.clear(a,b));assert.ok(!s.bays.some(r=>clip(r,a,b,8)));
  if(k>1&&k<path.length-1)assert.ok(covered(a,b,[...s.walks,...s.crossings,...s.aprons]));
 }
 const q=sampleAnonymousCurrentStreetPlan(p,r,left),next=sampleAnonymousCurrentStreetPlan(p,r,left+1000);
 assert.ok(q&&next&&q.id===next.id&&q.formalPresence===false&&!q.solid&&!q.interactable);
 assert.ok(Math.hypot(q.x-next.x,q.y-next.y)>0&&f.ground.clear([q.x,q.y],[next.x,next.y]));
 assert.ok(r.plans.length<=ANON_STREET_CAPS.plans&&r.routeAttempts<=ANON_STREET_CAPS.routeAttempts&&r.lanesRead<=ANON_STREET_CAPS.lanes);
 assert.equal(r.routeAttempts,5);assert.equal(f.reads.length,13);assert.equal(f.bytes(),348490);
 assert.equal(r.actualPositions,null);assert.equal(r.actualAttendance,null);assert.equal(r.formalWrites,0);
 assert.equal(sampleAnonymousCurrentStreetPlan(p,r,seal+300001),null);
 assert.equal((await f.read(left,'live-v1',421)).ok,false);
 assert.equal((await f.read(left,'live-v1',0,true)).plans.length,0);
 console.log(JSON.stringify({actualSeal:2,originalMapApron:true,newModelRoutePoints:p.pathPoints.length,verifiedSegments:p.routeSegments,originalExistingRoutesRetained:true,routePlans:r.plans.length,gets:13,bytes:348490,routeAttempts:5,formalWrites:0}));
});
