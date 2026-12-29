// Motion-only fixtures; these are not survey results and are never admitted
// to a real loader, street, timetable or ticket service.
import test from 'node:test';
import assert from 'node:assert/strict';
import {busOptions,busLeg,busCall,busVehicle,busDwellMs,busFleet,
  validBusClock,busStationService} from '../../../../site/city2d-rebuild-link-bus.js';
import {dispatchOf} from './dispatch.mjs';
import {catalog,extended} from '../../../../site/city2d-catalog.js';

function loop(fleet='v-port'){
  const half=busFleet(fleet).width/2;
  const stations=['桥头','镇北','诊所','小学'].map((name,i)=>{
    const x=1200+Math.cos(i*Math.PI/2)*450,y=940+Math.sin(i*Math.PI/2)*450;
    return {name,siteId:'rural:route:'+i,street:[x,y+half+12],axisPoint:[x,y],door:[x,y+half],heading:0};
  });
  let period=0;
  const calls=stations.map((s,from)=>{
    const to=(from+1)%stations.length,p=stations[to].axisPoint;
    const offset=period,travel=16432.25+from*127,length=Math.hypot(p[0]-s.axisPoint[0],p[1]-s.axisPoint[1]);
    period+=busDwellMs+travel;
    return {service:'rural-leg-'+from,name:'东乡接驳线',offset,from,to,travel,length,
      rows:[[0,...s.axisPoint,0,0],[travel,...p,0,length]]};
  });
  return {key:'route',city:2,vehicleId:'a',period,calls,stations,fleet,dispatchTag:'daabbeded01234567',
    vehicles:['a','b','c']};
}

test('operator vans inherit published dimensions and nominal seats',()=>{
  for(const id of ['v-city','v-port','v-taxibus','v-access']){
    const {model}=catalog[id],expected=extended.find(q=>q[4]===id);
    const f=busFleet(id);
    assert.deepEqual([f.length,f.width,f.height,f.capacity],[model[0]*2,model[1]*2,model[3],expected[5]]);
  }
  assert.equal(busFleet('v-mystery'),undefined);
});

test('real vehicle slots recur on one clock without multiplying destination choices',()=>{
  for(const fleet of ['v-port','v-taxibus','v-access']){
    const g=loop(fleet),h=g.period/g.vehicles.length;
    assert.ok(validBusClock(g));
    assert.deepEqual(busStationService(g,0),{source:'rural',originalTrial:false,fleet,headwayMs:Math.ceil(h),
      service:g.calls[0].service,routeName:g.calls[0].name});
    const seen=new Set();
    for(const [i,station] of g.stations.entries()){
      const options=busOptions(g,station.siteId);
      assert.equal(options.length,3);
      assert.equal(options[0].capacity,busFleet(fleet).capacity);
      for(const option of options){
        const leg=busLeg(g,option);
        let t=0;
        for(let n=0;n<18;n++){
          const run=busCall(leg,t),expected=g.vehicles[n%3];
          assert.equal(run.cycle,Math.floor(n/3));
          assert.equal(run.vehicleId,expected);
          assert.equal(run.slot,n%3);
          assert.ok(Math.abs(run.phase-(g.calls[i].offset+h*n))<1e-6);
          assert.ok(run.runId.endsWith('/'+g.dispatchTag));
          assert.deepEqual(busCall(leg,run.boardUntilMs),run);
          const here=busVehicle(leg,run,run.openMs),there=busVehicle(leg,run,run.alightMs);
          assert.ok(here.canBoard&&there.canAlight);
          assert.equal(here.vehicleId,expected);assert.equal(there.vehicleId,expected);
          assert.equal(here.fleet,g.fleet);
          if(option.stops===1){assert.equal(seen.has(run.runId),false);seen.add(run.runId)}
          t=run.boardUntilMs+1;
        }
      }
    }
  }
});

test('dispatch metadata is mandatory for a second vehicle and for a changed body',()=>{
  const g=loop();
  for(const patch of [{dispatchTag:undefined},{dispatchTag:'invalid'},{fleet:'v-fake'},
    {vehicles:[]},{vehicles:['b','a']},{vehicles:['a','b','a']},{period:20000},
    {period:NaN},{vehicles:['a','']},{retiming:{tag:'r1111111111111111',formerMs:10,periodMs:g.period}}]){
    const bad={...g,...patch};
    assert.equal(validBusClock(bad),false);
    assert.deepEqual(busOptions(bad,g.stations[0].siteId),[]);
  }
  g.stations[3].name=g.stations[1].name;
  const options=busOptions(g,g.stations[0].siteId);
  assert.deepEqual(options.map(o=>o.to),[g.stations[1].name,g.stations[2].name]);
  assert.equal(busLeg(g,options[0]).destination.siteId,g.stations[1].siteId);
});

test('a complete feeder working is billed once for every slot, service and overlapping ticket',()=>{
  const group=loop(),all=new Set(),tickets=new Set();
  const runMetres=Math.round(group.calls.reduce((n,q)=>n+q.length,0)/24);
  for(let cycle=1;cycle<=3;cycle++)for(const [slot,id] of group.vehicles.entries()){
    const version='bus/'+id+'/'+cycle+'/'+group.dispatchTag;
    for(const s of group.stations)for(const choice of busOptions(group,s.siteId)){
      const leg=busLeg(group,choice);
      const now=Math.ceil((cycle+slot/group.vehicles.length)*group.period+leg.offset);
      const run=busCall(leg,now);
      const dispatch=dispatchOf(leg,run);
      assert.equal(run.vehicleId,id);
      assert.deepEqual(dispatch,{dispatchId:version,dispatchService:group.key,runMetres,capacity:16});
      tickets.add(run.runId);all.add(dispatch.dispatchId);
    }
  }
  assert.equal(all.size,9);
  assert.equal(tickets.size,36);
  const l=busLeg(group,busOptions(group,group.stations[0].siteId)[0]),a=busCall(l,100_000);
  const revised={...l,dispatchTag:'daabbeded01234568'};
  assert.notEqual(dispatchOf(l,a).dispatchId,dispatchOf(revised,busCall(revised,100_000)).dispatchId);
});
