import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Execute the shipped render/click callbacks, without a DOM, account or network.
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const fromTo=(source,start,end)=>{
 const at=source.indexOf(start),last=source.indexOf(end,at+start.length);
 assert.ok(at>=0&&last>at,'source anchors');
 return source.slice(at,last);
};
const transit=read('city2d-transit.js');
const restCode=fromTo(transit,'const beforeArrival=(current,t)=>','     paintCabinRest(clock());');
const resume=read('city2d-rail-resume.js');
const restSeat=fromTo(resume,'export const g102RestSeat','\n}').concat('\n}');
const bind=new Function('env',`
 ${restSeat.replaceAll('export ','')}
 let busy=false,paintCabinRest;
 const details={},status={},seat={id:'G102-fixture'},resting=env.resting;
 const {clock,position,game,railLife}=env;
 const btn=(_root,textContent,click)=>({textContent,disabled:false,click});
 ${restCode}
 return {rest,paintCabinRest};
`);
function fixture(options={}){
 const calls=[];
 const state={motion:19_999,record:{id:'G102-fixture',departMotion:100,arriveMotion:20_000},game:{dataset:{cabin:'高铁'}},point:[504,401],...options};
 const {rest,paintCabinRest}=bind({
  resting:()=>state.record,clock:()=>state.motion,game:state.game,position:()=>state.point,
  railLife:async op=>{calls.push(op);return {}}
 });
 return {calls,state,rest,paint:()=>paintCabinRest(state.motion)};
}
test('allows valid in-journey start and finish only at the rest seat',async()=>{
 const f=fixture();
 f.paint();assert.equal(f.rest.disabled,false);await f.rest.click();
 assert.deepEqual(f.calls,[{op:'cabinRest',line:'G102',journey:'G102-fixture'}]);
 f.state.record.cabinRest={readyMotion:19_999};
 f.paint();assert.equal(f.rest.disabled,false);await f.rest.click();
 assert.equal(f.calls[1].op,'cabinRestFinish');
});
test('locks at deadline with no receipt, including an event following a previously enabled frame',async()=>{
 const f=fixture();
 f.paint();assert.equal(f.rest.disabled,false);
 f.state.motion=20_000;await f.rest.click();assert.deepEqual(f.calls,[]);
 for(const motion of [20_000,20_001]){
  f.state.motion=motion;f.paint();assert.equal(f.rest.disabled,true);await f.rest.click();
  assert.equal(f.rest.textContent,'当前无法小憩');
 }
 f.state.record.cabinRest={readyMotion:18_000,completedAt:18_001};
 f.paint();assert.equal(f.rest.textContent,'本程已小憩');assert.equal(f.rest.disabled,true);
 assert.deepEqual(f.calls,[]);
});
test('locks malformed clocks, missing record, exterior view and outside the seat region',async()=>{
 for(const options of [
  ...[NaN,Infinity,-1,99].map(motion=>({motion})),
  {record:null},{record:{id:'G102-fixture',departMotion:100,arriveMotion:NaN}},
  {game:{dataset:{}}},{point:[420,402]}
 ]){
  const f=fixture(options);
  f.paint();assert.equal(f.rest.disabled,true);await f.rest.click();assert.deepEqual(f.calls,[]);
 }
});
