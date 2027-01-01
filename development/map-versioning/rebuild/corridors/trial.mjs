// CITY_NATIONAL=1 node corridors/trial.mjs DOORS TWO_STOPS SCREEN DISTRICT THROUGH_ID OUT
// OUT is a single, isolated counterfactual. No active manifest, directory,
// game session, writable DB or automatic ticket lifecycle is constructed.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {verifyDoorBook} from '../review/stations/two-stops.mjs';
import {retirementInventory} from '../official/journey-inventory.mjs';
import {retainedWorld} from '../settlement-audit.mjs';
import {accessMetres,replay} from '../itinerary-audit.mjs';
import {precision} from '../station-scan.mjs';
import {routingContext} from '../station-metrics.mjs';
import {rules} from '../through-plan.mjs';
import {planItinerary} from '../../../../site/city2d-rebuild-itinerary.js';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {tariff} from './fare.mjs';
import {gatePlan} from './chain-time.mjs';
import {offers,classify,terrain} from './survey.mjs';

export function isolated(parent,trial){
  const manifestDigest=hash({mode:'not-a-release',district:trial.district,parent,trial:hash(trial)});
  return {...parent,manifestDigest,revision:'offline-corridor-'+manifestDigest.slice(0,20)};
}

// Include station passage, wait, pre-departure doors, travel and alighting.
// Charge half the compiled headway plus the boarding cut-off. The host replay
// below also checks a real phase without using that phase to rank the plan.
export function direct(ctx,lineId,from,to,entryId,exitId,runHost=true){
  const {pin,ground,metro}=ctx,line=metro.line(lineId);
  const plan=planItinerary({pin,ground,metro,from,to,lineId,lines:[line],entryId,exitId,
    requireMetro:true,walkLimitM:rules.limitM});
  assert(plan?.mode==='metro'&&plan.transfers===0,'unverified trip '+from.id+' → '+to.id);
  const walk=accessMetres(plan);
  assert(walk.length===2&&walk.every(m=>m<=rules.limitM));
  assert.equal(plan.entry.exitId,entryId);
  assert.equal(plan.legs.find(l=>l.kind==='exit').exitId,exitId);
  const ride=plan.legs.find(l=>l.kind==='ride'),wait=plan.legs.find(l=>l.kind==='wait');
  assert(ride.lineId===lineId&&ride.from!==ride.to);
  if(runHost)replay(plan,[line],ground);
  return {walk,rideM:ride.distanceM,ms:plan.durationMs+wait.startMs-ride.closeMs+line.headwayMs/2,actualMs:plan.durationMs};
}

export function replayTrial(area,{trial,line,plan},world,ctx,fares){
  assert.equal(hash(trial),plan.digest);
  const parent=area.pin,next=isolated(parent,trial);
  const old=routingContext(area.shard,world,ctx.water,{pin:parent});
  const fresh=routingContext(trial,world,ctx.water,{pin:next});
  const blockBook=verifyDoorBook(area.shard,trial);
  assert.deepEqual(area.shard.places,trial.places);
  const assignments=[],seen=new Set();
  const prices=new Map();
  let units=0,excess=0,delay=0,worst=-Infinity,longest=0;
  for(const member of plan.route.members){
    const {byDoor}=gatePlan(area,area.lines.get(member));
    for(const {id,shop} of area.users.get(member)){
      assert(!seen.has(id));seen.add(id);
      const a=old.view.locate(id),b=old.view.locate(shop),weight=a.spec.units;
      assert.deepEqual(a,fresh.view.locate(id));assert.deepEqual(b,fresh.view.locate(shop));
      units+=weight;
      const {x,y}=byDoor.get(id);
      const estimate=plan.report.changes.find(q=>q.prior===member&&q.x===x&&q.y===y);
      const records=[];
      for(const [from,to,p,q,delta] of [[a,b,x,y,estimate.outMs],[b,a,y,x,estimate.backMs]]){
        const prior=direct(old,member,from,to,p,q),now=direct(fresh,line.id,from,to,p,q);
        const dt=Math.ceil(now.ms-prior.ms),key=member+'/'+p+'/'+q;
        const rate={member,entry:p,exit:q,priorM:precision(prior.rideM),nextM:precision(now.rideM),
          prior:fares.metro([prior.rideM]),next:fares.metro([now.rideM])};
        if(prices.has(key))assert.deepEqual(prices.get(key),rate);else prices.set(key,rate);
        assert.equal(dt,delta,'replayed service diverged from gate estimate');
        worst=Math.max(worst,dt);
        longest=Math.max(longest,...now.walk);
        delay+=dt*weight;excess+=Math.max(0,dt)*weight;
        records.push([prior.actualMs,now.actualMs,dt,...now.walk.map(precision)]);
      }
      assignments.push([id,shop,weight,x,y,records]);
    }
  }
  const homes=assignments.length;
  const meanDelayMs=Math.ceil(delay/(2*units)),meanLossMs=Math.ceil(excess/(2*units));
  assert.deepEqual([homes,units,meanDelayMs,meanLossMs],
    [plan.report.homes,plan.report.units,plan.report.meanDelayMs,plan.report.meanLossMs]);
  assert(worst<=rules.maxDelayMs&&meanLossMs<=rules.meanDelayMs);
  const quotes=[...prices.values()];
  const pricing={mode:'quotation-only',digest:fares.digest,quotes,
    higher:quotes.filter(r=>r.next>r.prior).length};
  return {blockBook,pricing,homes,units,hostTrips:homes*4,worstMs:worst,meanDelayMs,meanLossMs,
    maxWalkM:precision(longest),assignmentDigest:hash(assignments)};
}

export async function proposal(source,screen,district,id){
  const ctx=terrain()(district),area=source.district(district),parentDigest=hash(area.shard);
  const selected=[...offers(area,screen,ctx)].filter(q=>q.line.id===id);
  assert.equal(selected.length,1,'unknown or ambiguous verified route');
  const option=selected[0],{trial,plan}=option;
  const verified=replayTrial(area,option,retainedWorld(source.artifact),ctx,await tariff());
  const query=retirementInventory(area.pin,plan.route.members.map(key=>area.lines.get(key)));
  assert.equal(hash(area.shard),parentDigest,'parent shard mutated');
  assert.equal(parentDigest,source.artifact.manifest.districts.find(q=>q.id===district).digest);
  return {mode:'offline-district-proposal',activation:false,parent:area.pin,parentDigest,screenHash,
    priority:classify(plan),plan,verified,preflight:{status:'not-run',query},trial};
}
if(import.meta.main){
  const [doors,housing,screen,district,id,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/trial.mjs DOORS TWO_STOPS SCREEN DISTRICT THROUGH_ID OUT');
  const data=await proposal(corridorSource(doors,housing),reviewedScreen(screen),district,id);
  const {digest}=put(out,data);
  console.log({digest,priority:data.priority,verified:data.verified,activation:data.activation});
}
