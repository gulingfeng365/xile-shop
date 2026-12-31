// Offline only. CITY_NATIONAL=1 node links/dispatch-audit.mjs [ROOT INDEPENDENT_PIN]...
// A rural survey file may supply its ruralTablePin. No account or ticket is
// needed. The rows describe scheduled workings, never actual daily revenue.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {linksFixture} from './fixture.mjs';
import {dispatchOf} from './dispatch.mjs';
import {busIndices} from './bus-audit.mjs';
import {busDirectory,busManifest} from './bus-reader.mjs';
import {ruralDirectory,ruralManifest,ruralSiteId} from '../corridors/rural/reader.mjs';
import {busFleet,busSource,busOptions,busCall,busLeg,clockTag} from '../../../../site/city2d-rebuild-link-bus.js';
import {railSites,railOptions,railLeg,railCall} from '../../../../site/city2d-rebuild-link-rail.js';
import {tramSites,tramOptions,tramCall} from '../../../../site/city2d-rebuild-link-tram.js';

const hash=b=>createHash('sha256').update(b).digest('hex');
const sample=(leg,r,end=r.arriveMs)=>({
  dispatchId:dispatchOf(leg,r).dispatchId,vehicleId:r.vehicleId,departMs:r.departMs,arriveMs:end
});
const warm=1_200_000;

export function railDispatches(original){
  const rows=[];
  for(const s of railSites)for(const choice of railOptions(s.siteId)){
    const leg=railLeg(original,choice),runs=[];
    let t=warm-4000;
    for(;;){
      const r=railCall(leg,t);
      if(r.departMs>=2*warm)break;
      const d=dispatchOf(leg,r);
      assert.equal(d.dispatchId,r.runId);
      assert.equal(r.arriveMs-r.departMs,leg.travelMs);
      assert.equal(d.runMetres,Math.round(leg.km*1000));
      assert.ok(r.departMs>=warm&&r.boardUntilMs>=t);
      assert.equal(railCall(leg,t+warm).departMs,r.departMs+warm);
      runs.push(sample(leg,r));
      t=r.boardUntilMs+1;
    }
    assert.ok(runs.length);
    rows.push({source:'rail',mode:leg.mode,dispatchService:leg.service,
      originCity:leg.origin.city,destinationCity:leg.destination.city,from:leg.from,to:leg.to,
      originalTrial:leg.service==='K102',runMetres:Math.round(leg.km*1000),
      capacity:dispatchOf(leg,railCall(leg,warm)).capacity,
      periodMs:warm,stops:2,ticketOptions:1,runs});
  }
  return rows;
}

// Use the official stop registry and clock. All stop pairs in a direction
// must point to precisely the same rolling stock and service chain.
export function tramDispatches(){
  const cityStops=new Map();
  for(const s of tramSites){
    if(!cityStops.has(s.city))cityStops.set(s.city,[]);
    cityStops.get(s.city)[s.index]=s;
  }
  const rows=[];
  for(const [city,stops] of cityStops)for(const direction of [1,-1]){
    const ordered=direction>0?stops:stops.slice().reverse();
    const legOf=(origin,option)=>({...option,origin,city});
    const o=ordered[0],terminal=ordered.at(-1);
    const leg=legOf(o,tramOptions(o.siteId).find(l=>l.to===terminal.name));
    const r=tramCall(leg,warm),d=dispatchOf(leg,r);
    const next=tramCall(leg,r.boardUntilMs+1);
    const periodMs=next.dockMs-r.dockMs;
    assert.notEqual(dispatchOf(leg,next).dispatchId,d.dispatchId);
    assert.equal(d.runMetres,Math.round(leg.km*1000));
    const tickets=new Set();
    let ticketOptions=0;
    for(const [i,origin] of ordered.entries())for(const option of tramOptions(origin.siteId)){
      if(option.direction!==direction)continue;
      const l=legOf(origin,option);
      const call=tramCall(l,r.dockMs+2*i*periodMs);
      assert.equal(call.vehicleId,r.vehicleId);
      assert.deepEqual(dispatchOf(l,call),d);
      assert.equal(call.arriveMs,r.dockMs+2*(option.stops+i)*periodMs);
      tickets.add(call.runId);ticketOptions++;
    }
    assert.equal(tickets.size,ordered.length-1);
    rows.push({source:'tram',mode:'tram',dispatchService:d.dispatchService,originCity:city,
      destinationCity:city,from:o.name,to:terminal.name,originalTrial:false,runMetres:d.runMetres,
      capacity:d.capacity,periodMs,stops:stops.length,ticketOptions,runs:[sample(leg,r)]});
  }
  return rows;
}

