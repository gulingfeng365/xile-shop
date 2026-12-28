import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {g102CabinCarryPace,g102LuggageCarryPace,g102LuggageCarrying,g102NearbyRack,g102RackApproaches} from '../site/city2d-g102-cabin.js';
import {blocker} from '../site/city2d-geometry.js';
import {cabinScene} from '../site/city2d-terminal.js';
import {atG102JourneyNeighbor,atG102RestSeat,transitCabinLocation} from '../site/city2d-rail-resume.js';

const a='喜乐西站',b='松泽湖站',line={mode:'高铁',name:'G102'};
const legs=[{line,from:a,to:b},{line,from:b,to:a}];

test('both G102 directions keep luggage-rack approaches reachable and distinct from rest, inquiry and aisle start',()=>{
 assert.equal(g102RackApproaches.length,2);
 for(const leg of legs){
  const room=transitCabinLocation('高铁','G102',leg.from,leg.to)+':1';
  for(const p of g102RackApproaches){
   const x=Math.round(p.x),y=p.y;
   assert.equal(g102NearbyRack(leg,x,y)?.rack,p.rack);
   assert.equal(blocker(room,x,y,{},true),undefined);
   for(let yy=Math.min(402,y);yy<=Math.max(402,y);yy++)
    assert.equal(blocker(room,420,yy,{},true),undefined,[420,yy].join());
  }
 }
 for(const [x,y] of [[420,402],[313,267],[466,402],[Infinity,92]]){
  assert.equal(g102NearbyRack(legs[0],x,y),null);
 }
 assert.ok(atG102JourneyNeighbor(313,267));assert.ok(atG102RestSeat(466,402));
 assert.equal(g102NearbyRack({...legs[0],line:{...line,name:'G103'}},303,92),null);
 assert.equal(g102NearbyRack({...legs[0],line:{...line,mode:'普通铁路'}},303,92),null);
});

test('carrying luggage slows only the current G102 cabin walk and clears after stow',()=>{
 const carrying={line:'G102',cabinLuggage:{carrying:true,stowed:false}};
 const stowed={line:'G102',cabinLuggage:{carrying:false,stowed:true,rack:0}};
 assert.equal(g102LuggageCarrying(carrying),true);
 assert.equal(g102LuggageCarrying({line:'G102'}),true);
 assert.equal(g102LuggageCarrying(stowed),false);
 assert.equal(g102LuggageCarrying({line:'K102'}),false);
 assert.equal(g102CabinCarryPace(true,carrying),g102LuggageCarryPace);
 assert.equal(g102CabinCarryPace(true,stowed),1);
 assert.equal(g102CabinCarryPace(false,carrying),1);
});

test('a stowed bag is drawn on the chosen real rack and the compact HUD stays collapsed',async()=>{
 const drawn=[];
 const c={beginPath(){},roundRect(...rect){drawn.push(rect.slice(0,4));},fill(){},fillText(){}};
 cabinScene(c,{...legs[0],cabinRestAvailable:true,cabinJourneyNeighbor:'同车乘客',
  cabinLuggage:{carrying:false,stowed:true,rack:1}},3);
 assert.ok(drawn.some(rect=>rect[0]===514+103-28&&rect[1]===54+6&&rect[2]===22&&rect[3]===16));
 const empty=[];
 const blank={beginPath(){},roundRect(...rect){empty.push(rect.slice(0,4));},fill(){},fillText(){}};
 cabinScene(blank,{...legs[0],cabinRestAvailable:true,cabinJourneyNeighbor:'同车乘客',
  cabinLuggage:{carrying:true,stowed:false}},3);
 assert.equal(empty.some(rect=>rect[0]===514+103-28&&rect[1]===54+6),false);

 const transit=await readFile(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../site/city2d.css',import.meta.url),'utf8');
 const city=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(transit,/op:carrying\?'cabinLuggageStow':'cabinLuggageRetrieve'/);
 assert.match(transit,/details.className='railCabinInteraction'/);
 assert.match(transit,/luggage.dataset.g102LuggageAction/);
 assert.match(css,/#trainHud:not\(\[hidden\]\)\{\s*position:absolute/);
 assert.match(css,/\.railJourneyTray:not\(\[hidden\]\)\{[^}]*overflow:auto/);
 assert.match(css,/#trainHud button\{[^}]*min-width:44px;min-height:44px/);
 assert.doesNotMatch(css,/#trainHud[^\n]*cabinLuggage/);
 assert.match(city,/g102CabinCarryPace\(!!canvas\.dataset\.cabin&&isG102CabinLeg\(passage\?\.leg\),cabinJourney\)/);
 assert.match(city,/waterPace=fast\.manual\*lakePace\(waterBefore,swimTraining\(\)\)\*cabinCarry/);
});
