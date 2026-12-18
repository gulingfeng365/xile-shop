// #29 independent fixture on the archived map source, not a production/browser claim.
// Two short, distinct boundaries: signed game-role training projection and immediate
// ordinary land navigation from a real dry bank after assistance. No full lake path,
// account access, water damage, response queue, external calls or product change.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sceneCondition} from './player-scene-condition.mjs';

process.env.CITY_NATIONAL='1';
const [ge,journey,owner,{footbridgeRoute},{simulate,region},{expand},{coreI,coreJ,streetTop}]=await Promise.all([
 import('../../site/city2d-geometry.js'),import('../../site/city2d-journey-guide.js'),
 import('../../site/city2d-super-walk.js'),import('../../site/city2d-footbridge-nav.js'),
 import('../../site/city2d-region.js'),import('../../site/city2d-roam.js'),import('../../site/city2d-grid.js')
]);
const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function between(a,b){
 assert.equal(map.split(a).length,2,a);
 const from=map.indexOf(a),to=map.indexOf(b,from+a.length);
 assert.ok(to>from,b);return map.slice(from,to);
}
const line=a=>{
 const rows=map.split('\n').filter(l=>l.includes(a));
 assert.equal(rows.length,1,a);return rows[0]
};
const start=between('function startFootSegment(target){','\nfunction updateBridgeApproach(');
const planner=between('function guideWalkingDestination(','\nconst walkingSheetOpen=');
const planReady=line('const canPlanAtFeet=()=>');
const canWalk=line('canWalk:()=>!document.hidden&&!!world&&!footRoutePaused()');
const platform=line("atPlatform:(station,mode)=>mode==='步行'");
const steering=between('function manualLakeFooting(){','\nlet walkingMarch=0;');
const update=between('function update(dt){','\nlet size,cam,lastTick,lastPaint');
const paused=between('function footRoutePaused(){','\nconst transitGuide=world63OwnerPlay?');
const frame=between(' const active=!footRoutePaused()&&(shoreAssist&&canAssistShore()','  rememberStreetView(previousStreetMovement&&!wasMoving);');
const base=expand(region(simulate(12)),12,()=>{}),ax=(coreI+1)*840,ay=streetTop(coreJ+1);
const [u,v,rx]=ge.parkLakeSurface,center={x:ax+u,y:ay+v},nearBank={x:ax+u+rx-2,y:ay+v};
const tile=base.at(center.x,center.y);
assert.equal(tile.lake,true);assert.ok(!tile.avenue?.bridge);
assert.equal(ge.lakeFooting(tile,nearBank.x,nearBank.y)?.kind,'shore');

const now=1700000000000;
const verified={cid:'fixture-same-game-role',generation:3,swimming:{actorCid:'fixture-same-game-role',generation:3,trained:true,certifiedAt:now-300}};
const turnover={...verified,generation:4};
const unverified={cid:'fixture-current-no-training',generation:1};
const fixture=new Function('source',
 `const {world,initial,ge,journey,owner,footbridgeRoute}=source,
 {blocker,lakeFooting,lakePace,lakeReturnPoint,suppressPassByPrompt}=ge,{footGait,streetMovementInput,journeyGuide,pocketModalOpen}=journey,
 {superWalkPaces}=owner;
 let x=initial.x,y=initial.y,snapshot=null,dir=0,phase=0,last=0,walkingMarch=0,nav='',path=[],stickPointer=null,staggerUntil=0,air=-10000;
 let running=false,watching=false,autoWalk=false,stride,exerting=false,wasMoving=false,sprintedThisFrame=false,frameSprintSeconds=0,footPaceThisFrame=0;
 let bridgeApproach=null,waypoint=null,curbEgressPath=null;
 const document={hidden:false},down=new Set(),stick=[0,0],canvas={dataset:{}},roadBodies=[];
 const roadWalkers=[],car=false,cab=false,cycleRide=false,bridgeRide=false,passage=false,trainRide=false,silverRide=false,coastRide=false,roadTrip=false;
 const world63ScopedPlay=true,world63OwnerPlay=true,coastService=false,perspective=null;
 const indoor=()=>false,paused=()=>false,inDetention=()=>false,angle=()=>0;
 const society={tradeSnapshot:()=>snapshot,roadClockPaused:()=>false,ownerSuperWalkAllowed:()=>false};
 const gear={superWalkEquipped:()=>false},local=()=>world.at(x,y).stops,near=()=>null,here=()=>String(world.at(x,y).key);
 const messages=[],writes=[],progress=[],refresh=()=>{},destinations=()=>{},tell=value=>messages.push(value),clearInput=()=>down.clear();
 const rotate=(a,b,r)=>[a*Math.cos(r)-b*Math.sin(r),a*Math.sin(r)+b*Math.cos(r)];
 const panel={},control={textContent:'辅助回岸',addEventListener(_label,fn){this.click=fn}};
 const status={get textContent(){return writes.at(-1)},set textContent(v){writes.push(v)}};
 const $=id=>id==='world63LakeAssist'?control:id==='world63LakeStatus'?status:id==='world63Lake'?panel:{};
 const noTraffic=(list)=>{if(list.length)throw Error('unexpected live traffic');return false};
 const pedestrianVehicleBlocked=noTraffic;
 const walkingConnectionDistance=()=>{throw Error('this lake has no bridge')};
 `+between('function walkable(x,y,i=+indoor()){','\nconst pois=')+
 '\n'+line("function stop(){path=[];nav='';refresh()}")+'\n'+
 steering+update+paused+'\n'+planReady+'\n'+start+'\n'+planner+
 `
 const walkRules={`+platform+'\n'+canWalk+`};
 const transitGuide=journeyGuide({...walkRules,currentPosition:()=>[x,y],startWalk:p=>{stop();clearInput();return startFootSegment(p)},
  continueWalk:startFootSegment,segmentEnded:p=>path===p&&p.length===0,walkActive:p=>path===p&&p.length>0,
  stopWalk:p=>{if(path===p)stop()},setMarker:p=>{waypoint=p},clearMarker:p=>{if(waypoint===p)waypoint=null},
  publish:p=>progress.push(p)});
 function step(t){transitGuide.tick();`+frame+`
  showLakeStatus(manualLakeFooting());
 }
 return {step,click:()=>control.click(),water:()=>manualLakeFooting()?.kind??'dry',
  train:s=>{snapshot=s},guide:(u,v)=>guideWalkingDestination('湖岸陆地测试点',u,v),
  ready:()=>canPlanAtFeet()&&walkRules.canWalk(),point:()=>[x,y],pace:()=>footPaceThisFrame,
  target:()=>shoreAssist,walk:()=>path.slice(),waterMark:()=>canvas.dataset.water,panel,control,messages,writes,down,progress};
 `);
