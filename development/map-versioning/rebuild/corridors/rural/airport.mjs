// The published airport shafts are additional ground solids. A route can
// reuse a measurement only if its complete clearance envelope misses every
// new solid. The airport roof and access tunnels are not new bus stops.
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {stationaryRoadOverlap} from '../../../../../site/city2d-traffic.js';
import {ruralModel,ruralDirections,ruralBerth} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {clip} from '../../../../../site/city2d-rebuild-physics.js';
import {load,put,sha} from '../../artifact.mjs';
import {retainedWorld,hydrography} from '../../settlement-audit.mjs';
import {approved,checked} from '../evidence.mjs';
import {envelope} from './ground.mjs';
import {trace} from './trace.mjs';
import {ruralDirectory,ruralSiteId} from './reader.mjs';
import {accessTimes} from './access.mjs';
import {reviewedData} from './build.mjs';
import {supportSummary} from './support.mjs';

const defaultOwner=process.env.CORRIDOR_LINK_ROOT??resolve(import.meta.dirname,'../../../../..');
const m=24,footRadius=9;
const threshold=1000*m+footRadius;
const mm=v=>Math.floor(v*1000/m)/1000;
const difference=(a,b,c,d)=>Math.max(a-d,c-b,0);
const gap=(a,b)=>Math.hypot(difference(a[0],a[0]+a[2],b[0],b[0]+b[2]),
  difference(a[1],a[1]+a[3],b[1],b[1]+b[3]));
const distance=(p,r)=>gap([p[0],p[1],0,0],r);
const body=([x,y,w,h])=>({x:x+w/2,y:y+h/2,c:1,s:0,halfLength:w/2,halfWidth:h/2});
const frame=([x,y],[u,v])=>[Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)];
const hashFile=p=>sha(readFileSync(p));

export async function airfields(root=defaultOwner){
  const doc=join(root,'development/map-versioning/rebuild/air/airfields.json');
  const summary=JSON.parse(readFileSync(doc)),assets={};
  assert.equal(summary.revision,approved.revision);
  const module=async path=>{
    const file=join(root,path);assets[path]=hashFile(file);
    return import(pathToFileURL(file).href);
  };
  const {airports,airfieldShaft}=await module('site/city2d-rebuild-air-airport.js');
  const {checkedGround}=await module('development/map-versioning/rebuild/station-reuse.mjs');
  const {openDistrict}=await module('site/city2d-rebuild-district.js');
  for(const name of ['ground','air-docks','air-airfield','air-geometry','physics'])
    await module('site/city2d-rebuild-'+name+'.js');
  assert(airports.length===summary.airports&&airports.length>0);
  const shafts=airports.map(a=>{
    const s=airfieldShaft(a.dock.i,a.dock.j);
    assert.deepEqual(s,a.dock);assert(s.rect.length===4&&s.rect.every(Number.isFinite));
    assert(s.rect[2]>0&&s.rect[3]>0);
    return {id:a.id,district:a.district,rect:s.rect};
  });
  assert.equal(new Set(shafts.map(q=>q.id)).size,shafts.length);
  return {assets,shafts,summary:hashFile(doc),checkedGround,openDistrict};
}

export function vehicleEnvelope(fleet,rows,rect){
  const v=ruralModel(fleet),r=Math.hypot(v.halfLength,v.halfWidth)+.02;
  let lower=Infinity;
  for(let k=1;k<rows.length;k++){
    const a=rows[k-1],b=rows[k];
    const bound=gap(frame([a[1],a[2]],[b[1],b[2]]),rect)-r;
    lower=Math.min(bound,lower);
    if(bound<=0&&stationaryRoadOverlap(envelope(a,b,v),body(rect)))return {clear:false,k};
  }
  return {clear:true,lower:Math.max(0,lower)};
}

