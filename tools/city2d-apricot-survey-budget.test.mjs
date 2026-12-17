import assert from 'node:assert/strict';
import test from 'node:test';
import {performance} from 'node:perf_hooks';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {national} from '../site/city2d-grid.js';
import {apricotBus,apricotBusAt,apricotSixSurvey,compileApricotBus,physicalBusWork} from '../site/city2d-physical-bus.js';

function worldFor({reject=false}={}){
 const world=region(simulate(0));
 world.at(...streetStops.home).stops={...streetStops};
 expand(world,0,()=>{});
 const at=world.at;
 let queries=0;
 world.at=(x,y)=>{
  queries++;
  if(reject&&x>=7898500&&x<7899400&&y>=8364050&&y<8364800)return null;
  return at(x,y)
 };
 return {world,queries:()=>queries}
}

test('the actual 杏花北苑 6 路 circuit is read without sweeping synchronously, then published only in full', {skip:!national},t=>{
 const former=worldFor(),curr=worldFor();
 const start=performance.now(),oldRoute=compileApricotBus(former.world),baseline=performance.now()-start;
 assert.ok(oldRoute);assert.equal(oldRoute.key,apricotBus.key);

 const survey=apricotSixSurvey();
 assert.equal(survey.request(curr.world),null);
 assert.equal(survey.state(curr.world),'validating');assert.equal(curr.queries(),0);
 let slices=0,sweep=0,maxSlice=0;
 while(survey.state(curr.world)==='validating'){
  assert.equal(survey.request(curr.world),null,'a partially checked route cannot appear in menus, boarding or camera');
  const frame=performance.now();
  survey.pump(curr.world);
  const took=performance.now()-frame;
  maxSlice=Math.max(took,maxSlice);sweep+=took;slices++;
  assert.ok(slices<400)
 }
 assert.ok(slices>2);assert.equal(survey.state(curr.world),'operating');
 const actual=survey.request(curr.world);
 assert.equal(curr.queries(),former.queries(),'same number of real geometry, road and full hull queries');
 assert.deepEqual(actual,oldRoute,'every original pose, swept path, timetable and boarding point remains identical');

 const hub=apricotBusAt(0,actual),far=apricotBusAt(9000+actual.legs[0].travel+.01,actual);
 assert.deepEqual([hub.atStop,far.atStop],['杏花北苑','杏花北苑西南站']);
 for(const b of [hub,far]){
  assert.equal(Math.hypot(b.doorX-b.footX,b.doorY-b.footY),5);
  assert.ok((b.doorY-b.y)*Math.cos(b.angle)>0,'both doors are on the local right side');
 }
 for(const t of [8999,9000,actual.cycleMs-.01,actual.cycleMs+.01]){
  assert.deepEqual(apricotBusAt(t,actual),apricotBusAt(t,oldRoute))
 }
 const queries=curr.queries();
 assert.equal(survey.relevant(hub.x,hub.y),true);
 assert.equal(survey.relevant(streetStops.home[0],streetStops.home[1]),false);
 assert.equal(survey.state(curr.world),'operating', 'leaving the vista need not revalidate the same world');
 assert.equal(survey.request(curr.world),actual);
 assert.equal(survey.pump(curr.world),false);assert.equal(curr.queries(),queries);
 const round=x=>x.toFixed(2);
 t.diagnostic(`cold synchronous=${round(baseline)}ms; budgeted: ${slices} slices, total=${round(sweep)}ms, longest=${round(maxSlice)}ms; real geometry queries=${queries}; same cycle=${round(actual.cycleMs)}ms`)
});

test('a different map or a rejected real curb never inherits prior certification; an expired budget checks only one yielded piece', {skip:!national},()=>{
 const good=worldFor(),bad=worldFor({reject:true}),survey=apricotSixSurvey({timer:(()=>{let ms=0;return ()=>ms+=20})()});
 const trace=worldFor(),first=physicalBusWork(trace.world,apricotBus);
 first.next();
 survey.request(good.world);
 assert.equal(survey.pump(good.world),false);assert.equal(good.queries(),trace.queries());
 assert.equal(survey.state(good.world),'validating');
 assert.equal(survey.state(bad.world),'idle');
 assert.equal(survey.request(bad.world),null);
 for(let n=0;n<10&&survey.state(bad.world)==='validating';n++)survey.pump(bad.world);
 assert.equal(survey.state(bad.world),'unavailable');assert.equal(survey.request(bad.world),null);
 const queries=bad.queries();
 assert.equal(survey.pump(bad.world),false);assert.equal(bad.queries(),queries)
});
