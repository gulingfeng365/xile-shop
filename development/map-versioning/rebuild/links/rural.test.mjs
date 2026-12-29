// Offline integration only. A test clock and an isolated, curved road loop
// exercise the public ticket owner. No rural service is released by a test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readArtifact} from '../artifact.mjs';
import {hydrography,retainedWorld} from '../settlement-audit.mjs';
import {roadEnvironment} from '../corridors/rural/ground.mjs';
import {measurePair} from '../corridors/rural/survey.mjs';
import {trace,dwellMs} from '../corridors/rural/trace.mjs';
import {dispatchTag,ruralSiteId,ruralRoot} from '../corridors/rural/reader.mjs';
import {ruralPack,groupKey} from '../corridors/rural/packing.mjs';
import {createPoseHost} from '../pose-host.mjs';
import {seats} from '../../../../site/city2d-nation-data.js';
import {stopApproach} from '../../../../site/city2d-rebuild-link-guide.js';
import {busOptions,busLeg,busCall} from '../../../../site/city2d-rebuild-link-bus.js';
import {linkPose} from '../../../../site/city2d-rebuild-link-visit.js';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {linkStep} from './host.mjs';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const district='YD-BC-01-D01';
const a=readArtifact(new URL('../rail-map/',import.meta.url).pathname,pin);
const shard=a.district(district),city=seats.findIndex(s=>s.id===shard.city);
const line=shard.metro.lines.find(l=>l.id==='xlr-yd-bc-01-village-0007');
const env=roadEnvironment(shard,retainedWorld(a),hydrography());
const result=measurePair(env,{district,stops:line.stations});
assert.equal(result.reason,undefined,'unavailable surveyed loop');
const key=groupKey(result.stops.map(s=>s.anchorId));
const stations=result.stops.map((s,i)=>({...s,siteId:ruralSiteId(key,i),name:line.stations[i].name,
  service:'rural-sample-'+i}));
const phaseMs=2017;
let period=0;
const calls=result.legs.map(({turns},i)=>{
  const geometry=trace(stations[i],stations[1-i],turns),offset=period+phaseMs;
  period+=dwellMs+geometry.travel;
  return {...geometry,service:stations[i].service,name:'辰门区接驳样线',from:i,to:1-i,offset};
});
const g={district,city,key,stations,calls,fleet:result.fleet,period,phaseMs,vehicleId:'test-1',
  vehicles:['test-1','test-2']};
g.dispatchTag=await dispatchTag(g);
const files=new Map(),{ruralTablePin}=await ruralPack(pin,[g],(k,b)=>files.set(k,b));
const scope='5'.repeat(64),subject={epochId:'road-test',epochAt:0,cid:'offline',generation:1};
const asks=[],grants=[];
let ms=100_000;
const clock=()=>({motionMs:ms,worldMs:ms*50,protocol:'world63-dual-phase-v1',paused:false,rate:50,revision:1});
const initial=await view.locate(line.stations[0].plotId,pin);
const actor=createPoseHost({view,pin,original,initial,clock,maxSpeed:24*1.4});
const person=()=>actor.read(scope),feet=()=>person().point;
const ground=await linkGround(fixture)(initial.point);
const world={ground:()=>ground,area:()=>({metro:{lines:[]}})};
const session={world,pin,locked:()=>false,scene:()=>'street',street:feet,metro:()=>null};

async function walk(points){
  assert.deepEqual(points[0],feet());
  for(const p of points.slice(1)){
    const [x,y]=feet(),dx=p[0]-x,dy=p[1]-y,d=Math.hypot(dx,dy);
    const n=Math.max(1,Math.ceil(d/80));
    for(let i=1;i<=n;i++){
      const dest=i===n?p:[x+dx*i/n,y+dy*i/n];
      ms+=Math.ceil(d*1000/(24*1.4*n));
      const r=await actor.move(scope,{pin,seq:person().seq,action:'move',points:[dest]});
      assert.ok(r.ok,r.reason+' '+dest);
    }
  }
  assert.deepEqual(feet(),points.at(-1));
}