export function trajectory(fleet,rows,shafts){
  assert(rows.length>=2&&shafts.length);
  const v=ruralModel(fleet),r=Math.hypot(v.halfLength,v.halfWidth)+.02;
  let x=Infinity,y=Infinity,u=-Infinity,w=-Infinity;
  for(const [,a,b] of rows){
    x=Math.min(x,a);y=Math.min(y,b);u=Math.max(u,a);w=Math.max(w,b);
  }
  const whole=[x,y,u-x,w-y],pairs=[];
  for(const s of shafts){
    const bound=gap(whole,s.rect)-r;
    if(bound<=0){
      const proof=vehicleEnvelope(fleet,rows,s.rect);
      assert(proof.clear,'shaft through vehicle sweep '+s.id+'/'+proof.k);
      pairs.push({airport:s.id,lowerClearanceM:mm(proof.lower)});
    }
  }
  return pairs;
}

export function accessBand(stop,rect){
  const segments=[stop.anchor,stop.approach,stop.street,stop.door];
  assert(segments.every(p=>p.length===2&&p.every(Number.isFinite)));
  for(let i=1;i<segments.length;i++){
    if(clip(rect,segments[i-1],segments[i],footRadius))return 'blocked';
  }
  const d=distance(stop.anchor,rect);
  if(d<=threshold)return 'review';
  return d<=2000*m+footRadius?'catchment':'clear';
}

export function recoverTrip(trip,group){
  const station=group.stations.find(q=>q.siteId===trip.siteId);assert(station);
  assert.deepEqual(station.street,trip.street);
  const [x,y]=trip.axisPoint,[u,v]=ruralDirections[trip.dir];
  const street=[x+36*u-60*v,y+36*v+60*u],point=ruralBerth(group.fleet,trip.dir,street);
  assert(point);assert.deepEqual(point.axisPoint,trip.axisPoint);
  return [[point,station],[station,point]].map(([from,to],i)=>{
    const step=trip.steps[i];
    const leg=trace(from,to,step.turns);
    assert(Math.abs(leg.length/m-step.m)<.00051);assert.equal(leg.travel,step.ms);
    return leg.rows;
  });
}
function supportBook(path,digest,table,scan){
  if(!path)return null;
  const q=checked(path,digest);
  assert.equal(q.mode,'candidate-frontage-study-only');
  assert.deepEqual(q.ruralTablePin,scan.ruralTablePin);
  assert.equal(q.digest,table);
  assert.deepEqual(q.summary,supportSummary(q.sites,q.groups,q.shops));
  assert.equal(q.groups.length,scan.stats.groups);assert.equal(q.summary.vehicles,scan.stats.vehicles);
  return q;
}
function worksBook(path,digest,pin,proof){
  if(!path)return null;
  assert(proof);
  const q=checked(path,digest);
  assert.equal(q.mode,'shared-pad-frontages-only');assert.deepEqual(q.ruralTablePin,pin);
  assert.equal(q.source,proof);
  return q;
}

export function recheckApproaches(air,input,affected){
  const {source,history,access}=reviewedData(input);
  const all=source.rows.filter(q=>q.stops.some(s=>affected.has(s.id)));
  const reviewed=[],changed=[];
  const world=retainedWorld(source.a),water=hydrography();
  const prior=new Map(history.rows.map(v=>[v.line,v])),proofs=new Map(access.rows.map(v=>[v.line,v]));
  for(const [district,rows] of Map.groupBy(all,q=>q.district)){
    const shard=source.a.district(district),view=air.openDistrict(shard,{cacheLimit:512});
    const ground=air.checkedGround(view,world,water);
    for(const row of rows){
      const q=accessTimes(row,prior.get(row.line),shard,view,ground);
      assert(!q.reason,'new approach obstruction '+row.line);
      const old=proofs.get(row.line);
      assert(old&&!old.reason&&old.samples.length===q.samples.length);
      reviewed.push({line:row.line,homes:q.samples.length});
      if(JSON.stringify(old.samples)!==JSON.stringify(q.samples))changed.push(row.line);
    }
  }
  assert.deepEqual(new Set(all.flatMap(q=>q.stops.map(s=>s.id)).filter(k=>affected.has(k))),affected);
  return {reviewed,changed};
}

