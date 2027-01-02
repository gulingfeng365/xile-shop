import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const H=s=>createHash('sha256').update(s).digest('hex'),entry=readFileSync(process.argv[2],'utf8'),fixture=readFileSync(process.argv[3]);
const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8'));if(H(entry)!==manifest.base.entry)throw Error('wrong exact R1268');
if(createHash('sha1').update('blob '+fixture.length+'\0').update(fixture).digest('hex')!==manifest.originalSignedFixture.gitBlob)throw Error('wrong immutable original signed station fixture');
const line=JSON.parse(fixture).metro.lines.find(x=>x.id===manifest.originalSignedFixture.line);
const leaves=new Map([...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString('utf8')]));
const originalGuide=leaves.get('city2d-rebuild-guide.js'),originalGame=leaves.get('city2d-rebuild-game.js');
const next=new Map();for(const q of manifest.candidate.leaves){const raw=leaves.get(q.name);if(H(raw)!==q.oldSHA)throw Error('old leaf');let out=raw;for(const[a,b]of manifest.spans[q.name]){if(out.split(a).length!==2)throw Error('anchor');out=out.replace(a,b)}let back=out;for(const[a,b]of [...manifest.spans[q.name]].reverse())back=back.replace(b,a);if(back!==raw||H(out)!==q.sha)throw Error('inverse or new digest');next.set(q.name,out)}
const candidateGuide=next.get('city2d-rebuild-guide.js'),candidateGame=next.get('city2d-rebuild-game.js'),candidateHost=next.get('city2d.js');


import assert from 'node:assert/strict';
import {SourceTextModule} from 'node:vm';
const get=(s,a,b)=>{const i=s.indexOf(a),j=b?s.indexOf(b,i):s.length;assert(i>=0&&j>i);return s.slice(i,j).replace(/^export /gm,'')};
const sameRevision=(a,b)=>!!a&&!!b&&a.revision===b.revision&&a.manifestDigest===b.manifestDigest&&a.minor===b.minor;
const signedMetroGateRows=new Function('sameRevision',get(candidateGame,'export function signedMetroGateRows','// This layer hosts')+';return signedMetroGateRows')(sameRevision);
const exactLine=line,expected='xlu-yd-xl-xlc-main-0001-l2-s13',east=exactLine.stations.find(s=>s.id===expected),origin=[7964268,8353731];
assert.deepEqual(east.point,[8019708,8325028]);assert.equal(east.name,'喜乐东48站');
const fixed={revision:'fixture',manifestDigest:'a'.repeat(64),minor:1},scope='fixture-scope',life='b'.repeat(64);
let activePin=fixed,worldPin=fixed,scene='street',current=true,liveLife=life,districts=[east.district],currentView,liveArea,walks=0;
function areaFor(lines){const gates=new Map();for(const l of lines)for(const station of l.stations)for(const entry of [station,...station.exits??[]])gates.set(entry.id,{stationId:station.id,lineId:l.id,exitId:entry.id,line:l,station,entry});return {metro:{lines,gates}}}
const view={districtAt:(x,y)=>east.district};currentView=view;liveArea=areaFor([exactLine]);
const world={area:()=>liveArea,gate:id=>liveArea.metro.gates.get(id),districtIds:()=>districts,pin:()=>worldPin};
const session={scope,pin:fixed,map:{pin:()=>activePin,view:()=>currentView},guideLife:()=>liveLife,scene:()=>scene};
const row=term=>signedMetroGateRows({session,world,term,current:()=>current,walk:async(g,still)=>{assert(still());assert.equal(g.exitId,expected);walks++;return true}});
let r=row(east.name);assert.equal(r.length,1);assert.equal(r[0].key,'metro-gate:'+expected);assert.deepEqual(r[0].near.slice(0,2),east.point);assert(r[0].detail.includes('不代表运营'));assert.equal(row(expected).length,1);assert.equal(row('喜乐东499站').length,0);assert.equal(row('东48').length,0);assert(await r[0].walkGate(()=>true));assert.equal(walks,1);assert.equal(await r[0].walkGate(()=>false),false);
for(const fail of [
 ()=>{activePin={...fixed,minor:2};return()=>activePin=fixed},
 ()=>{worldPin={...fixed,minor:2};return()=>worldPin=fixed},
 ()=>{districts=[];return()=>districts=[east.district]},
 ()=>{currentView={districtAt:()=>null};return()=>currentView=view},
 ()=>{liveLife=null;return()=>liveLife=life},
 ()=>{scene='floor';return()=>scene='street'},
 ()=>{current=false;return()=>current=true},
 ()=>{liveArea=areaFor([exactLine,exactLine]);return()=>liveArea=areaFor([exactLine])},
 ()=>{liveArea=areaFor([{...exactLine,mode:'铁路'}]);return()=>liveArea=areaFor([exactLine])},
 ()=>{liveArea=areaFor([exactLine]);liveArea.metro.gates.get(expected).passage=true;return()=>liveArea=areaFor([exactLine])}
]){const undo=fail();assert.equal(row(east.name).length,0);undo()}
r=row(east.name);liveArea=areaFor([exactLine]);assert.equal(await r[0].walkGate(()=>true),false,'old resident object denied');
const exact=liveArea.metro.gates.get(expected);const physicalDistance=Math.hypot(east.point[0]-origin[0],east.point[1]-origin[1])/24;assert(physicalDistance>800&&physicalDistance<8000);
function makeGuide(source,{distanceM=physicalDistance,blocked=false,endWrong=false,stale=false,expired=false,start=origin,allowed=true}={}){
 const calls=[],notFollow=[];let selection=allowed,open=true,now=0;
 const area=areaFor([exactLine]),g=area.metro.gates.get(expected),fixedView={districtAt:()=>east.district};
 const gnd={routingEpoch:()=>1,clear:()=>true,anchors:()=>[],walkAsync:async(a,b,o)=>{calls.push(['walk',o.limit,o.deadline]);if(stale)selection=false;if(expired)now=12000;return {distanceM,points:[a,endWrong?[b[0]+1,b[1]]:b]}},verifyWalkPathAsync:async(p,o)=>{calls.push(['verify',o.limit]);return !blocked&&o.current()}};
 const w={ground:()=>gnd,gate:id=>area.metro.gates.get(id),districtIds:()=>[east.district],at:()=>true,map:{},area:()=>area};
 const s={world:w,scope,pin:fixed,map:{pin:()=>fixed,view:()=>fixedView},guideLife:()=>life,guide:()=>null,scene:()=> 'street',locked:()=>false,walkOnlyGuide:()=>false,destination:async()=>null,bookmark:async v=>{throw Error('no synthetic bookmark')},confirmGuide:async()=>false};
 const ui={point:()=>start,counter:{identity:()=>scope},available:()=>true,travelling:()=>false,walking:()=>false,close:()=>{open=false;selection=false;calls.push(['close'])},follow:q=>{calls.push(['follow',q.id,q.points.at(-1)]);return()=>true},tell:q=>calls.push(['tell',q])};
 const code=get(source,'export function createDoorGuide',null);
 const factory=new Function('metre','same','length','sessionStorage','walkLabel','stationId','performance','walkFailureText',code+';return createDoorGuide');
 const obj=factory(24,(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1],(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),{removeItem(){},setItem(){},getItem(){return null}},String,x=>'station/'+x,{now:()=>now},()=> 'blocked')(s,ui);
 return {obj,g,calls,current:()=>selection&&open};
}
let o=makeGuide(originalGuide);assert.equal(await o.obj.beginGate(o.g),false);assert.equal(o.calls.length,0);
o=makeGuide(candidateGuide);assert.equal(await o.obj.beginGate(o.g),false);assert.equal(o.calls.length,0,'existing nearby cap remains');
o=makeGuide(candidateGuide);assert(await o.obj.beginGate(o.g,{finderCurrent:o.current}));assert.deepEqual(o.calls,[['walk',24000,10000],['verify',24000],['close'],['follow',expected,east.point]]);
for(const opts of [{distanceM:8001},{blocked:true},{endWrong:true},{stale:true},{expired:true}]){o=makeGuide(candidateGuide,opts);assert.equal(await o.obj.beginGate(o.g,{finderCurrent:o.current}),false);assert(!o.calls.some(q=>q[0]==='follow'))}


