import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {drawTraffic,flows}=await import('../site/city2d-traffic.js');
const {models,transitSize}=await import('../site/city2d-vehicles.js');
const {apricotBusAt,compileApricotBus}=await import('../site/city2d-physical-bus.js');
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(7896194,8345850);
const samples=Array.from({length:200},(_,i)=>[i*100,flows(tile,i*100)]);
const actor=samples.flatMap(([tick,vehicles])=>vehicles.map(car=>({tick,car})))
 .find(({car})=>!car.bus&&!car.brake&&Math.sin(car.angle)<-.4);

function pens(){
 const fills=[],state={globalAlpha:1,globalCompositeOperation:'source-over',orbit:0},stack=[];
 const c=new Proxy({
  save(){stack.push({...state})},restore(){Object.assign(state,stack.pop())},fill(){fills.push([state.fillStyle,state.globalAlpha,state.globalCompositeOperation])},
  fillRect(){this.fill()},
  createLinearGradient(...a){return {shape:'linear',a,addColorStop(){}}},
  createRadialGradient(...a){return {shape:'radial',a,addColorStop(){}}}
 },{get(t,k){return t[k]??state[k]??(()=>{})},set(_t,k,v){state[k]=v;return true}});
 return {c,fills};
}
function at(clockHour,delta){
 const h=3_600_000,clock=createWorldSceneClock(),ms=(clockHour-8)*h;
 assert.ok(clock.observe({worldMs:ms,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',motionMs:715,revision:0},null,0));
 return nightLighting(clock.preciseHour((.75*h+delta)/1.5));
}
function render(car,tick,mix){
 const p=pens();
 drawTraffic(p.c,[car],tick,{roadLight:mix,lowBeam:mix>=.5});
 return p.fills;
}
function head(fills,length){
 return fills.filter(([style,,mode])=>mode==='screen'&&style?.shape==='linear'&&style.a[0]===length-1&&style.a[2]===length+151);
}
test('an actual city flow car fades road lights at 1.5× but keeps its brake signal independent',()=>{
 assert.ok(actor?.car.route&&tile.key);
 const {car,tick}=actor;
 const [length]=models[car.shape]??models.sedan,pose=JSON.stringify(car);
 assert.equal(head(render(car,tick,0),length).length,0);
 assert.deepEqual(head(render(car,tick,1),length).map(p=>p[1]),[1,1]);
 for(const start of [18,29]){
  const before=at(start,-1000),after=at(start,1000);
  const frameBefore=render(car,tick,before),frameAfter=render(car,tick,after);
  for(const [amount,fills] of [[before,frameBefore],[after,frameAfter]]){
   assert.deepEqual(head(fills,length).map(p=>p[1]),[amount,amount],'both low beams are present with precise compositing on either side of the old step');
   assert.ok(fills.some(([style,alpha])=>style?.shape==='radial'&&alpha===amount),'automatic rear glow uses the same curve');
   assert.ok(!fills.some(p=>p[0]==='#ff432b'));
   const braked=render({...car,brake:true},tick,amount);
   assert.ok(braked.some(p=>p[0]==='#ff432b'&&p[1]===1),'brake lamps keep their distinct full signal')
  }
  assert.ok(Math.abs(before-after)<.001);
 }
 assert.equal(JSON.stringify(car),pose,'painting does not mutate a vehicle or traffic schedule');
});
test('road brightness is only passed from formal scene paint; existing bus lamps stay discrete',()=>{
 const route=compileApricotBus(world);
 assert.ok(route,'formal surveyed 杏花6 route');
 const bus={car:apricotBusAt(0,route),tick:0};
 assert.ok(bus,'real local bus in the same street simulation');
 const length=transitSize['公交'][0]/2;
 assert.equal(head(render(bus.car,bus.tick,.49),length).length,0);
 assert.deepEqual(head(render(bus.car,bus.tick,.51),length).map(p=>p[1]),[1,1]);
 const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(app,/drawTraffic\(ctx,\[v\],t,\{lowBeam:night&&\(world63OwnerPlay\|\|world63ReadOnly\),roadLight:world63OwnerPlay\|\|world63ReadOnly\?nightMix:0\}\)/)
});
