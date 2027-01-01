// Independent replay of the selected household route slots and the
// original street-mouth pairs. No live rider, grant or account is used.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {retainedWorld} from '../settlement-audit.mjs';
import {verifyYardGeometry} from '../rail-yard-audit.mjs';
import {verifyDoorBook} from '../review/stations/two-stops.mjs';
import {retirementInventory} from '../official/journey-inventory.mjs';
import {routingContext} from '../station-metrics.mjs';
import {approved,checked,corridorSource,reviewedScreen,screenHash} from './evidence.mjs';
import {reachHash} from './reach-proof.mjs';
import {fareHash,tariff} from './fare.mjs';
import {terrain} from './survey.mjs';
import {projections,ridership} from './ridership.mjs';
import {geometry,serviceBoth} from './mixed.mjs';
import {pairShape} from './dual-gate.mjs';
import {deepSurvey} from './dual-cover.mjs';
import {priorLinks,verifyGates} from './chain-district.mjs';
import {isolated} from './trial.mjs';
import {requirements} from './catchment.mjs';
import {reference,servicePath} from './journey.mjs';

export const mixedHash='0b9ad5f0968f9ce25617607bceac74fbc4dd233264c0eae85a62f8637fa73ec3';
export const selected=q=>q.category==='both-faster'||q.category==='mixed';
export function readMixed(file){
  const record=checked(file,mixedHash);
  assert.deepEqual(record.pin,approved);
  assert.equal(record.screenHash,screenHash);
  assert.equal(record.reachHash,reachHash);
  assert.equal(record.tariff,fareHash);
  return record;
}

export function rebuild(area,screen,record,offer,world,ctx,fares){
  const {line,option}=record.requests[0];
  const shape=pairShape(area,screen,area.lines.get(line),option);
  const links=priorLinks(area,ctx);
  const matched=[...geometry(area,shape,ctx,links)].find(q=>q.variant===offer.variant);
  assert(matched&&!matched.reason,'unreproducible corridor');
  const {trial,report}=serviceBoth(area,screen,matched,world,ctx,fares);
  assert.deepEqual({...report,category:offer.category,attempts:matched.attempts,variant:matched.variant},offer);
  return trial;
}

function gateAudit(area,trial,record,ctx){
  const {details:d}=record;
  const line=trial.metro.lines.find(l=>l.id===d.line),previous=d.members.map(id=>area.lines.get(id));
  assert.deepEqual(verifyGates(area,previous,line,trial),d.mapping);
  const deep=[];
  for(const s of line.stations)for(const g of s.exits){
    if(g.galleryDepthM===12)continue;
    const old=previous.flatMap(l=>l.stations).find(t=>t.id===g.id);
    const survey=deepSurvey(trial,trial.metro.lines,d.geometry.links,g,s,old,ctx);
    assert.equal(g.galleryDepthM,survey?.viaM,'unverified deep gallery');
    assert.deepEqual(g.access,[g.point,g.shaft,s.shaft,s.platform]);
    deep.push(survey);
  }
  assert.deepEqual(deep,d.deep);
  assert.deepEqual(area.shard.places,trial.places);
  return {yards:verifyYardGeometry(trial,ctx),book:verifyDoorBook(area.shard,trial)};
}

export function auditBoth(area,trial,record,screen,world,ctx,fares,project){
  const proof=gateAudit(area,trial,record,ctx);
  const rows=record.details.members.map(id=>screen.index.get(id)),address=project(area,rows);
  const old=routingContext(area.shard,world,ctx.water,{pin:area.pin});
  const fresh=routingContext(trial,world,ctx.water,{pin:isolated(area.pin,trial)});
  const uses=new Map(trial.shopping.doors.map(([id,i])=>[id,trial.shopping.routes[i]]));
  const beforeUses=new Map(area.shard.shopping.doors.map(([id,i])=>[id,area.shard.shopping.routes[i]]));
  const newLine=record.details.line,measurements=[];
  assert.equal(uses.size,trial.shopping.doors.length);
  assert.deepEqual([...uses.keys()],[...beforeUses.keys()]);
  const order=new Set(),times=[];
  let hostTrips=0;
  for(const row of rows){
    const d=requirements(area,row),before=reference(d,old,fares,true);
    const service=record.costs.find(q=>q.line===row.line);
    function replay(a,b,entry,exit){
      const visit=servicePath(fresh,{entry,exit,mode:'metro',lines:[newLine]},fares,true);
      const was=before(a,b),now=[visit(a,b),visit(b,a,true)];
      assert(now.every((v,i)=>v&&v.fare<=was[i].fare));
      hostTrips+=4;
      times.push([a.id,b.id,entry,exit,was.map(v=>v.actualMs),now.map(v=>v.actualMs)]);
      return {before:was,after:now};
    }
    const gates=replay(d.entry,d.exit,d.entry.id,d.exit.id);
    const delta=gates.after.map((v,i)=>Math.ceil(v.expectedMs-gates.before[i].expectedMs));
    assert.equal(Math.max(...delta),service.oldGateMs);
    const pairs=d.homes.map(h=>{
      assert(!order.has(h.id));order.add(h.id);
      const [line,x,y,shop]=uses.get(h.id);
      assert.equal(line,newLine);assert.equal(shop,d.shop.id);
      assert.deepEqual(old.view.locate(h.id),fresh.view.locate(h.id));
      assert.deepEqual(d.shop,fresh.view.locate(shop));
      return {id:h.id,weight:h.units,...replay(h,d.shop,x,y)};
    });
    assert.equal(hash(pairs),service.proof,'assigned routes differ from pricing');
    const demand=ridership(row,address,pairs);
    assert.equal(demand.quota.meanMs,service.cost.meanDelayMs);
    measurements.push({line:row.line,streetMs:delta,demand});
  }
  for(const [door,route] of beforeUses)if(!order.has(door))assert.deepEqual(uses.get(door),route);
  for(const r of trial.metro.regional)if(r.line===newLine)
    assert.deepEqual(uses.get(r.sourceDoor),[newLine,r.entryId,r.exitId,r.targetDoor]);
  assert.equal(order.size,record.summary.homes);
  return {...proof,measurements,hostTrips,timing:hash(times)};
}

export async function checkSelected(source,screen,study){
  const project=await projections(source),world=retainedWorld(source.artifact),fares=await tariff();
  const context=terrain(),rows=[];
  for(const record of study.rows)for(const offer of record.results.filter(selected)){
    const {district}=record,area=source.district(district),ctx=context(district),prior=hash(area.shard);
    const trial=rebuild(area,screen,record,offer,world,ctx,fares);
    const audit=auditBoth(area,trial,offer,screen,world,ctx,fares,project);
    const forward=retirementInventory(area.pin,offer.details.members.map(id=>area.lines.get(id)));
    assert.equal(hash(area.shard),prior);
    rows.push({district,prior,line:offer.details.line,digest:offer.digest,summary:offer.summary,
      category:offer.category,audit,preflight:{status:'not-run',forward,rollback:[offer.details.line]}});
  }
  return {mode:'isolated-mixed-train-replay',activation:false,pin:source.pin,screenHash,mixedHash,tariff:fares.digest,rows};
}
if(import.meta.main){
  const [doors,housing,screen,study,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/mixed-audit.mjs DOORS TWO_STOPS SCREEN MIXED OUT');
  const report=await checkSelected(corridorSource(doors,housing),reviewedScreen(screen),readMixed(study));
  put(out,report);
  console.log({digest:hash(report),plans:report.rows.length,hostTrips:report.rows.reduce((n,r)=>n+r.audit.hostTrips,0)});
}
