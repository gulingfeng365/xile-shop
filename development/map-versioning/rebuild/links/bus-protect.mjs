// Build a detached strict subset of the pinned table. Drop an entire shared
// vehicle if any one section lacks a continuous separation proof, including
// all of its curb references. Never alter surviving passenger clocks or ids.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {busManifest,busRoot,busFormat,busSiteId} from './bus-reader.mjs';
import {cityBusEvidence} from './bus-reschedule.mjs';

const raw=q=>Buffer.from(JSON.stringify(q));
const sha=b=>createHash('sha256').update(b).digest('hex');
const ref=(key,b)=>({key,bytes:b.length,digest:sha(b)});
function verified(read,r){
  assert.match(r.key,/^links\/bus-map\/(manifest|c-\d{2}|r-\d{4})\.json$/);
  const b=read(r.key);
  assert.ok(b.length<=1_000_000&&b.length===r.bytes&&sha(b)===r.digest);
  return b;
}
function proof({bytes,digest},pin){
  assert.equal(sha(bytes),digest);
  const q=JSON.parse(bytes);
  assert.deepEqual(q.pin,pin);
  return q;
}
export function protectedSelection(m,anchor,checks){
  assert.ok(checks.length===1||checks.length===2);
  const blocked=new Map(),total=m.routes.length,add=m.stats.shortTurns??0;
  assert.equal(checks.length,add?2:1);
  const all=new Map(m.routes.map(r=>[r.group,r]));
  assert.equal(all.size,total);assert.equal(total,m.stats.groups);
  for(const [i,p] of checks.entries()){
    const q=proof(p,m.pin);
    const prior=i?total-add:0,n=i?total:total-add;
    assert.equal(q.groups,n);assert.equal(q.checked,n-prior);
    assert.equal(q.busPairs,n*(n-1)/2-prior*(prior-1)/2);
    assert.equal(q.tramPairs,63*(n-prior));assert.ok(q.minBusM>0&&q.tramLaneGapM>0&&q.tramSetGapM>0);
    if(i===checks.length-1)assert.equal(q.digest,anchor.digest);
    assert.equal(!!q.addedEvidence,!!i);
    assert.deepEqual(q.errors,q.checks.filter(r=>!(r.clearanceM>1e-5/24)));
    for(const row of q.errors){
      const route=all.get(row.group);
      assert.ok(route&&route.city===row.tramCity&&!!route.shortTurn===!!i);
      assert.notEqual(route.group,'silver-bus:01');
      blocked.set(route.group,row);
    }
  }
  assert.ok(blocked.size>0&&blocked.size<total);
  return blocked;
}

