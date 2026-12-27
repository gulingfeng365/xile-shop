import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blockCoords,national} from '../site/city2d-grid.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {inCustody} from '../site/city2d-law.js';
import {byDoor} from '../site/city2d-development.js';
import {restoreResidentialLot} from '../site/city2d-housing-return.js';
import {visualReturnMemory} from '../site/city2d-visual-return.js';

assert.equal(national,true);
const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const scope='e'.repeat(64),other='f'.repeat(64),id='road-966043045';
const baseline={mode:'national-63',version:2,scene:'indoor',locationId:id,floor:2,
 x:420,y:250,streetX:7842116,streetY:8347788};
function pick(a,b){
 const i=code.indexOf(a),j=code.indexOf(b,i);
 assert.ok(i>=0&&j>i);
 return code.slice(i,j);
}
function sample(){
 const world=region(simulate(0)),street={...streetStops};
 world.at(...streetStops.home.slice(0,2)).stops={...streetStops};
 expand(world,0,(tile,add)=>{
  for(const [key,p] of Object.entries(tile.stops)){
   if(add)street[key]=p;else delete street[key];
  }
 });
 const saved={...baseline};
 const me={cid:'mock',generation:1},data={visualReturnScope:scope,me};
 const society={tradeSnapshot:()=>data,visualReturnScope:()=>scope,live:()=>true,sessionRejected:()=>false};
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const env={world,street,society,document:{hidden:false},byDoor,width,originY,inCustody,national,blockCoords,blocker,
  pedestrianRoadPlace,walkable,visualScope:scope,world63OwnerPlay:true,restoreResidentialLot,
  car:false,cycleRide:false,cab:false,passage:false,bridgeRide:false,silverRide:false,coastRide:false,indoor:()=>false};
 function lookup(p=saved){
  return Function(...Object.keys(env),pick('function stableStreetView(','function workplaceDoorApproach(')+
   pick('function resumeOrdinaryRetail(','function districtReturnLot(')+'return resumeOrdinaryRetail')(...Object.values(env))(p,world.venues.get(p.locationId));
 }
 return {world,street,society,saved,me,data,env,walkable,lookup};
}

test('the cold, authentic 麦香面包房 entrance restores after two independent owner reads',()=>{
 for(const floor of [1,2]){
  const s=sample(),p={...s.saved,floor};
  assert.equal(s.world.venues.has(id),false);
  const lot=s.lookup(p);
  assert.equal(lot?.plotId,id);assert.equal(lot.name,'麦香面包房');
  assert.equal(lot.use,'retail');assert.equal(lot.firm,undefined);
  assert.equal(s.world.venues.get(id),lot);
  assert.equal(s.lookup(p),lot);
  assert.deepEqual(s.street[id].slice(0,2),[p.streetX,p.streetY]);
  assert.equal(restoreResidentialLot(s.world,p),null);
  assert.deepEqual(p,{...baseline,floor});
 }
});

test('ordinary retail cannot restore another actor or compete with mandatory travel and custody',()=>{
 const s=sample();
 assert.equal(s.lookup().name,'麦香面包房');
 const reject=(target,patch)=>{
  const old={...target};Object.assign(target,patch);
  try{assert.equal(s.lookup(),null,JSON.stringify(patch))}
  finally{for(const key of Object.keys(patch))delete target[key];Object.assign(target,old)}
 };
 for(const prop of ['incident','tram','metro2Journey','railJourney'])reject(s.me,{[prop]:{}});
 reject(s.me,{armory:{case:{stage:'custody'}}});reject(s.me,{cid:''});
 for(const prop of ['car','cycleRide','cab','passage','bridgeRide','silverRide','coastRide'])reject(s.env,{[prop]:true});
 reject(s.society,{live:()=>false});reject(s.society,{sessionRejected:()=>true});
 reject(s.society,{visualReturnScope:()=>other});reject(s.env,{visualScope:other});
 reject(s.data,{visualReturnScope:other});reject(s.data,{me:null});
 reject(s.env,{indoor:()=>true});
 const memory=visualReturnMemory({storage:()=>({getItem:key=>key.endsWith(scope)?JSON.stringify(s.saved):null}),walkable:s.walkable});
 assert.equal(memory.observe(other),null);assert.equal(memory.observe(scope),null);
 assert.equal(memory.locked(),true);assert.equal(memory.pose(),null);
});

