// Exercise both owners at a real transfer without moving a stored player.
// Every path packet is checked by the unmodified signed-map pose host.
import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {silverGroup} from './bus.mjs';
import {linkStep} from './host.mjs';
import {createPoseHost} from '../pose-host.mjs';
import {createMetroHost} from '../metro-host.mjs';
import {busOptions} from '../../../../site/city2d-rebuild-link-bus.js';
import {followApproach,nearbyInterchange,stopApproach} from '../../../../site/city2d-rebuild-link-guide.js';
import {linkApproachGround} from '../../../../site/city2d-rebuild-link-ground.js';
import {routeMetres} from '../../../../site/city2d-map-contract.js';

test('walk out of an airport check-in hall, board Silver 1, transfer on foot at the real lift and exit at the original terminal',async()=>{
  const fixture=await linksFixture(),{view,pin,original}=fixture;
  const scope='4'.repeat(64),subject={epochId:'offline-links',epochAt:1,generation:1,cid:'visitor'};
  let ms=130000,record=null,admissions=0;
  const clock=()=>({motionMs:ms,worldMs:ms*50,protocol:'world63-dual-phase-v1',paused:false,rate:50,revision:1});
  const initial=await view.locate('metro-240781815',pin),district=await view.district(initial.district,pin);
  assert.ok(initial.spec.cityHall);
  const position=createPoseHost({view,pin,initial,clock,original,maxSpeed:24*1.4});
  const person=()=>position.read(scope),feet=()=>person().point;
  const groundAt=linkGround(fixture),ground=await groundAt(feet());
  const silver=await silverGroup(original,groundAt);
  const from=silver.stations.find(s=>s.name==='大学路'),to=silver.stations.find(s=>s.name==='银杏路');
  const service=busOptions(silver,from.siteId).find(s=>s.to===to.name).service;
  const gates=new Map();
  for(const line of district.metro.lines)for(const station of line.stations)
    for(const entry of [station,...station.exits??[]])gates.set(entry.id,{station,line,entry,exitId:entry.id});
  const area={metro:{lines:district.metro.lines,gates}};
  const world={area:()=>area,gate:id=>gates.get(id),ground:()=>ground,at:()=>{}};
  const session={pin,street:feet,scene:()=>person().scene,locked:()=>!!record?.trip,guide:()=>null,world};
  const tickTo=time=>{assert.ok(Number.isSafeInteger(time)&&time>=ms);ms=time};
  async function follow(path){
    let actual;
    const context={point:feet,walking:()=>false,follow:data=>{actual=data.points}};
    assert.equal(await followApproach({context,session},path),true);
    assert.deepEqual(actual[0],feet());
    const before=ms;
    for(let k=1;k<actual.length;k++){
      const [x,y]=actual[k-1],target=actual[k],dx=target[0]-x,dy=target[1]-y,distance=Math.hypot(dx,dy);
      assert.ok(ground.clear([x,y],target));
      // A real frame can stop on any one of these intermediate feet,
      // including the 4-unit edge of a retained painted crossing.
      const frames=Math.ceil(distance/2);
      for(let i=1;i<frames;i++)assert.ok(ground.clear([x+dx*i/frames,y+dy*i/frames]),
        'cannot stop on walking segment '+k+' at '+i+'/'+frames);
      const count=Math.max(1,Math.ceil(distance/96));
      for(let n=1;n<=count;n++){
        const next=n===count?target:[x+dx*n/count,y+dy*n/count];
        ms+=Math.ceil(1000*distance/(24*1.4*count));
        const step=await position.move(scope,{pin,seq:person().seq,action:'move',points:[next]});
        assert.ok(step.ok,step.reason);
      }
    }
    assert.ok((ms-before)*1.4/1000>=routeMetres(actual)-1e-7);
    assert.deepEqual(feet(),actual.at(-1));
  }
  const link=async(id,fields={})=>{
    const q=await linkStep({...fixture,scope,subject,record,nowMs:ms,clock:clock(),ground:person(),tick:31,
      tickets:{quote:()=>({amount:0,free:true,payable:true,currency:'联邦币'}),
        authorize:o=>{assert.equal(o.operatorData.originalTrial,true);admissions++;return {ok:true,amount:0,free:true,receipt:{...o,id:'offline/test',amount:0}}}},
      body:id?{id,seq:record?.seq??0,...fields}:null});
    if(q.changed)record=JSON.parse(JSON.stringify(q.state));
    return q;
  };
  const request={siteId:from.siteId,service,to:to.name};
  const inspect=(await link('inspect',{siteId:from.siteId})).reply.station;
  assert.equal(inspect.canStart,false);
  assert.equal((await link('wait',request)).reason,'not-here');
  const first=await stopApproach(session,inspect,0,{walkOnly:true});
  assert.ok(first?.leg&&first.walkM<800);
  await follow(first);
  assert.deepEqual(feet(),from.street);
  const {run}= (await link('wait',request)).reply.pose;
  tickTo(Math.max(run.openMs,ms));
  const {runId,offer}=(await link()).reply.actions.find(a=>a.id==='board');
  assert.equal((await link('board',{runId,offer})).ok,true);
  assert.equal(nearbyInterchange(session,feet()),null);
  tickTo(run.alightMs-1);
  assert.equal((await link('alight')).ok,false);
  tickTo(run.alightMs);
  const alight=await link('alight');
  tickTo(alight.reply.pose.stageEndsMs);
  assert.equal((await link('exit')).reply.pose.stage,'outside');
  const out=await link('ack');
  assert.deepEqual(out.land,to.street);
  assert.deepEqual(feet(),from.street);
  const handoff=await position.handoff(scope,person().seq,out.land);
  assert.equal(handoff.ok,true);
  assert.equal(admissions,1);
  assert.deepEqual(feet(),to.street);
  const transfer=nearbyInterchange(session,feet());
  assert.ok(transfer&&transfer.walkM>250&&transfer.distanceM<800&&transfer.distanceM>transfer.walkM);
  const gate=gates.get(transfer.leg.id),{line,station,entry}=gate;
  assert.equal(entry.id,'xlt-240781815-hall');
  assert.deepEqual(entry.point,initial.point);
  const metro=createMetroHost({pin,lines:[line],clock});
  const ride=(id,fields={})=>metro.act(scope,{id,seq:metro.read(scope).seq,...fields},feet());
  const access={lineId:line.id,stationId:station.id,exitId:entry.id};
  assert.equal(ride('enter',access).reason,'invalid-entrance');
  const back=linkApproachGround(ground,[feet()]).walk(entry.point,feet(),{limit:6000});
  assert.ok(back.distanceM+transfer.distanceM-transfer.walkM<=800);
  await follow(transfer);
  const entered=ride('enter',access);
  assert.ok(entered.ok,entered.reason);
  assert.ok(entered.pose.proof.readyMs>ms);
  tickTo(entered.pose.proof.readyMs);
  const wait=ride('wait');
  assert.ok(wait.ok,wait.reason);
  tickTo(Math.max(ms,wait.pose.openMs));
  const boarded=ride('board');
  assert.ok(boarded.ok,boarded.reason);
  tickTo(boarded.pose.trip.arriveMs+400);
  assert.equal(ride('alight').ok,true);
  const exit=ride('exit');
  tickTo(exit.pose.proof.readyMs);
  const receipt=metro.read(scope).pose;
  assert.equal(receipt.stage,'outside');
  assert.equal(ride('ack').reason,'ground-unconfirmed');
  const terminal=district.metro.terminals.find(t=>t.line===line.id);
  assert.deepEqual(receipt.point,terminal.point);
  assert.notDeepEqual(feet(),terminal.point);
  assert.deepEqual(position.land(scope,receipt.point,receipt)?.point,terminal.point);
  assert.equal(ride('ack').settled,true);
});
