import {coreX,coreY,national} from './city2d-grid.js';
import {roadTreeClear} from './city2d-streets.js';
import {detention} from './city2d-law.js';
import {libraryFloor,libraryTable} from './city2d-reading.js';
import {g102CabinFixtures,g102CabinFloor,g102CabinRiders,isG102CabinRoom} from './city2d-g102-cabin.js';
// Shared geometry for the street artwork, walking and game impacts.
// The campus gate and bank have separate wall elevations and ground footprints.
export const southFronts=[
 {plotId:'school',id:61001,name:'银杏中学',city:0,use:'education',u:190,v:491,w:294,h:220,depth:132,variant:2},
 {plotId:'bank',id:61002,name:'原耽银行',city:0,use:'office',u:640,v:491,w:264,h:164,depth:132,variant:3}
];
export const coreStops={
 home:[160,200,'家','回家',[54,27,202,152]],
 school:[190,520,'学校','进入银杏中学',[43,359,294,138]],
 shop:[640,200,'超市','进入超市',[502,27,276,157]],
 bus:[290,170,'车站','看站牌',[251,73,92,70]],
 bank:[640,520,'银行','查看银行入口',[508,359,264,138]]
};
const coreTrees=[[35,65,1],[46,145,0],[294,52,1],[504,94,0],[788,72,1],[800,148,0],[32,415,1],[26,484,0],[22,357,1],[808,357,0],[775,410,0],[806,453,1],[780,500,2]];
export const trees=national?coreTrees.filter(([u,v])=>roadTreeClear({},u,v)):coreTrees;
export const shelves=[[85,103,189,57],[365,106,158,42],[580,106,157,42],[114,282,190,43],[369,246,126,43],[369,382,126,43],[566,332,166,42]];
export const furniture=[[78,137,178,66],[575,137,178,66],[78,326,178,66],[575,326,178,66],[325,164,190,60]];
export const shopStaff=[[642,310],[300,420],[500,199]];
export const metroRiders=[[118,216],[300,225],[561,216],[656,225],[755,216]];
export const metroRidersAt=room=>isG102CabinRoom(room)?g102CabinRiders:metroRiders;

export const streetStops=Object.fromEntries(Object.entries(coreStops).map(([id,[x,y,name,action,[a,b,w,h]]])=>
 [id,[x+coreX,y+coreY,name,action,[a+coreX,b+coreY,w,h]]]));
const buildings=Object.entries(coreStops).map(([name,stop])=>[stop[4],name==='bus'?'metal':'stone']);
const coreFixtures=buildings.concat(trees.map(([x,y])=>[[x-11,y-12,22,16],'wood']),
 [[[26,189,19,32],'metal'],[[803,189,19,32],'metal']]);
const coreStreetBoxes=coreFixtures.map(([box])=>box);
export const streetFixtureBoxes=tile=>!tile.key?coreStreetBoxes:tile.boxes;
// A route sign's board overhangs the street. Its painted post is the
// same ground obstacle for vehicle hulls and pedestrian feet.
export const streetFixtureFoot=box=>box[4]==='bus-sign'?[box[0]+20,box[1]+40,6,4]:box;
// Same static object for the painted park bench and its contact/action geometry.
export function streetBench(tile){
 if(!tile?.key||tile.avenue||tile.lake||tile.omitted?.bench)return null;
 const u=tile.network?.spine?35:65,v=tile.dy+178;
 const box=tile.boxes?.find(([x,y,w,h])=>x===u&&y===v&&w===60&&h===13);
 if(!box)return null;
 return {id:'street-bench:'+tile.key,u:u+30,v:v+12,front:v+13,box};
}

// Sit from the visible bench front. Require a clear real step to the edge of
// the pedestrian margin; this never moves the authoritative or visual feet.
export function reachableStreetBench(world,x,y,clear){
 const tile=world?.at(x,y),bench=streetBench(tile);
 if(!bench||typeof clear!=='function'||!clear(x,y,x,y))return null;
 const front=tile.y+bench.front;
 if(Math.abs(x-(tile.x+bench.u))>20||y<front+9||y>front+19||
    !clear(x,y,x,front+9))return null;
 return bench;
}
export function streetBenchPosture(){
 let seat=null;
 return {
  sit(bench,scope,x,y){
   if(seat||!bench||!scope||![x,y].every(Number.isFinite))return false;
   seat={id:bench.id,scope,x,y};
   return true;
  },
  stand(){const wasSeated=!!seat;seat=null;return wasSeated;},
  active(scope,x,y,available,moving=false){
   if(!available||moving||seat?.scope!==scope||seat?.x!==x||seat?.y!==y)seat=null;
   return seat?.id??null;
  }
 };
}
export const terminalAccessCounter=Object.freeze({point:Object.freeze([218,275]),box:Object.freeze([150,225,137,38])});
const metroFixtures=[[0,300,373,42],[469,300,371,42],terminalAccessCounter.box,[535,225,137,38],[70,185,42,84],[710,185,42,84]];
const shopFixtures=[...shelves,[60,502,62,22],[722,502,62,22]];
const staffFeet=shopStaff.map(([x,y])=>[x-10,y-9,20,12]);
export const isClassroom=room=>/^district-(?:[0-9]|[1-5][0-9]|6[0-2])-5:2$/.test(room);

export function inside(x,y,[l,t,w,h],margin=0){
 return x>=l-margin&&x<=l+w+margin&&y>=t-margin&&y<=t+h+margin;
}
// Shared with the painted lake. Other city ponds remain ordinary scenery.
export const parkLakeSurface=Object.freeze([420,343,212,119]);
export function lakeFooting(tile,x,y){
 if(!tile?.lake)return null;
 const [u,v,rx,ry]=parkLakeSurface,px=x-tile.x,py=y-tile.y;
 const depth=((px-u)/rx)**2+((py-v)/ry)**2;
 return depth<1?{kind:depth<.46?'deep':'shore',lake:tile.key,x:px,y:py}:null
}
export function lakePace(footing,trained){
 return footing?.kind==='shore'?.62:footing?.kind==='deep'?(trained===true?.74:trained===false?.40:.50):1
}

