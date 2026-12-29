// On an integrated checkout supply CORRIDOR_OD and CITY_NATIONAL=1.
// CORRIDOR_LINK_ROOT can select another local tree of the same signed map.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {pilot} from './pilot.mjs';
import {dispatch} from './schedule.mjs';
import {reserveOwners,intersectionPlan,conflictingTime} from './conflicts.mjs';
import {validRuralGroup,ruralDirectory} from './reader.mjs';

const od=process.env.CORRIDOR_OD;
const root=process.env.CORRIDOR_LINK_ROOT??resolve(import.meta.dirname,'../../../../..');
const local=name=>import(pathToFileURL(join(root,name)).href);
const links=name=>local('development/map-versioning/rebuild/links/'+name+'.mjs');
const bus=()=>local('site/city2d-rebuild-link-bus.js');
let sample;
const open=()=>sample??=pilot(od);

test('time separation accounts for later laps, unrelated periods and the last simultaneous millisecond',()=>{
  const a={interval:120_000,t0:175_000,t1:181_000},b={interval:180_000,t0:0,t1:8_000};
  assert(conflictingTime(a,b));
  assert(conflictingTime(a,b,13_500));assert(!conflictingTime(a,b,13_501));
  assert(conflictingTime({...a,interval:a.interval+1},b,13_501));
});

test('two villages share one existing-model vehicle with complete round trips and no owner conflicts',
  {skip:!od},async()=>{
    const {group,draft,plan,receipt,files}=await open();
    const {ruralTablePin}=receipt,pin=ruralTablePin.pin;
    const reader=ruralDirectory({read:k=>files.get(k),ruralTablePin,pin,view:{pin}});
    assert.equal(await reader.replacement('unlisted'),null);
    assert.deepEqual(await reader.lines(),plan.rows.map(q=>q.line).sort());
    let allocation=0;
    assert.equal(plan.rows.length,2);assert.equal(group.stations.length,4);assert.equal(group.calls.length,6);
    assert.equal(group.vehicles.length,1);assert.equal(group.period,840_000);
    const shared=intersectionPlan(reserveOwners());
    assert.deepEqual(shared.find(group,[0]),{phaseMs:0});shared.commit(group);
    const other={...draft,key:'other'};
    assert.equal(shared.find(other,[group.phaseMs]).reason,'shared-road-time');
    const gap=shared.find(other);
    assert(gap.phaseMs>group.phaseMs);
    const {busOptions,busLeg,busCall,busVehicle}=await bus();
    for(const pair of plan.rows){
      assert(await reader.has(pair.line));
      const row=await reader.replacement(pair.line);
      assert.equal(row.cost.vehicles,group.vehicles.length);
      allocation+=row.cost.allocationShare;
      for(const i of [0,1]){
        const [a,b]=[i,1-i].map(n=>group.stations.find(q=>q.anchorId===pair.stops[n].anchorId));
        const choice=busOptions(group,a.siteId).find(o=>o.to===b.name&&o.stops===1);
        const leg=busLeg(group,choice),run=busCall(leg,2310971);
        assert.deepEqual(leg.destination.street,b.street);
        assert(busVehicle(leg,run,run.openMs).canBoard);
        assert(busVehicle(leg,run,run.alightMs).canAlight);
        const deadline=run.boardUntilMs+1,next=busCall(leg,deadline),estimate=row.legs[i];
        assert.equal(next.openMs-deadline,estimate.worstWaitMs);
        assert.equal(next.alightMs-deadline+row.stops[1-i].doorMs+estimate.accessMs,estimate.worstMs);
        assert.equal(estimate.lengthM,leg.sections[0].length/24);
      }
    }
    assert(Math.abs(allocation-1)<1e-8);
    const extra=await dispatch({...draft,vehicles:[draft.vehicleId,'offline-second']},9000);
    assert(validRuralGroup(extra));
    const leg=busLeg(extra,busOptions(extra,extra.stations[0].siteId)[0]);
    const r=busCall(leg,2000000),s=busCall(leg,r.departMs);
    assert.notEqual(r.vehicleId,s.vehicleId);
    assert.equal(s.dockMs-r.dockMs,extra.period/2);assert.notEqual(r.runId,s.runId);
    assert.notEqual(extra.dispatchTag,group.dispatchTag);
  });

