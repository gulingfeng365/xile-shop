// node --experimental-vm-modules --test tools/r136-metro2-first-eligible-window.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n.replace(/^\/project\//,'')),{identifier:n}));return mods.get(n)}
async function load(n){const m=module('/project/site/'+n);
 if(m.status==='unlinked')await m.link((p,owner)=>module(new URL(p,'file://'+owner.identifier).pathname));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {metro2Sample,metro2SampleAtMotion,metro2Link,metro2Stops,metro2Gate}=await load('city2d-corridors.js');
const {placeBlock,blockKey}=await load('city2d-grid.js');
const worker=read('development/society/rail-life.mjs'),src=read('site/city2d-transit.js');
const a=worker.indexOf('export function metro2Action(');
assert.ok(a>=0);
const check=(v,error)=>{if(!v)throw new Error(error)};
const metro2Action=new Function('metro2Sample','metro2Link','metro2Stops','metro2Gate','placeBlock','blockKey','railInProgress',
 worker.slice(a).replace('export ','')+'\nreturn metro2Action')(metro2Sample,metro2Link,metro2Stops,metro2Gate,placeBlock,blockKey,
  active=>{assert.equal(active,undefined);return false;});
const ui=src.slice(src.indexOf(' open.boardMetro2='),src.indexOf(' open.refreshPhysicalServices='));
assert.match(ui,/metro2SampleAtMotion/);
test('the actual departure window does not allow boarding on the first visible crack of the doors',async()=>{
 const [from,to]=metro2Stops;
 const spot={room:'metro-0:1',x:metro2Gate.x,y:metro2Gate.y};
 for(const [at,expect] of [[0,false],[399,false],[400,true],[3600,true],[3601,false],[4000,false]]){
  const p={generation:1},clock=()=>at,phase={protocol:'world63-dual-phase-v1',motionMs:at,rate:1.5,paused:false};
  const request={op:'board',from,to,service:metro2SampleAtMotion(at).id};
  let submitted=0;
  const testUI=new Function('metro2SampleAtMotion','clock','metro2','atTransitStop',`
   const open={},trip=null,pendingFlight=false,ordinaryPending=false,departureReady=()=>true;
   const stops=new Map([['银杏路',{name:'银杏路'}]]),enterMetro2=()=>true;
   `+ui+'\nreturn open.boardMetro2')(metro2SampleAtMotion,clock,a=>{
    submitted++;assert.deepEqual(a,request);
    const [delta]=metro2Action({now:900000},p,a,spot,check,phase);assert.equal(delta,0);
    return {me:p};
   },station=>station?.name===from);
  const response=await testUI(from);
  if(expect){
   assert.equal(response.ok,true);assert.equal(submitted,1);assert.equal(p.metro2Journey.id,request.service);
  }else{
   assert.match(response.error,/真实站台/);assert.equal(submitted,0);assert.equal(p.metro2Journey,undefined);
   assert.throws(()=>metro2Action({now:900000},p,request,spot,check,phase),/尚未停稳开门/);
   assert.equal(p.metro2Journey,undefined);
  }
 }
});
