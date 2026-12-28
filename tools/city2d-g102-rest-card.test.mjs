import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {g102RestSeat,atG102RestSeat,railwayRestorablePassage,hasRailwayRoleBinding,sameRailwayRole,railwayReceiptConfirms,railMotionProtocol} from '../site/city2d-rail-resume.js';
const source=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)};
const line=connections.find(q=>q.name==='G102');
function fixture(reverse=false,bound=false){
 const [from,to]=reverse?[...line.path].reverse():line.path;
 const seat={line:line.name,from,to,id:'fixture',generation:2,motionProtocol:railMotionProtocol,
  departMotion:10000,arriveMotion:10000+line.seconds*1000,...(bound?{cid:'c-1',worldScope:'a'.repeat(64)}:{})};
 const me={generation:2,...(bound?{cid:'c-1'}:{}),railJourney:{...seat},energy:70};
 const state={scope:'a'.repeat(64),time:seat.departMotion,position:[g102RestSeat.x,g102RestSeat.y],sent:[],game:{dataset:{cabin:'G102'}}};
 const context={seat,line,leg:{from,to},railTrip:seat,railwayRestorablePassage,hasRailwayRoleBinding,sameRailwayRole,railwayReceiptConfirms,railRecord:()=>me,railScope:()=>state.scope,game:state.game,
  position:()=>state.position,clock:()=>state.time,atG102RestSeat,g102RestSeat,
  railLife:async cmd=>{state.sent.push(cmd);return {me}},
  btn:(parent,textContent,onclick)=>({textContent,onclick}),details:{},status:{isConnected:true}};
 const card=new Function(...Object.keys(context),`
  let paintCabinRest;
  ${take('  const ownsRail=','  const metroCid=')}
  ${take('     let busy=false;\n     const resting=', '     if(isG102CabinLeg(leg)){')}
  return {rest,paint:()=>paintCabinRest(clock())};
 `)(...Object.values(context));
 return {...card,me,state,seat};
}
for(const reverse of [false,true]){
 test('G102 rest requires enough travel time '+reverse,async()=>{
  const {rest,state,seat,paint}=fixture(reverse);
  state.time=seat.arriveMotion-g102RestSeat.duration-1;
  paint();assert.equal(rest.disabled,false);
  state.time++;
  await rest.onclick();assert.deepEqual(state.sent,[],'stale enabled button cannot submit');
  paint();assert.equal(rest.disabled,true);assert.match(rest.textContent,/即将到站/);
  state.time=seat.arriveMotion;paint();assert.equal(rest.disabled,true);
 });
 test('G102 finish remains possible until actual arrival '+reverse,async()=>{
  const {rest,state,seat,me,paint}=fixture(reverse);
  me.railJourney.cabinRest={readyMotion:seat.arriveMotion-10};
  state.time=seat.arriveMotion-11;paint();assert.equal(rest.disabled,true);
  state.time++;me.energy=100;paint();assert.equal(rest.disabled,false);
  await rest.onclick();assert.deepEqual(state.sent,[{op:'cabinRestFinish',line:'G102',journey:seat.id}]);
  state.time=seat.arriveMotion;paint();assert.equal(rest.disabled,true);
  await rest.onclick();assert.equal(state.sent.length,1);
 });
}
test('only eligible active nearby rider starts a rest',async()=>{
 const {rest,state,paint}=fixture();paint();assert.equal(rest.disabled,false);
 await rest.onclick();assert.deepEqual(state.sent,[{op:'cabinRest',line:'G102',journey:'fixture'}]);
});
test('full energy, changed trip, expired clock, hidden cabin and wrong seat reject even stale clicks',async()=>{
 for(const change of [
  f=>f.me.energy=100,f=>f.me.energy=NaN,f=>f.me.railJourney.id='other',f=>f.me.generation++,
  f=>{f.me.generation++;f.me.railJourney.generation++},f=>f.me.railJourney.to=f.seat.from,f=>f.state.time=null,f=>f.state.time=f.seat.departMotion-1,
  f=>delete f.state.game.dataset.cabin,f=>f.state.position=[100,200],
  f=>f.me.railJourney.cabinRest={readyMotion:f.state.time,completedAt:1},
 ]){
  const f=fixture();change(f);f.paint();
  assert.equal(f.rest.disabled,true,String(change));
  await f.rest.onclick();assert.deepEqual(f.state.sent,[]);
 }
});
test('lost clock invalidates the open card without advancing the journey',()=>{
 const f=fixture();
 const tick=new Function('paintCabinRest',`
  let frame,activeRideFrame,trip=[{}],updates=0;
  const screen={},dialog={open:false},hud={hidden:false},flightHud=null,
   requestAnimationFrame=fn=>fn,cancelAnimationFrame=()=>{},clockReady=()=>false;
  ${take(' function draw(mode,color,style,update,model,controls',' function reset(title)')}
  draw('高铁',null,null,()=>updates++,null,null,()=>paintCabinRest(null));
  frame(0);return updates;
 `);
 assert.match(source,/},line.model,controls,\(\)=>\{checkTime\?\.\(null\);paintCabinRest\?\.\(null\)\}\)/);
 assert.equal(f.rest.disabled,false);
 assert.equal(tick(t=>{f.state.time=t;f.paint()}),0);
 assert.equal(f.rest.disabled,true);
});
test('two taps while the request is in flight submit once',async()=>{
 const {rest,state}=fixture();
 await Promise.all([rest.onclick(),rest.onclick()]);
 assert.equal(state.sent.length,1);
});

test('bound same-generation CID or world-scope changes cannot use a stale cabin action',async()=>{
 for(const change of [
  f=>f.me.cid='c-2',f=>f.state.scope='b'.repeat(64),f=>delete f.me.railJourney.worldScope,
 ]){
  const f=fixture(false,true);f.paint();assert.equal(f.rest.disabled,false);
  change(f);f.paint();assert.equal(f.rest.disabled,true);
  await f.rest.onclick();assert.deepEqual(f.state.sent,[]);
 }
});
