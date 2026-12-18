import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import {dirname,resolve,posix} from 'node:path';
import test from 'node:test';

const precheck=process.env.CITY_WORKER_PRECHECK;
// Run: node --experimental-vm-modules --test tools/city2d-shift-reminder-walk.test.mjs
// Optionally set CITY_WORKER_PRECHECK to the exact bundled Worker for a release precheck.
const sourceRoot=process.env.CITY_SOURCE_ROOT||'site';
const base=precheck?readFileSync(precheck,'utf8'):null;
const entries=base?new Map([...base.matchAll(/"(\/[^"]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(([,name,chunk])=>[name,chunk])):null;
const source=name=>entries?gunzipSync(Buffer.from(entries.get(name),'base64')).toString():readFileSync(resolve(sourceRoot,name.slice(1)),'utf8');
const map=new Map();
function moduleFrom(name){
 if(!map.has(name))map.set(name,new vm.SourceTextModule(source(name),{identifier:name}));
 return map.get(name);
}
const guide=moduleFrom('/city2d-journey-guide.js');
await guide.link((want,mod)=>moduleFrom(posix.resolve(posix.dirname(mod.identifier),want.split('?')[0])));
await guide.evaluate();
const {journeyGuide,walkingOverlaySuspends,pocketModalOpen}=guide.namespace;
const js=source('/city2d.js');
const social=source('/city2d-society.js');
const markup=source('/open-world.html');
const between=(text,start,end)=>{
 const a=text.indexOf(start);
 const b=text.indexOf(end,a+start.length);
 assert(a>=0&&b>a,[start,end].join(' :: '));
 return text.slice(a,b);
};
const paused=between(js,'const paused=','\n');
const guard=between(js,'const canPlanAtFeet=','\n');
const alert=between(js,"const alert=$('shiftAlert');",'const active=');
const sheet=between(js,js.includes('let shiftViewingGuide=')?'let shiftViewingGuide=':'const walkingSheetOpen=','const transitGuide=');
const rawOpen=between(social,' function open(c,k,index,section=1,stand){','\n towns.forEach');
const handler=between(js,"$('shiftAlert').onclick=",'const world63Phone=');
const precise=between(js.slice(js.indexOf('society=connect(')),'},()=>{','},(firms,projects,districts,sky,records)=>{');
assert.match(markup,/<button id="shiftAlert" hidden><\/button>/);
assert.match(markup,/<dialog id="society" aria-label="城市生活">/);
assert.match(social,/const res=await fetch\(url,command\?\{method:'POST'/);
function fixture(kind){
 const f=new Function('greek','walkingOverlaySuspends','pocketModalOpen',`
 const byId=new Map();
 const $=id=>{
  if(!byId.has(id))byId.set(id,{open:false,hidden:true,textContent:'',addEventListener(event,fn){this[event]=fn},
   showModal(){this.open=true},dismiss(){this.open=false;this.close?.()}});
  return byId.get(id);
 };
 const document={hidden:false};
 let mapEntryPainted=true,world63OwnerPlay=true;
 const world={},inDetention=()=>false,indoor=()=>false,manualLakeFooting=()=>false;
 let silverRide=greek==='riding'?{}:null,coastRide=null,trainRide=null,car=null,cycleRide=null,cab=null,passage=null,bridgeRide=null,roadTrip=null;
 const growth={open:false},worksDialog=null,modal={open:false},talk=null;
 ${paused}
 ${guard}
 let watching=false,waypoint=null,autoTrip=greek==='auto-bus'?{}:null,busWait=greek==='waiting'?{}:null,path=[];
 let nav='Walking',stops=0,inputs=0,x=7843803,y=8347480,states=[],calls=[],city=0,sector=0,firm=0;
 const journal=null,associationPage={},localCity=()=>0,towns=[0,1,2,3],notice={textContent:''};
 const work={offSite:true,done:false,away:50000};
 const show=tab=>calls.push(['show',tab]),sync=command=>calls.push(['sync',command??'GET']);
 const stop=()=>{stops++;path=[];nav=''},clearInput=()=>inputs++;
 const dialog=$('society');let selectedStand;const data={me:{work}};
 ${rawOpen}
 const society={open,tradeSnapshot:()=>data};
 const clear=()=>{${precise.slice('},()=>{'.length)}};
 ${sheet}
 ${handler}
 return {alert(){${alert}}, click:()=>$('shiftAlert').onclick(), close:()=>dialog.dismiss(), show:()=>dialog.open,
  opening:()=>$('shiftAlert'), ordinary:()=>open(), calls:()=>calls, counts:()=>[stops,inputs],
  read:()=>({x,path,marker:waypoint,state:states.at(-1)}), sheet:walkingSheetOpen, paused:footRoutePaused,
  setup(guide){
   const run=guide({atPlatform:()=>x===7844099,canWalk:()=>!footRoutePaused(),currentPosition:()=>[x,y],
    suspended:walkingSheetOpen,startWalk:()=>path=[7843900,7844099],walkActive:p=>p===path&&p.length>0,
    stopWalk:p=>{if(p===path)stop()},setMarker:p=>(waypoint=p),clearMarker:p=>{if(p===waypoint)waypoint=null},
    publish:p=>states.push(p?.state??null)});
   run.start({name:'石桥邮局',point:{x:7844099,y}},'步行',{x:7844099,y}); return run
  },
  step(){if(!footRoutePaused()&&path.length)x=path.shift()}
 };
 `)(kind,walkingOverlaySuspends,pocketModalOpen);
 return f;
}
test('foreground off-site work reminder does not drop a live pure walk; only reads and resumes after close',()=>{
 const f=fixture('walk'),navigator=f.setup(journeyGuide),before=f.read();
 f.alert();assert.equal(f.opening().hidden,false);assert.match(f.opening().textContent,/离岗/);
 assert.equal(before.state,'walking');
 f.click();assert.equal(f.show(),true);assert.equal(f.paused(),true);
 navigator.tick();f.step();
 assert.equal(f.read().path,before.path);
 assert.equal(f.read().marker,before.marker);
 assert.equal(f.read().x,before.x);assert.equal(f.read().state,'walking');
 assert.deepEqual(f.calls(),[['show',3],['sync','GET']]);
 f.close();assert.equal(f.sheet(),false);navigator.tick();f.step();
 assert.equal(f.read().x,7843900);assert.equal(f.read().marker,before.marker);
 assert.deepEqual(f.counts(),[0,1]);
});
test('general city panel and BUS approach do not acquire the shift read exception',()=>{
 const normal=fixture('walk');normal.setup(journeyGuide);normal.ordinary();
 assert.deepEqual(normal.counts(),[1,1]);assert.equal(normal.sheet(),false);
 const bus=fixture('auto-bus');bus.setup(journeyGuide);bus.alert();bus.click();
 assert.deepEqual(bus.counts(),[1,1]);assert.equal(bus.sheet(),false);
 assert.deepEqual(bus.calls(),[['show',3],['sync','GET']]);
 const waiting=fixture('waiting');waiting.setup(journeyGuide);waiting.alert();waiting.click();
 assert.deepEqual(waiting.counts(),[1,1]);assert.equal(waiting.sheet(),false);
 const riding=fixture('riding');riding.alert();riding.click();
 assert.equal(riding.sheet(),false);
});
