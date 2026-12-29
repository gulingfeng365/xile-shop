// One priority only: do not change a single public stop, period, service
// or physical trajectory. Under the anonymous 1.5x settlement stress, change
// the fewest already scheduled duties that demonstrably need a wider bus.
// Never borrow a plate or create a procurement, transfer, fare or account.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {load} from '../../artifact.mjs';
import {retainedWorld,hydrography} from '../../settlement-audit.mjs';
import {approved,checked} from '../evidence.mjs';
import {districtAt} from '../rural-roads.mjs';
import {ruralModel,ruralBerth} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {reviewedData,seal} from './build.mjs';
import {ruralDirectory,ruralSiteId,verifyRuralStop,validRuralGroup,dispatchTag} from './reader.mjs';
import {estimates} from './economy.mjs';
import {obstruction,roadEnvironment} from './ground.mjs';
import {reserveOwners,pathLimits,intersectionPlan} from './conflicts.mjs';
import {domains} from './verify.mjs';
import {activeStudy,phaseBook,phaseDigest,sum} from './weekly.mjs';
import {weeklyProfiles} from './work-walk.mjs';
import {allDutyBounds,boardingPlans} from './work-headways.mjs';
import {passengerAPI} from './work-network.mjs';

const larger='v-port',small='v-taxibus',rate=1.5,mode='settlement';
export async function widerVehicle(group){
  assert(group.fleet===small&&validRuralGroup(group));
  const {dispatchTag:before,...raw}=group;
  assert.equal(before,await dispatchTag(group),'unverified original schedule');
  const vehicles=group.vehicles.map((_,i)=>'rural-'+group.key+'-'+larger+'-'+(i+1));
  const stations=group.stations.map(q=>{
    const berth=ruralBerth(larger,q.dir,q.street);
    assert(berth);
    for(const k of ['prev','next','axisPoint','approach','street'])assert.deepEqual(q[k],berth[k]);
    return {...q,...berth};
  });
  const next={...raw,stations,fleet:larger,vehicleId:vehicles[0],vehicles};
  const tag=await dispatchTag(next);
  assert(tag!==before&&validRuralGroup(next));
  return {...next,dispatchTag:tag};
}

