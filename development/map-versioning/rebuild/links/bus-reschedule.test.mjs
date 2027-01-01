import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {linkStep} from './host.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {rerouteRegionalGroup} from './bus-corridor.mjs';
import {busReview,sealBusRows} from './bus-seal.mjs';
import {busRoot,busDirectory} from './bus-reader.mjs';
import {checkedBusGroup,encodeBusGroup} from './bus-review.mjs';
import {measureBusRevision,revisedBusRow,cityBusEvidence} from './bus-reschedule.mjs';
import {busCall,busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';

const fixture=await linksFixture(),{pin,view}=fixture,groundAt=linkGround(fixture);
const id='0130',spec=releasedRegionalGroups()[129],key=spec.key;
assert.equal(key,'city-physical-bus:4:9991:13176:9987:13176');
const r=await rerouteRegionalGroup(spec,{...fixture,groundAt},{measureRetime:true});
assert.equal(r.unavailable,'clearance');
const {changes,previous,group}=r.candidate;
const {ref,data}=encodeBusGroup(group);
const source='national-test',services=spec.runs.map(s=>s.key);
const row={id,key,review:busReview,status:'clearance',legs:services.length,source,before:'previous-survey',
  detail:r.detail,proposal:{...ref,changes,previous,oldPeriod:previous.at(-1)[4],period:group.period}};
const {assessment}=measureBusRevision(spec,row,data);
const {result,bytes}=revisedBusRow(spec,row,data,assessment.basis);
const revised=checkedBusGroup(bytes,result),files=new Map([[busRoot+result.name,bytes]]);
const write=(key,data)=>files.set(key,data);
const read=async key=>Uint8Array.from(files.get(key)).buffer;
const seal=(q=result)=>sealBusRows({pin,source,rows:[{id,key,services,result:q}],read:k=>files.get(k),write});
const {anchor,manifest}=seal();
const target=assessment.changes.find(q=>q.delayMs>0);
const site=revised.stations.find(s=>s.name===target.from);
const request={siteId:site.siteId,service:target.service,to:target.to};
const leg=busLeg(revised,request);

test('a proposal cannot overwrite a verified group or lose a call from the old timetable',()=>{
  assert.ok(target.delayMs>9000);
  assert.equal(assessment.periodMs,group.period);
  assert.ok(assessment.periodMs>assessment.formerMs);
  assert.deepEqual(revised.stations,JSON.parse(JSON.stringify(group.stations)));
  assert.equal(revised.vehicleId,group.vehicleId);
  assert.throws(()=>revisedBusRow(spec,row,data),/unapproved/);
  assert.throws(()=>revisedBusRow(spec,row,data,'0'.repeat(64)),/unapproved/);
  assert.throws(()=>revisedBusRow(spec,{...row,status:'verified'},data,true),/unreviewed/);
  for(const tamper of [
    q=>q.previous[1][1]='北站',q=>q.previous[0][4]++,q=>q.changes[0].measuredMs+=1000,
    q=>q.changes[0].newM++,q=>q.changes.push(q.changes[0]),q=>q.changes=[],q=>q.period--
  ]){
    const copy=structuredClone(row);tamper(copy.proposal);
    assert.throws(()=>revisedBusRow(spec,copy,data,true),/bus schedule/);
  }
  assert.throws(()=>seal({...result,adjustment:null}),/adjustment/);
  assert.throws(()=>seal({...result,adjustment:{...result.adjustment,periodMs:123}}),/adjustment/);
  assert.deepEqual(busOptions({...revised,retiming:{...revised.retiming,tag:'x'}},site.siteId),[]);
});

test('the revised clock is sealed per city and every scheduled run has a distinct ticket key',async()=>{
  const city=cityBusEvidence(manifest)[group.city];
  assert.equal(city.groups,1);assert.equal(city.revised,1);
  assert.equal(city.files.length,2);
  assert.equal(city.bytes,city.files.reduce((sum,r)=>sum+files.get(r.key).length,0));
  assert.equal(city.digest,createHash('sha256').update(JSON.stringify(city.files)).digest('hex'));
  assert.equal(manifest.stats.rescheduled,1);
  assert.deepEqual(await busDirectory({view,pin,read,busTablePin:anchor}).group(site.siteId),revised);
  const untagged={...leg};delete untagged.retiming;
  const a=busCall(leg,37_043_001),b=busCall(untagged,37_043_001);
  assert.equal(a.dockMs,b.dockMs);
  assert.equal(a.runId,b.runId+'/'+assessment.tag);
  assert.match(a.runId,/^[a-zA-Z0-9._:/-]{1,160}$/);
  assert.ok(!Object.hasOwn(group,'retiming'));
});

test('missed old-clock doors do not charge; the new paid ride survives reconnect and exits at the same curb',async()=>{
  let record=null;
  const point=site.street,tickets=[];
  const run=async(nowMs,id,fields={},prior=record)=>{
    const body=id?{seq:prior?.seq??0,id,...fields}:null;
    const clock={motionMs:nowMs,worldMs:50*nowMs,rate:50,paused:false,revision:1,protocol:'world63-dual-phase-v1'};
    const out=await linkStep({...fixture,nowMs,body,record:prior,clock,tick:19,read,busTablePin:anchor,
      subject:{cid:'test-link',epochId:'offline',epochAt:0,generation:1},scope:'a'.repeat(64),
      ground:{scene:'street',seq:8,motionMs:1_000,district:view.districtAt(...point),pin,point},
      tickets:{quote:()=>({amount:5,free:false,payable:true,currency:'联邦币'}),authorize:req=>{
        tickets.push(req);return {ok:true,free:false,amount:5,receipt:{...req,id:'offline/test',amount:5}};
      }}});
    if(out.changed)record=structuredClone(out.state);
    return out;
  };
  const entered=Math.floor(leg.offset+assessment.formerMs);
  const plan=(await run(entered,'plan',request)).reply.plan;
  assert.equal(plan.retiming.periodMs,group.period);
  const waiting=await run(entered,'wait',request);
  const car=waiting.reply.pose.run;
  assert.ok(car.openMs>entered+9000);
  assert.equal(record.trip.timetableTag,revised.retiming.tag);
  const old=structuredClone(record);delete old.trip.timetableTag;
  assert.equal((await run(entered,null,{},old)).reason,'recovery');
  assert.equal((await run(entered+500,'board',{runId:car.runId})).reason,'closed');
  const {offer,runId}=(await run(car.openMs)).reply.actions[0];
  assert.equal(runId,car.runId);
  assert.equal((await run(car.openMs,'board',{offer,runId:runId.split('/r')[0]})).reason,'wrong-run');
  assert.equal(tickets.length,0);
  assert.equal((await run(car.openMs,'board',{offer,runId})).ok,true);
  const onboard=await run(Math.floor((car.departMs+car.arriveMs)/2));
  assert.equal(onboard.reply.pose.stage,'ride');
  assert.equal(onboard.reply.receipt.runId,runId);
  const off=await run(car.alightMs,'alight');
  assert.equal(off.ok,true);
  const exit=await run(car.clearMs+1,'exit');
  assert.equal(exit.ok,true);
  const final=await run(exit.reply.pose.stageEndsMs,'ack');
  assert.deepEqual(final.land,leg.destination.street);
  assert.equal(record.trip,null);
  assert.equal(tickets.length,1);
  assert.equal(tickets[0].runId,runId);
});