test('old village door to actual curb, a phased shuttle, replay and honest street handoff',async()=>{
  let record=null;
  const [from,to]=stations;
  const read=key=>{asks.push(key);return files.get(key)};
  const tickets={
    quote:()=>({amount:2,free:false,currency:'联邦币',payable:true}),
    authorize:req=>{
      grants.push(req);
      return {ok:true,free:false,amount:2,receipt:{...req,id:'trial/independent',amount:2}};
    }
  };
  async function call(id,fields={},extra={}){
    const r=await linkStep({...fixture,ruralTablePin,busTablePin:null,read,tickets,scope,subject,record,
      clock:clock(),tick:47,nowMs:ms,ground:person(),body:id?{id,seq:record?.seq??0,...fields}:null,...extra});
    if(r.changed)record=JSON.parse(JSON.stringify(r.state));
    return r;
  }
  const anchorWalk=ground.walk(feet(),from.anchor,{limit:6000});
  assert.ok(anchorWalk);
  await walk(anchorWalk.points);
  const fields={siteId:from.siteId,service:from.service,to:to.name};
  const initial=await call('nearby'),station=initial.reply.stations.find(s=>s.siteId===from.siteId);
  assert.equal(initial.changed,false);
  assert.equal(station.source,'rural');
  assert.equal(station.headwayMs,Math.ceil(period/2));
  assert.equal(station.routeName,calls[0].name);
  assert.equal(asks.length,2); // manifest and one city, never a full vehicle table
  assert.ok(asks.every(k=>k.startsWith(ruralRoot)&&!k.includes('/g-')));
  const info=(await call('inspect',{siteId:from.siteId})).reply.station;
  assert.equal(asks.length,3);
  assert.deepEqual(info.anchor,from.anchor);
  assert.equal(info.canStart,false);
  assert.equal((await call('wait',fields)).reason,'not-here');
  const approach=await stopApproach(session,info);
  assert.deepEqual(approach.leg.points,[from.anchor,from.approach,from.street].filter((p,i,all)=>
    !i||p.some((n,j)=>n!==all[i-1][j])));
  await walk(approach.leg.points);
  const leg=busLeg(g,busOptions(g,from.siteId)[0]);
  const choose=busCall(leg,ms),arrive=choose.slot===1?choose:busCall(leg,choose.boardUntilMs+1);
  ms=arrive.openMs;
  const start=await call('wait',fields);
  assert.equal(start.ok,true,start.reason);
  const {pose,actions}=start.reply;
  assert.deepEqual(pose.run,arrive);
  assert.equal(pose.run.vehicleId,'test-2');
  assert.equal(asks.length,3);
  assert.equal(record.trip.timetableTag,g.dispatchTag);
  const {runId,offer}=actions.find(a=>a.id==='board');
  assert.equal((await call('board',{runId,offer,vehicleId:'test-1'})).reason,'invalid-operation');
  assert.equal((await call('board',{runId,offer})).ok,true);
  assert.equal(grants.length,1);
  assert.deepEqual(grants[0].operatorData,{originCity:city,destinationCity:city,source:'rural',originalTrial:false,
    vehicleId:'test-2',fleet:'v-port',capacity:16,departMs:arrive.departMs,arriveMs:arrive.arriveMs,
    dispatchId:'bus/test-2/'+arrive.cycle+'/'+g.dispatchTag,dispatchService:key,
    runMetres:Math.round(calls.reduce((n,c)=>n+c.length,0)/24),dispatchTag:g.dispatchTag});
  assert.equal((await call(null,{}, {record:{...record,trip:{...record.trip,timetableTag:'d0000000000000000'}}})).reason,
    'recovery');
  ms=Math.floor((arrive.departMs+arrive.arriveMs)/2);
  const onBoard=await call();
  const {model}=onBoard.reply;
  assert.equal(onBoard.reply.pose.stage,'ride');
  assert.deepEqual(linkPose(model.leg,model.visit,ms),onBoard.reply.pose);
  assert.equal(onBoard.reply.pose.vehicle.vehicleId,'test-2');
  assert.equal(onBoard.reply.pose.vehicle.fleet,g.fleet);
  ms=arrive.alightMs;
  const off=await call('alight');
  ms=off.reply.pose.stageEndsMs;
  assert.equal((await call('exit')).reply.pose.stage,'outside');
  const out=await call('ack');
  assert.deepEqual(out.land,to.street);
  assert.notDeepEqual(out.land,to.anchor);
  assert.ok((await actor.handoff(scope,person().seq,out.land)).ok);
  await walk([to.street,to.approach,to.anchor]);
  assert.deepEqual(feet(),to.anchor);
  assert.equal(grants.length,1);
  assert.equal(asks.length,3);
  const broken={...ruralTablePin,digest:'0'.repeat(64)};
  const fallback=await call('nearby',{}, {ruralTablePin:broken});
  assert.equal(fallback.ok,true);assert.ok(fallback.reply.railway.length===10);
  assert.equal(fallback.reply.stations.some(s=>s.source==='rural'),false);
  assert.match(fallback.reply.busNotice,/乡村/);
});