// Rebuild each quoted passenger leg with the new actual vehicle door.
// The last admissible request may differ by a few milliseconds. This can
// matter even with the same centreline, dwell and precise departure time.
export function updatedPlans(api,group,plans,info){
  const parts=new Map();
  for(const c of group.calls){
    const section=info.get(c.service);
    assert(section?.key===group.key&&section.offset===c.offset&&section.travel===c.travel);
    parts.set(c.service,{...section,dispatchTag:group.dispatchTag});
  }
  const batch=plans.map(p=>{
    const {arm}=p,from=parts.get(arm.service),to=parts.get(arm.segments.at(-1)).to;
    const station=group.stations.find(s=>s.siteId===to);assert(station);
    const leg=api.busLeg(group,{siteId:from.from,service:arm.service,to:station.name});assert(leg);
    assert.deepEqual(leg.sections.map(q=>q.service),arm.segments);
    assert.equal(leg.travelMs,arm.timetable.travelMs);
    assert.equal(leg.offset,arm.timetable.offset);
    assert.equal(leg.dispatchTag,group.dispatchTag);
    assert.equal(leg.capacity,ruralModel(group.fleet).seats);
    return {...p,arm:{...arm,timetable:leg,seats:leg.capacity}};
  });
  return allDutyBounds(batch,parts,api.busCall);
}
async function measureGroup(original,water,source,group){
  const env=roadEnvironment(source.a.district(group.district),original,water);
  const at=Object.assign(async()=>env.g,{districtAt:(x,y)=>districtAt([x,y])});
  for(const s of group.stations)assert(await verifyRuralStop(original,s,at,group),'blocked upgrade '+s.siteId);
  for(const c of group.calls)assert.deepEqual(obstruction(env,group.fleet,c.rows),null,'unsafe width '+c.service);
}
const peak=rows=>Math.max(...rows.map(q=>q.peak));
export async function surveyWorkFleet({input,root,phases,walk,digest,progress=()=>{}}){
  const api=await passengerAPI();
  const report=checked(walk,digest);
  assert(report.mode==='public-catchment-approaches'&&report.phaseDigest===phaseDigest);
  assert.deepEqual(report.pin,approved);
  const {scan,study:base}=activeStudy(root,report.digest);
  assert(!base.pressure&&!base.commuting&&scan.minutes===30&&!base.overHour.length);
  assert.deepEqual(scan.ruralTablePin,report.ruralTablePin);
  const model=weeklyProfiles(phaseBook(phases),report);
  const plans=boardingPlans(report,model,mode,rate),info=new Map(report.sections.map(q=>[q.id,q]));
  const reader=ruralDirectory({pin:approved,view:{pin:approved},ruralTablePin:scan.ruralTablePin,
    read:k=>readFileSync(join(root,k))});
  const {source,history,access}=reviewedData(input);
  const original=retainedWorld(source.a),water=hydrography();
  const edits=new Map(),adjustments=[];
  for(const [key,batch] of plans){
    const pressure=allDutyBounds(batch,info,api.busCall);
    if(pressure.every(q=>q.peak<=q.seats))continue;
    const prior=await reader.group(ruralSiteId(key,0));
    assert(prior&&prior.key===key&&prior.dispatchTag===batch[0].arm.timetable.dispatchTag);
    const updated=await widerVehicle(prior);
    await measureGroup(original,water,source,updated);
    const result=updatedPlans(api,updated,batch,info);
    assert(result.every(q=>q.peak<=q.seats),'fixed schedule insufficient '+key);
    const q={key,district:prior.district,oldTag:prior.dispatchTag,tag:updated.dispatchTag,
      vehicles:updated.vehicles.length,peak:peak(pressure),afterPeak:peak(result),
      affected:pressure.filter(q=>q.peak>q.seats).map(q=>q.id),calls:prior.calls.length};
    edits.set(key,updated);adjustments.push(q);progress(q);
  }
  const owners=reserveOwners(),groups=[],extents=[];
  const manifest=load(join(root,scan.ruralTablePin.key),scan.ruralTablePin);
  for(const ref of manifest.routes){
    const g=edits.get(ref.group)??await reader.group(ruralSiteId(ref.group,0));
    assert(g?.key===ref.group&&(!edits.has(g.key))===(ref.tag===g.dispatchTag));
    groups.push(g);extents.push({...pathLimits(g),group:g});
  }
  assert.equal(groups.length,base.fleet.length);
  let zones=0,checkedGroups=0,contacts=0;
  for(const zone of domains(extents)){
    if(!zone.some(q=>edits.has(q.group.key)))continue;
    const manager=intersectionPlan(owners);
    for(const {group:g} of zone){
      assert.deepEqual(manager.find(g,[0]),{phaseMs:0},'repeat conflict '+g.key);
      if(zone.length>1)manager.commit(g);
      checkedGroups++;
    }
    zones++;contacts+=manager.stats().pairs;
  }
  const changedVehicles=sum(adjustments,q=>q.vehicles);
  const value=changedVehicles*(ruralModel(larger).price-ruralModel(small).price);
  const retained=new Map(base.retained.map(q=>[q.line,q.reason]));
  const study=estimates(source.rows,{groups,retained},history,access);
  assert.equal(study.summary.vehicleCount,base.summary.vehicleCount);
  assert.deepEqual(study.retained,base.retained);assert.equal(study.overHour.length,0);
  const prior=new Map(base.fleet.map(q=>[q.key,q]));
  for(const f of study.fleet){
    const p=prior.get(f.key);
    assert(f.period===p.period&&f.phaseMs===p.phaseMs&&f.cycleM===p.cycleM&&f.vehicles===p.vehicles);
    if(!edits.has(f.key))assert.deepEqual(f,p);
  }
  assert.equal(sum(study.fleet,q=>q.groupPrice)-sum(base.fleet,q=>q.groupPrice),value);
  const commuting={basis:'anonymous-scheduled-posts-upper-bound',mode,rate,phaseDigest,
    walkDigest:digest,baseDigest:report.digest,selection:'fixed-routes-and-public-times',
    groups:edits.size,changedVehicles,value,adjustments,domains:zones,checkedGroups,contacts,
    noServiceData:groups.length-plans.size,actualPassengers:null,purchases:null,formalWrites:0};
  return {groups,report:{...base,...study,commuting}};
}
if(import.meta.main){
  const args=process.argv.slice(2),check=args.includes('--check');
  const [input,root,phases,walk,digest,out]=args.filter(v=>v!=='--check');
  assert(out,'INPUT BASE30 PHASE_ROOT WALK30 WALK_SHA256 OUT [--check]');
  const result=await surveyWorkFleet({input,root,phases,walk,digest,progress:q=>console.error(new Date().toISOString(),q)});
  console.log(JSON.stringify(result.report.commuting));console.log(JSON.stringify(await seal(out,result,{check})));
}
