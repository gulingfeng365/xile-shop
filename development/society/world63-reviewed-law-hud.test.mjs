import * as assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createReviewedLawHud} from '../../site/city2d-law.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(readFileSync(new URL('./world63-reviewed-law-hud-current.json',import.meta.url),'utf8'));
const emptyRoleManifest=JSON.parse(readFileSync(new URL('./world63-reviewed-law-empty-role-current.json',import.meta.url),'utf8'));
function priorVariant(value,pairs){
 for(const [before,after] of [...pairs].reverse()){
  assert.equal(value.split(after).length,2);value=value.replace(after,before);
 }
 return value;
}
const current=priorVariant(readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8'),emptyRoleManifest.cityPatches);
let original=current;
for(const [old,next] of [...manifest.cityPatches].reverse()){
 assert.equal(original.split(next).length,2);
 original=original.replace(next,old);
}
const ownerSource=readFileSync(new URL('../../site/city2d-rebuild-game.js',import.meta.url),'utf8');
const ownerStart=ownerSource.indexOf('function frame(options)');
const ownerFrame=ownerSource.slice(ownerStart,ownerSource.indexOf('  function hit(',ownerStart));
const hostPrefix=source=>{const start=source.indexOf('function frame(t){');return source.slice(start,source.indexOf(' if(ruralTerrain&&!indoor()&&!ruralRegionReady',start))};
const hostFrame=source=>{
 const helper=source.includes('const reviewedLawHud=createReviewedLawHud();')?source.slice(source.indexOf('const reviewedLawHud=createReviewedLawHud();'),source.indexOf('function frame(t){')):'';
 return helper+hostPrefix(source)+' fixture.legacyUpdates++;\n}';
};
const roleA='a'.repeat(64),roleB='b'.repeat(64);
const immutable=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(immutable);Object.freeze(value)}return value;};
const overview=(armory,scope=roleA,cid='isolated-person-A',generation=1)=>immutable({visualReturnScope:scope,me:{cid,generation,armory}});
const caseFile=(stage,level=2)=>({case:{stage,level,privateDetail:'must never render',coordinates:[42,43]}});
const nodes=()=>({wantedHud:{hidden:true,textContent:''},orderStatus:{hidden:true,textContent:''}});
function newFixture(elements=nodes()){
 return {nodes:elements,scope:roleA,expected:roleA,read:'confirmed',rejected:false,pending:false,
  snapshot:overview({}),mode:'floor',locked:false,legacyUpdates:0,floorFrames:0,streetFrames:0,reveals:0,queued:0};
}
// Execute the actual reviewed owner frame body, including its floor/street
// return values, and the actual main frame prefix that dispatches to it.
// All identities and overview rows are isolated frozen fixtures, no server
// requests, clocks, case mutations or gameplay actions are issued.
function owner(fixture){
 return new Function('fixture',`
 let mode=fixture.mode,priorTime=0,away=false,gateKey='';
 const context={ctx:{setTransform(){}},canvas:{dataset:{}},point:()=>[0,0]};
 const session={advance(){},fault:()=>null,floor:()=>({}),ready:()=>true,locked:()=>fixture.locked,mark(){fixture.streetFrames++}};
 const population={suspend(){}},retailModels={clear(){}},sync=()=>{mode=fixture.mode};
 const access={refresh(){}},choices={},gatePreview={reset(){}},link=null,air=null,nearby=()=>{};
 const renderFloor=()=>{fixture.floorFrames++},renderTrain=()=>{};
 `+ownerFrame+'return frame;')(fixture);
}
function host(source,fixture){
 return new Function('fixture','owner','createReviewedLawHud',`
 const society={visualReturnScope:()=>fixture.scope,sessionRejected:()=>fixture.rejected,
  mapScopeReadState:()=>fixture.read,visualReturnPending:()=>fixture.pending,
  tradeSnapshot:()=>fixture.snapshot,sceneClockReady:()=>true,npcWorldTime:()=>0};
 const rebuilt={session:{get scope(){return fixture.expected},fault:()=>null},frame:owner,inside:()=>fixture.mode==='floor'};
 const retireMapPickOutsideStreet=()=>{},reviewedScopeFrame=()=>fixture.read!=='confirmed'||fixture.rejected,
  reviewedRegisteredReleaseFrame=()=>false,reviewedFrontageFrame=()=>false,registeredDriveGap=null,
  preparePrivateMotion=()=>{},prepareFormalEncounter=()=>{},motionModalActive=()=>false,
  world63Phone=null,officialHomeBuild=null,officialHomeRead=null,streetReentryStatus=()=>fixture.startupState||'ready',
  mapEntryPainted=true,visualReturn=null,resumeStreetView=()=>true,qa5StartupDiagnostic=false,reviewedDriveResumeWaiting=false;
 const car=null,cab=null,cycleRide=null,passage=null,silverRide=null,streetTramRide=null,coastRide=null,
  bridgeRide=null,trainRide=null,roadTrip=null,size={w:320,h:568,d:1},zoom=1,stick=null,down=new Set(),
  streetMovementInput=()=>[0,0],paused=()=>false,document={hidden:false,body:{hasAttribute:()=>true}},
  running=false,indoor=()=>false,revealStreetView=()=>{fixture.reveals++},holdRebuildFrame=()=>{},
  queueMainFrame=()=>{fixture.queued++},$=id=>fixture.nodes[id],benchPosture={stand(){}},canvas={dataset:{}},
  libraryReaderPage=null,mapEntryStarted=0;
 let ruralResumeWaiting=false,last=0;
 `+hostFrame(source)+'return frame;')(fixture,owner(fixture),createReviewedLawHud);
}
const hud=f=>[f.nodes.wantedHud.hidden,f.nodes.wantedHud.textContent,f.nodes.orderStatus.hidden,f.nodes.orderStatus.textContent];
test('real current host early return omits legacy legal HUD in reviewed interiors; candidate updates same frame',()=>{
 const before=newFixture(),after=newFixture();
 before.snapshot=after.snapshot=overview(caseFile('dispatch',3));
 host(original,before)(16);
 host(current,after)(16);
 assert.equal(before.floorFrames,1);assert.equal(before.legacyUpdates,0);
 assert.deepEqual(hud(before),[true,'',true,'']);
 assert.deepEqual(hud(after),[false,'★★★☆☆',false,'游戏内通缉 3 星 · 已登记']);
 assert.equal(after.floorFrames,1);assert.equal(after.reveals,1);assert.equal(after.legacyUpdates,0);
 before.mode=after.mode='street';host(original,before)(32);host(current,after)(32);
 assert.equal(before.legacyUpdates,1);assert.equal(after.legacyUpdates,1);
});
test('same role active -> unknown -> verified still active -> verified absence: no false case resolution',()=>{
 const f=newFixture(),frame=host(current,f);
 f.snapshot=overview(caseFile('pursuit',2));frame(16);
 assert.equal(f.nodes.wantedHud.textContent,'★★☆☆☆');
 f.read='transient';f.snapshot=null;frame(32);
 assert.deepEqual(hud(f),[true,'',false,'本人案件状态待核验']);
 // Missing armory after a completely absent temporary snapshot is still
 // unknown for the same prior verified case; a new confirmed actor alone
 // is allowed the legitimate no-armory empty display.
 f.read='confirmed';f.snapshot=overview(undefined);frame(48);
 assert.deepEqual(hud(f),[true,'',false,'本人案件状态待核验']);
 f.snapshot=overview(caseFile('pursuit',2));frame(64);
 assert.equal(f.nodes.wantedHud.textContent,'★★☆☆☆');
 f.snapshot=overview({});frame(80);
 assert.deepEqual(hud(f),[true,'',false,'本人当前无在办通缉，既有记录保留']);
 frame(96);assert.deepEqual(hud(f),[true,'',false,'本人当前无在办通缉，既有记录保留']);
});
test('authoritative custody and confirmed release update read-only HUD without legacy case actions or movement',()=>{
 const f=newFixture(),frame=host(current,f);
 for(const [stage,label] of [['custody','游戏内行政拘留'],['criminalHold','游戏内刑事拘留'],['sentence','游戏内服刑']]){
  f.snapshot=overview(caseFile(stage));frame(16);assert.deepEqual(hud(f),[true,'',false,label]);
 }
 f.snapshot=overview({});frame(32);
 assert.deepEqual(hud(f),[true,'',false,'本人当前无在办羁押，既有记录保留']);
 assert.equal(f.legacyUpdates,0);assert.equal(f.streetFrames,0);assert.equal(f.reveals,4);
});
test('old role does not leak through transient, mismatched scope or new CID / generation',()=>{
 const f=newFixture(),frame=host(current,f);
 f.snapshot=overview(caseFile('dispatch',5));frame(16);
 f.scope=roleB;frame(32);assert.deepEqual(hud(f),[true,'',false,'本人案件状态待核验']);
 f.expected=roleB;f.snapshot=overview({},roleB,'isolated-person-B');frame(48);
 assert.deepEqual(hud(f),[true,'',true,'']);
 f.snapshot=overview(caseFile('dispatch',4),roleB,'isolated-person-B');frame(64);
 f.snapshot=overview({},roleB,'isolated-person-B',2);frame(80);
 assert.deepEqual(hud(f),[true,'',true,'']);
});
test('malformed, unavailable or pending overview never implies case completion',()=>{
 const f=newFixture(),frame=host(current,f);
 f.snapshot=overview(caseFile('dispatch',1));frame(16);
 for(const armory of [null,[],{case:{stage:'dispatch',level:0}},{case:{stage:'unknown',level:3}},{case:{stage:'constructor'}},{case:false}]){
  f.snapshot=overview(armory);frame(32);assert.deepEqual(hud(f),[true,'',false,'本人案件状态待核验']);
 }
 f.snapshot=overview({});f.pending=true;frame(48);assert.deepEqual(hud(f),[true,'',false,'本人案件状态待核验']);
 f.pending=false;frame(64);assert.match(f.nodes.orderStatus.textContent,/当前无在办/);
});
test('unaffected ordinary street retains legacy path and no extra read-side HUD action',()=>{
 const f=newFixture(),frame=host(current,f);
 f.mode='street';f.snapshot=overview(caseFile('dispatch',1));frame(16);
 assert.equal(f.legacyUpdates,1);assert.equal(f.streetFrames,1);
 assert.deepEqual(hud(f),[true,'',true,'']);
});
test('precise replay and source owners are version-bound',()=>{
 const currentLaw=readFileSync(new URL('../../site/city2d-law.js',import.meta.url),'utf8');
 assert.equal(sha(currentLaw),emptyRoleManifest.live.law.next);
 const law=priorVariant(currentLaw,emptyRoleManifest.lawPatches);
 assert.equal(sha(law),manifest.lawTarget);
 assert.equal(sha(law.slice(0,-manifest.lawAppend.length)),manifest.lawBase);
 assert.ok(manifest.cityPatches.every(([a,b])=>original.split(a).length===2&&current.split(b).length===2));
 if(manifest.live?.city.frame)assert.equal(sha(hostPrefix(original)),manifest.live.city.frame);
 if(manifest.live?.game.frame)assert.equal(sha(ownerFrame),manifest.live.game.frame);
});
