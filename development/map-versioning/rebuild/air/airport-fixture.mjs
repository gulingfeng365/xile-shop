// A synthetic actor and a read-only candidate airport, for offline tests.
import assert from 'node:assert/strict';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {clone,fakeClock,practiceContext,testMap} from './fixture.mjs';
import {airStep} from './host.mjs';

let shared;
async function source(){
  const view=await testMap(),original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  return {view,original};
}
export async function passengerContext(site=airports[0],now=10000){
  const {view,original}=await (shared??=source());
  return {...practiceContext(view,site),original,nowMs:now,clock:fakeClock(now)};
}

export async function visit(site=airports[0],options={}){
  const context={...await passengerContext(site),...options};
  let reply=null;
  function setTime(nowMs,paused=false){
    assert.ok(Number.isSafeInteger(nowMs)&&nowMs>=0);
    context.nowMs=nowMs;context.clock=fakeClock(nowMs,paused);
  }
  function elapse(ms){setTime(context.nowMs+ms)}
  async function step(id=null,expected=true,fields={}){
    const body=id===null?null:typeof id==='object'?id:{id,seq:context.record?.seq??0,...fields};
    const prior=context.record,before=clone(prior);
    const result=await airStep({...context,body});
    assert.equal(result.ok,expected,(body?.id??'read')+' '+result.reason+' / '+(reply?.pose?.phase??''));
    assert.deepEqual(prior,before);
    if(body&&result.ok)context.record=clone(result.state);
    else assert.deepEqual(result.state,prior);
    reply=clone(result.reply);
    if(reply.pose)assert.deepEqual(reply.pose,clone(projectAirport(reply.itinerary,context.nowMs)));
    return result;
  }
  function offered(id,match=()=>true){
    return reply.actions.find(a=>a.id===id&&!a.disabled&&match(a.fields));
  }
  async function choose(id,match){
    const action=offered(id,match);
    assert.ok(action,id+' not offered at '+JSON.stringify(reply.actions.map(a=>a.id)));
    return step(action.id,true,action.fields);
  }
  async function ready(){
    if(reply.pose?.remainingMs){elapse(reply.pose.remainingMs);await step()}
    return reply;
  }
  async function enter(){
    await step();await choose('enter-airport');await ready();
    assert.equal(reply.pose.stage,'desk');
  }
  return {context,get reply(){return reply},setTime,elapse,step,offered,choose,ready,enter};
}
