// CITY_NATIONAL=1 node rail-link-audit.mjs BUNDLE [OUTPUT.json] [--verify]
// Without --verify an unconnected engineering candidate can be surveyed.
// Verification always reads the installed links and never attaches any.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {hash,railSurvey,readArtifact} from './artifact.mjs';
import {hydrography} from './settlement-audit.mjs';
import {planRailLinks} from './rail-link.mjs';
import {auditRailClearance} from './rail-link-check.mjs';
import {auditRailTimings} from './rail-link-timing.mjs';

const compare=(a,b)=>a<b?-1:a>b?1:0;
export function verifyInstalledLinks(shard,ctx,planned,pin){
  const stations=new Map(),actual=[],ids=new Set();
  let lines=0,multiStationLines=0;
  for(const line of shard.metro.lines){
    const served=new Set();
    for(const s of line.stations){
      assert.ok(!stations.has(s.id),'duplicate station '+s.id);
      stations.set(s.id,{line,s});
      assert.ok(s.transfers===undefined||Array.isArray(s.transfers),'invalid transfer list '+s.id);
      for(const e of s.exits??[])assert.equal(e.transfers,undefined,'secondary entrance claims an interchange '+e.id);
      if(s.transfers?.length){ids.add(s.id);served.add(s.id)}
    }
    if(served.size)lines++;
    if(served.size>1)multiStationLines++;
    if(shard.metro.crossTown?.includes(line.id)){
      const targets=new Set(line.stations.flatMap(s=>(s.transfers??[]).map(t=>t.lineId)));
      assert.ok(served.size>=2&&targets.size>=2,'missing onward destinations '+line.id);
    }
  }
  for(const [a,{line,s}] of stations)for(const record of s.transfers??[]){
    const {stationId:b,viaM,via=[]}=record,goal=stations.get(b);
    assert.ok(goal&&goal.line!==line&&goal.line.id===record.lineId&&goal.line.name===record.lineName&&
      goal.s.name===record.stationName&&viaM===12&&Array.isArray(via),'stale interchange target '+a);
    assert.deepEqual(record.shaft,goal.s.shaft,'stale interchange shaft '+b);
    const back=goal.s.transfers?.filter(t=>t.stationId===a);
    assert.equal(back?.length,1,'missing reciprocal transfer '+a);
    assert.deepEqual(back[0].via??[],via.toReversed(),'misdirected transfer '+a);
    if(a<b)actual.push(via.length?{a,b,viaM,via}:{a,b,viaM});
  }
  actual.sort((a,b)=>compare(a.a,b.a)||compare(a.b,b.b));
  assert.deepEqual(actual,planned.links,'unverified interchange list '+shard.district);
  const {stats}=planned;
  assert.equal(lines,stats.lines);assert.equal(ids.size,stats.stations);
  assert.equal(multiStationLines,stats.multiStationLines);
  const survey=auditRailClearance(shard,ctx,actual);
  const timing=auditRailTimings(shard,actual,pin);
  for(const k of ['corridors','hubs','metres'])assert.equal(survey[k],stats[k]);
  for(const k of ['maxTransferM','maxTransferMs'])assert.equal(timing[k],stats[k]);
  assert.equal(timing.directions,2*actual.length);
  return {directions:timing.directions,secondary:survey.secondary,projectedBuildings:survey.projectedBuildings,
    bent:survey.bent,corners:survey.corners};
}

export function surveyRailLinks(artifact,{verify=false}={}){
  const path=new URL('../../../design/world/administrative-boundaries.geojson',import.meta.url);
  const bounds=new Map(JSON.parse(readFileSync(path)).features.map(f=>[f.id,f.geometry]));
  const water=hydrography(),stats={districts:0,connectedDistricts:0},districts={},pins=new Set();
  const approved=[];
  for(const {id,summary} of artifact.manifest.districts){
    const shard=artifact.district(id),ctx={boundary:bounds.get(id),water};
    const q=planRailLinks(shard,ctx);
    if(verify){
      const measured=verifyInstalledLinks(shard,ctx,q,artifact.pin);
      const expected={connectionPairs:q.stats.links,connectionPassages:q.stats.corridors,
        connectionLengthM:q.stats.metres,transferLines:q.stats.lines,multiTransferLines:q.stats.multiStationLines,
        transferPlatforms:q.stats.stations};
      for(const [k,v] of Object.entries(expected))assert.equal(summary.streets[k],v,id+' '+k);
      Object.assign(q.stats,measured);
      approved.push(...q.links);
    }
    districts[id]=q;
    const local=new Set(q.links.flatMap(l=>[l.a,l.b]));
    assert.equal(local.size,q.stats.stations);
    for(const key of local){
      assert.ok(!pins.has(key),'duplicate station ID '+key);pins.add(key);
    }
    stats.districts++;
    if(q.links.length)stats.connectedDistricts++;
    for(const [k,v] of Object.entries(q.stats)){
      stats[k]=k.startsWith('max')?Math.max(v,stats[k]??0):v+(stats[k]??0);
    }
  }
  stats.metres=Math.round(stats.metres*1000)/1000;
  const data={pin:artifact.pin,stats,districts,protectedStations:[...pins].sort()};
  if(verify){
    data.linkDigest=hash(approved);
    assert.equal(data.linkDigest,railSurvey(artifact.manifest)?.linkDigest,'unverified national transfer inventory');
  }
  return data;
}
if(import.meta.main){
  const args=process.argv.slice(2),verify=args.includes('--verify');
  const [root,out,...extra]=args.filter(a=>a!=='--verify');
  assert.ok(root&&!extra.length&&!out?.startsWith('--'),'expected BUNDLE [OUTPUT.json] [--verify]');
  const data=surveyRailLinks(readArtifact(root),{verify});
  readArtifact(root,data.pin);
  if(out)writeFileSync(out,JSON.stringify(data)+'\n',{flag:'wx'});
  console.log(JSON.stringify({...(verify?{linkDigest:data.linkDigest}:{}),...data.stats}));
}