export function protectBusRows({read,write,anchor,checks}){
  assert.equal(anchor.key,busManifest);
  const m=JSON.parse(verified(read,anchor));
  assert.equal(m.format,busFormat);assert.deepEqual(m.pin,anchor.pin);
  const blocked=protectedSelection(m,anchor,checks);
  const routes=[],cities=[],names=new Map(),suspended=[];
  const refs=new Map(m.routes.map(r=>[r.key,r]));
  const stats={groups:0,services:0,calls:0,stops:0,journeys:0,unavailable:{}};
  const n=m.stats.groups+Object.values(m.stats.unavailable).reduce((sum,v)=>sum+v,0);
  for(let i=0;i<n;i++){
    const id=String(i).padStart(4,'0'),key=busRoot+'r-'+id+'.json',path='survey/'+id+'.json';
    const b=read(path),q=JSON.parse(b),r=refs.get(key);
    assert.equal(q.id,id);assert.equal(q.source,m.source);assert.equal(!!r,q.status==='verified');
    if(!r){
      assert.ok(['owner','clearance','berth','district','geometry'].includes(q.status));
      stats.unavailable[q.status]=(stats.unavailable[q.status]??0)+1;
      write(path,b);continue;
    }
    assert.equal(q.key,r.group);assert.equal(q.city,r.city);assert.equal(q.digest,r.digest);
    assert.equal(q.legs*2,r.calls);assert.equal(q.stations.length,r.stops);
    assert.equal(r.stops,1+r.calls/2);
    const data=verified(read,r),hit=blocked.get(q.key);
    for(const s of q.stations){
      assert.ok(!names.has(s[0])&&s[0]===busSiteId(q.key,s[1]));
      names.set(s[0],{s,city:r.city,keep:!hit});
    }
    if(hit){
      const {source,before,review}=q;
      const detail=[hit.service,'tram-clearance',{tramCity:hit.tramCity,basis:r.digest}];
      write(path,raw({id,key:q.key,source,before,review,legs:q.shortTurn?.total??q.legs,status:'clearance',detail}));
      stats.unavailable.clearance=(stats.unavailable.clearance??0)+1;
      suspended.push({id,group:q.key,city:q.city,services:q.legs,stops:r.stops,detail});
      continue;
    }
    write(path,b);write(key,data);routes.push(r);
    stats.groups++;stats.services+=q.legs;stats.calls+=r.calls;
    stats.stops+=r.stops;stats.journeys+=r.stops*(r.stops-1);
    if(r.shortTurn){
      stats.shortTurns=(stats.shortTurns??0)+1;
      stats.suspendedSections=(stats.suspendedSections??0)+q.shortTurn.total-q.legs;
    }else if(r.timetableTag)stats.rescheduled=(stats.rescheduled??0)+1;
  }
  assert.equal(routes.length+blocked.size,m.routes.length);
  assert.equal(suspended.length,blocked.size);assert.equal(names.size,m.stats.stops);
  for(const c of m.cities){
    const doc=JSON.parse(verified(read,c)),stops=[];
    assert.equal(doc.city,c.city);assert.equal(doc.stops.length,c.stops);
    for(const row of doc.stops){
      const s=names.get(row[0]);assert.equal(s.city,c.city);
      assert.deepEqual(row.slice(0,4),s.s);names.delete(row[0]);
      if(s.keep)stops.push(row);
    }
    if(!stops.length)continue;
    const x=stops.map(s=>s[2]),y=stops.map(s=>s[3]);
    const bounds=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
    const b=raw({city:c.city,stops});assert.ok(b.length<=c.bytes);
    write(c.key,b);cities.push({...ref(c.key,b),city:c.city,bounds,stops:stops.length});
  }
  assert.equal(names.size,0);
  const out={...m,stats,cities,routes},data=raw(out);
  assert.ok(data.length<=1_000_000);
  const next={pin:m.pin,...ref(busManifest,data)};
  write(busManifest,data);
  const byCity=cityBusEvidence(out),files=[next,...routes,...cities];
  const evidence={anchor:next,prior:anchor,source:m.source,stats,cities:byCity,
    separation:checks.map(q=>q.digest),suspended,files:files.length,
    bytes:files.reduce((sum,r)=>sum+r.bytes,0),largest:Math.max(...files.map(r=>r.bytes))};
  write('links-bus-pin.json',raw(next));write('links-bus-evidence.json',raw(evidence));
  return evidence;
}
if(import.meta.main){
  const [input,pinPath,output,base,first,delta,second,...rest]=process.argv.slice(2);
  assert.ok(input&&pinPath&&output&&base&&first&&!!delta===!!second&&!rest.length,
    'bus-protect.mjs ROOT PIN NEW_ROOT SEPARATION SHA [DELTA_SEPARATION DELTA_SHA]');
  const root=resolve(input),out=resolve(output);
  assert.ok(root!==out&&(!existsSync(out)||!readdirSync(out).length));
  mkdirSync(join(out,busRoot),{recursive:true});mkdirSync(join(out,'survey'));
  const checks=[{bytes:readFileSync(base),digest:first}];
  if(delta)checks.push({bytes:readFileSync(delta),digest:second});
  const report=protectBusRows({read:key=>readFileSync(join(root,key)),write:(key,bytes)=>writeFileSync(join(out,key),bytes,{flag:'wx'}),
    anchor:JSON.parse(readFileSync(pinPath)),checks});
  const {anchor,stats,bytes,files,largest}=report;
  console.log(JSON.stringify({anchor,stats,bytes,files,largest}));
}
