/**
 * Emergency compatibility only; no production connection or writing.
 * Run from a development checkout with a captured actual R1098 composed
 * runtime (1d3c...), prior raw composed runtime (0344...), their verified
 * Worker public dependency directory and exact signed map.
 *
 * CITY_NATIONAL=1 XILE_REVIEW_FIXTURE_ROOT=<checkout> XILE_SIGNED_MAP_ROOT=<signed map> \
 * XILE_REVIEW_CURRENT_PACKED=<raw current .mjs> XILE_REVIEW_PRIOR_PACKED=<raw prior .mjs> \
 * XILE_REVIEW_PACKED_DEPS=<directory> node tools/verify-ordinary-old-district-forward-recovery.mjs
 * The fixture root supplies original map readers and disposable test SQLite,
 * never a deployed database. A candidate artifact is materialized only in a
 * temporary local directory and removed after testing.
 */
import assert from 'node:assert/strict';
import test,{after} from 'node:test';
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
assert.equal(process.env.CITY_NATIONAL,'1');
for(const key of ['XILE_REVIEW_FIXTURE_ROOT','XILE_SIGNED_MAP_ROOT','XILE_REVIEW_CURRENT_PACKED','XILE_REVIEW_PRIOR_PACKED','XILE_REVIEW_PACKED_DEPS'])assert(process.env[key],key+' is required');
const fixture=resolve(process.env.XILE_REVIEW_FIXTURE_ROOT),fromFixture=p=>import(pathToFileURL(join(fixture,p)).href);
const manifest=JSON.parse(readFileSync(new URL('../development/map-versioning/rebuild/official/release-candidates/ordinary-old-district-forward-recovery-r1098.json',import.meta.url),'utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
const tmp=mkdtempSync(join(tmpdir(),'ordinary-district-forward-'));after(()=>rmSync(tmp,{recursive:true,force:true}));
function rawFile(path,expected){
 const file=readFileSync(path);
 if(digest(file)===expected)return file;
 // Test-only export may be appended as a final line by local fixture;
 // verify all underlying source bytes against the independently captured hash.
 const s=file.toString(),suffixes=['\\n\\nexport {mk as createPoseHost, MY as createOwnerScene, iM as liveActor};\\n','\\n\\nexport {mk as createPoseHost};\\n'].map(q=>q.replaceAll('\\n','\n'));
 for(const ending of suffixes)if(s.endsWith(ending)){
   const prefix=s.slice(0,-ending.length);
   for(let i=0;i<4;i++){const b=Buffer.from(prefix+'\n'.repeat(i));if(digest(b)===expected)return b}
 }
 throw Error('captured runtime hash mismatch: '+expected);
}
const base=manifest.compositionWith2074,currentBytes=rawFile(process.env.XILE_REVIEW_CURRENT_PACKED,base.before),priorBytes=rawFile(process.env.XILE_REVIEW_PRIOR_PACKED,'0344be3a19761acd8c4e435721299e8b606bef0490f4e7ad8e94f727c74c468d');
let next=currentBytes.toString();
for(const [a,b]of manifest.edits){assert.equal(next.split(a).length,2);next=next.replace(a,()=>b)}
assert.equal(digest(next),base.after);
let inverse=next;for(const [a,b]of [...manifest.edits].reverse()){assert.equal(inverse.split(b).length,2);inverse=inverse.replace(b,()=>a)}
assert.equal(inverse,currentBytes.toString());
const deps=resolve(process.env.XILE_REVIEW_PACKED_DEPS);
for(const name of ['world63-reviewed-park-handoff.mjs','world63-vehicle-water-map-shared.mjs']){const source=join(deps,name);console.log(name,digest(readFileSync(source)));copyFileSync(source,join(tmp,name))}
const exports='\n\nexport {mk as createPoseHost, MY as createOwnerScene, iM as liveActor};\n';
async function materialize(name,bytes){const p=join(tmp,name);writeFileSync(p,bytes.toString()+exports);return import(pathToFileURL(p).href)}
const current=await materialize('current.mjs',currentBytes),forward=await materialize('forward.mjs',next),naked=await materialize('prior.mjs',priorBytes);
const {openMapSnapshot}=await fromFixture('site/city2d-map-reader.js');
const {database}=await fromFixture('development/map-versioning/rebuild/official/isolated.mjs');
const {retirementInventory}=await fromFixture('development/map-versioning/rebuild/official/journey-inventory.mjs');
const sha=s=>createHash('sha256').update(s).digest('hex');
const home=resolve(process.env.XILE_SIGNED_MAP_ROOT);
function snapshot(root,expected){
 const read=key=>readFileSync(join(root,key));
 const pin=JSON.parse(readFileSync(expected));
 assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
 assert.deepEqual(JSON.parse(read('pin.json')),pin);
 return openMapSnapshot({pin,read,acceptCandidate:true});
}
const pinned=await snapshot(home,
 join(home,'pin.json'));
// After the checked-in map advances, the isolated test can still use its
// measured geometry to seed an original-version owner. Paired release tests
// below always require the independently pinned original reader.
const parent=pinned.manifest.stationReview?
 {...pinned,manifest:{...pinned.manifest,stationReview:undefined}}:pinned;
const ref=parent.manifest.districts.find(d=>d.summary.streets.passages&&d.lines.filter(id=>id.startsWith('xlr-')).length>=2);
const area=await parent.district(ref.id);
const [line,removed]=area.metro.lines.filter(l=>l.id.startsWith('xlr-'));
const passage=area.passages[0];

// Isolated child: drop one other line in the same district. Never write a
// map, approval, deployment receipt, signature or identity to the checkout.
async function replacement(noPassage=false){
 const root=home,read=key=>readFileSync(join(root,key));
 const manifest=structuredClone(parent.manifest),row=manifest.districts.find(d=>d.id===ref.id);
 const path='districts/'+ref.id+'.json',district=JSON.parse(read(path));
 if(noPassage)district.passages=district.passages.filter(p=>p.id!==passage.id);
 else {
  district.metro.lines=district.metro.lines.filter(l=>l.id!==removed.id);
  district.metro.regional=district.metro.regional.filter(r=>r.line!==removed.id);
  row.lines=row.lines.filter(id=>id!==removed.id);
 }
 const stops=new Set((noPassage?passage.ends:removed.stations).map(s=>s.id));
 for(const place of district.places)for(const block of place.blocks)if(block[9]){
  const list=(Array.isArray(block[9][0])?block[9]:[block[9]]).filter(s=>!stops.has(s[1]));
  if(!list.length)block.length=9;
  else block[9]=list.length===1?list[0]:list;
 }
 const raw=Buffer.from(JSON.stringify(district));
 row.bytes=raw.length;row.digest=sha(raw);
 manifest.revision=noPassage?'isolated-before-passage':'isolated-retirement-test';
 if(!noPassage)manifest.stationReview={parent:parent.pin,retired:[removed.id]};
 const meta=Buffer.from(JSON.stringify(manifest));
 const pin={...parent.pin,revision:manifest.revision,manifestDigest:sha(meta)};
 return openMapSnapshot({pin,acceptCandidate:true,read:k=>k===path?raw:k==='manifest.json'?meta:read(k)});
}
const changed=await replacement();
const actor='isolated-rider',releaseDigest=sha('test-local-release'),bundleDigest=sha('test-local-bundle');
function setup(t,gate,view=changed,prior=parent){
 let runtime=current;
 const {db,set,d1}=database(t);set(actor);
 const tick={motionMs:80000,worldMs:5000000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 const advance=ms=>{assert(ms>=tick.motionMs);tick.worldMs+=50*(ms-tick.motionMs);tick.motionMs=ms};
 const notices=[],redirects=new Map();
 if(gate){
  redirects.set(prior.districtAt(...gate.point),[null,null,null,gate.plotId]);
  db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(actor,'street',...gate.point,0,1);
 }
 const rows=()=>db.prepare('SELECT * FROM world63_map_journeys_v1 ORDER BY revision').all();
 const row=v=>rows().find(r=>r.revision===v.pin.revision);
 const inventory=async(lines=[removed])=>{
  const {sql,params}=retirementInventory(prior.pin,lines);
  const r=await d1.prepare(sql).bind(...params).first();
  return {...r,blockedLines:JSON.parse(r.blockedLines)};
 };
 const active=()=>releaseDigest;
 function open(v){
  return runtime.liveActor({view:v,redirects,activeRelease:active,readClock:()=>({...tick}),
   onJourneyHold:code=>notices.push(code)});
 }
 const binding=(v,action,user)=>({user,action,pin:v.pin,releaseDigest,bundleDigest});
 const env={XILE_DB:d1};
 const call=v=>async(action,body=null,{status=200,user=actor,match=v.pin}={})=>{
  // A fresh instance for each request, including the post-swap restart.
  const handle=runtime.createOwnerScene({view:v,openActor:open(v)});
  const origin='https://isolated.invalid',headers={'If-Match':'"'+match.manifestDigest+'"',Origin:origin,
   'Content-Type':'application/json'};
  const request=new Request(origin+'/'+action,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  const response=await handle(request,env,binding(v,action,user));
  if(Array.isArray(status))assert(status.includes(response.status),action+' HTTP '+response.status);
  else assert.equal(response.status,status,action+' on '+v.pin.revision);
  return response.json();
 };
 async function pending(){
  const context=binding(view,'pose',actor),a=await open(view)(env,context);
  return ()=>a.finish({scope:a.scope,context,version:a.version,record:null,arrival:null});
 }
 return {db,set,rows,row,inventory,tick,advance,notices,old:call(prior),next:call(view),pending,useRuntime:r=>runtime=r};
}



const otherRef=parent.manifest.districts.find(d=>d.id!==ref.id&&d.summary.streets.passages);assert(otherRef);
const otherArea=await parent.district(otherRef.id),gate=otherArea.passages[0].ends[0],point=gate.point,oldDistrict=parent.districtAt(...point);assert.equal(oldDistrict,otherRef.id);
test('exact #2088→naked rollback red→forward-compatible old signed coordinate and prior historical provenance preserved, both admin disruptions',async t=>{
 for(const classification of [null,ref.id]){
  const map={...changed,districtAt:(x,y)=>x===point[0]&&y===point[1]?classification:changed.districtAt(x,y)},w=setup(t,gate,map,parent);
  const before=await w.old('pose'),old=w.row(parent);assert.deepEqual(before.pose.point,point);
  const accepted=await w.next('pose');assert.deepEqual(accepted.pose.point,point);assert.deepEqual(accepted.locationPending,{pin:parent.pin,district:oldDistrict,point,currentDistrict:classification});
  const original=w.rows();w.useRuntime(naked);const out=await w.next('pose',null,{status:503});assert.notEqual(out.ok,true);assert.deepEqual(w.rows(),original);assert.deepEqual((await w.old('pose')).pose,before.pose);
  w.useRuntime(forward);const restored=await w.next('pose');assert.deepEqual(restored,accepted);assert.deepEqual(await w.next('pose'),accepted);assert.deepEqual(w.rows(),original);assert.deepEqual(w.row(parent),old);assert.deepEqual((await w.old('pose')).pose,before.pose);
  if(classification===null){w.advance(w.tick.motionMs+1000);const move=await w.next('pose',{pin:map.pin,action:'move',seq:restored.pose.seq,points:[[point[0]+2,point[1]]]});assert(!move.ok);assert.deepEqual((await w.next('pose')).pose,restored.pose)}
  console.log(JSON.stringify({oldDistrict,classification,point,before:before.pose.seq,child:accepted.pose.seq,naked:'503',forward:'200'}));
 }
});
test('emergency restricts only newly discovered ordinary mismatch, keeps signed old owner and both unchanged original row/position',async t=>{
 for(const classification of [null,ref.id]){
  const map={...changed,districtAt:(x,y)=>x===point[0]&&y===point[1]?classification:changed.districtAt(x,y)},w=setup(t,gate,map,parent);
  const before=await w.old('pose'),old=w.row(parent);w.useRuntime(forward);
  const denied=await w.next('pose',null,{status:503});assert.notEqual(denied.ok,true);assert.deepEqual(w.rows(),[old]);assert.deepEqual((await w.old('pose')).pose,before.pose);
  console.log(JSON.stringify({newAdminMismatch:classification,sourceStill:w.rows().length,firstNewChild:'503'}));
 }
});
test('original same-index legitimate child and new role unaffected in forward containment',async t=>{
 const w=setup(t,gate,changed,parent);w.useRuntime(forward);
 const before=await w.old('pose'),old=w.row(parent),after=await w.next('pose');
 assert(after.ok);assert.deepEqual(after.pose.point,before.pose.point);assert.equal(after.pose.seq,before.pose.seq+1);assert.equal(after.locationPending,undefined);assert.deepEqual(w.row(parent),old);assert.deepEqual(await w.next('pose'),after);
 const stranger='other-legitimate-synthetic-role';w.set(stranger);const own=await w.next('pose',null,{user:stranger,status:[200,503]});assert(!own.locationPending);assert.notEqual(own.scope,after.scope);
 console.log(JSON.stringify({normalChild:'200',sameOriginalPoint:after.pose.point}));
});

{
const {mapFormat,newBuildingId}=await fromFixture('site/city2d-map-contract.js');
const {mapUpdate}=await fromFixture('site/city2d-map-updates.js');
const {openDistrict,readBlock}=await fromFixture('site/city2d-rebuild-district.js');
const {createFloorVisit}=await fromFixture('site/city2d-rebuild-floor.js');
const {housingFloor}=await fromFixture('site/city2d-rebuild-housing.js');
const {floorClear}=await fromFixture('site/city2d-rebuild-physics.js');
const {housingDesign}=await fromFixture('development/map-versioning/rebuild/housing-design.mjs');
const {createPoseHost}=current,{createPoseHost:forwardPoseHost}=forward;
const pin={...mapFormat,revision:'old',manifestDigest:'a'.repeat(64)};
const child={...mapFormat,revision:'new',manifestDigest:'b'.repeat(64)};
const district='YD-BC-02-D01',place='YD-BC-02/village/0005',door=newBuildingId(place,1);
const [indoor,street,revoked,nearby,fresh]='12345'.split('').map(n=>n.repeat(64));
const side={district,bounds:[7569660,7272440,2520,2160],plots:[door],streets:['street']};
const changes=[{kind:'building',id:door,layer:'buildings',before:side,after:side}];
const spec=grade=>housingDesign({type:'detached',perFloor:1,levels:2,householdSize:3,grade});
function snapshot(p,{station=false,axis=0,design=spec(2)}={}) {
  const block=[9011,10100,3,3,axis,[0,0],[0,0],1];
  const base={id:place,name:'示例村',highWater:4,blocks:[block]};
  const raw={format:mapFormat,district,city:'YD-BC-02',state:'YD-BC',specs:[design],legacy:[],places:[base]};
  if(station){
    const shoulder=station==='shoulder';
    block.push(0,[shoulder?-1:0,'station','示例站']);
    raw.metro={links:[],lines:[{id:shoulder?'xlr-through-sample':'line',stations:readBlock(raw,base,block).stations}]};
  }
  const data=openDistrict(raw);
  const view={pin:p,manifest:p===child?{amendment:{parent:pin,changes}}:{},
    cached:code=>code===district?data:null,districtFor:id=>data.locate(id)?district:null,
    districtAt:(x,y)=>data.at(x,y)?district:null,district:async()=>data,locate:async id=>data.locate(id)};
  return {view,data,initial:data.locate(door),gate:raw.metro?.lines[0].stations[0]};
}
function update(a,b) {
  return {previous:a.view,current:b.view,event:mapUpdate(a.view.pin,b.view.pin,changes)};
}
function session({view,initial}) {
  const t={revision:1,motionMs:0,paused:false};
  const authorized=new Set([indoor,revoked]);
  const host=createPoseHost({view,pin:view.pin,initial,clock:()=>t,access:(lot,key)=>authorized.has(key)?['101']:[]});
  async function send(key,body) {
    const {pin,seq}=host.read(key);
    t.motionMs+=3000;
    const reply=await host.move(key,{pin,seq,...body});
    assert(reply.ok,reply.reason);
    return reply.pose;
  }
  async function walkToRoom(key,lot) {
    await send(key,{action:'enter',door:lot.id});
    async function go(floor,target) {
      const start=host.read(key).point;
      const visit=createFloorVisit({lot,level:floor,visibleUnits:['101'],point:start});
      const route=visit.planTo(...target);
      assert(route);
      for(const point of route.slice(1))await send(key,{points:[point]});
    }
    await go(1,housingFloor(lot.spec,1).core);
    await send(key,{action:'level',level:2});
    const room=housingFloor(lot.spec,2).rooms.find(r=>r.id==='101/bedroom1');
    await go(2,room.point);
    assert.deepEqual(host.read(key).point,room.point);
  }
  return {host,send,t,authorized,walkToRoom};
}
function validRoom(pose,lot) {
  assert.equal(pose.scene,'indoor');
  assert.equal(pose.door,lot.id);
  assert.equal(pose.level,2);
  const floor=housingFloor(lot.spec,2);
  assert.deepEqual(pose.point,floor.rooms.find(r=>r.id==='101/bedroom1').point);
  assert(floorClear(lot.spec,floor,pose.point));
}


test('staged emergency containment keeps an already accepted mismatched old source across cold restore and safe revert, rejects first new mismatch without discarding original',async()=>{
 const a=snapshot(pin),origin=session(a),real=await origin.send(street,{points:[a.initial.sidewalk]}),before=origin.host.checkpoint(street),b=snapshot(child),lookup=b.view.districtAt;
 for(const replacement of [null,'YD-OTHER-DISTRICT']){
  b.view.districtAt=(x,y)=>x===real.point[0]&&y===real.point[1]?replacement:lookup(x,y);
  const accepted=createPoseHost({view:a.view,pin,resumeOnly:true,clock:()=>origin.t});
  await accepted.restore(street,before);(await accepted.stageMapChange(update(a,b))).commit();const record=accepted.checkpoint(street);assert.deepEqual(record.sourceLocation,{pin,district,point:real.point});
  const h=forwardPoseHost({view:b.view,pin:child,resumeOnly:true,clock:()=>origin.t,validScope:k=>k===street});
  assert.deepEqual(await h.restore(street,record),record.pose);assert.deepEqual(h.locationPending(street),{...record.sourceLocation,currentDistrict:replacement});
  (await h.stageMapChange(update(b,a))).commit();assert.deepEqual(h.read(street).point,real.point);assert.equal(h.locationPending(street),null);assert.deepEqual(h.checkpoint(street).sourceLocation,record.sourceLocation);
  const newOwner=forwardPoseHost({view:a.view,pin,resumeOnly:true,clock:()=>origin.t});await newOwner.restore(street,before);await assert.rejects(newOwner.stageMapChange(update(a,b)),/unavailable-street/);assert.deepEqual(newOwner.checkpoint(street),before);
 }
 const bNormal=snapshot(child),ordinary=forwardPoseHost({view:a.view,pin,resumeOnly:true,clock:()=>origin.t});await ordinary.restore(street,before);(await ordinary.stageMapChange(update(a,bNormal))).commit();assert.deepEqual(ordinary.read(street).point,real.point);assert(ordinary.checkpoint(street).pose.pin.revision==='new');assert.equal(ordinary.locationPending(street),null);
});
}

