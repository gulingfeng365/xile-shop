import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {g102CabinWindows,g102WindowApproaches,g102NearbyWindow,g102WindowAtTap} from '../site/city2d-g102-cabin.js';
import {blocker} from '../site/city2d-geometry.js';
import {transitCabinLocation} from '../site/city2d-rail-resume.js';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
function chunk(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j);}
const controls=chunk(read('city2d-transit.js'),'      function openCabinWindow(side){','      windowButton.dataset.g102WindowAction');
const direct=chunk(read('city2d.js'),'  if(world63OwnerPlay&&passage?.leg?.openCabinWindow','  let person,closest=Infinity;');
const control=new Function('e','g102NearbyWindow',String.raw`
  const {leg,line,ride:railTrip}=e,details={},game={dataset:e.view},position=()=>e.position,resting=()=>e.current?.id===railTrip.id?e.current:null;
  const clock=()=>e.phase,restore={window:s=>{e.views.push(s);return e.backing},windowSide:()=>e.open},railHud={collapse:()=>e.collapses++},
   paintRailPosition=()=>e.paints++,btn=(_,label,action)=>({label,action});
  `+controls+'return windowButton;');
const click=new Function('e','a','b','g102WindowAtTap',String.raw`
  const world63OwnerPlay=e.formal,passage=e.passage,canvas={dataset:e.view},[x,y]=e.position;
  `+direct+'e.fallthrough++;');
test('one reachable painted G102 pane can use the exact same verified action as the former HUD-only access',()=>{
 const line=connections.find(l=>l.name==='G102');
 assert.deepEqual(line.path,['喜乐西站','松泽湖站']);
 for(const [i,from] of line.path.entries()){
  const leg={line,from,to:line.path[1-i]},room=transitCabinLocation(line.mode,line.name,leg.from,leg.to)+':1';
  for(const [n,point] of g102WindowApproaches.entries()){
   const [x,y,w,h]=g102CabinWindows[n],window=[x+w/2,y+h/2];
   assert.equal(blocker(room,point.x,point.y,{},true),undefined);
   assert(blocker(room,...window,{},true),'pane itself is not walkable');
   const ride={line:line.name,from,to:leg.to,id:'test-ride',generation:2,departMotion:300,arriveMotion:900};
   const e={leg,line,ride,current:ride,phase:400,view:{cabin:'高铁'},position:[point.x,point.y],formal:true,
    passage:{leg},views:[],open:0,collapses:0,paints:0,backing:true,fallthrough:0};
   const hud=control(e,g102NearbyWindow);
   click(e,...window,g102WindowAtTap);
   assert.deepEqual(e.views,[point.side]);assert.equal(e.collapses,1);assert.equal(e.paints,1);assert.equal(e.fallthrough,0);
   hud.action();assert.deepEqual(e.views,[point.side,point.side],'existing HUD action unchanged');
   click(e,...window,g102WindowAtTap); // exact pane remains usable before the real view-guard transitions
   const past=e.views.length;
   for(const [pointN,settings] of [
    [((n+1)%g102CabinWindows.length),{}],[((n+2)%g102CabinWindows.length),{}],
    [n,{phase:900}],[n,{phase:null}],[n,{current:{...ride,generation:3}}],[n,{current:{...ride,from:'其他站'}}],
    [n,{current:{...ride,id:'other-ride'}}],[n,{open:point.side}],[n,{view:{}}],[n,{formal:false}],[n,{position:[420,402]}]
   ]){
    const q=g102CabinWindows[pointN],previous={};for(const key of Object.keys(settings))previous[key]=e[key];
    Object.assign(e,settings);click(e,q[0]+q[2]/2,q[1]+q[3]/2,g102WindowAtTap);Object.assign(e,previous);
    assert.equal(e.views.length,past);
   }
   assert.equal(g102WindowAtTap({...leg,to:'云埠东站'},point.x,point.y,...window),null);
  }
 }
});
