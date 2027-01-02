import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {SourceTextModule} from 'node:vm';
const H=s=>createHash('sha256').update(s).digest('hex'),entry=readFileSync(process.argv[2],'utf8'),fixture=readFileSync(process.argv[3]);
const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8'));
assert.equal(H(entry),manifest.base.entry);
assert.equal(createHash('sha1').update('blob '+fixture.length+'\0').update(fixture).digest('hex'),manifest.originalSignedFixture.gitBlob);
const raw=JSON.parse(fixture),line=raw.metro.lines.find(l=>l.id==='xlu-yd-xl-xlc-main-0001-l2'),east=line.stations.find(s=>s.id===manifest.originalSignedFixture.station);
assert.deepEqual(east.point,manifest.originalSignedFixture.point);
const unpacked=new Map([...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString('utf8')]));
const candidate=new Map();
for(const leaf of manifest.candidate.leaves){const text=unpacked.get(leaf.name);assert.equal(H(text),leaf.oldSHA);let next=text;for(const[a,b]of manifest.spans[leaf.name]){assert.equal(next.split(a).length,2);next=next.replace(a,b)}let back=next;for(const[a,b]of [...manifest.spans[leaf.name]].reverse()){assert.equal(back.split(b).length,2);back=back.replace(b,a)}assert.equal(back,text);assert.equal(H(next),leaf.sha);candidate.set(leaf.name,next);new SourceTextModule(text);new SourceTextModule(next)}
const contract=unpacked.get('city2d-map-contract.js').replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'');
const {sameRevision,mapFormat}=new Function('metre','pixelsPerKm',contract+'\nreturn {sameRevision,mapFormat}')(24,24000);
const g={stationId:east.id,lineId:line.id,exitId:east.id,line,station:east,entry:east};
const guide=candidate.get('city2d-rebuild-guide.js'),code=guide.slice(guide.indexOf('export function createDoorGuide')).replace(/^export /gm,'');
const pin={...mapFormat,revision:'fixture-signed',manifestDigest:'a'.repeat(64)},view={districtAt:()=>raw.district},life='b'.repeat(64),scope='c'.repeat(64);
let point=[7964268,8353731],live=g,mapPin=pin,worldPin=pin,liveLife=life,liveScope=scope,actualScene='street',clear=true,door=null,calls=[],callback=null;
const gnd={routingEpoch:()=>1,clear:()=>clear,anchors:()=>[],walkAsync:async(a,b,o)=>({distanceM:2700,points:[a,b]}),verifyWalkPathAsync:async(p,o)=>o.current()};
const w={ground:()=>gnd,gate:id=>id===g.exitId?live:null,pin:()=>worldPin,districtIds:()=>[raw.district],at:()=>true,map:{},area:()=>({})};
const s={world:w,scope,pin,map:{pin:()=>mapPin,view:()=>view},guideLife:()=>liveLife,guide:()=>door,scene:()=>actualScene,locked:()=>false,walkOnlyGuide:()=>false,destination:async()=>null,bookmark:async value=>{calls.push(['bookmark',value]);throw Error('unexpected')},confirmGuide:async()=>false};
const ui={point:()=>point,counter:{identity:()=>liveScope},available:()=>true,travelling:()=>false,walking:()=>false,close:()=>calls.push(['close']),follow:q=>{calls.push(['follow',q.id]);callback=q.gateArrival;return()=>true},tell:msg=>calls.push(['tell',msg]),stopGuide:()=>{}};
const obj=new Function('metre','same','length','sessionStorage','walkLabel','stationId','performance','walkFailureText','sameRevision',code+';return createDoorGuide')(24,(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1],(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),{removeItem(){},setItem(){},getItem(){return null}},String,x=>'station/'+x,{now:()=>0},()=> 'blocked',sameRevision)(s,ui);
assert(await obj.beginGate(g,{finderCurrent:()=>true}));assert.equal(typeof callback,'function');assert.deepEqual(calls,[['close'],['follow',east.id]]);
const eq=(a,b)=>assert.equal(a,b),expected='已到站口 · 喜乐东48站（仅地面入口）。';
eq(callback(),null);point=east.point;eq(callback(),expected);point=[east.point[0]+16,east.point[1]];eq(callback(),expected);point=[east.point[0]+16.01,east.point[1]];eq(callback(),null);point=east.point;clear=false;eq(callback(),null);clear=true;
liveLife='d'.repeat(64);eq(callback(),null);liveLife=life;liveScope='d'.repeat(64);eq(callback(),null);liveScope=scope;actualScene='metro';eq(callback(),null);actualScene='street';
mapPin={...pin,manifestDigest:'d'.repeat(64)};eq(callback(),null);mapPin=pin;worldPin={...pin,revision:'different'};eq(callback(),null);worldPin=pin;
live={...g,entry:{...east,point:[east.point[0]+1,east.point[1]]}};eq(callback(),null);live=g;live={...g,entry:{...east,name:'different'}};eq(callback(),null);live=g;live={...g,passage:true};eq(callback(),null);live=g;
eq(callback(),expected);await obj.cancel();eq(callback(),null);assert(!calls.some(q=>q[0]==='bookmark'),'combined cancellation of unbookmarked gate must not add formal clear');
const host=candidate.get('city2d.js'),a=host.indexOf('let gateWalkArrivalNotice=null;'),z=host.indexOf('function tellCrossingWait',a);
assert(a>=0&&z>a);const owned=host.slice(a,z);
const consume=new Function('let path=[];'+owned+';return {set(a){path=a},arm(a,caption){gateWalkArrivalNotice={route:a,caption}},take:takeGateWalkArrivalCaption}')();
let path=[1];consume.set(path);consume.arm(path,()=>expected);eq(consume.take(),null);path=[];consume.set(path);consume.arm(path,()=>expected);eq(consume.take(),expected);eq(consume.take(),null);consume.arm([],()=>expected);eq(consume.take(),null);consume.arm(path,()=>{throw Error()});eq(consume.take(),null);
const i=host.indexOf('    if(!path.length){\n      nav=\'\';refresh();\n      if(transferArrivalNotice?.route===path)'),j=host.indexOf('  }else{phase=0;return}',i);
assert(i>=0&&j>i);const motion=host.slice(i,j),k=host.indexOf('function reconcileWalkControls(){'),l=host.indexOf('function pendingLocalFootFrame',k);assert(k>=0&&l>k);const reconcile=host.slice(k,l);
function displayFixture(source,kind,caption,transfer=false){const out=[];
 const fixture=new Function('caption','transfer','out',
 'let path=[],nav="",arrivedAtTransfer=false,arrivedAtGate=false,waypoint=null;let transferArrivalNotice=transfer?{route:path,message:"原换乘"}:null;'
 +owned+'\ngateWalkArrivalNotice={route:path,caption};const tell=x=>out.push(x),refresh=()=>{},near=()=>"office",$=()=>({textContent:"进入办公楼"}),canvas={dataset:{route:"walking"}},reviewedGroundWalk=()=>true,inDetention=()=>false,society={sessionRejected:()=>false};'
 +source+'\n'+(kind==='reconcile'?'reconcileWalkControls();':'')+'return {out,arrivedAtTransfer,arrivedAtGate}');return fixture(caption,transfer,out)}
