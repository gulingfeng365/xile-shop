import test from 'node:test';
import assert from 'node:assert/strict';
import {pixelsPerKm} from '../../../../site/city2d-grid.js';
import {lakeSurfaces} from '../../../../site/city2d-rebuild-links.js';
import {busObstruction} from './bus.mjs';
import {preserveBusWindow,rerouteRegionalGroup} from './bus-corridor.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {linkGround} from './net.mjs';
import {linksFixture} from './fixture.mjs';
import {encodeBusGroup,checkedBusGroup} from './bus-review.mjs';

const ground=(blocks,bridgeDeck=()=>false)=>[{clear:()=>true,lookup:()=>({blocks}),bridgeDeck}];
const base={envelope:[4000,8000,1800,1000],lots:[],stations:[]};
const section=(y,x=4200)=>[[0,x,y,0],[8800,x+1200,y,0]];
const hit=(y,extra)=>busObstruction(section(y),ground([{...base,...extra}]))?.type;

test('the wide corner shoulder is usable only where no bay, ramp or well was allocated',()=>{
  assert.equal(hit(8036),undefined);
  assert.equal(hit(8060),undefined);
  assert.equal(hit(8080),'retired-lane');
  assert.equal(hit(8060,{lots:[{rect:[4500,8310,600,420],bays:[[4670,8072,120,60]]}]}),'new-structure');
  assert.equal(hit(8060,{aprons:[[4570,8072,120,55]]}),'new-structure');
  assert.equal(hit(8060,{stations:[{rect:[4550,8075,85,50]}]}),'new-structure');
  assert.equal(hit(8036,{stations:[{rect:[4550,8075,85,50]}]}),undefined);
  const [x,y]=lakeSurfaces[0].map(q=>q*pixelsPerKm);
  assert.equal(busObstruction(section(y,x),ground([])).type,'water');
  assert.equal(busObstruction(section(y,x),ground([],()=>true)),null);
});

test('unchanged calls can only be preserved by slowing the measured motion down',()=>{
  const leg={travel:20000,poses:[{travel:0,x:0},{travel:11000,x:900},{travel:20000,x:1200}]};
  for(const n of [0,NaN,Infinity,-100,19999.99])assert.equal(preserveBusWindow(leg,n),null);
  const copy=preserveBusWindow(leg,30000);
  assert.deepEqual(copy.poses,[{travel:0,x:0},{travel:16500,x:900},{travel:30000,x:1200}]);
  assert.equal(leg.poses[1].travel,11000);
  assert.equal(copy.travel,30000);
});

test('a reserved-road detour preserves every call of the original coupled vehicle when feasible',async()=>{
  const fixture=await linksFixture(),groundAt=linkGround(fixture),spec=releasedRegionalGroups()[130];
  assert.equal(spec.key,'city-physical-bus:4:10003:13176:9999:13176');
  const {group,changes,candidate}=await rerouteRegionalGroup(spec,{...fixture,groundAt});
  assert.equal(candidate,undefined);
  assert.ok(changes.length>0);
  assert.equal(group.vehicleId,spec.key+':vehicle');
  for(const c of changes){
    const call=group.calls.find(q=>q.service===c.service&&group.stations[q.from].name===c.from);
    assert.equal(call.travel,c.oldMs);
    assert.equal(call.length/24,c.newM);
    assert.ok(c.measuredMs<=c.oldMs);
  }
  const {ref,data}=encodeBusGroup(group),row={...ref,key:spec.key,legs:spec.runs.length};
  assert.deepEqual(checkedBusGroup(data,row),JSON.parse(JSON.stringify(group)));
  assert.throws(()=>checkedBusGroup(data,{...row,key:'other'}),/registration/);
  assert.throws(()=>checkedBusGroup(data,{...row,digest:'0'.repeat(64)}),/input bytes/);
});

test('a longer verified bypass stays a proposal with the matching bends and the previous call sequence',async()=>{
  const fixture=await linksFixture(),groundAt=linkGround(fixture),spec=releasedRegionalGroups()[173];
  const r=await rerouteRegionalGroup(spec,{...fixture,groundAt},{measureRetime:true});
  assert.equal(r.group,undefined);
  assert.equal(r.unavailable,'clearance');
  assert.equal(r.detail[1],'retime');
  const {group,changes,previous}=r.candidate;
  assert.ok(group.period>previous.at(-1)[4]);
  assert.equal(group.calls.length,previous.length);
  for(const [i,c] of group.calls.entries()){
    const [service,from,to,offset,arrive]=previous[i];
    assert.deepEqual([c.service,group.stations[c.from].name,group.stations[c.to].name],[service,from,to]);
    const d=changes.find(q=>q.service===service&&q.from===from);
    if(d){
      assert.equal(d.newM,c.length/24);
      assert.equal(c.travel,Math.max(d.oldMs,d.measuredMs));
    }
    assert.ok(c.offset>=offset-1e-5);
    assert.ok(c.offset+c.travel+9000>=arrive-1e-5);
  }
});

test('a full court detour is checked by the owner and can only replace a failed clearance',async()=>{
  const {createHash}=await import('node:crypto');
  const {busReview}=await import('./bus-seal.mjs');
  const {checkedRelief,unresolvedBus}=await import('./bus-review.mjs');
  const {measureBusRevision}=await import('./bus-reschedule.mjs');
  const fixture=await linksFixture(),groundAt=linkGround(fixture),spec=releasedRegionalGroups()[96];
  const options={...fixture,groundAt};
  const original=await rerouteRegionalGroup(spec,options,{measureRetime:true});
  assert.equal(original.unavailable,'clearance');
  assert.equal(original.candidate,undefined);
  const base={id:'0097',key:spec.key,legs:(spec.runs??[spec]).length,before:'origin',source:'source',
    review:busReview,status:'clearance',detail:original.detail};
  assert.ok(unresolvedBus(base));
  const retried=await rerouteRegionalGroup(spec,options,{measureRetime:true,extended:true});
  assert.equal(retried.group,undefined);
  assert.equal(retried.detail[1],'retime');
  const {group,changes,previous}=retried.candidate;
  const {ref,data}=encodeBusGroup(group);
  const retryOf=createHash('sha256').update(JSON.stringify(base)).digest('hex');
  const row={...base,retryOf,detail:retried.detail,proposal:{...ref,changes,previous,
    oldPeriod:previous.at(-1)[4],period:group.period}};
  assert.equal(checkedRelief(base,row),row);
  assert.equal(measureBusRevision(spec,row,data).group.period,group.period);
  for(const patch of [{status:'owner'},{status:'verified'},{proposal:{}},{retryOf},{digest:'registered'}]){
    assert.equal(unresolvedBus({...base,...patch}),false);
    assert.throws(()=>checkedRelief({...base,...patch},row),/ineligible/);
  }
  for(const patch of [{key:'other'},{id:'0009'},{before:'different'},{retryOf:'bad'},{status:'error'}])
    assert.throws(()=>checkedRelief(base,{...row,...patch}),/ineligible/);
});
