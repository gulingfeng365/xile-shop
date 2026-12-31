import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {armoredVehicles,firearms} from '../../../../site/city2d-gear-catalog.js';
import {classifyImpact,activeDamage,maxSurfaceDamage,maxShotMarks,validDamage,surfaceConsequence,surfaceTrace,effectAt,facadeCondition} from '../../../../site/city2d-rebuild-damage.js';
import {arrivalTime,createImpactDisplay,spentCases,casingType,caseProfiles,drawCase,drawWallDamage} from '../../../../site/city2d-rebuild-impact-art.js';
import {commitField,installArmoryMap,fieldWall,prepareArmoryField,publicSurface,surveyField} from '../../../society/world63-armory-field.mjs';
import {cannonPoints} from '../../../../site/city2d-rebuild-armor-art.js';
import {armoryView} from '../../../society/armory.mjs';
import {market} from '../../../../site/city2d-armory.js';
import {create,act} from '../../../society/model.mjs';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const brush=()=>createCanvas(530,390).getContext('2d');
const pos={room:'street',x:66,y:100};
const event=(model='pt91-twardy',key='host-1',extra={})=>({
 ...pos,key,kind:'shot',source:'A',at:9000,item:{model,rounds:1,durability:90},dx:134,dy:0,...extra
});
const tower={rect:[200,60,80,120],id:'door56',spec:{type:'office',levels:5}};
const mock={at:()=>({key:'sample',boxes:[]}),top:0,w:5000,h:5000};
const district={around:()=>[{envelope:[0,0,500,500],lots:[tower]}]};
test('incoming ray stops at the first actual face and claims no door supplied by a client',()=>{
 const result=surfaceTrace([tower],[66,100],[210,0]);
 assert.deepEqual(result,{kind:'glass',door:'door56',along:134/210,face:0});
 assert.equal(surfaceTrace([tower],[320,80],[-210,0]).face,1);
 assert.equal(surfaceTrace([tower],[232,0],[0,80]).face,2);
 assert.equal(surfaceTrace([tower],[232,200],[0,-120]).face,3);
 assert.equal(surfaceTrace([tower],[66,100],[0,80]),null);
 assert.equal(surfaceTrace([tower],[66,100],[NaN,0]),null);
 const q=surveyField(mock,[district],66,100);
 assert.deepEqual(q.trace(210,0),result);
 assert.throws(()=>q.trace(Infinity,2));
 const p=surfaceConsequence(event('pt91-twardy','a',{door:'spoofed'}),{lots:q.lots});
 assert.ok(validDamage(p));assert.equal(p.material,'glass');
 assert.deepEqual(p.facades.map(f=>f.door),[tower.id]);
 assert.equal(facadeCondition([p],'door56').stage,3);
 assert.equal(facadeCondition([p],'spoofed').stage,0);
});
test('all explosive kinds have distinct nonlethal surface effects and legal materials',()=>{
 const types=Object.values(firearms).filter(q=>q.explosive);
 const tanks=Object.values(armoredVehicles).filter(q=>q.cannon);
 assert.equal(types.length+tanks.length,7);
 for(const {id} of [...types,...tanks]){
  const e=event(id);
  const p=surfaceConsequence(e);assert.ok(p.crater&&validDamage(p));
  assert.ok(effectAt([p],200,100).speed<.6);
  assert.deepEqual(effectAt([p],1000,200),{speed:1,depth:0});
  assert.ok(!surfaceConsequence(e,{terrain:'bridge'}).crater);
  assert.ok(!surfaceConsequence({...e,room:'building-2:1'}).crater);
  const water=surfaceConsequence(e,{lots:[tower],terrain:'water'});
  assert.equal(water.crater,false);assert.deepEqual(water.facades,[]);
  assert.ok(validDamage(water));
 }
 for(const [id,kind] of [['frag','blast'],['molotov','burn'],['smoke','smoke'],['flashbang','flashbang']]){
  const e=event(id,'test'+id,{kind:'throw',landing:{x:200,y:100}});
  const p=surfaceConsequence(e,{lots:[tower]});
  assert.equal(p?.kind,kind);assert.equal(p.crater,id==='frag');
  if(['smoke','flashbang'].includes(kind))assert.deepEqual(p.facades,[]);
 }
 assert.equal(classifyImpact('fist'),null);
 assert.equal(classifyImpact(undefined),null);
 assert.equal(classifyImpact('nonexistent'),null);
 assert.equal(surfaceConsequence(event('ak47','a',{impact:{kind:'npc'}})),null);
 assert.equal(surfaceConsequence(event('ak47','a',{impact:{kind:'protected'}})),null);
 assert.equal(surfaceConsequence(event('ak47','a',{dx:700})),null);
 assert.equal(surfaceConsequence(event('ak47','a',{at:NaN})),null);
 assert.equal(surfaceConsequence(event('ak47','a',{item:null})),null);
});
test('fixed ticks preserve casing landing and rotation across 24, 30, 60, 144 Hz and late tab return',()=>{
 for(const [id,type] of [['pt91-twardy','tank125'],['leopard-2pl','tank120'],['mgl','tube'],['glock18','short'],['ak47','rifle']]){
  assert.equal(casingType(id),type);
  const at=f=>{
   const pool=spentCases(),e=event(id);
   const q=pool.spawn({...e,delay:180});
   assert.equal(q.age,-180);
   if(f)for(let i=0;i<3*f;i++)pool.step(1/f);
   else pool.step(3);
   assert.ok(q.ground&&q.z===0&&q.bounces>=1&&q.bounces<=3);
   assert.ok(Math.hypot(q.x-e.x,q.y-e.y)>4);
   const result=[q.x,q.y,q.bounces,q.spin,q.yaw];
   pool.step(40);assert.equal(pool.items.length,0);
   return result;
  };
  const expected=at(0);
  for(const hz of [24,30,60,144])assert.deepEqual(at(hz),expected);
 }
 for(const id of ['airgun','rpg7','at4','frag','fist','smoke','flashbang'])assert.equal(casingType(id),null);
 for(const id of Object.keys(armoredVehicles)){
  const e=surfaceConsequence(event(id,'b',{kind:'wreck',dx:0}));
  assert.equal(e.kind,'wreck');assert.ok(e.crater&&validDamage(e));
 }
});
test('one confirmed event produces one ejection, no prediction, hidden until flight and hatch times',()=>{
 const x=createImpactDisplay(),e=event(),shot={...e,age:0},p=surfaceConsequence(e,{lots:[tower]});
 const view=brush(),arrival=arrivalTime(e);
 const frame=(t,room='street',paused=false)=>x.frame(t,9000+t,room,[p],paused,[shot,shot]);
 frame(0);assert.equal(x.cases.items.length,1);assert.equal(x.blasts.items.length,1);
 assert.equal(x.surface().length,0);
 assert.equal(x.accept({...e,key:'local-3'},0,0),false);
 assert.equal(x.accept({...e,key:'stale'},Infinity,0),false);
 const {port}=cannonPoints(e.item.model,0,180),shell=x.cases.items[0];
 assert.deepEqual([shell.x,shell.y,shell.z],[e.x+port[0],e.y+port[1],port[2]]);
 frame(arrival-1);assert.equal(x.surface().length,0);
 frame(arrival);assert.equal(x.surface().length,1);
 assert.ok(x.terrain(200,100,'street').speed<1);
 assert.equal(x.terrain(200,100,'other').speed,1);
 assert.ok(shell.age<0);frame(181);assert.ok(shell.age>0);
 frame(294);const before=[shell.x,shell.y,shell.z];
 frame(5000,'street',true);assert.deepEqual([shell.x,shell.y,shell.z],before);
 frame(5100);assert.deepEqual([shell.x,shell.y,shell.z],before);
 frame(5200);assert.notDeepEqual([shell.x,shell.y,shell.z],before);
 x.drawGround(view,null,false);x.drawAir(view,false);
 assert.equal(view.fieldDamage.size,1);assert.equal(x.condition('door56').stage,3);
 frame(5400,'indoors');assert.equal(x.cases.items.length,0);assert.equal(x.surface().length,0);
 assert.equal(x.blasts.items.length,0);
});
test('bounded temporary damage is independent of mutable inventory, snapshot reads and repair never rewrite the map',()=>{
 const s={now:9000,npcs:[]};
 const big=event(),weapon=big.item;
 commitField(s,pos,big);weapon.model='at4';
 assert.equal(big.item.model,'pt91-twardy');assert.equal(big.item.rounds,undefined);
 const one=big.surface;assert.equal(s.combatSurface.length,1);
 commitField(s,pos,big);assert.equal(s.combatSurface.length,1);
 for(let i=0;i<160;i++)commitField(s,pos,event('glock18','mark-'+i));
 assert.equal(publicSurface(s).length,maxShotMarks+1);
 assert.ok(publicSurface(s).some(p=>p.id===one.id));
 for(let i=0;i<101;i++)commitField(s,pos,event('pl-01','pit-'+i));
 assert.equal(publicSurface(s).length,maxSurfaceDamage+maxShotMarks);
 const initial=JSON.stringify(s);
 assert.equal(armoryView(s).combatSurface.length,maxSurfaceDamage+maxShotMarks);
 assert.equal(JSON.stringify(s),initial);
 const fresh=activeDamage(JSON.parse(initial).combatSurface,s.now,'street');
 assert.deepEqual(fresh,publicSurface(s));
 assert.equal(activeDamage([one,{...one,id:'bogus',radius:400}],s.now).length,1);
 assert.equal(validDamage({...one,kind:'smoke'}),false);
 s.now=one.until;assert.equal(armoryView(s).combatSurface.length,0);
 assert.equal(effectAt(publicSurface(s),one.x,one.y).speed,1);
});
test('all case models, throwables, dark and bright bursts, water and four wall faces paint without leaking transforms',()=>{
 const c=brush();
 c.translate(30,30);
 const matrix=()=>Object.values(c.getTransform().toJSON()).join(',');
 const start=matrix();
 for(const key of Object.keys(caseProfiles))drawCase(c,key,.8,.66);
 for(const model of ['pt91-twardy','pl-01','frag','molotov','smoke','flashbang','ak47','rpg7','m79','glock18']){
  const kind=['frag','molotov','smoke','flashbang'].includes(model)?'throw':'shot';
  for(const terrain of ['ground','water'])for(const reduced of [true,false]){
   const e=event(model,model,{kind}),f=createImpactDisplay();
   e.surface=surfaceConsequence(e,{terrain,lots:[tower]});assert.ok(e.surface);
   for(const t of [0,60,180,210,280,540,711,992,1520,2210,3430,5600]){
    f.frame(t,t+9000,e.room,[e.surface],false,[{...e,age:t}],reduced);
    c.orbit=t*.02;f.drawGround(c,null,reduced);f.drawAir(c,reduced);
    drawWallDamage(c,tower,250,200,c.orbit,c.fieldDamage.get(tower.id));
    assert.equal(matrix(),start);
   }
  }
 }
});
test('authenticated mounted fire records a single field event and never stores a map reader or inventory data',async()=>{
 const s=create(3600000),model='pt91-twardy';
 const spot={...market,alias:'driver',room:'street',vehicle:1,driverStyle:'v-pt91twardy'};
 const action=(op,id,props={})=>act(s,'actor',{type:'armory',op,model:id,...props},null,spot,[]);
 action('issue',model);action('issue','ammo-125mm');
 action('reload',model,{mounted:true});
 const saved=JSON.stringify(spot),map={XL_MAP_296_ASSETS:{}};
 const drill={type:'armory',op:'fire',model,mounted:true};
 await assert.rejects(prepareArmoryField(map,drill,spot));
 installArmoryMap(map.XL_MAP_296_ASSETS,async()=>({view:{district:()=>district},original:mock}));
 await prepareArmoryField(map,drill,spot);
 assert.equal(JSON.stringify(spot),saved);
 assert.ok(fieldWall(spot,30,0));assert.equal(fieldWall({...spot},30,0),undefined);
 const start=s.people.actor.armory.gear.vehicles[model].rounds;
 action('fire',model,{mounted:true,dx:30,dy:0});
 assert.equal(s.people.actor.armory.gear.vehicles[model].rounds,start-1);
 assert.equal(s.combatSurface.length,1);
 assert.equal(s.armorySignals.at(-1).surface.id,s.combatSurface[0].id);
 assert.equal(s.armorySignals.at(-1).item.durability,undefined);
});