for(const [str,kind,fallback]of [[motion,'motion','到了。进入办公楼。'],[reconcile,'reconcile','到了。进入办公楼。']]){
 const result=displayFixture(str,kind,()=>expected);assert.deepEqual(result.out,[expected]);if(kind==='motion'){eq(result.arrivedAtGate,true);eq(result.arrivedAtTransfer,false)}
 assert.deepEqual(displayFixture(str,kind,()=>null).out,[fallback]);
 assert.deepEqual(displayFixture(str,kind,()=>expected,true).out,['原换乘']);
}
assert(host.includes('if(!arrivedAtTransfer&&!arrivedAtGate&&!path.length'));
const old=unpacked.get('city2d-rebuild-guide.js');const near='if(length(start,chosen.point)<=16&&ground.clear(start,chosen.point))';let m=old.indexOf(near),n=old.indexOf('// Use the original cooperative',m),p=guide.indexOf(near),q=guide.indexOf('// Use the original cooperative',p);assert.equal(old.slice(m,n),guide.slice(p,q));
console.log(JSON.stringify({sourceOnly:true,gateGuards:14,ownedPathGuards:5,completionBranches:6,alreadyAtGateUnchanged:true,exactInverse:true,wholeESMSyntax:8,combinedGateCancellation:true}));
