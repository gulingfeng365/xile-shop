import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreI,coreJ,blockCoords} from '../../site/city2d-grid.js';
import {installation,instruction} from '../../site/city2d-junction.js';
import {flows,junctionTraffic,ordinaryApproachGuard,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {junctionTraffic as originalQueue} from '../../site/city2d-traffic-original.js';
const world=expand(region(simulate(0)),0,()=>{});
function actualApproach(){
 const [ci,cj]=[coreI,coreJ];
 for(let j=cj-3;j<=cj+3;j++)for(let i=ci-3;i<=ci+3;i++){
  const tile=world.at(i*width,originY(j)),node=installation(tile);
  if(!node?.signal||tile.network?.tunnel)continue;
  for(let t=2650;t<=2950;t+=50){
   const raw=flows(tile,t,undefined,new Set()),car=raw.find(c=>{
    if(c.bus||c.axis!==0||c.d!==1)return false;
    const dist=c.x-node.x,radius=Math.max(64,roadVehicleFootprint(c).halfLength+13),stop=-node.bars[0]-4-radius;
    return dist<=-node.bars[0]&&dist>=stop-32&&Math.abs(c.y-node.y)<=node.widths[0]+18
   });
   if(!car)continue;
   const redOrder={key:node.key,at:t*50-1000,until:t*50+5000,mode:'南北放行'},orders=[redOrder];
   const rule=instruction(node,t*50,orders,[],t);assert.deepEqual(rule.lights,[0,0]);
   const green=Array.from({length:10},(_,k)=>t+250+250*k).find(q=>instruction(node,q*50,orders,[],q).lights[0]===2);
   if(green)return {tile,node,car,t,green,orders,rule};
  }
 }
 throw Error('no actual R838 urban signal approach');
}
function atRule(f,time){return instruction(f.node,time*50,f.orders,[],time)}
function seed(Q,f){
 const rules=new Map([[f.tile,{...f.rule,node:f.node}]]);
 return Q([f.car],rules,f.t,world,()=>true)[0]
}
test('actual R838 retained visible queue loses its paint tile; old frozen red never releases, candidate same current green releases and reaches existing guard',()=>{
 const f=actualApproach(),old=originalQueue(),fixed=junctionTraffic();
 const a=seed(old,f),b=seed(fixed,f);
 assert.equal(a.route,f.car.route);assert.equal(b.route,f.car.route);
 assert.equal(a.x,b.x);assert.ok(a.brake&&b.brake);
 assert.equal(atRule(f,f.green).lights[0],2);
 const stale=new Map(),live=new Map();let calls=0;
 const q=old([],stale,f.green,world,()=>true)[0];
 const z=fixed([],live,f.green,world,()=>true,node=>{assert.equal(node.key,f.node.key);calls++;return atRule(f,f.green)})[0];
 assert.equal(q.route,z.route);assert.equal(q.x,a.x,'old actual queue freezes previous red after node leaves draw');
 assert.ok(z.x>b.x,'new actual green releases same car along lane');
 assert.equal(calls,1);assert.equal(stale.size,0);assert.equal(live.get(f.tile)?.lights[0],2);
 assert.equal(live.get(f.tile)?.node.key,f.node.key);
 console.log(JSON.stringify({key:f.node.key,route:f.car.route,oldRedHeld:true,actualGreenReleased:true,advance:z.x-b.x,liveGuardRules:live.size}));
});
test('offscreen retained approach receives current red and fail-closed unknown; downstream full-body guard denies crossing red, green still allowed',()=>{
 const f=actualApproach(),q=junctionTraffic();seed(q,f);
 let at=f.green;
 const on=new Map([[f.tile,{...atRule(f,at),node:f.node}]]);
 q([],on,at,world,()=>true);
 const red=Array.from({length:20},(_,i)=>at+250*(i+1)).find(t=>atRule(f,t).lights[0]===0);assert.ok(red);
 const off=new Map();q([],off,red,world,()=>true,()=>atRule(f,red));
 assert.equal(off.get(f.tile)?.lights[0],0);
 const pose=roadVehicleFootprint(f.car),length=Math.abs(pose.c)*pose.halfLength+Math.abs(pose.s)*pose.halfWidth;
 const from={...pose,x:f.node.x-f.node.bars[0]-length-8,level:'surface'},to={...from,x:from.x+12};
 const redGuard=ordinaryApproachGuard(off);
 assert.equal(redGuard(f.car,from,to,[],[]),false,'same real bar denies crossing red');
 const greenRules=new Map([[f.tile,{...atRule(f,f.green),node:f.node}]]);
 assert.equal(ordinaryApproachGuard(greenRules)(f.car,from,to,[],[]),true);
 const unknown=new Map();q([],unknown,red+250,world,()=>true,()=>null);
 assert.deepEqual(unknown.get(f.tile)?.lights,[0,0]);assert.equal(ordinaryApproachGuard(unknown)(f.car,from,to,[],[]),false);
 console.log(JSON.stringify({redCurrent:true,redLiveGuardDenies:true,greenLiveGuardAllows:true,unknownAllRed:true,untouchedLevels:true}));
});

