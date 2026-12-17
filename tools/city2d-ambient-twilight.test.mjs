import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {drawTraffic,flows}=await import('../site/city2d-traffic.js');
const {models,transitSize,streetBusAccess}=await import('../site/city2d-vehicles.js');
const {apricotBusAt,compileApricotBus}=await import('../site/city2d-physical-bus.js');
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(7896194,8345850);
const samples=Array.from({length:200},(_,i)=>[i*100,flows(tile,i*100)]);
const actor=samples.flatMap(([tick,vehicles])=>vehicles.map(car=>({tick,car})))
 .find(({car})=>!car.bus&&!car.brake&&Math.sin(car.angle)<-.4);

function pens(){
 const fills=[],strokes=[],labels=[],state={globalAlpha:1,globalCompositeOperation:'source-over',orbit:0},stack=[];
 const c=new Proxy({
  save(){stack.push({...state})},restore(){Object.assign(state,stack.pop())},fill(){fills.push([state.fillStyle,state.globalAlpha,state.globalCompositeOperation])},
  fillRect(){this.fill()},stroke(){strokes.push([state.strokeStyle,state.lineWidth,state.globalAlpha])},fillText(label){labels.push(label)},
  createLinearGradient(...a){return {shape:'linear',a,addColorStop(){}}},
  createRadialGradient(...a){return {shape:'radial',a,addColorStop(){}}}
 },{get(t,k){return t[k]??state[k]??(()=>{})},set(_t,k,v){state[k]=v;return true}});
 return {c,fills,strokes,labels};
}
function at(clockHour,delta){
 const h=3_600_000,clock=createWorldSceneClock(),ms=(clockHour-8)*h;
 assert.ok(clock.observe({worldMs:ms,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',motionMs:715,revision:0},null,0));
 return nightLighting(clock.preciseHour((.75*h+delta)/1.5));
}
function frame(car,tick,mix,orbit=0){
 const p=pens();p.c.orbit=orbit;
 drawTraffic(p.c,[car],tick,{roadLight:mix,lowBeam:mix>=.5});
 return p;
}
const render=(...args)=>frame(...args).fills;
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
test('actual 杏花6 bus fades near and tail lamps but keeps the physical open door and brake signal',()=>{
 const route=compileApricotBus(world);
 assert.ok(route,'formal surveyed 杏花6 route');
 const tick=0,car=apricotBusAt(tick,route),door=streetBusAccess(car);
 assert.ok(door&&car.stopped,'same real curb and right-side boarding before/after');
 const length=transitSize['公交'][0]/2,pose=JSON.stringify(car);
 const rearYaw=-car.angle-Math.PI/2;
 assert.equal(head(render(car,tick,0),length).length,0);
 assert.deepEqual(head(render(car,tick,1),length).map(p=>p[1]),[1,1]);
 assert.ok(frame(car,tick,0,rearYaw).strokes.some(p=>p[0]==='#f95a39'&&p[1]===4));
 assert.ok(frame(car,tick,1,rearYaw).strokes.some(p=>p[0]==='#ff563f'&&p[1]===5));
 for(const start of [18,29])for(const delta of [-1000,1000]){
  const mix=at(start,delta);
  const bus=frame(car,tick,mix,rearYaw);
  assert.deepEqual(head(bus.fills,length).map(p=>p[1]),[mix,mix],'right before/after the old cutoff, automatic lamps are now both present at the calculated brightness');
  assert.ok(bus.strokes.some(([color,width])=>/^rgb\(25[12],88,60\)$/.test(color)&&width===4+mix),'tail lamp shares the curve');
  assert.ok(!bus.strokes.some(([color])=>color==='#ff7652'),'parked bus light does not claim braking');
  assert.ok(frame({...car,brake:true},tick,mix,rearYaw).strokes.some(p=>p[0]==='#ff7652'&&p[1]===5&&p[2]===1));
  assert.ok(bus.labels.includes('车门侧'),'boarding affordance survives changing light');
 }
 assert.equal(JSON.stringify(car),pose);
 assert.deepEqual(streetBusAccess(car),door);
 const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(app,/drawTraffic\(ctx,\[v\],t,\{lowBeam:night&&\(world63OwnerPlay\|\|world63ReadOnly\),roadLight:world63OwnerPlay\|\|world63ReadOnly\?nightMix:0\}\)/)
});
