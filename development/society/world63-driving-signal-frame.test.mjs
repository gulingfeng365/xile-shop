import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {layout,junctionLights} from '../../site/city2d-streets.js';
import {installation,instruction} from '../../site/city2d-junction.js';
import {ordinaryApproachGuard} from '../../site/city2d-traffic.js';
import {createTrafficClock} from '../../site/city2d-traffic-clock.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const junctions=[];
for(let j=11613;j<=11621;j++)for(let i=9396;i<=9408;i++){
 const tile=world.at(i*840,originY(j)),node=installation(tile);
 if(node?.signal&&layout(tile).signal&&!tile.avenue&&!tile.network?.closed&&!tile.place?.promenade)junctions.push({tile,node,i,j});
}
assert.ok(junctions.length);
const {tile,node}=junctions[0];
const oldClock=1802480205842;
function display(phase,d,axis){
 const c=new Proxy({lit:[],points:[],arc(x,y){this.lamp=[x,y]},beginPath(){this.lamp=null},fill(){
  if(this.lamp&&['#ff684d','#ffdc68','#7df3ad'].includes(this.fillStyle)){
   this.points.push(this.lamp);this.lit.push(this.fillStyle)
  } this.lamp=null
 },orbit:0},{get:(o,k)=>k in o?o[k]:()=>{}});
 const rule=instruction(node,phase*50);
 junctionLights(c,tile,oldClock/50,rule.lights);
 const go=ordinaryApproachGuard(new Map([[tile,{node,...rule}]]));
 // A normal sedan crosses the original stop bar, no queue or obstacle.
 const u=axis?'y':'x',v=axis?'x':'y',bar=node[u]-(node.bars[axis]+1)*d;
 const make=distance=>({[u]:bar+d*distance,[v]:node[v]+d*(axis?-1:1)*45,
  c:axis?0:d,s:axis?d:0,halfLength:44,halfWidth:18,level:'surface'});
 const bodyYaw=axis?d*Math.PI/2:d>0?0:Math.PI;
 const head=map.indexOf('function renderStreetDriverStatus(');
 const fallback=map.slice(map.indexOf('    const node=!below&&crossing(tile);'),map.indexOf('  }else if(nextMarchPoint){'));
 const helper=head===-1?'':map.slice(head,map.indexOf('function update(dt){',head));
 const raw=helper||fallback;
 const frameHUD=helper?map.match(/  if\(\(world63OwnerPlay\|\|world63ReadOnly\)&&car&&!roadTrip&&!parking&&!cab&&!indoor\(\)&&!scene\)\n   renderStreetDriverStatus\(roadTime,inTunnel\(world\.at\(x,y\),x,y,heading\)\);/)?.[0]:null;
 if(helper)assert.ok(frameHUD);
 const drive=new Function('raw','invoke','world','tile','node','phase','oldClock','d','axis','bodyYaw','instruction',`
 const x=axis?node.x-d*45:node.x-d*150,y=axis?node.y-d*150:node.y+d*45;
 const roadTime=phase, car=true,roadTrip=null,parking=false,cab=null,scene=null,below=false,
  world63OwnerPlay=true,world63ReadOnly=false,reverse=false,dutyOrders=[],throttle=0,heading=bodyYaw,
  contactUntil=0,staticContactUntil=0;
 const society={tradeSnapshot:()=>({me:{caravan:{condition:91}}})},drivingRegistered=true;
 const canvas={dataset:{signal:'must-not-survive'}},label='D',meter={textContent:''},$=()=>meter;
 const crossing=()=>node,indoor=()=>false,inTunnel=()=>false,performance={now:()=>10},kmh=v=>v,transportTime=()=>oldClock/50;
 eval(raw+String.fromCharCode(10)+(invoke??''));
 return {signal:canvas.dataset.signal,label:meter.textContent};
 `);
 const hud=drive(raw,frameHUD,world,tile,node,phase,oldClock,d,axis,bodyYaw,instruction);
 return {hud,heads:c.lit,points:c.points,allowed:go({route:axis?'v9401/1/1':'h11617/9401/1',bus:false,axis,d},make(-47),make(-40))};
}

test('same surveyed junction: both directions match the light heads, stop-line permission and driving HUD at both phases',t=>{
 t.diagnostic('real fixture tile '+tile.key+' at '+junctions[0].i+'/'+junctions[0].j);
 const clock=createTrafficClock();
 assert.equal(clock.observe({protocol:'world63-dual-phase-v1',rate:1.5,paused:false,
  motionMs:30600,worldMs:oldClock,revision:3},200),true);
 for(const [ms,green] of [[200,0],[5200,1]])for(const axis of [0,1])for(const d of [-1,1]){
  const found=display(clock.phase(ms),d,axis),expected=axis===green;
  assert.equal(found.allowed,expected);
  assert.equal(found.heads.length,4);
  const colors=green===0?['#7df3ad','#7df3ad','#ff684d','#ff684d']:['#ff684d','#ff684d','#7df3ad','#7df3ad'];
  assert.deepEqual(found.heads,colors);
  const cx=layout(tile).cx;
  assert.ok(found.points[0][0]<0&&found.points[1][0]>0);
  assert.equal(found.hud.signal,expected?'绿灯':'红灯',`junction ${tile.key}/${cx} axis ${axis} direction ${d}`);
  assert.match(found.hud.label,/车况 91%/);
 }
});

test('unknown official phase cannot display a legacy fallback color on the dashboard',()=>{
 const found=display(null,1,0);
 assert.equal(found.hud.signal,undefined);
 assert.match(found.hud.label,/信号未同步/);
});