test('forged floor, wrong side, industrial fixtures and unwalkable steps do not restore',()=>{
 const s=sample();
 const lot=s.lookup(),tile=s.world.at(s.saved.streetX,s.saved.streetY);
 assert.equal(lot.name,'麦香面包房');
 for(const patch of [{version:1},{mode:'local'},{scene:'street'},{floor:0},{floor:3},{floor:1.5},
   {floor:'1'},{streetX:undefined},{streetY:NaN},{streetX:s.saved.streetX+29},{x:10},{y:NaN}]){
  assert.equal(s.lookup({...s.saved,...patch}),null,JSON.stringify(patch));
 }
 for(const patch of [{closed:true},{site:'underway'},{rebuilt:true},{tower:{}},{terminal:{}},{firm:0},
   {sector:6},{branch:0},{schoolIndex:0},{officeCode:'p'},{residentialRegistrationPending:true},
   {levels:1},{id:22},{name:'同名异址'}]){
  const before={...lot};Object.assign(lot,patch);
  assert.equal(s.lookup(),null,JSON.stringify(patch));
  for(const key of Object.keys(patch))delete lot[key];Object.assign(lot,before);
 }
 s.env.byDoor=new Map([[id,{}]]);assert.equal(s.lookup(),null);s.env.byDoor=byDoor;
 tile.lots.push(lot);assert.equal(s.lookup(),null);tile.lots.pop();
 tile.stops.competitor=tile.stops[id];assert.equal(s.lookup(),null);delete tile.stops.competitor;
 const door=s.street[id];s.street[id]=door.slice();assert.equal(s.lookup(),null);s.street[id]=door;
 const offset={...s.saved,streetX:s.saved.streetX+12};
 assert.equal(s.lookup(offset),lot);
 s.env.walkable=(x,y)=>s.walkable(x,y)&&x!==s.saved.streetX+6;
 assert.equal(s.lookup(offset),null);
 s.env.walkable=s.walkable;
 s.env.pedestrianRoadPlace=()=> 'road';assert.equal(s.lookup(),null);
 s.env.pedestrianRoadPlace=pedestrianRoadPlace;assert.equal(s.lookup(),lot);
});

test('reserved IDs remain with their owners and malformed addresses never create a room',()=>{
 const s=sample();
 for(const locationId of ['front-0-0','district-0-6','metro-241469164','metro-ride-2','plot-ginkgo-481',
   'road-0966043045','road-966043045:2','road-9007199254740993','road--3','road-0',undefined]){
  assert.equal(s.lookup({...s.saved,locationId}),undefined);
 }
 assert.equal(s.world.venues.has(id),false);
});

test('a CID may only be absent for a verified living first-generation actor in this visible session',()=>{
 const s=sample();
 delete s.me.cid;delete s.me.generation;
 s.data.life={generation:1};
 assert.equal(s.lookup()?.plotId,id);
 s.me.generation=1;assert.equal(s.lookup()?.plotId,id);
 for(const cid of ['',null,undefined,'  ',0]){
  s.me.cid=cid;assert.equal(s.lookup(),null);
 }
 delete s.me.cid;
 for(const generation of [null,undefined,0,1.5,2,'1']){
  s.me.generation=generation;assert.equal(s.lookup(),null);
 }
 delete s.me.generation;s.data.life.generation=2;assert.equal(s.lookup(),null);
 s.data.life.generation=1;
 s.env.document.hidden=true;assert.equal(s.lookup(),null);s.env.document.hidden=false;
 s.data.visualReturnScope=other;assert.equal(s.lookup(),null);s.data.visualReturnScope=scope;
 s.society.sessionRejected=()=>true;assert.equal(s.lookup(),null);s.society.sessionRejected=()=>false;
 for(const [name,value] of [['deceased',true],['lifeStatus','deceased'],['incident',{stage:'dead'}]]){
  s.me[name]=value;assert.equal(s.lookup(),null);delete s.me[name];
 }
 assert.equal(s.lookup()?.plotId,id);
 assert.deepEqual(s.me,{});assert.deepEqual(s.saved,baseline);
});