// A deliberately local shore assist: try physically reachable points around
// the same painted lake. This is neither a rescue transaction nor evidence
// of a verified event. No dry point may be reached by moving through walls.
export function lakeReturnPoint(tile,x,y,canStep){
 if(!lakeFooting(tile,x,y)||typeof canStep!=='function')return null;
 const [u,v,rx,ry]=parkLakeSurface;
 const candidates=Array.from({length:32},(_,i)=>{
  const t=i*Math.PI/16;
  const a=tile.x+u+(rx+12)*Math.cos(t),b=tile.y+v+(ry+12)*Math.sin(t);
  return {x:a,y:b,d:Math.hypot(a-x,b-y)}
 }).sort((a,b)=>a.d-b.d);
 for(const {x:a,y:b,d} of candidates){
  const steps=Math.ceil(d/3);
  let safe=true;
  for(let i=1;i<=steps;i++){
   if(!canStep(x+(a-x)*i/steps,y+(b-y)*i/steps,i===steps)){safe=false;break}
  }
  if(safe)return {x:a,y:b};
 }
 return null
}

export const suppressPassByPrompt=(stop,{official,outside,manual})=>
 official&&outside&&manual&&(stop==='bus'||typeof stop==='string'&&stop.startsWith('stop'));

// Empty physical path segments (e.g. while avoiding a passing vehicle) do
// not end the still-owned walking destination in the HUD.
// The marker identifies a walk-to-place or walk-to-platform leg.
// Mode describes the eventual destination, not the actor's current travel.
export const hasWalkingGuide=(official,marker)=>
 !!(official&&marker?.transit);
export function walkingRouteHint({official,marker,pathLength,namedPath,localHint}){
 return hasWalkingGuide(official,marker)||pathLength&&!namedPath
  ?official?'可切换跑步或慢走，也可手动接管。':'点击停下或手动转向。'
  :localHint
}

export function blocker(room,x,y,world,walking=false,manualLake=false){
 if(room==='street'){
  if(!inside(x,y,[20,world.top+20,world.w-40,world.h-world.top-40]))return 'stone';
  const tile=world.at(x,y);
  if(!tile)return 'stone';
  if(tile.streetLights?.some(q=>inside(x-tile.x,y-tile.y,q.base,walking?8:0)))return 'metal';
  if(!tile.key)return coreFixtures.find(([box])=>inside(x-tile.x,y-tile.y,box,walking?8:0))?.[1];
  const u=x-tile.x,v=y-tile.y;
  if(tile.water){
   const [cx,cy,rx,ry]=national&&tile.lake?parkLakeSurface:tile.water;
   if(((u-cx)/rx)**2+((v-cy)/ry)**2<1&&!(manualLake&&national&&tile.lake))return 'water';
  }
  const box=tile.boxes?.find(b=>{
   // The rectangular route board is overhead: a pedestrian shares ground
   // only with the painted pole base. Keep the original survey rectangle
   // for relocation, pointer picking and all non-foot collision consumers.
   const footprint=walking?streetFixtureFoot(b):b;
   return inside(u,v,footprint,walking?8:0)
  });
  if(box)return box[4]==='bus-sign'?'metal':box[2]>100?'stone':box[2]<=24&&box[3]<=16?'wood':'metal';
  return;
 }
 if(room.startsWith('detention-'))return inside(x,y,detention.hall)?undefined:'metal';
 if(isG102CabinRoom(room)){
  if(!inside(x,y,g102CabinFloor,walking?-9:0))return 'stone';
  return g102CabinFixtures.some(box=>inside(x,y,box,walking?7:0))?'metal':undefined;
 }
 if(room.startsWith('metro-')){
  if(!inside(x,y,[26,199,788,325]))return 'stone';
  return metroFixtures.some(box=>inside(x,y,box,walking?7:0))?'metal':undefined;
 }
 if(!inside(x,y,[30,90,780,435]))return 'stone';
 if(room==='shop:1'){
  return shopFixtures.some(box=>inside(x,y,box,walking?8:0))||
   walking&&staffFeet.some(box=>inside(x,y,box,8))?'metal':undefined;
 }
 if(room.endsWith(':3')&&libraryFloor(world?.venues?.get(room.slice(0,-2)),3)&&
    inside(x,y,libraryTable.box,walking?10:0))return 'wood';
 if(isClassroom(room)&&y>=418&&y<=461&&(x<330||x>455))return 'stone';
 return furniture.some(box=>inside(x,y,box,walking?10:0))?'wood':undefined;
}

// Bullets ignore pedestrian clutter. Street shots stop only at map edges
// and solid building footprints, never lamps, signs, poles, benches or water.
export function projectileBlocker(room,x,y,world){
 if(room==='street'){
  if(!world||!inside(x,y,[20,world.top+20,world.w-40,world.h-world.top-40]))return 'stone';
  const tile=world.at(x,y);
  if(!tile)return 'stone';
  if(!tile.key){
   const hit=coreFixtures.find(([box,material])=>material==='stone'&&inside(x-tile.x,y-tile.y,box));
   return hit?'stone':undefined;
  }
  const box=tile.boxes?.find(b=>b?.[4]!=='bus-sign'&&b[2]>100&&inside(x-tile.x,y-tile.y,b));
  return box?'stone':undefined;
 }
 return blocker(room,x,y,world);
}
