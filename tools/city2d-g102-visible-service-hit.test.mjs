import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../site/city2d-'+name+'.js',import.meta.url),'utf8');
const geo=read('geometry');
const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const strip=s=>s.replace(/^import .*$/gm,'').replace(/\bexport /g,'');
function lines(first,last){
 const source=app.split('\n'),i=source.findIndex(x=>x.includes(first));
 const j=source.findIndex((x,k)=>k>i&&x.includes(last));
 assert(i>=0&&j>i,first);
 return source.slice(i,j).join('\n');
}
const inside=geo.match(/export function inside\([\s\S]*?\n}/)[0];
const poi=app.split('\n').find(l=>l.includes("room={service:[420,402,'车厢过道','自由行动'"));
const serviceHandler=lines('function interact(preferStall=false)','if(cab){cab.key');
const keys=app.split('\n').filter(l=>l.includes("if(e.code==='KeyE'&&!e.repeat)")||l.includes("if(e.code==='KeyF'&&!e.repeat"));
assert.equal(keys.length,2);
const setup=`
const leg={line:{mode,name},from,to},hasWindow=isG102CabinLeg(leg);let room;
${poi}
const pois=()=>room,local=pois,officialHomeBuild=null;
const canvas={getBoundingClientRect:()=>({left:0,top:0})},cam={point:(i,j)=>[i,j],sx:0,sy:0,scale:1,a:0},pointers=new Map();
const exterior=()=>false,passage={windowSide:()=>0},path=[],performance={now:()=>1};
const cab=false,car=false,solid=(a,b)=>!inside(a,b,g102CabinFloor,-9)||g102CabinFixtures.some(f=>inside(a,b,f,7));
const paused=()=>false,blockTap=-Infinity,flatTrainCabin=()=>hasWindow,angle=()=>0;
const pickingDestination=false,hitFace=()=>null,faces=[],street={},inStore=()=>false,indoor=()=>true,armory={aiming:()=>false};
const crowd=[],world={},input=[],nearbyPerson=null,silverRide=null,coastRide=null,cycleRide=null;
const daily={gestures:()=>input.push(['actions'])};
const plan=(k,a,b)=>{const requested=k?room[k].slice(0,2):[a,b];input.push(['walk',requested,hasWindow&&solid(...requested)]);};
`;
const controls=`
}
function keyboard(e){${keys.join('\n')}}
return {point:(a,b)=>{input.length=0;canvas.onclick({clientX:a,clientY:b});return [...input]},
 press:code=>{input.length=0;keyboard({code,preventDefault(){}});return [...input]},
 walkable:(a,b)=>!solid(a,b),anchor:room.service};
`;
const scene=new Function('x','y','mode','name','from','to',[
 strip(read('rail-resume')),strip(read('g102-cabin')),strip(inside),setup,
 lines('const near=()=>','function target()'),lines('canvas.onclick=e=>{',"addEventListener('keydown',e=>{"),
 serviceHandler,controls
].join('\n'));
for(const [from,to] of [['喜乐西站','松泽湖站'],['松泽湖站','喜乐西站']]){
 const approach=scene(420,280,'高铁','G102',from,to);
 const service=scene(420,402,'高铁','G102',from,to);
 for(let y=280;y<=315;y++)assert.equal(approach.walkable(420,y),true,'axis remains walkable');
 assert.deepEqual(approach.point(420,305),[['walk',[420,305],false]],'unmarked aisle must be a plain walking point');
 assert.deepEqual(service.point(420,305),[['walk',[420,305],false]]);
 assert.deepEqual(approach.point(420,312),[['walk',[420,312],false]]);
 assert.deepEqual(approach.point(420,402),[['walk',[420,402],false]]);
 assert.deepEqual(service.point(420,402),[['actions']]);
 assert.deepEqual(service.point(420,418),[['actions']]);
 assert.deepEqual(service.point(270,115),[['walk',[270,115],true]]);
 assert.deepEqual(service.point(275,68),[['walk',[275,68],true]]);
 for(const key of ['KeyE','KeyF'])assert.deepEqual(service.press(key),[['actions']]);
}
for(const [mode,name,from,to] of [
 ['高铁','G101','喜乐西站','云埠东站'],['普通铁路','K102','喜乐西站','松泽湖站'],
 ['地铁','喜乐 2 号线','银杏路','喜乐市政厅'],['航空','XL101','喜乐银杏机场','云埠海湾机场']
]){
 const other=scene(420,402,mode,name,from,to);
 assert.deepEqual(other.anchor.slice(4),[[379,300,80,10]]);
}
