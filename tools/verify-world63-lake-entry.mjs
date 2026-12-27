import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
process.env.CITY_NATIONAL='1';
const [{lakeFooting,blocker,lakePace,lakeReturnPoint,parkLakeSurface},{simulate,region},{expand},{coreI,coreJ,streetTop}]=await Promise.all([
 import('../site/city2d-geometry.js'),import('../site/city2d-region.js'),
 import('../site/city2d-roam.js'),import('../site/city2d-grid.js')
]);
const world=expand(region(simulate(12)),12,()=>{});
const x=(coreI+1)*840,y=streetTop(coreJ+1),lake=world.at(x+1,y+1);
assert.ok(lake.lake);
assert.deepEqual(lake.water,parkLakeSurface);
assert.deepEqual([463,460,425,398,343,230,222].map(v=>lakeFooting(lake,x+420,y+v)?.kind??null),
 [null,'shore','shore','deep','deep','shore',null]);
assert.equal(blocker('street',x+420,y+398,world,true),'water','normal routes and resume still avoid unsafe positions');
for(const v of [464,461,450,425,398,343,290,265,230,223])assert.equal(
 blocker('street',x+420,y+v,world,true,true),undefined,'manual traversable along southern and northern park approaches');
assert.equal(blocker('street',x+420,y+398,{...world,at:()=>({...lake,lake:false})},true,true),'water','no swimming in decorative or unknown water');
assert.equal(blocker('street',x+420,y+398,{...world,at:()=>({...lake,boxes:[[409,386,22,16]]})},true,true),'wood','manual entry does not bypass physical obstacles');
assert.equal(lakePace(null,false),1);
assert.equal(lakePace({kind:'shore'},false),.62);
assert.ok(lakePace({kind:'deep'},true)>lakePace({kind:'deep'},false));
console.log('World63 lake: rendered shoreline matches ground; manual can enter and exit; dry auto routes/resume, other ponds and obstacles unchanged.');

// Official lake geometry: same-tile, physically traceable route, no teleport.
const from={x:x+420,y:y+343};
const clear=(u,v,final)=>world.at(u,v)?.key===lake.key&&
 !blocker('street',u,v,world,true,!final);
const bank=lakeReturnPoint(lake,from.x,from.y,clear);
assert.ok(bank);
assert.equal(lakeFooting(lake,bank.x,bank.y),null);
assert.ok(Math.hypot(bank.x-from.x,bank.y-from.y)<135);
assert.equal(lakeReturnPoint(lake,from.x,from.y,()=>false),null);
assert.equal(lakeReturnPoint({...lake,lake:false},from.x,from.y,clear),null);
assert.equal(lakeReturnPoint(lake,bank.x,bank.y,clear),null);
const onlySouth=(u,v,final)=>v>=from.y&&clear(u,v,final);
const south=lakeReturnPoint(lake,from.x,from.y,onlySouth);
assert.ok(south?.y>from.y,'find another bank when approaching dry land to the north is blocked');
const avoidBank=(u,v,final)=>clear(u,v,final)&&Math.hypot(u-bank.x,v-bank.y)>20;
assert.notDeepEqual(lakeReturnPoint(lake,from.x,from.y,avoidBank),bank);
console.log('World63 shore assist: actual exit is dry and reachable, respects obstacles, finds another bank or fails closed.');

// Exercise the actual map HUD with the same projection used by the Worker.
const map=readFileSync(process.argv[2]??new URL('../site/city2d.js',import.meta.url),'utf8');
const extract=(start,end)=>{
 const a=map.indexOf(start),b=map.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,start);
 return map.slice(a,b);
};
const renderLake=new Function('society','footing',`
 const controls={},$=key=>controls[key]??={};
 let shoreAssist=null;
 const canAssistShore=()=>true;
 ${extract('function currentLakeCondition(){','let shoreAssist=null;')}
 ${extract('function showLakeStatus(footing){','function steer(')}
 showLakeStatus(footing);
 return controls.world63LakeStatus?.textContent;
`);
const scope='a'.repeat(64),cid='fixture-life',generation=2;
const trained={cid,generation,swimming:{actorCid:cid,generation,trained:true,certifiedAt:50}};
const snapshot=(actor,overrides={})=>({
 readOnly:true,visualReturnScope:scope,
 me:actor&&{cid:actor.cid,generation:actor.generation,sceneCondition:sceneCondition(actor,100,true)},...overrides
});
const read=(view,{actual=scope,rejected=false,kind='deep'}={})=>renderLake({
 tradeSnapshot:()=>view,visualReturnScope:()=>actual,sessionRejected:()=>rejected
},{kind});
assert.match(read(snapshot(trained)),/已具备游泳能力/);
assert.equal(read(snapshot(trained),{kind:'shore'}),'湖边浅水');
for(const [view,options] of [
 [snapshot(trained),{actual:'b'.repeat(64)}],
 [snapshot(trained),{actual:null}],
 [snapshot(trained),{rejected:true}],
 [snapshot(trained,{readOnly:false})],
 [snapshot({...trained,swimming:{...trained.swimming,generation:1}})],
 [snapshot({...trained,swimming:{...trained.swimming,certifiedAt:101}})],
 [snapshot({health:100})],
 [snapshot(null)]
])assert.match(read(view,options),/未确认游泳能力/);
console.log('World63 lake HUD: only a current, verified character read asserts swimming ability.');

const hazard={cid,generation,rescue:{cid,generation,stage:'assisted-return',kind:'water',at:70}};
const exhausted=snapshot({...trained,health:1,sceneHazard:hazard});
assert.equal(read(exhausted),'体力不支 · 请使用辅助回岸');
assert.equal(read(exhausted,{kind:'shore'}),'体力不支 · 请使用辅助回岸');
for(const options of [{actual:null},{rejected:true},{actual:'b'.repeat(64)}])
 assert.match(read(exhausted,options),/未确认游泳能力/);
assert.match(read({...exhausted,readOnly:false}),/未确认游泳能力/);
assert.match(read(snapshot({...trained,health:1,sceneHazard:{...hazard,generation:1}})),/已具备游泳能力/);

// A failed owner read clears the verified scope but can leave the previous
// snapshot available. Exercise movement against that same stale snapshot.
const actualPace=new Function('society','waterBefore','lakePace',`
 const fast={manual:1},cabinCarry=1;
 ${extract('function currentLakeCondition(){','let shoreAssist=null;')}
 ${extract('const swimPaceTraining=', 'if(canvas.dataset.cabin&&isG102CabinLeg')}
 return waterPace;
`);
let activeScope=scope;
const swimmer={tradeSnapshot:()=>snapshot(trained),visualReturnScope:()=>activeScope,sessionRejected:()=>false};
const move=(kind='deep')=>actualPace(swimmer,{kind},lakePace);
assert.equal(move(),.74);
activeScope=null;
assert.equal(move(),.40,'unverified training must not accelerate movement');
assert.equal(move('shore'),.62);
assert.equal(actualPace(swimmer,null,lakePace),1);
activeScope='b'.repeat(64);
assert.equal(move(),.40);
activeScope=scope;
assert.equal(move(),.74);
assert.equal(actualPace({...swimmer,sessionRejected:()=>true},{kind:'deep'},lakePace),.40);