test('authenticated rural visit rejects the old lift as a boarding mark and returns from an actual ride',
  {skip:!od},async()=>{
    const {group,files,receipt}=await open();
    const {linksFixture}=await links('fixture'),{linkStep}=await links('host');
    const {busOptions,busLeg,busVehicle}=await bus();
    const fixture=await linksFixture();
    assert.deepEqual(fixture.pin,receipt.ruralTablePin.pin);
    const option=group.stations.flatMap(s=>busOptions(group,s.siteId)).sort((a,b)=>b.stops-a.stops)[0];
    const {siteId,service,to}=option,leg=busLeg(group,option);
    assert(leg.stops>=3);
    const charged=[];
    const ground={point:leg.origin.street,scene:'street',pin:fixture.pin,seq:5,motionMs:5000,district:group.district};
    const options={...fixture,read:k=>files.get(k),ruralTablePin:receipt.ruralTablePin,ground,
      scope:'1'.repeat(64),subject:{epochId:'rural-test',epochAt:0,cid:'offline',generation:3},
      rights:{vehicle:false},journeyBusy:false,tick:1,
      tickets:{quote:()=>({currency:'联邦币',payable:true,amount:1,free:false}),authorize(q){
        charged.push(q);return {ok:true,free:false,amount:1,receipt:{...q,amount:1,id:'fixture/'+q.runId}};
      }}};
    let record=null;
    async function step(nowMs,id,params={},overrides={}){
      const clock={motionMs:nowMs,worldMs:nowMs*50,paused:false,rate:50,revision:1,protocol:'world63-dual-phase-v1'};
      const body=id?{id,seq:record?.seq??0,...params}:null;
      const result=await linkStep({...options,clock,nowMs,record,body,...overrides});
      if(result.ok&&result.changed)record=JSON.parse(JSON.stringify(result.state));
      return result;
    }
    const req={siteId,service,to};
    assert.equal((await step(6000,'wait',req,{ground:{...ground,point:leg.origin.anchor}})).reason,'not-here');
    const wait=await step(6000,'wait',req);
    assert(wait.ok,wait.reason);
    const {run,readyMs}=wait.reply.pose;
    const at=Math.max(run.openMs,readyMs);
    assert.equal((await step(run.openMs-1,'board',{runId:run.runId})).ok,false);
    const opening=await step(at);assert(opening.ok,opening.reason);
    const offer=opening.reply.actions.find(a=>a.id==='board').offer;
    assert.equal(charged.length,0);
    const boarded=await step(at,'board',{runId:run.runId,offer});
    assert(boarded.ok,boarded.reason);
    const info=charged[0].operatorData;
    assert.equal(info.vehicleId,group.vehicleId);assert.equal(info.fleet,group.fleet);
    assert.equal(info.dispatchTag,group.dispatchTag);assert.equal(info.capacity,8);
    assert.equal(info.source,'rural');assert.equal(info.originalTrial,false);
    const now=Math.floor((run.departMs+run.arriveMs)/2);
    const mid=await step(now);
    assert(mid.ok,mid.reason);
    assert.equal(mid.reply.pose.stage,'ride');
    assert.deepEqual(mid.reply.pose.vehicle.point,busVehicle(leg,run,now).point);
    assert.equal((await step(now,'alight')).ok,false);
    const out=await step(run.alightMs,'alight');
    assert(out.ok,out.reason);
    const done=await step(out.reply.pose.stageEndsMs,'exit');
    assert(done.ok,done.reason);
    const end=await step(done.reply.pose.stageEndsMs,'ack');
    assert(end.ok,end.reason);
    assert.deepEqual(end.land,leg.destination.street);assert.equal(charged.length,1);
  });

test('the duty file is immutable, preserves the former stops and rebalances after a held line',
  {skip:!od},async()=>{
    const {ruralSource}=await import('../rural-roads.mjs');
    const {plans,dispatchAll}=await import('./dispatch.mjs');
    const {estimates}=await import('./economy.mjs');
    const {accessTimes}=await import('./access.mjs');
    const {serviceHistory}=await import('./history.mjs');
    const {plan,env,receipt,files}=await open();
    const source=ruralSource(od),{a,rows}=source;
    const selected=new Map(plan.rows.map(r=>[r.line,r]));
    const subset=rows.filter(q=>selected.has(q.line));
    const prev=await serviceHistory({a,rows:subset});
    const shard=a.district(subset[0].district);
    const access={rows:subset.map((q,i)=>accessTimes(q,prev.rows[i],shard,env.view,env.g))};
    const exclude=new Set(rows.filter(q=>!selected.has(q.line)).map(q=>q.line));
    const survey={pin:a.pin,rows:rows.map(q=>selected.get(q.line)??{line:q.line,district:q.district})};
    const links={pin:a.pin,rows:plan.links.map(e=>({...e,district:subset[0].district}))};
    const run=async()=>dispatchAll(plans(source,survey,links,30,exclude),30);
    const all=await run();
    assert.equal(all.groups.length,1);
    assert.equal(all.retained.size,3524);
    const report=estimates(rows,all,prev,access);
    assert.equal(report.summary.covered,2);
    assert.equal(report.summary.vehicleCount,1);
    assert.equal(report.summary.interlinedGroups,1);
    exclude.add(subset[0].line);
    const one=await run();
    assert.equal(one.groups.length,1);
    assert.equal(one.groups[0].calls.length,2);
    assert.notEqual(one.groups[0].dispatchTag,all.groups[0].dispatchTag);
    assert.equal(one.retained.get(subset[0].line),'explicit-hold');
    const reader=ruralDirectory({pin:a.pin,view:{pin:a.pin},ruralTablePin:receipt.ruralTablePin,read:k=>files.get(k)});
    const lookup=await reader.replacement(subset[0].line);
    assert.throws(()=>{lookup.stops[0].anchor[0]++});
    assert.deepEqual(lookup.stops[0].anchor,subset[0].stops[0].point);
  });
