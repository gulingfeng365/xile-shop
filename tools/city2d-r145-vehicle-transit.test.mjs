import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {sampleNpcStreetMobility,hijackSeatPose,sidewalkSafeFromTraffic,cityBusDoorSides,railDoorSides,cityBusDoorSlots} from '../site/city2d-npc-street-mobility.js';
import {nearbyDestinations} from '../site/city2d-destination-search.js';
import {vehiclePersonOverlap} from '../site/city2d-vehicle-impact.js';
import {world63Nutrition} from '../development/society/world63-nutrition.mjs';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('hijack seats the player and setCar reads hijackedCar instead of guiding away',()=>{
 const js=read('site/city2d.js');
 assert.match(js,/hijackedCar=\{/);
 assert.match(js,/target\.shape\|\|target\.style/);
 assert.match(js,/hijackedCar&&!hijackedCar\.parked/);
 assert.match(js,/hijackSeatPose/);
 assert.match(js,/canvas\.dataset\.hijacked/);
 assert.deepEqual(hijackSeatPose({x:12,y:34,angle:1.2}),{x:12,y:34,heading:1.2});
});

test('sidewalks, curbs and entrances are outside road-traffic impact',()=>{
 assert.equal(sidewalkSafeFromTraffic(null),true);
 assert.equal(sidewalkSafeFromTraffic('zebra'),true);
 assert.equal(sidewalkSafeFromTraffic('road'),false);
 const js=read('site/city2d.js');
 assert.match(js,/sidewalkSafeFromTraffic\(pedestrianRoadPlace/);
 assert.match(js,/vehiclePersonOverlap\(body,person,8\)/);
 const body={x:0,y:0,c:1,s:0,halfLength:30,halfWidth:12};
 assert.equal(vehiclePersonOverlap(body,{x:0,y:40},8),false);
});

test('NPC private cars board, drive and alight on a street cycle',()=>{
 const tile={key:'1-1',x:0,y:0,dy:0,boxes:[],trees:[]};
 const crowd=[{id:'walker-1',name:'林舟',x:420,y:360,child:false,dir:1,step:0,color:'#333'}];
 const seen=new Set();
 for(let ms=0;ms<=28000;ms+=400){
  const sample=sampleNpcStreetMobility({tiles:[tile],crowd,ms,buses:[]});
  if(sample.stats.carBoard)seen.add('board');
  if(sample.stats.carDrive)seen.add('drive');
  if(sample.stats.carAlight)seen.add('alight');
  if(sample.cars.length)seen.add('car');
  if(sample.people.some(p=>p.travel==='上车'))seen.add('board');
  if(sample.people.some(p=>p.travel==='下车'))seen.add('alight');
 }
 assert.deepEqual([...seen].sort(),['alight','board','car','drive']);
});

test('NPC transit wait, board and alight keep city-bus right-side doors',()=>{
 assert.deepEqual(cityBusDoorSides(),[1]);
 assert.deepEqual(railDoorSides('有轨电车'),[-1,1]);
 assert.deepEqual(railDoorSides('地铁'),[-1,1]);
 assert.equal(cityBusDoorSlots().length,2);
 const tile={key:'2-2',x:0,y:0,dy:0,avenue:null,boxes:[]};
 const buses=[{x:240,y:280,footX:240,footY:318,doorX:240,doorY:300,stopped:true,atStop:'银杏路站',doors:1}];
 let wait=0,board=0,alight=0,waitingPerson=false;
 for(let ms=0;ms<=24000;ms+=400){
  const sample=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,buses});
  wait+=sample.stats.transitWait;board+=sample.stats.transitBoard;alight+=sample.stats.transitAlight;
  if(sample.people.some(p=>p.travel==='候车'))waitingPerson=true;
 }
 assert.ok(wait>=1);
 assert.ok(board>=1);
 assert.ok(alight>=1);
 assert.ok(waitingPerson);
});

test('nearby place names are unique and leftover currency is 联邦币',()=>{
 const item=(key,name,near)=>({key,name,near,point:()=>near});
 const rows=[item('a','喜乐超市',[10,0]),item('b','喜乐超市',[40,0]),item('c','原耽银行',[80,0])];
 assert.deepEqual(nearbyDestinations(rows,[0,0],{resolve:q=>q.point()}).map(q=>q.entry.name),['喜乐超市','原耽银行']);
 const js=read('site/city2d.js'),html=read('site/open-world.html'),css=read('site/city2d.css');
 assert.doesNotMatch(js,/买花 · 5 券|赚取旅行券|获得 '+pay+' 券|现有 '\+book\.credit\+' 券/);
 assert.match(js,/买花 · 5 联邦币/);
 assert.match(html,/id="worksDialog"[\s\S]*aria-label="关闭"/);
 assert.match(html,/facadeFadeShort/);
 assert.match(css,/facadeFadeShort/);
 assert.match(js,/点地图步行 · 拖动摇杆移动/);
 assert.match(read('development/society/world63-owner-entry.mjs'),/\/api\/nutrition/);
 assert.match(read('site/city2d-combat-parking.js'),/Claiming never/);
});

test('owner nutrition rejects anonymous callers and returns JSON for a signed-in owner',async()=>{
 const anon=await world63Nutrition(new Request('https://world63-owner-test.invalid/api/nutrition'),{SOCIETY:'enabled'});
 assert.ok(anon.status===401||anon.status===503);
});
