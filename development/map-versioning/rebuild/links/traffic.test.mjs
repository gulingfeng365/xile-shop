import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as settle} from 'node:timers/promises';
import {readTraffic} from './traffic.mjs';
import {streetScope,trafficSlice} from './traffic-slice.mjs';
import {createLinkTraffic,streetBusPose,linkChassis} from '../../../../site/city2d-rebuild-link-traffic.js';
import {busVehicle,busLeg,busCall,busOptions,busFleet} from '../../../../site/city2d-rebuild-link-bus.js';
import {roadVehicleFootprint} from '../../../../site/city2d-traffic.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';

const pin=JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url)));
const district='YD-TEST',point=[300,404],view={pin,districtAt:()=>district};
const clock={worldMs:715000,motionMs:20000,revision:1,paused:false,protocol:railMotionProtocol};
const options={pin,view,body:{id:'traffic',seq:0},ground:{pin,district,point,seq:2,scene:'street',motionMs:18000},
  record:null,clock,nowMs:clock.motionMs};
function sampleGroup(){
  const key='f0123456789abcdef',fleet='v-taxibus',vehicles=['van1','van2'],dispatchTag='d1234567890123456';
  const stations=[300,1950].map((x,i)=>({
    siteId:'rural:'+key+':'+i,name:i?'河畔':'南街',axisPoint:[x,360],street:[x,399],door:[x,379]
  }));
  const calls=[0,1].map(i=>({from:i,to:1-i,offset:3000+24000*i,length:1650,travel:15000,
    name:'接驳',service:'bus-'+i,rows:[[0,i?1950:300,360,Math.PI*i,0],[15000,i?300:1950,360,Math.PI*i,1650]]}));
  return {key,fleet,vehicles,vehicleId:vehicles[0],calls,stations,period:48000,phaseMs:3000,dispatchTag};
}
const keyFor=(g,i)=>({key:g.key,vehicleId:g.vehicles[i],vehicleIndex:i,tag:g.dispatchTag});
test('the visibility request cannot buy a ticket, post a move, update a record or supply coordinates',async()=>{
  const input=Object.freeze({...options,tickets:new Proxy({},{get(){throw Error('ticket consulted')}})});
  const q=await readTraffic(input);
  assert.ok(q.ok);assert.equal(q.seq,0);assert.ok(!('state'in q)&&!('land'in q));
  assert.deepEqual(q.traffic.vehicles,[]);assert.deepEqual(q.traffic.stops,[]);
  assert.equal(q.traffic.horizonMs,30000);
  for(const patch of [
    {body:{...input.body,x:1}},{body:{...input.body,seq:1}},{nowMs:clock.motionMs+1},
    {record:{pin,seq:0,trip:{}}},{journeyBusy:true},
    {ground:{...input.ground,scene:'floor'}},{ground:{...input.ground,district:'other'}},
    {ground:{...input.ground,motionMs:clock.motionMs+1}}
  ])assert.equal((await readTraffic({...input,...patch})).ok,false);
});
test('public motion matches the payable bus across every nonzero slot and the signed physical body',()=>{
  const g=sampleGroup(),scope=streetScope(view,district,point);
  const used=new Set();
  for(const station of g.stations){
    const l=busLeg(g,busOptions(g,station.siteId)[0]);
    for(const t of [0,14000,31500,91000,2476900000]){
      const run=busCall(l,t);
      const selected=keyFor(g,run.slot),v=trafficSlice(g,selected,scope,run.dockMs);
      used.add(v.vehicleId);
      for(const ms of [0,350,5000,8999,9000,12777,23999,24000,25351]){
        const pose=streetBusPose(v,ms,district,view.districtAt,1),expected=busVehicle(l,run,run.dockMs+ms);
        assert.ok(Math.hypot(pose.x-expected.point[0],pose.y-expected.point[1])<1e-6);
        assert.equal(pose.stopped,expected.stopped);assert.equal(pose.vehicleId,expected.vehicleId);
        assert.equal(pose.doors,expected.doors);
        const model=busFleet(v.fleet),hull=roadVehicleFootprint(linkChassis(pose));
        assert.equal(hull.halfLength*2,model.length);assert.equal(hull.halfWidth*2,model.width);
      }
    }
  }
  assert.equal(used.size,2);
  assert.throws(()=>trafficSlice(g,{...keyFor(g,0),tag:'withdrawn'},scope,100));
});
test('outside-district and out-of-range traces are clipped without inventing a stop',()=>{
  const g=sampleGroup(),key=keyFor(g,0),local=(x,y)=>x<1177?district:'other';
  const scope=streetScope({districtAt:local},district,point,40);
  const v=trafficSlice(g,key,scope,3000);
  assert.ok(v.parts.length>=2);
  for(const p of v.parts)for(const [,x,y] of p.rows){
    assert.equal(local(x,y),district);assert.ok(Math.hypot(x-point[0],y-point[1])<=960.00001);
  }
  assert.equal(streetBusPose(v,23000,district,local,1),null);
  assert.equal(streetBusPose(v,2000,'other',local,1),null);
});
test('the street layer ignores late replies, stale samples and expired authority',async()=>{
  const g=sampleGroup(),traffic=(await readTraffic(options)).traffic;
  const v=trafficSlice(g,keyFor(g,0),streetScope(view,district,point),clock.motionMs);
  const q={ok:true,pin,nowMs:clock.motionMs,traffic:{...traffic,vehicles:[v],stops:[
    {siteId:'rural:1',source:'rural',name:'南街',point}
  ]}};
  const queries=[];let t=5000;
  const layer=createLinkTraffic({pin,districtAt:view.districtAt,read:()=>new Promise(done=>queries.push(done)),now:()=>t});
  const step=patch=>layer.step({point,district,motionMs:q.nowMs,active:true,...patch});
  step();step();await settle();assert.equal(queries.length,1);
  step({active:false});queries.shift()(q);await settle();assert.deepEqual(layer.stops(),[]);
  step();await settle();queries.shift()(q);await settle();
  assert.equal(layer.stops().length,1);assert.equal(layer.hit(...point).name,'南街');
  assert.equal(layer.nearby(q.nowMs,...point).length,1);
  assert.equal(layer.sample('links/van1',q.nowMs)?.vehicleId,'van1');
  assert.equal(layer.sample('links/van1',q.nowMs+30001),null);
  assert.equal(layer.sample('legacy',q.nowMs),null);
  t+=500;step({motionMs:q.nowMs+2000});await settle();assert.equal(queries.length,0);
  layer.dispose();assert.equal(layer.sample('links/van1',q.nowMs),null);
});