export function busDispatches(g){
  const {calls,period,stations}=g,vehicles=g.vehicles??[g.vehicleId];
  const source=busSource(stations[0].siteId),h=period/vehicles.length;
  const metres=Math.round(calls.reduce((n,c)=>n+c.length,0)/24);
  const ids=new Set(),crossings=[],runs=[],origins=new Set();
  let choices=0,earlySlots=0;
  for(const s of stations)for(const option of busOptions(g,s.siteId)){
    choices++;
    const l=busLeg(g,option),start=calls.findIndex(c=>c.offset===l.offset);
    assert.ok(start>=0&&calls[start].service===option.service);
    if(start+l.stops>calls.length)crossings.push({siteId:s.siteId,service:l.service,to:l.to});
    if(l.stops===1){
      origins.add(start);
      const served=new Set();
      let t=0;
      for(let j=0;j<vehicles.length;j++){
        const r=busCall(l,t);
        assert.ok(r&&r.dockMs>=0&&r.dockMs<Math.ceil(period)+1);
        if(r.cycle<0)earlySlots++;
        served.add(r.vehicleId);
        t=r.boardUntilMs+1;
      }
      assert.equal(served.size,vehicles.length);
    }
    for(const [slot,id] of vehicles.entries()){
      const time=Math.ceil(period*3+slot*h+l.offset);
      const r=busCall(l,time);
      assert.ok(r&&r.cycle===3&&r.vehicleId===id&&r.dockMs===time);
      const d=dispatchOf(l,r);
      assert.equal(d.dispatchService,g.key);assert.equal(d.runMetres,metres);
      assert.equal(d.capacity,busFleet(g.fleet).capacity);
      if(start===0&&l.stops===1)runs[slot]=sample(l,r,Math.ceil(r.phase+period));
      ids.add(d.dispatchId);
    }
  }
  assert.equal(origins.size,calls.length);
  assert.equal(ids.size,vehicles.length);
  assert.equal(new Set(runs.map(r=>r.dispatchId)).size,ids.size);
  return {source,mode:'bus',dispatchService:g.key,originCity:g.city,destinationCity:g.city,
    district:g.district??null,fleet:g.fleet??'v-city',dispatchTag:clockTag(g)??null,
    shortTurn:!!g.shortTurn,originalTrial:source==='silver'&&g.key==='silver-bus:01',
    runMetres:metres,capacity:busFleet(g.fleet).capacity,periodMs:period,stops:stations.length,
    services:[...new Set(calls.map(c=>c.service))],ticketOptions:choices,
    crossCycle:crossings,earlySlots,runs};
}

async function loadBuses({view,pin},root,anchor){
  assert.deepEqual(anchor.pin,pin);
  const rural=anchor.key===ruralManifest;
  assert.ok(rural||anchor.key===busManifest);
  const read=k=>readFileSync(join(root,k)),bytes=read(anchor.key);
  assert.equal(bytes.byteLength,anchor.bytes);assert.equal(hash(bytes),anchor.digest);
  const manifest=JSON.parse(bytes);
  const directory=rural?ruralDirectory({pin,view,read,ruralTablePin:anchor}):
    busDirectory({pin,view,read,busTablePin:anchor});
  const ids=rural?null:await busIndices(read,manifest);
  const rows=[];
  for(const ref of manifest.routes){
    const siteId=rural?ruralSiteId(ref.group,0):ids.get(ref.group).id;
    const group=await directory.group(siteId);
    assert.equal(group.key,ref.group);
    rows.push(busDispatches(group));
  }
  return rows;
}

export function summarizeDispatches(rows){
  const totals={},seen=new Set(),vehicles=new Set();
  for(const r of rows){
    const t=totals[r.source==='rail'?r.mode:r.source]??={
      schedules:0,ticketOptions:0,sampleRuns:0,sampleRunMetres:0,sampleCapacity:0,earlySlots:0,
      crossCycle:0,minRunMetres:Infinity,maxRunMetres:0
    };
    assert.ok(Number.isSafeInteger(r.capacity)&&r.capacity>0&&Number.isSafeInteger(r.runMetres)&&r.runMetres>0);
    t.schedules++;t.ticketOptions+=r.ticketOptions;t.sampleRuns+=r.runs.length;
    t.sampleRunMetres+=r.runMetres*r.runs.length;t.sampleCapacity+=r.capacity*r.runs.length;
    t.crossCycle+=r.crossCycle?.length??0;t.earlySlots+=r.earlySlots??0;
    t.minRunMetres=Math.min(t.minRunMetres,r.runMetres);t.maxRunMetres=Math.max(t.maxRunMetres,r.runMetres);
    for(const sample of r.runs){
      assert.match(sample.dispatchId,/^[a-zA-Z0-9._:/-]{1,160}$/);
      assert.ok(!seen.has(sample.dispatchId)&&sample.departMs<sample.arriveMs);
      seen.add(sample.dispatchId);
      if(r.mode==='bus'){
        assert.ok(!vehicles.has(sample.vehicleId));vehicles.add(sample.vehicleId);
      }
    }
  }
  return totals;
}

export async function auditDispatches(tables){
  const fixture=await linksFixture(),{pin,original}=fixture;
  const rows=[...railDispatches(original),...tramDispatches()],digests={};
  for(const [root,anchor] of tables){
    assert.ok(!Object.hasOwn(digests,anchor.key));digests[anchor.key]=anchor.digest;
    rows.push(...await loadBuses(fixture,root,anchor));
  }
  const totals=summarizeDispatches(rows);
  return {pin,digests,scope:'scheduled-cycles-only',units:'motion-ms/metres',
    seatInterval:'[departMs,arriveMs)',capacityBasis:{hsr:'budget',rail:'budget',tram:'budget',bus:'model'},
    totals,rows};
}

if(import.meta.main){
  const args=process.argv.slice(2),tables=[];
  assert.ok(args.length%2===0,'Expected ROOT ANCHOR pairs');
  for(let i=0;i<args.length;i+=2){
    const a=JSON.parse(readFileSync(args[i+1]));
    tables.push([args[i],a.ruralTablePin??a.anchor??a]);
  }
  console.log(JSON.stringify(await auditDispatches(tables)));
}
