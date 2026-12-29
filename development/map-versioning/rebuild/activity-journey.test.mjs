import test from 'node:test';
import assert from 'node:assert/strict';
import {createRebuildActivity} from '../../../site/city2d-rebuild-activity.js';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {passageGeometry} from '../../../site/city2d-rebuild-passage.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {createMetroHost} from './metro-host.mjs';
import {metroLine} from './metro-plan.mjs';

const pin={...mapFormat,revision:'candidate',manifestDigest:'5'.repeat(64)};
const scope={epochId:'epoch',epochAt:50000,cid:'subject',generation:4,uid:'guest',worldVersion:3};
const ends=[0,2400].map((x,i)=>({id:'xlp-west-east-'+(i?'b':'a'),district:'test',
  plotId:i?'east':'west',name:'入口'+i,point:[x,-54],shaft:[x,0],rect:[x-60,-24,120,48],facing:'S'}));
const tube=passageGeometry({district:'test',settlement:'test-village',name:'地道',from:'west',to:'east',ends});
const line=metroLine('trial','市内线','test',ends.map((s,i)=>({
  id:s.plotId,name:s.name,point:[i*96000,-54],shaft:[i*96000,0]
})));

function example(){
  const tick={protocol:railMotionProtocol,motionMs:0,worldMs:100000,rate:50,revision:1,paused:false};
  const host=createMetroHost({pin,lines:[line,tube],clock:()=>tick});
  const q=()=>({...scope,worldMs:tick.worldMs});
  const at=t=>{tick.motionMs=t;tick.worldMs=100000+50*t};
  // The sampled surface owner can lag behind an active underground visit.
  const ground={scene:'street',point:ends[0].point};
  const deps={pin:()=>pin,locate:()=>null,route:()=>assert.fail(),authorize:()=>true,
    clear:()=>true,readJourney:host.observe,
    readPerson:query=>({...query,pin,verified:true,plan:{target:'work'},
      actual:{target:'work',position:ground,crossing:{action:'enter'},journey:{position:[0,0]}}})};
  const read=(extra={},patch={})=>createRebuildActivity({...deps,...patch}).read({...q(),...extra},pin);
  const start=(lineId,stationId)=>host.act(scope,{seq:0,id:'enter',lineId,stationId,exitId:stationId},ends[0].point);
  const act=(seq,id,point)=>host.act(scope,{seq,id},point);
  return {read,host,start,act,at,ground,q};
}

test('a metro passenger follows the measured train, never a stale street, caller pose, or arrival claim',async()=>{
  const {read,host,start,act,at,ground}=example();
  assert.deepEqual((await read({position:{point:[9,9]}})).actual.position,ground);
  const enter=start(line.id,'west');
  assert.equal((await read()).actual.position.stage,'enter');
  at(enter.pose.proof.readyMs);
  const queue=act(1,'wait');
  assert.equal((await read()).actual.position.stage,'platform');
  at(Math.max(enter.pose.proof.readyMs,queue.pose.openMs));
  const boarded=act(2,'board');
  assert(boarded.ok,boarded.reason);assert.equal(boarded.pose.stage,'ride');
  const {departMs,arriveMs}=boarded.pose.trip;
  at(Math.floor((departMs+arriveMs)/2));
  const {actual,plan}=await read({pose:ground,seq:4,scope:'someone-else'});
  assert.equal(actual.position.scene,'metro');
  assert.equal(actual.position.stage,'ride');
  assert.equal(actual.position.toId,'east');
  assert.deepEqual(actual.position.point,host.read(scope).pose.point);
  assert(actual.position.point[0]>0&&actual.position.point[0]<96000);
  assert(actual.position.depthM>0);
  assert.equal(actual.walk,null);
  assert.equal(actual.crossing,null);
  assert.equal(plan.route,null);
  for(const field of ['trip','proof','seq','actions','saved','ticketId','runId'])assert(!Object.hasOwn(actual.position,field));
  at(arriveMs+400);
  assert.equal((await read()).actual.position.stage,'ride');
  assert.equal(act(3,'alight').pose.stage,'platform');
  const exit=act(4,'exit');
  assert.equal((await read()).actual.position.stage,'exit');
  at(exit.pose.proof.readyMs);
  assert.equal((await read()).actual.position,null);
  assert(!act(5,'ack',ends[0].point).ok);
  ground.point=line.stations[1].point;
  assert.equal(act(5,'ack',ground.point).ok,true);
  assert.deepEqual((await read()).actual.position,ground);
});

test('passage progress follows the clock and rejects mismatched pin, actor and time',async()=>{
  const {read,host,start,at,q}=example();
  assert(start(tube.id,ends[0].id).ok);
  at(Math.floor(tube.durationMs/2));
  const result=await read(),j=result.actual.position;
  assert.equal(j.scene,'passage');
  assert.equal(j.status,'walk');
  assert(j.depthM>0);
  assert(Math.abs(j.point[0]-1200)<1);
  assert.equal((await read({generation:5})).actual.position.scene,'street');
  assert.equal((await read({worldMs:q().worldMs-1})).code,'activity-unavailable');
  assert.throws(()=>host.observe('guest',pin));
  const good=host.observe(q(),pin);
  for(const patch of [{pin:{...pin,revision:'old'}},{verified:false},{generation:1},
    {cid:'other'},{worldMs:q().worldMs+1},{position:{...j,depthM:-2}}]){
    const bad=await read({},{readJourney:()=>({...good,...patch})});
    assert.equal(bad.code,'activity-unavailable');
  }
  const compact=await read({},{readPerson:query=>({...query,pin,verified:true,plan:{intent:'commute'}}),
    readJourney:()=>assert.fail()});
  assert.equal(compact.actual.position,null);
  assert.equal(compact.plan.intent,'commute');
  assert.equal(result.writes,0);
  assert.equal(result.rightsAuthority,false);
});
