import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../site/open-world.html',import.meta.url),'utf8');
const extract=(from,to)=>{
 const start=map.indexOf(from),end=map.indexOf(to,start+from.length);
 assert.ok(start!==-1&&end>start,'production orbit source boundaries changed');
 return map.slice(start,end)
};
const source=extract('const canOrbit=','const pointers=new Map();');
const keys=extract("if(perspective&&['KeyQ','KeyC'].includes(e.code)){","if(!e.repeat&&['Space','ArrowDown','KeyS','ArrowUp','KeyW'].includes(e.code)");
function fixture(){
 const buttons=Object.fromEntries(['north','turnLeft','turnRight'].map(id=>[id,{}]));
 const state={painted:true,modal:false,inside:false,flying:false,exterior:false};
 const read=new Function('state','buttons',`
 const $=id=>buttons[id],indoor=()=>state.inside,exterior=()=>state.exterior,wrap=n=>(n+16)%16;
 const document={querySelector:()=>state.modal},worldViewport={classList:{contains:()=>state.flying}};
 const trainRide={bearing:4},waypoint={id:'current-route'}; let refreshes=0,railYawOffset=null,yaw=0,perspective=null;
 const mapEntryPainted=state.painted,compass=()=>refreshes++;
 ${source}
 const key=e=>{${keys}};
 return {key,read:()=>({yaw,railYawOffset,refreshes,waypoint})};
 `)(state,buttons);
 return {...read,state,buttons};
}

test('desktop orbit buttons and Q/C/X still use one sixteen-step heading, even with an active route',()=>{
 for(const id of ['turnLeft','north','turnRight'])assert.match(html,new RegExp('<button[^>]+id="'+id+'"'));
 const f=fixture();
 f.buttons.turnLeft.onclick(); assert.equal(f.read().yaw,15);
 f.key({code:'KeyC',preventDefault(){}}); assert.equal(f.read().yaw,0);
 f.buttons.turnRight.onclick(); assert.equal(f.read().yaw,1);
 f.key({code:'KeyX',preventDefault(){}}); assert.equal(f.read().yaw,0);
 assert.deepEqual(f.read().waypoint,{id:'current-route'});
 assert.equal(f.read().refreshes,4);
});
test('holding desktop rotation does not change heading twice; open dialog blocks the camera without clearing the route',()=>{
 const f=fixture();let claimed=0;
 const e={code:'KeyC',preventDefault(){claimed++}};
 f.key(e);f.key({...e,repeat:true});
 assert.equal(f.read().yaw,1);assert.equal(claimed,2);
 f.state.modal=true;f.buttons.north.onclick();f.key(e);
 assert.equal(f.read().yaw,1);assert.equal(claimed,2);
 assert.deepEqual(f.read().waypoint,{id:'current-route'});
});
test('the existing train exterior rotates with a train-relative offset, with no route reset',()=>{
 const f=fixture();f.state.inside=true;
 f.buttons.turnRight.onclick();assert.equal(f.read().yaw,0);
 f.state.exterior=true;f.buttons.turnRight.onclick();
 assert.equal(f.read().yaw,1);assert.equal(f.read().railYawOffset,13);
 f.buttons.north.onclick();assert.equal(f.read().railYawOffset,12);
 assert.deepEqual(f.read().waypoint,{id:'current-route'});
});