o=makeGuide(originalGuide,{start:east.point});assert(await o.obj.beginGate(o.g));assert.equal(o.calls.length,0);
o=makeGuide(candidateGuide,{start:east.point});assert(await o.obj.beginGate(o.g));assert.equal(o.calls.length,0,'ordinary nearby still does not close a Finder');
o=makeGuide(candidateGuide,{start:east.point});assert(await o.obj.beginGate(o.g,{finderCurrent:o.current}));assert.deepEqual(o.calls,[['close'],['tell','已在签图公共地面站口旁，未启动步行或乘车。']]);
o=makeGuide(candidateGuide,{start:[east.point[0]+8,east.point[1]]});assert(await o.obj.beginGate(o.g,{finderCurrent:o.current}));assert.deepEqual(o.calls,[['close'],['tell','已在签图公共地面站口旁，未启动步行或乘车。']]);
o=makeGuide(candidateGuide,{start:east.point,allowed:false});assert.equal(await o.obj.beginGate(o.g,{finderCurrent:o.current}),false);assert.equal(o.calls.length,0);
function selectFixture(host,mode,valid=true){
 let walk=0,legacy=0,measured=0;const count={textContent:''},state={$open:true},$=()=>({open:true}),entry={gateWalk:true,current:()=>valid,walkGate:async current=>{assert(current());walk++;return true}};
 const select=new Function('blockIndoorFinderRoute','serial','selectionSerial','finderOpenSerial','formalFinderMode','$','rebuilt','allowedFormalFinderRoad','count','finderEntrance',get(host,' const select=entry=>{',' let shownMatches=')+';return select')(()=>false,0,0,0,()=>mode,$,{navigate:()=>{measured++;return Promise.resolve(false)}},()=>true,count,()=>{legacy++;return null});
 select(entry);return {result:()=>({walk,legacy,measured,text:count.textContent})};
}
let ui=selectFixture(candidateHost,'autoPublicTrip');assert.equal(ui.result().walk,0);assert(ui.result().text.includes('请选择步行模式'));assert.equal(ui.result().legacy,0);
ui=selectFixture(candidateHost,'walkTrip');assert.equal(ui.result().walk,1);assert.equal(ui.result().legacy,0);assert.equal(ui.result().measured,0);
ui=selectFixture(candidateHost,'walkTrip',false);assert.equal(ui.result().walk,0);assert.equal(ui.result().legacy,0);
for(const src of [originalGuide,candidateGuide,originalGame,candidateGame])new SourceTextModule(src);
console.log(JSON.stringify({sourceOnly:true,exactStation:expected,exactPoint:east.point,straightM:physicalDistance,gateNegatives:10,walkNegatives:5,actualHostSelectionChecks:3,nearEntranceChecks:5,nearbyCapUnchanged:true,longWalkBudget:[24000,10000,8000],noBoardOrFare:true,syntax:4}));