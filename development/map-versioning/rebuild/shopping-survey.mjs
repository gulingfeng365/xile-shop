// Offline compiler for the immutable exception list. Inputs are the local
// clusters, earlier rail measurements, follow-up clusters and reach audit.
// The public bundle re-resolves every permanent door and station each time.
// CITY_NATIONAL=1 node shopping-survey.mjs LOCAL-MEMBERS EXISTING PRIORITY-MEMBERS REACH OUTPUT [LATER-MEMBERS...]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {buildingPrefix,newBuildingId} from '../../../site/city2d-map-contract.js';
import {surveyStoreId,lodgingFollowup} from './shopping-targets.mjs';
import {hash} from './artifact.mjs';

function read(path){
  const rows=readFileSync(path,'utf8').trim().split('\n').map(s=>JSON.parse(s));
  const header=rows.shift(),footer=rows.pop();
  assert.ok(header.pin?.revision&&footer.stats);
  return {header,rows,stats:footer.stats};
}

export function compressDoors(place,ids){
  const serial=[],legacy=[],prefix=buildingPrefix(place);
  for(const id of ids){
    if(id.startsWith(prefix)){
      const n=parseInt(id.slice(prefix.length),36);
      assert.equal(newBuildingId(place,n),id);serial.push(n);
    }else{
      assert.ok(!id.startsWith('xlb-'),'cross-settlement serial '+id);
      legacy.push(id);
    }
  }
  serial.sort((a,b)=>a-b);
  const runs=[];
  for(const n of serial){
    if(runs.length&&runs.at(-2)+runs.at(-1)===n)runs[runs.length-1]++;
    else runs.push(n,1);
  }
  return [runs,legacy.sort()];
}

export function shoppingSurvey(local,existing,extra,reach,output,...followup){
  const a=read(local),b=read(existing),c=read(extra),d=read(reach);
  assert.deepEqual(a.header.pin,b.header.pin);
  assert.deepEqual(c.header,d.header);
  const assigned=new Set(),groups=new Map();
  function receive(district,place,service,ids){
    assert.ok(ids.length);
    const key=JSON.stringify([district,place,service]);
    if(!groups.has(key))groups.set(key,{district,place,service,doors:[]});
    const {doors}=groups.get(key);
    for(const id of ids){
      assert.ok(!assigned.has(id),'duplicate shopping assignment '+id);
      doors.push(id);assigned.add(id);
    }
  }
  for(const row of a.rows)receive(row.district,row.settlement,row.sourceDoor,row.members.map(m=>m[0]));
  assert.equal(assigned.size,a.stats.homes);
  for(const r of b.rows)for(const v of r.rail)receive(r.district,r.place,[v.line,v.gate,v.exit,v.goal],[v.id]);
  assert.equal(assigned.size,b.stats.homes);
  for(const r of c.rows){
    if(r.reason==='planned-passage')continue;
    assert.ok(r.sourceDoor);
    receive(r.district,r.settlement,r.sourceDoor,r.members.map(m=>m[0]));
  }
  assert.equal(assigned.size,b.stats.homes+c.stats.homes+c.stats.deferredStations);
  for(const r of d.rows)for(const [home,,entry,,exit,shop] of r.rail){
    const use=r.paths.find(v=>v[1]===entry&&v[2]===exit&&v[3]===shop);
    receive(r.district,r.place,use.slice(0,4),[home]);
  }
  assert.equal(assigned.size,b.stats.homes+c.stats.homes+c.stats.deferredStations+d.stats.unresolved.rail);
  const bases=[a.header.pin,c.header.pin],order=[...groups.keys()].sort();
  // Preserve all existing route slots. Each later survey may only add new
  // homes supported by an independently selected physical source.
  for(const file of followup){
    const next=read(file),before=assigned.size,previous=groups.size;
    assert.equal(next.header.scenario.status,'bundle');
    if(next.header.scope==='crossings'&&next.rows.every(r=>Array.isArray(r.rail))){
      // A crossing may make a previous line usable by new homes. Keep
      // that exact gate and store instead of adding a redundant branch.
      for(const r of next.rows)if(r.kind!=='rural')for(const [home,,entry,,exit,shop] of r.rail){
        if(assigned.has(home))continue;
        const route=r.paths.find(v=>v[1]===entry&&v[2]===exit&&v[3]===shop);
        assert.ok(route);
        receive(r.district,r.place,route.slice(0,4),[home]);
      }
    }else{
      assert.equal(next.stats.deferredPassages+next.stats.deferredStations,0);
      for(const r of next.rows){
        assert.ok(r.kind==='local'&&r.sourceDoor&&r.maxWalkM<=500&&r.members.length);
        receive(r.district,r.settlement,r.sourceDoor,r.members.map(m=>m[0]));
      }
      assert.equal(assigned.size,before+next.stats.homes);
      assert.equal(groups.size,previous+next.stats.groups);
    }
    order.push(...[...groups.keys()].slice(previous).sort());
    if(!bases.some(p=>p.manifestDigest===next.header.pin.manifestDigest))bases.push(next.header.pin);
  }
  // Retain previous slot ordering. A newer upstream survey may already
  // have assigned an affected door. Never allocate it a second time.
  for(const [district,place,anchor,serials] of lodgingFollowup()){
    const door=n=>newBuildingId(place,parseInt(n,36)),service=door(anchor);
    const missing=serials.split(' ').map(door).filter(id=>!assigned.has(id));
    if(!missing.length)continue;
    assert.ok(groups.has(JSON.stringify([district,place,service])),'missing measured lodging follow-up');
    receive(district,place,service,missing);
  }
  const districts={};
  for(const key of order){
    const {district,place,service,doors}=groups.get(key);
    if(typeof service==='string')assert.ok(doors.includes(service),'missing source door '+service);
    const route=Array.isArray(service)?[...service.slice(0,3),surveyStoreId(district,service[3])]:service;
    (districts[district]??=[]).push([place,route,...compressDoors(place,doors)]);
  }
  const source={format:1,bases,homes:assigned.size,districts};
  const digest=hash(source);
  if(output){
    const records=Object.entries(districts).map(([id,rows])=>JSON.stringify(id)+':[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]');
    const header=JSON.stringify({...source,districts:undefined,digest});
    writeFileSync(output,header.slice(0,-1)+',"districts":{\n'+records.join(',\n')+'\n}}\n',{flag:'wx'});
  }
  return {homes:assigned.size,groups:groups.size,districts:Object.keys(districts).length,digest};
}

if(import.meta.main)console.log(JSON.stringify(shoppingSurvey(...process.argv.slice(2)),null,2));
