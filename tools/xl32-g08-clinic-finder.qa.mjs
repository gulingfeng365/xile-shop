import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {address}=await import('../site/city2d-jobs.js');
const {nearestSeat}=await import('../site/city2d-nation.js');
const {cityNames}=await import('../site/city2d-cities.js');
const {byDoor,builds,developmentEntrance,develop,settleSites}=await import('../site/city2d-development.js');
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {blocker,streetStops}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {civicDestination}=await import('../site/city2d-destination-search.js');
const {workplaceDoorApproach}=await import('../development/society/world63-workplace-door.mjs');
const {newBlankPlayer}=await import('../development/society/player-shape.mjs');
const {create,view}=await import('../development/society/model.mjs');
const client=readFileSync(process.env.LOCAL_CLINIC_CLIENT||new URL('../site/city2d.js',import.meta.url),'utf8');
function cut(start,end){
 const i=client.indexOf(start),j=client.indexOf(end,i);
 assert.ok(i>=0&&j>i,start);assert.equal(client.lastIndexOf(start),i);return client.slice(i,j)
}
const guide=cut('function appendClinicGuide(','function openDestinationFinder(');
const deps=cut('function communityDirectory(','function communityContinuity(');
const script=deps+'\n'+guide+'\nappendClinicGuide(saved,finderWorldPoint(),inside)';
const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true),state=create(1700000000000);
state.people.reader=newBlankPlayer();
const receipt='d'.repeat(64),overview={...view(state,'reader'),worldVersion:7,readOnly:true,preview:false,paused:false,trafficClock:{paused:false},visualReturnScope:receipt};
const center=city=>{const q=address(city,4);return world.at(q.i*width,originY(q.j)).stops[q.id].slice(0,2)};
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.isConnected=true}
 append(...items){this.children.push(...items)}
 replaceChildren(){this.children=[]}
}
function render({city=0,inside=false,data=overview,point=center(city),before=()=>{}}={}){
 const history=[],finder={open:true},saved={before(x){this.panel=x}};
 const host={world,cityNames,nearestSeat,address,width,originY,civicDestination,blocker,byDoor,builds,
  pedestrianRoadPlace,walkable,workplaceDoorApproach,world63OwnerPlay:true,national:true,mapEntryPainted:true,
  document:{hidden:false,createElement:t=>new Element(t)},saved,inside,point,development:data.development??{},
  $:id=>id==='travel'?finder:null,finderWorldPoint:()=>host.point,
  blockIndoorFinderRoute:()=>host.inside,openDestinationFinder:q=>history.push(q),
  button:(label,onclick)=>Object.assign(new Element('button'),{textContent:label,onclick}),
  society:{sessionRejected:()=>false,live:()=>true,visualReturnPending:()=>false,sceneClockReady:()=>true,
   enterpriseDeliveryClock:()=>({accepted:true}),tradeSnapshot:()=>data,visualReturnScope:()=>receipt}};
 before(host);runInNewContext(script,host);
 const panel=saved.panel;
 if(panel){panel.open=true;panel.ontoggle()}
 const list=()=>panel?.children[1].children??[],buttons=()=>list().filter(q=>q.tag==='button');
 return {host,history,panel,list,buttons}
}
test('public Finder uses 63 distinct, walkable hospital doors and no commands',()=>{
 assert.equal(client.split('appendClinicGuide(saved,worldPoint,lookupOnly);').length,2);
 assert.doesNotMatch(guide,/fetch\(|sync\(|setTimeout|setInterval|localStorage|innerHTML|\.account|\.cid|\.command|\.attempt|\.pay\(/);
 const before=JSON.stringify(overview),points=new Set();
 for(let city=0;city<63;city++){
  const {history,panel,buttons,list}=render({city});
  assert.equal(panel.dataset.clinicGuide,String(city));assert.equal(buttons().length,1);
  const id=address(city,4).id,b=buttons()[0];assert.equal(b.dataset.clinicDoor,id);assert.equal(history.length,0);
  assert.ok(list().some(x=>x.textContent.includes('不会挂号或扣费')));
  b.onclick();assert.equal(history.length,1);
  const q=history[0].resolve();assert.equal(q.id,id);assert.equal(q.city,city);assert.ok(!q.approximate);
  assert.ok(walkable(...q.point));assert.deepEqual(q.point,center(city));points.add(q.point.join(','))
 }
 assert.equal(points.size,63);assert.ok(JSON.stringify(overview)===before)
});
test('indoor lookup cannot start travel or charge and paused, stale or unknown reads fail closed',()=>{
 const inside=render({inside:true});assert.equal(inside.buttons().length,0);assert.ok(inside.list().some(x=>x.textContent.includes('室内仅查看')));
 for(const override of [{readOnly:false},{worldVersion:0},{preview:true},{visualReturnScope:'untrusted'},{paused:true},{trafficClock:null},{firms:[]},{me:null}]){
  assert.equal(render({data:{...overview,...override}}).panel,undefined)
 }
 for(const change of [h=>h.society.sessionRejected=()=>true,h=>h.society.live=()=>false,h=>h.society.sceneClockReady=()=>false,
   h=>h.document.hidden=true,h=>h.society.visualReturnPending=()=>true,h=>h.society.visualReturnScope=()=>null,
   h=>h.society.enterpriseDeliveryClock=()=>({accepted:false})]){
  assert.equal(render({before:change}).panel,undefined);
  const built=render();change(built.host);built.buttons()[0].onclick();assert.equal(built.history.length,0)
 }
 const fresh=render();fresh.buttons()[0].onclick();fresh.host.point=center(3);assert.equal(fresh.history[0].resolve(),undefined)
});
test('a clinic needs an actually completed mapped development and a fresh accessible door; adjacent construction is not a referral',()=>{
 const city=5,id='road-1041035586',model={now:Date.UTC(2026,11,24,21,30),firms:[{city,sector:9,open:true,stock:3,cash:0,name:'fixture'}]};
 const data={...overview,development:{}},opts={city,data};
 assert.equal(render(opts).buttons().length,1);
 const build=(id,kind)=>{develop(model,{id,kind},developmentEntrance(id),assert.ok);data.development=model.development;world.syncSites(data.development)};
 const finish=ms=>{model.now+=ms;assert.ok(settleSites(model,model.now));world.syncSites(data.development)};
 build(id,2);assert.equal(render(opts).buttons().length,1);finish(1800000);
 build('road-1041035587',-1);finish(600000);build('road-1041035587',3);finish(1800000);
 const door=workplaceDoorApproach(world,id);assert.ok(door);
 const panel=render({...opts,point:door.point}),items=panel.buttons();
 assert.deepEqual(items.map(b=>b.dataset.clinicDoor),['district-5-4',id]);
 items[0].onclick();items[1].onclick();
 assert.deepEqual(panel.history[0].resolve().point,center(city));
 assert.deepEqual(panel.history[1].resolve().point,door.point);
 assert.equal(render({city:0,data}).buttons().length,1);
 model.development[id].phase='building';assert.equal(panel.history[1].resolve(),undefined);assert.equal(render(opts).buttons().length,1)
});
