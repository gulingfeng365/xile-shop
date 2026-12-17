import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {streetStops}=await import('../site/city2d-geometry.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {generate,rooms,delta,rect}=await import('../site/city2d-build-model.js');
const {restore}=await import('../site/city2d-build-migrate.js');
const {freeHomeChange,homeInterior,readHome}=await import('../site/city2d-home-interior.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');
const ordinary={exit:[420,490,'出口','离开'],stairs:[630,450,'楼梯','上楼'],service:[420,250,'值班台','查看']};
const expected={bed:'躺下休息',sofa:'坐下',table:'用餐',chair:'坐下',lamp:'关灯了',plant:'浇水',tv:'看电视'};
const art=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
 {get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>art})};
const map=region(simulate(0));map.at(coreX,coreY).stops={...streetStops};expand(map,0,()=>{});
const actualDoor=index=>{
 const h=apartment(index),tile=map.at(h.i*width,originY(h.j));
 assert.equal(map.venues.get(h.id).use,'residential');assert.ok(tile.stops[h.id]);
 return h.id+':1'
};
function edge(a,b,walk){
 const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2));
 for(let k=0;k<=n;k++)if(!walk(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))return false;
 return true
}
function route(view,goal){
 const from=[420,490],walkable=view.canWalk;
 const points=findFootPath(from,goal,{width:840,passable:walkable,maxNodes:3500,edgePassable:(u,v,x,y)=>edge([u,v],[x,y],walkable)});
 assert.ok(points?.length,'physical route to '+goal);
 assert.deepEqual(points.at(-1),goal);
 points.forEach((p,i)=>assert.ok(edge(points[i-1]??from,p,walkable)));
 return points
}
test('seven original objects have usable interactions reachable through real doors in three connected one-floor areas',()=>{
 for(const index of [0,18,30,wards.length-1]){
  const unit=actualDoor(index),plan=generate(unit),partition=rooms(plan);
  assert.equal(partition.length,3);
  assert.deepEqual(partition.map(p=>p.id),['30_90','288_90','30_308']);
  const view=homeInterior({unit,revision:0,plan},ordinary);
  for(const obj of plan.items){
   const key='home-furn-'+obj.id,stop=view.stops[key],dest=stop.slice(0,2);
   assert.deepEqual(stop[4],rect(obj));const steps=route(view,dest);
   if(obj.id==='bed'){
    assert.ok(steps.some(([u,v])=>u>=280&&u<=289&&v>345&&v<403),'walk through the main partition door');
    assert.ok(steps.some(([u,v])=>v>=300&&v<=309&&u>129&&u<206),'walk through the inner partition door');
   }
   assert.match(view.use(key,...dest),new RegExp('^'+expected[obj.id]));
  }
 }
});
test('saved v1 room state reopens across fenced lease identities without manufacturing a new floor or taking furniture',()=>{
 const unit=actualDoor(0),plan=generate(unit),changed=structuredClone(plan);
 Object.assign(changed,{floor:1,paper:2,ceiling:1});
 Object.assign(changed.items.find(i=>i.id==='sofa'),{x:450,y:300,r:1});
 changed.items.find(i=>i.id==='lamp').stored=true;
 assert.equal(freeHomeChange(plan,changed,ordinary),'');
 const raw=delta(unit,changed),old=restore(unit,raw,[],1);
 assert.deepEqual(old,changed);assert.throws(()=>restore(unit,raw,[],2),/户型版本不支持/);
 const backend=readFileSync(new URL('../development/society/world63-home-build.mjs',import.meta.url),'utf8');
 const leaseViewCode=backend.slice(backend.indexOf('function leaseView('),backend.indexOf('export async function world63HomeBuild('));
 const leaseView=runInNewContext(leaseViewCode+'\nleaseView',{generate,restore,count:Number.isSafeInteger});
 const row={leaseKey:'auth-old-lease',revision:3,diff:raw},current={unit,city:0,person:{leasedHomeBuild:row}};
 assert.deepEqual(leaseView(current,row.leaseKey).plan,changed);
 assert.deepEqual(leaseView(current,'auth-new-holder').plan,plan);
 assert.deepEqual(leaseView({...current,unit:actualDoor(18)},'auth-another-door').plan,generate(actualDoor(18)));
 const layoutScope='a'.repeat(64),snapshot={...leaseView(current,row.leaseKey),layoutScope};
 assert.equal(readHome({...snapshot,unit:unit.replace(':1',':2')},{unit,city:0},ordinary),null);
 assert.equal(readHome({...snapshot,unit:'home:1:101'},{unit,city:0},ordinary),null);
 const reopened=homeInterior(readHome(snapshot,{unit,city:0},ordinary),ordinary);
 assert.equal(reopened.snapshot.revision,3);
 assert.equal(reopened.stops['home-furn-lamp'],undefined);
 assert.equal(reopened.canWalk(457,312),false);
 const sofa=reopened.stops['home-furn-sofa'];route(reopened,sofa.slice(0,2));
 assert.match(reopened.use('home-furn-sofa',...sofa.slice(0,2)),/^坐下/);
});
