// Offline only. CITY_NATIONAL=1 node links/bus-audit.mjs ROOT TRUSTED_PIN [start] [end]
// The separate pin is mandatory. Do not learn a release pin from a file
// served by the table itself. No live tickets or player records are opened.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {corridorGrounds,blockedCalls} from './bus-corridor.mjs';
import {busDirectory,busManifest,busSiteId,busFormat} from './bus-reader.mjs';
import {replayBusVisit} from './bus-passenger.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {verifyBusStop} from './bus.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';
import {busOptions,busCall,busVehicle,busLeg,busStationService} from '../../../../site/city2d-rebuild-link-bus.js';

const hash=b=>createHash('sha256').update(b).digest('hex');
async function document(read,ref){
  assert.match(ref.key,/^links\/bus-map\/(?:manifest|c-\d{2})\.json$/);
  const b=Buffer.from(await read(ref.key));
  assert.equal(b.length,ref.bytes);assert.ok(b.length<=1_000_000);
  assert.equal(hash(b),ref.digest);
  return JSON.parse(b);
}
export async function busIndices(read,manifest){
  const curbs=new Map(),ids=new Set(),cities=new Set();
  for(const ref of manifest.cities){
    assert.ok(!cities.has(ref.city));cities.add(ref.city);
    const data=await document(read,ref);
    assert.equal(data.city,ref.city);assert.equal(data.stops.length,ref.stops);
    for(const [id,name] of data.stops){
      assert.ok(!ids.has(id));ids.add(id);
      const k=id.startsWith('silver-right:')?silverRightBus.key:id.slice(9,-name.length-1);
      assert.equal(busSiteId(k,name),id);
      const row=curbs.get(k)??{id,city:ref.city,stops:0};
      assert.equal(row.city,ref.city);row.stops++;curbs.set(k,row);
    }
  }
  assert.equal(curbs.size,manifest.routes.length);
  assert.equal(ids.size,manifest.stats.stops);
  return curbs;
}
function originalCalls(spec){
  return (spec.runs??[spec]).flatMap(r=>r.stops.map((s,i)=>
    JSON.stringify([r.key,s.name,r.stops[1-i].name]))).sort();
}
function checkJourney(leg){
  // Include a large, non-divisible clock and the last legal millisecond.
  const run=busCall(leg,2_476_900_371);
  assert.ok(run&&run.vehicleId===leg.vehicleId);
  const sample=t=>busVehicle(leg,run,t);
  assert.deepEqual(busCall(leg,run.boardUntilMs),run);
  assert.notEqual(busCall(leg,run.boardUntilMs+1).runId,run.runId);
  assert.equal(sample(run.openMs-1).canBoard,false);
  assert.equal(sample(run.openMs).canBoard,true);
  assert.equal(sample(run.boardUntilMs).canBoard,true);
  assert.equal(sample(run.boardUntilMs+1).canBoard,false);
  assert.equal(sample(run.alightMs).canAlight,true);
  assert.equal(sample(run.alightUntilMs).canAlight,true);
  assert.equal(sample(run.alightUntilMs+1).canAlight,false);
  for(const c of leg.sections){
    const dwell=sample(Math.ceil(run.phase+c.elapsed)+500);
    assert.equal(dwell.atStop,c.from);assert.equal(dwell.vehicleId,run.vehicleId);
    assert.equal(dwell.service,c.service);assert.equal(dwell.nextStop,c.to);
    assert.ok(dwell.stopped);assert.deepEqual(dwell.door,c.door);
  }
  return run;
}
async function exercise(o,spec,ref,index,directory,groundAt,observe){
  assert.equal(index.city,ref.city);assert.equal(index.stops,ref.stops);
  const g=await directory.group(index.id);
  assert.equal(g.key,spec.key);assert.equal(g.city,ref.city);
  assert.equal(g.vehicleId,g.key===silverRightBus.key?g.key:g.key+':vehicle');
  let expected=spec;
  if(g.shortTurn){
    const {dispatchTag,...base}=g;
    assert.equal(dispatchTag,'d'+hash(JSON.stringify(base)).slice(0,16));
    const {first,end,total}=g.shortTurn;
    assert.equal(spec.runs.length,total);
    expected={...spec,runs:spec.runs.slice(first,end)};
  }
  assert.deepEqual(g.calls.map(c=>JSON.stringify([c.service,g.stations[c.from].name,
    g.stations[c.to].name])).sort(),originalCalls(expected));
  if(g.retiming){
    const {retiming,...base}=g;
    assert.equal(retiming.tag,'r'+hash(JSON.stringify(base)).slice(0,16));
    assert.ok(g.period>retiming.formerMs);
  }
  const grounds=await corridorGrounds(spec,groundAt);
  assert.ok(grounds?.length);
  for(const hit of blockedCalls(g,grounds))assert.equal(hit,null,'new physical conflict '+JSON.stringify(hit));
  const counts={groups:1,stops:g.stations.length,calls:g.calls.length,services:g.calls.length/2,
    journeys:0,through:0,sections:0,replayed:0,rescheduled:g.retiming?1:0,trials:0,
    shortTurns:g.shortTurn?1:0,suspendedSections:g.shortTurn?g.shortTurn.total-g.calls.length/2:0};
  const calls=new Set();
  for(const [i,s] of g.stations.entries()){
    assert.ok(await verifyBusStop(o.original,s,groundAt),'invalid curb '+s.siteId);
    const near=await directory.nearby(s.street,0),found=near.filter(x=>x.siteId===s.siteId);
    const data=busStationService(g,i);
    assert.deepEqual(found,[{kind:'bus',siteId:s.siteId,name:s.name,point:s.street,city:g.city,...data}]);
    const choices=busOptions(g,s.siteId);
    assert.equal(choices.length,g.stations.length-1);
    assert.equal(new Set(choices.map(r=>r.to)).size,choices.length);
    for(const q of choices){
      const leg=busLeg(g,q),run=checkJourney(leg);
      if(q.stops>1)counts.through++;
      else{assert.ok(!calls.has(run.runId));calls.add(run.runId)}
      counts.sections+=q.stops;
      counts.journeys++;
      if(data.originalTrial)counts.trials++;
      await replayBusVisit(g,leg,run,o);
      counts.replayed++;
    }
  }
  assert.equal(calls.size,g.calls.length);
  observe?.(g);
  return counts;
}
export async function auditBusTable(read,busTablePin,{
  fixture,specs,start=0,end=Infinity,progress,additionsOnly=false,selected,observe
}={}){
  fixture??=await linksFixture();
  specs??=[silverRightBus,...releasedRegionalGroups()];
  const {pin}=fixture,keys=specs.map((s,i)=>i?(s.runs??[s]).map(r=>r.key):null);
  assert.equal(specs[0].key,silverRightBus.key);
  assert.equal(busTablePin.key,busManifest);assert.deepEqual(busTablePin.pin,pin);
  const manifest=await document(read,busTablePin);
  assert.equal(manifest.format,busFormat);assert.deepEqual(manifest.pin,pin);
  assert.equal(manifest.source,hash(JSON.stringify({pin,keys})));
  const sources=new Map(specs.map(s=>[s.key,s]));
  const curbs=await busIndices(read,manifest),{routes,stats}=manifest;
  assert.equal(new Set(routes.map(r=>r.group)).size,routes.length);
  assert.equal(new Set(routes.map(r=>r.key)).size,routes.length);
  assert.equal(routes.length+Object.values(stats.unavailable).reduce((n,x)=>n+x,0),specs.length);
  assert.ok(routes.every(r=>curbs.has(r.group)&&sources.has(r.group)));
  end=Math.min(end,routes.length);
  assert.ok(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<end);
  if(selected)assert.ok(!additionsOnly&&selected instanceof Set&&selected.size>0&&start===0&&end===routes.length&&
    routes.filter(r=>selected.has(r.group)).length===selected.size);
  const options={...fixture,busTablePin,read},directory=busDirectory(options);
  const groundAt=linkGround(fixture),counts={},errors=[];
  for(let i=start;i<end;i++){
    const ref=routes[i];
    if(additionsOnly&&!ref.shortTurn||selected&&!selected.has(ref.group))continue;
    try{
      const c=await exercise(options,sources.get(ref.group),ref,curbs.get(ref.group),directory,groundAt,observe);
      for(const [k,v] of Object.entries(c))counts[k]=(counts[k]??0)+v;
    }catch(e){errors.push({i,group:ref.group,reason:e.message.slice(0,240),at:e.stack.match(/\/links\/([\w.-]+:\d+:\d+)/)?.[1]})}
    progress?.({i,groups:counts.groups,replayed:counts.replayed,failed:errors.length});
  }
  if(selected&&!errors.length)assert.equal(counts.groups,selected.size);
  if(!additionsOnly&&!selected&&start===0&&end===routes.length&&!errors.length){
    for(const k of ['groups','stops','calls','services','journeys','rescheduled','shortTurns','suspendedSections'])assert.equal(counts[k],stats[k]??0,k);
    assert.equal(counts.replayed,counts.journeys);assert.equal(counts.trials,2);
  }
  return {pin,digest:busTablePin.digest,start,end,total:routes.length,
    ...(additionsOnly?{scope:'short-turns-only'}:selected?{scope:'selected',selected:[...selected]}:{}),counts,unavailable:stats.unavailable,errors};
}
if(import.meta.main){
  const [root,file,start='0',end='Infinity']=process.argv.slice(2);
  assert.ok(root&&file,'supply package root and independent timetable pin');
  const trusted=JSON.parse(readFileSync(file));
  const report=await auditBusTable(key=>readFileSync(join(root,key)),trusted.anchor??trusted,
    {start:Number(start),end:Number(end),progress:p=>{if(p.i%20===0)console.error(JSON.stringify(p))}});
  console.log(JSON.stringify(report));
  if(report.errors.length)process.exitCode=1;
}
