import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {linkStep} from './host.mjs';
import {railSites,railOptions,railLeg} from '../../../../site/city2d-rebuild-link-rail.js';
import {tramSites,tramOptions,tramLeg} from '../../../../site/city2d-rebuild-link-tram.js';
import {silverGroup} from './bus.mjs';
import {busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';
import {linkPose} from '../../../../site/city2d-rebuild-link-visit.js';
import {metresBetween} from '../../../../site/city2d-rebuild-link-motion.js';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const groundAt=linkGround(fixture);
const rails=railSites.flatMap(s=>railOptions(s.siteId).map(o=>railLeg(original,o)));
const trams=await Promise.all([tramSites[0],tramSites[21]].map(s=>tramLeg(original,
  tramOptions(s.siteId).find(r=>r.stops===21),groundAt)));
const silver=await silverGroup(original,groundAt);
const buses=silver.stations.map(s=>busLeg(silver,busOptions(silver,s.siteId)[0]));
const initial=742_000;
const clock=motionMs=>({motionMs,worldMs:motionMs*50,paused:false,rate:50,revision:3,protocol:'world63-dual-phase-v1'});
const scope='1'.repeat(64);
const subject={epochId:'offline-links',epochAt:0,cid:'sample-rider',generation:2};
const ticketChoice=reply=>{
  const action=reply.actions.find(a=>a.id==='board');
  return {runId:action.runId,offer:action.offer};
};
const args=leg=>({siteId:leg.siteId,service:leg.service,to:leg.to});

function client(leg,point=leg.origin.street,rider=scope){
  const ground={point,scene:'street',pin,seq:41,motionMs:initial-1,district:view.districtAt(...point)};
  const prices=[],auth=[];
  const price=leg.mode==='tram'||leg.mode==='bus'||leg.service==='K102'?0:5;
  const tickets={
    quote(q){prices.push(q);return {payable:true,currency:'联邦币',amount:price,free:!price}},
    authorize(q){
      auth.push(q);
      return {ok:true,free:!price,amount:price,receipt:{...q,amount:price,id:'test-ticket/'+q.runId,private:'unused'}};
    }
  };
  let state=null;
  async function call(t,id,fields={},over={}){
    const body=id?{id,seq:state?.seq??0,...fields}:null;
    const result=await linkStep({...fixture,ground,scope:rider,subject,tick:2,clock:clock(t),nowMs:t,record:state,
      body,rights:{vehicle:false},tickets,journeyBusy:false,...over});
    if(result.ok&&result.changed)state=JSON.parse(JSON.stringify(result.state));
    return result;
  }
  const success=async(...a)=>{
    const result=await call(...a);
    assert.ok(result.ok,a[1]+' '+leg.service+' '+result.reason);
    assert.equal(result.reply.seq,state?.seq??0);
    assert.equal(JSON.stringify(result.reply).includes(subject.cid),false);
    assert.equal(JSON.stringify(result.reply).includes('unused'),false);
    return result;
  };
  return {call,success,prices,auth,ground,tickets,record:()=>state};
}

test('live actor enters, boards exactly one verified door, rides and walks out in all rail directions',async()=>{
  for(const l of [...rails,...trams,...buses]){
    const {success,call,auth,record}=client(l);
    const check=await success(initial,'inspect',{siteId:l.siteId});
    assert.ok(check.reply.station.canStart);
    assert.equal(check.changed,false);
    const estimate=await success(initial,'plan',args(l));
    assert.equal(estimate.changed,false);
    assert.deepEqual(estimate.reply.plan.fromPoint,l.origin.street);
    assert.deepEqual(estimate.reply.plan.toPoint,l.destination.street);
    const begin=await success(initial,'wait',args(l));
    assert.equal(begin.reply.seq,1);
    assert.deepEqual(begin.reply.pose.point,l.origin.street);
    const {readyMs,run}=begin.reply.pose;
    assert.deepEqual(estimate.reply.plan.run,run);
    const t=Math.max(run.openMs,readyMs);
    const offered=await success(t);
    assert.equal(offered.changed,false);
    assert.equal(offered.reply.pose.stage,'wait');
    assert.equal(offered.reply.actions[0].disabled,false);
    assert.equal(auth.length,0);
    assert.equal((await call(t,'board',{runId:'old'})).reason,'wrong-run');
    const boarded=await success(t,'board',ticketChoice(offered.reply));
    assert.equal(auth.length,1);
    const originCity=railSites.find(s=>s.name===l.from)?.city??l.city;
    const destinationCity=railSites.find(s=>s.name===l.to)?.city??l.city;
    const originalTrial=l.mode==='bus'||l.service==='K102';
    const operatorData={originCity,destinationCity,vehicleId:run.vehicleId,departMs:run.departMs,
      arriveMs:run.arriveMs,originalTrial,source:l.mode==='bus'?'silver':l.mode==='tram'?'tram':'rail',
      fleet:l.mode==='bus'?'v-city':null,dispatchTag:null,capacity:l.mode==='bus'?36:null};
    const ticket={mode:l.mode,from:l.from,to:l.to,km:l.km,service:l.service,runId:run.runId,operatorData};
    const v1=['link-fare-v1',begin.state.owner,pin.manifestDigest,begin.state.seq,ticket,
      boarded.reply.receipt.amount,'联邦币',!boarded.reply.receipt.amount];
    assert.equal(ticketChoice(offered.reply).offer,createHash('sha256').update(JSON.stringify(v1)).digest('hex'));
    Object.assign(operatorData,{
      dispatchId:l.mode==='bus'?'bus/'+run.vehicleId+'/'+run.cycle:
        l.mode==='tram'?run.runId.slice(0,run.runId.lastIndexOf('/')):run.runId,
      dispatchService:l.mode==='bus'?silver.key:l.service,capacity:l.mode==='bus'?36:l.mode==='tram'?48:384,
      runMetres:l.mode==='bus'?Math.round(silver.calls.reduce((n,c)=>n+c.length,0)/24):Math.round(l.km*1000)
    });
    assert.deepEqual(auth[0],ticket);
    assert.equal(boarded.reply.receipt.amount,l.mode==='tram'||originalTrial?0:5);
    assert.equal(boarded.reply.pose.stage,'board');
    assert.equal((await call(t,'board',{runId:run.runId,seq:1})).reason,'stale-visit');
    assert.equal((await call(t,'board',{runId:run.runId})).reason,'invalid-phase');
    assert.equal(auth.length,1);
    const middle=Math.floor((run.departMs+run.arriveMs)/2);
    const riding=await success(middle);
    assert.equal(riding.reply.pose.stage,'ride');
    assert.ok(riding.reply.pose.progress>0&&riding.reply.pose.progress<1);
    const {model}=riding.reply;
    assert.deepEqual(linkPose(model.leg,model.visit,middle),riding.reply.pose);
    assert.equal((await call(middle,'alight')).reason,'closed');
    const exitDoor=await success(run.alightMs,'alight');
    assert.equal(exitDoor.reply.pose.stage,'alight');
    assert.equal((await call(run.alightMs,'exit')).reason,'invalid-phase');
    const platform=await success(exitDoor.reply.pose.stageEndsMs);
    assert.equal(platform.reply.pose.stage,'platform');
    assert.deepEqual(platform.reply.pose.point,l.destination.platform);
    const out=await success(exitDoor.reply.pose.stageEndsMs,'exit');
    const end=out.reply.pose.stageEndsMs;
    if(out.reply.pose.stage==='exit')assert.equal((await call(end-1,'ack')).reason,'invalid-phase');
    const outside=await success(end);
    assert.equal(outside.reply.pose.stage,'outside');
    assert.equal(outside.land,undefined);
    const ack=await success(end,'ack');
    assert.deepEqual(ack.land,l.destination.street);
    assert.equal(ack.reply.settled,true);
    assert.equal(record().trip,null);
    assert.equal(auth.length,1);
    assert.equal((await call(end,'ack')).ok,false);
  }
});

test('scope, gate, clock, input schema, receipts and interlocks fail closed',async()=>{
  const l=rails[0],{call,success,auth,record,tickets,ground}=client(l);
  const remote=client(l,l.destination.street);
  assert.equal((await remote.call(initial,'wait',args(l))).reason,'not-here');
  for(const extra of [{point:l.origin.street},{clock:0},{receipt:{}},{boardedMs:initial},{me:subject},{saved:{}}]){
    assert.equal((await call(initial,'wait',{...args(l),...extra})).reason,'invalid-operation');
  }
  assert.equal((await call(initial,'wait',{...args(l),siteId:l.siteId.replace('station/','hall/')})).ok,false);
  assert.equal((await call(initial,'wait',args(l),{journeyBusy:true})).reason,'busy');
  assert.equal((await call(initial,'wait',args(l),{rights:{vehicle:true}})).reason,'busy');
  assert.equal((await call(initial,'wait',args(l),{clock:{...clock(initial),paused:true}})).reason,'paused');
  const begin=await success(initial,'wait',args(l));
  const {readyMs,run}=begin.reply.pose;
  const t=Math.max(readyMs,run.openMs),board=ticketChoice((await success(t)).reply);
  for(const extra of [{scope:'2'.repeat(64)},{subject:{...subject,generation:3}},{subject:{...subject,cid:'other'}},
    {record:{...record(),pin:{...pin,manifestDigest:'c'.repeat(64)}}},{ground:{...ground,seq:42}},
    {ground:{...ground,point:l.destination.street}},{clock:{...clock(t),revision:0}}])
    assert.equal((await call(t,'board',board,extra)).ok,false);
  assert.equal((await call(t,'board',board,{tickets:null})).reason,'no-payment');
  assert.equal((await call(t,'board',board,{tickets:{...tickets,quote:()=>({amount:0,currency:'联邦币',payable:true})}})).reason,'no-payment');
  assert.equal((await call(t,'board',board,{tickets:{...tickets,authorize:()=>({ok:true})}})).reason,'bad-receipt');
  for(const key of ['id','amount','mode','service','from','to','runId']){
    const broken={...tickets,authorize:q=>({ok:true,free:false,amount:5,receipt:{...q,id:'trial',amount:5,[key]:null}})};
    assert.equal((await call(t,'board',board,{tickets:broken})).reason,'bad-receipt');
  }
  assert.equal(auth.length,0);
  assert.equal(record().seq,1);
  await success(t,'board',board);
  for(const patch of [{receipt:null},{boardedMs:run.departMs},{runId:'stale'},{exitMs:t},{alightedMs:t}]){
    const state={...record(),trip:{...record().trip,...patch}};
    assert.equal((await call(run.clearMs,null,null,{record:state})).ok,false);
  }
  assert.equal(auth.length,1);
});

test('missed doors never charge, a committed passenger still leaves at the booked station',async()=>{
  for(const leg of [rails[1],trams[1],buses[0]]){
    const {call,success,auth}=client(leg);
    const a=await success(initial,'wait',args(leg));
    const missed=a.reply.pose.run;
    assert.equal((await call(missed.departMs,'board',{runId:missed.runId})).reason,'wrong-run');
    assert.equal(auth.length,0);
    const later=(await success(missed.departMs)).reply.pose.run;
    await success(later.openMs,'board',ticketChoice((await success(later.openMs)).reply));
    const t=later.clearMs+99_000_000;
    const recovered=await success(t);
    assert.equal(recovered.reply.pose.automatic,true);
    assert.equal(recovered.reply.pose.stage,'platform');
    assert.equal(recovered.reply.pose.alightedMs,later.alightUntilMs);
    assert.deepEqual(recovered.reply.pose.point,leg.destination.platform);
    assert.ok(!recovered.land);
    const end=(await success(t,'exit')).reply.pose.stageEndsMs;
    assert.deepEqual((await success(end,'ack')).land,leg.destination.street);
    assert.equal(auth.length,1);
  }
});

test('cancel reverses the actual entrance walk, elevators stop at a landing first',async()=>{
  for(const leg of [rails[0],trams[0],buses[0]]){
    const p=[leg.origin.street[0]+1,leg.origin.street[1]];
    const {success,auth}=client(leg,p);
    const start=await success(initial,'wait',args(leg));
    const lift=leg.origin.access.spans.find(s=>s.vertical);
    const t=initial+(lift?lift.start+1100:Math.floor((start.reply.pose.readyMs-initial)/2));
    const before=await success(t);
    const turn=await success(t,'cancel');
    assert.ok(metresBetween(turn.reply.pose.point,before.reply.pose.point)<1e-6);
    const end=turn.reply.pose.stageEndsMs;
    assert.equal((await success(end)).reply.pose.stage,'outside');
    assert.deepEqual((await success(end,'ack')).land,p);
    assert.equal(auth.length,0);
  }
});

test('a changed price, lost transfer discount or expired offer never silently charges the passenger',async()=>{
  const c=client(rails[0]),start=await c.success(initial,'wait',args(rails[0]));
  const {readyMs,run}=start.reply.pose;
  const t=Math.max(readyMs,run.openMs);
  const quote=amount=>({...c.tickets,quote:()=>({payable:true,amount,free:amount===0,currency:'联邦币'})});
  const offered=ticketChoice((await c.success(t)).reply);
  const waived=ticketChoice((await c.success(t,null,{}, {tickets:quote(0)})).reply);
  assert.match(offered.offer,/^[0-9a-f]{64}$/);
  assert.notEqual(waived.offer,offered.offer);
  assert.equal((await c.call(t,'board',{runId:run.runId})).reason,'fare-changed');
  assert.equal((await c.call(t,'board',waived)).reason,'fare-changed');
  assert.equal((await c.call(t,'board',offered,{tickets:quote(6)})).reason,'fare-changed');
  assert.equal((await c.call(t,'board',offered,{tickets:quote(4)})).reason,'fare-changed');
  assert.equal((await c.call(t,'board',{...offered,offer:'x'})).reason,'invalid-operation');
  assert.equal(c.auth.length,0);
  await c.success(t,'board',offered);
  assert.equal(c.auth.length,1);
  const free=client(trams[0]),a=await free.success(initial,'wait',args(trams[0]));
  const p=a.reply.pose;
  await free.success(Math.max(p.run.openMs,p.readyMs),'board',{runId:p.run.runId});
  assert.equal(free.auth.length,1);
});

test('an original trial must have explicit free authorization, never a changed paid quote',async()=>{
  for(const l of [buses[0],rails.find(l=>l.service==='K102')]){
    const c=client(l),begin=await c.success(initial,'wait',args(l));
    const {run,readyMs}=begin.reply.pose,t=Math.max(run.openMs,readyMs);
    const choice=ticketChoice((await c.success(t)).reply);
    const tickets={...c.tickets,quote:()=>({amount:1,free:false,payable:true,currency:'联邦币'})};
    assert.equal((await c.call(t,'board',choice,{tickets})).reason,'fare-changed');
    assert.equal((await c.call(t,'board',choice,{tickets:null})).reason,'no-payment');
    assert.equal((await c.call(t,'board',{...choice,operatorData:{originalTrial:false}})).reason,'invalid-operation');
    assert.equal(c.auth.length,0);
    await c.success(t,'board',choice);
    assert.equal(c.auth[0].operatorData.originalTrial,true);
    assert.deepEqual(c.auth[0],c.prices.at(-1));
  }
});

test('only the authoritative district delay can hold a new tram ride; in-flight travel and cancellation remain valid',async()=>{
  const leg=trams[0],c=client(leg);
  const hold=(until,city=leg.city)=>({rights:{vehicle:false,tramDelayUntil:{[city]:until}}});
  const later=Number.MAX_SAFE_INTEGER;
  const preview=(await c.success(initial,'plan',args(leg),hold(later))).reply.plan;
  assert.equal(preview.run,null);assert.equal(preview.disrupted,true);
  assert.equal(preview.fare.payable,false);assert.equal(c.prices.length,0);
  const start=await c.success(initial,'wait',args(leg),hold(later));
  const t=start.reply.pose.readyMs;
  const unavailable=await c.success(t,null,{},hold(later));
  assert.equal(unavailable.reply.pose.stage,'wait');
  assert.equal(unavailable.reply.pose.vehicle,null);
  assert.deepEqual(unavailable.reply.actions.map(a=>a.id),['cancel']);
  assert.deepEqual(linkPose(unavailable.reply.model.leg,unavailable.reply.model.visit,t),unavailable.reply.pose);
  assert.equal(c.prices.length,0);
  const open=await c.success(t,null,{},hold(t*50));
  const at=Math.max(open.reply.pose.run.openMs,t);
  const now=await c.success(at,null,{},hold(later,leg.city+1));
  const offer=ticketChoice(now.reply);
  for(const delay of [at*50+1,'unverified',NaN,-1])
    assert.equal((await c.call(at,'board',offer,hold(delay))).reason,'tram-suspended');
  assert.equal(c.auth.length,0);
  await c.success(at,'board',offer,hold(0));
  assert.equal(c.auth.length,1);
  const arrive=now.reply.pose.run.alightMs;
  const end=await c.success(arrive,'alight',{},hold(later));
  assert.equal(end.reply.pose.stage,'alight');
  const turn=client(leg);
  const first=await turn.success(initial,'wait',args(leg),hold(later));
  const cancel=await turn.success(first.reply.pose.readyMs,'cancel',{},hold(later));
  assert.equal(cancel.reply.pose.stage,'exit');
  const ack=await turn.success(cancel.reply.pose.stageEndsMs,'ack',{},hold(later));
  assert.deepEqual(ack.land,leg.origin.street);
  assert.equal(turn.auth.length,0);
});

test('a verified original departure can finish at the paid station but cannot be picked for new boarding',async()=>{
  const l=rails.find(r=>r.service==='G101'&&r.direction===1),c=client(l);
  await c.success(initial,'wait',args(l));
  const boardedMs=1_020_000,runId='G101/A/1034000';
  assert.equal((await c.call(boardedMs,'board',{runId})).reason,'wrong-run');
  const s=c.record();
  const receipt={id:'offline/test-prior',runId,service:l.service,mode:l.mode,from:l.from,to:l.to,amount:5};
  const old={...s,seq:s.seq+1,motionMs:boardedMs,worldMs:clock(boardedMs).worldMs,
    trip:{...s.trip,receipt,runId,boardedMs}};
  const middle=await c.call(1_234_000,null,{}, {record:old});
  assert.ok(middle.ok);
  assert.equal(middle.reply.pose.stage,'ride');
  assert.equal(middle.reply.pose.run.runId,runId);
  const arrive=middle.reply.pose.run.alightMs;
  assert.ok((await c.call(arrive,'alight',{seq:old.seq},{record:old})).ok);
  assert.equal(c.auth.length,0);
});

test('four passengers with three journey lengths and two boarding stops share one physical tram working',async()=>{
  const stations=tramSites.slice(0,22);
  async function route(a,b){
    const from=stations[a],to=stations[b];
    return tramLeg(original,tramOptions(from.siteId).find(o=>o.to===to.name),groundAt);
  }
  for(const direction of [1,-1]){
    const board=direction===1?0:21;
    const over=await route(board,board+6*direction);
    const short=await route(board,board+direction);
    const next=await route(board+direction,board+4*direction);
    const riders=[over,over,short,next].map((leg,i)=>({leg,c:client(leg,leg.origin.street,String(i+3).repeat(64))}));
    for(const {leg,c} of riders)await c.success(initial,'wait',args(leg));
    const target=await riders[2].c.success(initial+120_000);
    const first=target.reply.pose.run;
    const origin=Math.max(initial+120_000,first.openMs);
    const pickUp=first.alightMs;
    const offered=new Set();
    for(const {leg,c} of riders){
      const at=leg===next?pickUp:origin;
      const choice=ticketChoice((await c.success(at)).reply);
      assert.ok(!offered.has(choice.offer));
      offered.add(choice.offer);
      await c.success(at,'board',choice);
    }
    const requests=riders.map(({c})=>c.auth[0]);
    assert.equal(new Set(requests.map(r=>r.km)).size,3);
    assert.equal(new Set(requests.map(r=>r.runId)).size,2);
    const data=requests.map(r=>r.operatorData);
    for(const key of ['dispatchId','dispatchService','capacity','runMetres','vehicleId']){
      assert.equal(new Set(data.map(o=>o[key])).size,1,key);
    }
    const [a,,b,c]=data;
    assert.equal(a.capacity,48);
    assert.equal(a.runMetres,2205);
    assert.equal(a.departMs,b.departMs);
    assert.ok(b.arriveMs<c.departMs&&c.departMs<c.arriveMs&&c.arriveMs<a.arriveMs);
    const later=client(over);
    await later.success(origin+100_000,'wait',args(over));
    assert.notEqual(later.prices.at(-1).operatorData.dispatchId,a.dispatchId);
  }
});