const make=(initial,snapshot)=>{const o=fixture({world:base,initial,ge,journey,owner,footbridgeRoute});o.train(snapshot);return o};
const data=actor=>({me:{sceneCondition:sceneCondition(actor,now)},paused:false});

test('current-lifecycle swim confirmation changes the deep lake HUD once; stale/missing evidence leaves the safe return enabled',()=>{
 const o=make(center,data(verified));o.step(0);o.step(16);
 assert.equal(o.water(),'deep');assert.equal(o.panel.hidden,false);assert.equal(o.control.disabled,false);
 assert.deepEqual(o.writes,['湖中深水 · 已具备游泳能力']);
 o.train(data(turnover));o.step(32);o.step(48);o.train(null);o.step(64);
 assert.deepEqual(o.writes,['湖中深水 · 已具备游泳能力','湖中深水 · 未确认游泳能力，建议回岸']);
 assert.equal(o.ready(),false);assert.equal(o.control.disabled,false);
 const pace=s=>{
  const q=make(center,s);q.step(0);q.down.add('ArrowRight');q.step(16);
  assert.equal(q.water(),'deep');assert.ok(q.point()[0]>center.x);return q.pace()
 };
 const trained=pace(data(verified)),absent=pace(data(unverified));
 assert.ok(trained>absent&&absent>0);
 assert.equal(pace(null),absent);
});

test('trained and unverified roles both resume ordinary walking from the real shore with no repeated danger or remote start',()=>{
 for(const s of [data(verified),data(unverified)]){
  const o=make(nearBank,s);o.step(0);
  assert.equal(o.water(),'shore');assert.equal(o.ready(),false);assert.deepEqual(o.writes,['湖边浅水']);
  const old=o.point();o.guide(old[0]+20,old[1]);assert.equal(o.walk().length,0);
  assert.match(o.messages.at(-1),/返回岸上/);
  o.click();assert.deepEqual(o.point(),old);assert.ok(o.target());
  let t=16;
  for(;t<=160&&o.water()!=='dry';t+=16)o.step(t);
  assert.equal(o.water(),'dry');assert.equal(o.waterMark(),undefined);assert.equal(o.panel.hidden,true);
  assert.equal(o.ready(),true);assert.equal(o.target(),null);
  const dry=o.point(),seen=o.writes.slice(),n=o.messages.length;
  o.click();assert.equal(o.target(),null);assert.deepEqual(o.point(),dry,'hidden control cannot start from dry ground');
  o.down.add('ArrowRight');o.step(t+=16);o.down.clear();
  const walked=o.point();assert.ok(walked[0]>dry[0],'real normal walk step at released shore');
  o.guide(walked[0]+22,walked[1]);assert.deepEqual(o.walk(),[[walked[0]+22,walked[1]]]);
  for(let i=0;i<12&&!o.progress.some(q=>q?.state==='arrived');i++)o.step(t+=16);
  assert.ok(o.point()[0]>walked[0]);assert.deepEqual(o.progress.map(q=>q?.state).filter(Boolean),['walking','arrived']);
  assert.deepEqual(o.writes,seen);assert.equal(o.panel.hidden,true);
  assert.equal(o.messages.filter(m=>m==='已回到岸上。').length,1);
  assert.ok(o.messages.slice(n).every(m=>!m.includes('未确认游泳能力')));
 }
});
