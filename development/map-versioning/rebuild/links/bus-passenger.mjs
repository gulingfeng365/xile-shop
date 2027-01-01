// Offline exercise of the normal passenger and host interfaces. Synthetic
// tickets are confined to this in-memory fixture and are not persisted.
import assert from 'node:assert/strict';
import {linkStep} from './host.mjs';
import {linkPose} from '../../../../site/city2d-rebuild-link-visit.js';
import {busSource,busFleet,clockTag} from '../../../../site/city2d-rebuild-link-bus.js';

const localScope='f'.repeat(64);
const subject={epochId:'offline-links',epochAt:0,cid:'sample',generation:1};
const stamp=ms=>({motionMs:ms,worldMs:ms*50,revision:1,protocol:'world63-dual-phase-v1',paused:false});
export async function replayBusVisit(group,leg,run,options){
  const ground={scene:'street',pin:options.pin,seq:1,district:options.view.districtAt(...leg.origin.street),point:leg.origin.street,motionMs:0};
  const source=busSource(leg.siteId);
  const trial=group.key==='silver-bus:01'&&leg.service===group.key;
  const mockGrant=Object.freeze({payable:true,amount:trial?0:1,currency:'联邦币',free:trial});
  let state=null,billed=0;
  const tickets={quote:()=>mockGrant,authorize:o=>{
    assert.deepEqual(o.operatorData,{source,originCity:group.city,destinationCity:group.city,
      originalTrial:trial,dispatchTag:clockTag(group)??null,fleet:group.fleet??'v-city',capacity:busFleet(group.fleet).capacity,
      dispatchId:'bus/'+run.vehicleId+'/'+run.cycle+(clockTag(group)?'/'+clockTag(group):''),
      dispatchService:group.key,runMetres:Math.round(group.calls.reduce((n,c)=>n+c.length,0)/24),
      departMs:run.departMs,arriveMs:run.arriveMs,vehicleId:run.vehicleId});
    assert.equal(o.runId,run.runId);
    assert.equal(o.service,leg.service);
    assert.equal(o.from,leg.from);assert.equal(o.to,leg.to);
    assert.equal(o.km,leg.km);assert.equal(o.mode,'bus');
    billed++;return {ok:true,...mockGrant,receipt:{id:'fixture',amount:mockGrant.amount,...o}};
  }};
  async function step(nowMs,id,fields={}){
    const body=id?{id,seq:state?.seq??0,...fields}:null;
    const r=await linkStep({...options,subject,scope:localScope,clock:stamp(nowMs),nowMs,ground,tick:1,
      record:state,body,tickets});
    assert.ok(r.ok,group.key+'/'+leg.service+'/'+id+'/'+r.reason);
    if(r.changed)state=JSON.parse(JSON.stringify(r.state));
    return r;
  }
  const {siteId,service,to}=leg;
  const start=await step(run.dockMs,'wait',{siteId,service,to});
  assert.equal(start.reply.pose.run.runId,run.runId);
  const {actions}= (await step(run.openMs)).reply;
  const {runId,offer,disabled}=actions.find(a=>a.id==='board');
  assert.equal(runId,run.runId);assert.ok(!disabled&&offer);
  await step(run.openMs,'board',{runId,offer});
  assert.equal(state.trip.receipt.amount,mockGrant.amount);
  const t=Math.floor((run.departMs+run.arriveMs)/2);
  const {pose,model}=(await step(t)).reply;
  assert.deepEqual(linkPose(model.leg,model.visit,t),pose);
  assert.equal(pose.stage,'ride');assert.equal(pose.vehicle.vehicleId,run.vehicleId);
  const off=await step(run.alightMs,'alight');
  const at=off.reply.pose.stageEndsMs;
  const exit=await step(at,'exit');
  assert.equal(exit.reply.pose.stage,'outside');
  const done=await step(at,'ack');
  assert.deepEqual(done.land,leg.destination.street);
  assert.equal(state.trip,null);assert.equal(billed,1);
}
