// Replay the actual painter command stream without requiring a DOM or account.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';

const text=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const source=text('city2d.js'),art=text('city2d-art.js');
const begin=source.indexOf('  if(!cab&&!indoor()){\n   const tile=world.at(x,y),city=');
const finish=source.indexOf('  if(bridgeRide||sports.active())drawPlayer();',begin);
assert.ok(begin>0&&finish>begin&&finish-begin<1200);
const cue=source.slice(begin,finish);
const paint=art.slice(art.indexOf('export function weatherLayer('),art.indexOf('\n}',art.indexOf('export function weatherLayer('))+2).replace('export ','');
const clock=source.match(/  const roadTime=.*\n/)[0]+source.match(/  const ambientTime=.*\n/)[0];
const sample=(paused,ms)=>({worldMs:80000000,rate:paused?0:1.5,motionMs:ms,paused,revision:3,protocol:'world63-dual-phase-v1'});
function render({sky='小雨',time=100,packet=sample(true,1900),owner=true,reader=false,cab=false,inside=false}={}){
 const model=createTrafficClock();
 if(packet)assert.ok(model.observe(packet,0));
 const points=[],ctx={save(){},restore(){},fillRect(){},setTransform(){},beginPath(){},stroke(){},
  moveTo(x,y){points.push([x,y])},lineTo(){},createRadialGradient(x,y){points.push([x,y]);return {addColorStop(){}}}};
 const context={ctx,world63OwnerPlay:owner,world63ReadOnly:reader,t:time,streetTime:time,world:{at:()=>({place:{city:1}})},
  x:1,y:1,w:390,h:844,d:1,weather:[null,{sky}],cab,indoor:()=>inside,
  society:{trafficTime:()=>model.phase(time),roadVisualTime:()=>model.visualPhase(time)}};
 runInNewContext(paint+'\n'+clock+cue,context,{timeout:500});
 return points
}
for(const [sky,count] of [['小雨',36],['大雨',100],['暴雨',165],['浓雾',8]])test(sky+' freezes for owner and read-only views, independent of refresh frame time',()=>{
 const points=render({sky});
 assert.equal(points.length,count);
 for(const owner of [true,false]){
  const draw=(time,packet)=>render({sky,time,owner,reader:!owner,packet});
  assert.deepEqual(draw(2300),points);
  assert.deepEqual(draw(127000),points);
  assert.deepEqual(draw(150,null),draw(651,null));
  assert.notDeepEqual(draw(100,sample(false,1900)),draw(512,sample(false,1900)));
  assert.deepEqual(draw(100,sample(true,0)),draw(512,sample(true,0)));
 }
});
test('legacy cadence, interiors, cabins, clear weather and cloud cover are unchanged',()=>{
 assert.notDeepEqual(render({owner:false,time:0}),render({owner:false,time:110}));
 for(const opts of [{inside:true},{cab:true},{sky:'晴'},{sky:'阴天'}])assert.deepEqual(render(opts),[])
});