test('a stalled street read cannot pin the layer or supersede a newer read',async()=>{
  const q=await readTraffic(options);
  assert.equal(q.ok,true);
  const queries=[];let t=0;
  const layer=createLinkTraffic({pin,districtAt:view.districtAt,now:()=>t,
    read:signal=>new Promise(resolve=>queries.push({signal,resolve}))});
  const step=(active=true)=>layer.step({point,district,motionMs:q.nowMs,active});
  step();await settle();
  t=7999;step();await settle();assert.equal(queries.length,1);
  t=8000;step();await settle();assert.equal(queries.length,2);
  assert.equal(queries[0].signal.aborted,true);
  const reply=name=>({...q,traffic:{...q.traffic,stops:[{siteId:'rural:1',source:'rural',name,point}]}});
  queries[0].resolve(reply('old'));await settle();assert.deepEqual(layer.stops(),[]);
  t+=700;step();await settle();assert.equal(queries.length,2);
  queries[1].resolve(reply('new'));await settle();assert.equal(layer.hit(...point)?.name,'new');
  step(false);step();await settle();assert.equal(queries.length,3);
  step(false);assert.equal(queries[2].signal.aborted,true);
  queries[2].resolve(reply('hidden'));await settle();assert.deepEqual(layer.stops(),[]);
  step();await settle();layer.dispose();assert.equal(queries[3].signal.aborted,true);
});
