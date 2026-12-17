import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createOfficialFarmArrivalCheck} from './world63-farm-arrival.mjs';
import {outdoorFarmTrial} from '../../site/city2d-farm-sites.js';

const uid='formal-player-uid',site=outdoorFarmTrial.id;
const authority={ok:true,uid,world:{version:12},clock:{worldMs:400,revision:3,paused:false}};
const expected={uid,site,worldVersion:12,clockRevision:3,transitionId:'server-event-1',transitionRevision:2,validUntilWorldMs:500};
const make=()=>({...expected,source:'authoritative-map-transition',mode:'national-63',enteredAtWorldMs:350,
 latest:{uid,site,transitionId:expected.transitionId,revision:expected.transitionRevision}});

test('nothing in an HTTP action, including a coordinate or purported receipt, can substitute for the server reader',async()=>{
 const request={site,uid,x:outdoorFarmTrial.x,y:outdoorFarmTrial.y,worldMs:400,room:'street',proof:make(),verified:true};
 assert.deepEqual(await createOfficialFarmArrivalCheck()({},authority,request),
  {ok:false,reason:'verified-arrival-reader-unavailable'});
 const missing=createOfficialFarmArrivalCheck(async()=>null);
 assert.deepEqual(await missing({},authority,request),{ok:false,reason:'verified-arrival-missing'});
 const throws=createOfficialFarmArrivalCheck(async()=>{throw Error('provider down')});
 assert.deepEqual(await throws({},authority,request),{ok:false,reason:'verified-arrival-reader-unavailable'})
});

test('verified latest server movement yields only an immutable advisory, never write authorization',async()=>{
 let queried;
 const check=createOfficialFarmArrivalCheck(async(env,query)=>{queried=query;return make()});
 const value=await check({},authority,{site,uid:'wrong-actor',x:0,y:0,transitionId:'client-event'});
 assert.deepEqual(queried,{uid,site,worldVersion:12,clockRevision:3});
 assert.deepEqual(value,{ok:true,scope:'arrival-only',mutationAllowed:false,expected});
 assert.ok(Object.isFrozen(value)&&Object.isFrozen(value.expected))
});

test('clock pause and missing, invalid, stale, old-map or replaced witnesses all fail closed',async()=>{
 let hits=0;
 const before=createOfficialFarmArrivalCheck(async()=>{hits++;return make()});
 assert.equal((await before({},authority,{site:'street'})).reason,'unsupported-plot');
 assert.equal((await before({},null,{site})).reason,'world-authority-unavailable');
 assert.equal((await before({}, {...authority,clock:{...authority.clock,paused:true}},{site})).reason,'world-paused');
 assert.equal(hits,0);
 for(const [patch,why] of [
  [{source:'client-presence'},'verified-arrival-invalid'],
  [{source:'official-four-stop-ticket'},'verified-arrival-invalid'],
  [{mode:'ginkgo-legacy'},'verified-arrival-invalid'],
  [{uid:'other'},'verified-arrival-invalid'],
  [{site:'other-plot'},'verified-arrival-invalid'],
  [{transitionId:''},'verified-arrival-invalid'],
  [{worldVersion:11},'verified-arrival-stale'],
  [{clockRevision:2},'verified-arrival-stale'],
  [{enteredAtWorldMs:401},'verified-arrival-stale'],
  [{validUntilWorldMs:400},'verified-arrival-stale'],
  [{latest:null},'actor-no-longer-at-plot'],
  [{latest:{...make().latest,site:'outside'}},'actor-no-longer-at-plot'],
  [{latest:{...make().latest,transitionId:'new-transition',revision:3}},'actor-no-longer-at-plot']
 ]){
  const check=createOfficialFarmArrivalCheck(async()=>({...make(),...patch}));
  assert.deepEqual(await check({},authority,{site}),{ok:false,reason:why},JSON.stringify(patch))
 }
});
