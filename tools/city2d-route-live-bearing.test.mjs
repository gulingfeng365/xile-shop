import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {roadsideWalkingPath}=await import('../site/city2d-journey-guide.js');
const {screenBearing,walkingSegmentBearing}=await import('../site/city2d-waypoint.js');
const {metresFor}=await import('../site/city2d-grid.js');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function compass(){'),src.indexOf('function toggleRace(){'));
const world=expand(region(simulate(0)),0,()=>{});
const roadPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const from=[7894086,8350045],to=[7894086,8350195];
const edgePassable=(a,b,u,v)=>{
 const n=Math.ceil(Math.hypot(u-a,v-b)/2);
 for(let k=0;k<=n;k++)if(blocker('street',a+(u-a)*k/n,b+(v-b)*k/n,world,true))return false;
 return true
};
const node=()=>({textContent:'',title:'',attrs:{},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}});
function hud(path,mode='步行'){
 const nodes={bearing:node(),bearingCopy:node()};
 const target={x:to[0],y:to[1],name:'路口南侧',transit:true,mode};
 const state=vm.createContext({
  x:from[0],y:from[1],path,Waypoint:target,waypoint:target,yaw:0,world63OwnerPlay:true,
  $:id=>nodes[id],angle:()=>state.yaw,perspective:null,screenBearing,walkingSegmentBearing,metresFor
 });
 vm.runInContext(code,state);return {state,nodes,target,compass:()=>state.compass()}
}

test('the published civic crossing shows real west → cross south → east turns, not the door through the street',()=>{
 const route=roadsideWalkingPath(from,to,{roadPlace,edgePassable});
 assert.deepEqual(route,[[7894006,8350045],[7894006,8350195],to]);
 assert.ok(route.every((point,i)=>edgePassable(...(i?route[i-1]:from),...point)));
 assert.equal(roadPlace(7894006,8350120),'zebra');
 assert.ok(route[0][0]<to[0],'the first actual leg is a detour away from the longitude of the final destination');
 const j=hud(route),copy=j.nodes.bearingCopy,bearing=j.nodes.bearing;
 j.compass();
 assert.equal(copy.textContent,'← 路口南侧 · 直线 6 m');
 assert.match(bearing.attrs['aria-label'],/按当前路线向左方/);
 assert.match(bearing.title,/直线距离/);
 [j.state.x,j.state.y]=route.shift();
 j.compass();
 assert.equal(copy.textContent,'↓ 路口南侧 · 直线 7 m');
 [j.state.x,j.state.y]=route.shift();
 j.compass();
 assert.equal(copy.textContent,'→ 路口南侧 · 直线 3 m');
 j.state.yaw=Math.PI/2;j.compass();
 assert.equal(copy.textContent,'↓ 路口南侧 · 直线 3 m','the direction uses the current screen basis');
 assert.strictEqual(j.state.waypoint,j.target,'the selected destination is never replaced');
});

test('only the live walking path gets segment guidance; parked, waiting or another mode keeps the honest as-the-crow-flies arrow',()=>{
 const path=[[...from],[from[0]-.1,from[1]],[from[0]-40,from[1]]];
 const j=hud(path);
 j.compass();assert.equal(j.nodes.bearingCopy.textContent[0],'←');
 j.state.path=[];j.compass();
 assert.equal(j.nodes.bearingCopy.textContent[0],'↓');
 assert.equal(j.nodes.bearing.title,'');
 assert.match(j.nodes.bearing.attrs['aria-label'],/画面下方/);
 j.state.path=[[from[0],from[1]+70]];j.compass();
 assert.equal(j.nodes.bearingCopy.textContent[0],'↓','same visible arrow can transition between state types');
 assert.match(j.nodes.bearing.attrs['aria-label'],/按当前路线向下方/);
 const transit=hud(path,'公交');
 transit.compass();
 assert.equal(transit.nodes.bearingCopy.textContent[0],'↓');
 assert.equal(walkingSegmentBearing(...from,[null,[Infinity,1],from]),null);
});