export async function clearance({root,digest,input,support,supportDigest,pool,poolDigest,progress=()=>{}}){
  const air=await airfields(),{shafts}=air;
  const scan=checked(join(root,'survey.json'),digest),{ruralTablePin}=scan;
  assert.deepEqual(ruralTablePin.pin,approved);
  const work=supportBook(support,supportDigest,digest,scan);
  const shifts=worksBook(pool,poolDigest,ruralTablePin,supportDigest);
  const service=new Map(work?.groups.map(q=>[q.key,q])??[]);
  const shifted=Map.groupBy([...(shifts?.moves??[]),...(shifts?.filled??[])],q=>q.group);
  const assets=ruralDirectory({ruralTablePin,view:{pin:approved},pin:approved,read:k=>readFileSync(join(root,k))});
  const manifest=load(join(root,ruralTablePin.key),ruralTablePin);
  const affected=new Set(),potential=new Set();
  let groups=0,calls=0,stations=0,transfers=0,plots=0,approachMin=Infinity,siteMin=Infinity;
  const details=[];
  for(const site of work?.sites??[]){
    for(const s of shafts){
      const d=gap(site.cell,s.rect);
      assert(d>0,'shared candidate plot intersects airport shaft '+s.id);
      siteMin=Math.min(siteMin,d);
    }
    plots++;
  }
  for(const ref of manifest.routes){
    const g=await assets.group(ruralSiteId(ref.group,0));
    assert(g?.key===ref.group&&g.dispatchTag===ref.tag);
    for(const old of g.stations){
      for(const shaft of shafts){
        approachMin=Math.min(approachMin,distance(old.anchor,shaft.rect));
        const result=accessBand(old,shaft.rect);
        assert.notEqual(result,'blocked','shaft on boarding path '+old.siteId);
        if(result==='review')affected.add(old.anchorId);
        if(result!=='clear')potential.add(old.anchorId);
      }
      stations++;
    }
    for(const c of g.calls){
      for(const v of trajectory(g.fleet,c.rows,shafts))details.push({...v,service:c.service});
      calls++;
    }
    if(work){
      const duty=service.get(g.key);assert.equal(g.fleet,duty.fleet);
      const trips=[...duty.paths,...(duty.workshop?[duty.workshop]:[]),...shifted.get(g.key)??[]];
      for(const trip of trips)for(const rows of recoverTrip(trip,g)){
        for(const v of trajectory(g.fleet,rows,shafts))details.push({...v,frontage:g.key});
        transfers++;
      }
    }
    groups++;if(groups%500===0)progress({groups,calls,stations,plots,transfers});
  }
  assert.equal(groups,scan.stats.groups);assert.equal(calls,scan.stats.calls);assert.equal(stations,scan.stats.stops);
  const rechecked=potential.size?recheckApproaches(air,input,potential):{reviewed:[],changed:[]};
  const summary={groups,calls,stations,shafts:shafts.length,frontageLegs:transfers,plots,
    plotBoundM:plots?mm(siteMin):null,minAnchorM:mm(approachMin),verify1000M:affected.size,
    verify2000M:potential.size,restudy:rechecked.changed.length,vehicleOverlaps:0,siteOverlaps:0};
  return {mode:'airport-shaft-overlay',pin:approved,ruralTablePin,digest,supportDigest,poolDigest,
    airportData:air.summary,owner:air.assets,shafts,summary,rechecked,
    catchmentWithin2000M:[...potential],sweeps:details,
    eligibleForUnchangedTimes:rechecked.changed.length===0,formalWrites:0};
}
if(import.meta.main){
  const [root,digest,input,out,support,supportDigest,pool,poolDigest]=process.argv.slice(2);
  assert(out&&!!support===!!supportDigest&&!!pool===!!poolDigest&&(!pool||support),
    'TABLE SURVEY_SHA INPUT OUT [FRONTAGES SHA [SHARING SHA]]');
  const result=await clearance({root,digest,input,support,supportDigest,pool,poolDigest,
    progress:q=>console.error(new Date().toISOString(),JSON.stringify(q))});
  console.log(put(out,result),result.summary);
}
