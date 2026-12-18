import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../../site/'+file,import.meta.url),'utf8');
function extract(source,start,end){
 const lines=source.split('\n'),first=lines.findIndex(s=>s.includes(start));
 const last=lines.findIndex((s,i)=>i>first&&s.includes(end));
 assert(first>=0&&last>first,start);
 return lines.slice(first,last).join('\n');
}
const map=read('city2d.js'),transit=read('city2d-transit.js'),alignment=read('city2d-alignment.js');
const source=[
 extract(read('city2d-rail-resume.js'),'export function railCameraControls','// Legacy').replace('export ',''),
 read('city2d-orbit.js').split('\n').find(s=>s.includes('export const wrap')).replace('export ',''),
 extract(alignment,'export function runningPoint','const plans=').replace('export ',''),
 alignment.match(/export function trainPosition\([\s\S]*?\n}/)[0].replace('export ',''),
 extract(map,'function turn(n)',"$('turnLeft')").replace('function turn(','function globalOrbit('),
 extract(map,' track(route){',' railLife:').trim().replace(/},$/,'}').replace(/^track/,'function track'),
 extract(transit,'const cameraControl=railCameraControls','   focusCar(0);')
];
const scenario=`
const steps=16,trackSpacing=16;
let bearing=0,yaw=0,railYawOffset=0,trainRide,lastPaint='',turnRail,cabin=0,sceneInside=false;
const game={dataset:{}},canvas=game,worldViewport={classList:{remove(){}}},nodes={},panel={};
const $=name=>nodes[name]??(nodes[name]={});
const resize=()=>{},labelOrbit=()=>{},waypoint=null;
const exterior=()=>trainRide&&!game.dataset.cabin,canOrbit=()=>!sceneInside||exterior();
function btn(_,textContent,action){return {textContent,action,setAttribute(k,v){this[k]=v}}}
const from='喜乐西站',to='松泽湖站';
const alignment={from,length:2000,at:s=>({x:s,y:s*s/4000,dx:1,dy:s/2000,axis:Math.atan(s/2000)})};
const route={line:'G102',focus:0};
const consist={cars:8};let reverse=false,windowSide=0;
const restore={view(inside){sceneInside=true;if(inside)game.dataset.cabin='高铁';else delete game.dataset.cabin;},
 cabinYaw:()=>cabin,turnCabin(step){if(windowSide)return false;cabin=step?(cabin+Math.sign(step)*90+360)%360:0;return true}};
const passage=restore;
const paintRailPosition=()=>track({...route,...trainPosition(alignment,reverse?to:from,.32,route.focus,25)});
`;
const check=`
focusCar(0);
assert.equal(yaw,0);left.action();assert.equal(yaw,15);right.action();assert.equal(yaw,0);
for(reverse of [false,true]){
 focusCar(0);turn.action();
 const original=trainRide,chosenDirection=reverse?-1:1;
 assert.equal(original.direction,chosenDirection);
 globalOrbit(yaw+1);globalOrbit(yaw+1);
 assert.equal(yaw,2);
 const sharedBearing=game.dataset.follow,sharedLabel=turn.textContent;
 turn.action();
 assert.equal(yaw,0,'reset must remove a previous map orbit');
 assert.equal(sharedBearing,2);assert(sharedLabel.startsWith('跟车 3/16'));
 assert.equal(game.dataset.follow,0);assert(turn.textContent.startsWith('跟车 1/16'));
 right.action();
 assert.equal(yaw,1);assert(turn.textContent.startsWith('跟车 2/16'));
 for(const key of ['at','direction','playerX','playerY','x','y','axis'])assert.equal(trainRide[key],original[key],key);
 tail.action();assert.equal(yaw,1);assert.equal(trainRide.direction,chosenDirection);
}
restore.view(true);
globalOrbit(7);assert.equal(yaw,1);
left.action();assert.equal(cabin,270);
windowSide=-1;right.action();assert.equal(cabin,270);assert.equal(yaw,1);
track(null);sceneInside=false;delete game.dataset.cabin;
globalOrbit(3);assert.equal(yaw,3);assert.equal(trainRide,null);
`;
new Function('assert',scenario+'\n'+source.join('\n')+'\n'+check)(assert);
