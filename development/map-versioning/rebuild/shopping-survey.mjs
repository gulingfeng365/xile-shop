// Offline compiler for the immutable exception list. Inputs are the local
// clusters, earlier rail measurements, follow-up clusters and reach audit.
// The public bundle re-resolves every permanent door and station each time.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {buildingPrefix,newBuildingId} from '../../../site/city2d-map-contract.js';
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

export function shoppingSurvey(local,existing,extra,reach,output){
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
  const districts={};
  for(const key of [...groups.keys()].sort()){
    const {district,place,service,doors}=groups.get(key);
    if(typeof service==='string')assert.ok(doors.includes(service),'missing source door '+service);
    (districts[district]??=[]).push([place,service,...compressDoors(place,doors)]);
  }
  const source={format:1,bases:[a.header.pin,c.header.pin],homes:assigned.size,districts};
  const digest=hash(source);
  if(output){
    const records=Object.entries(districts).map(([id,rows])=>JSON.stringify(id)+':[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]');
    const header=JSON.stringify({...source,districts:undefined,digest});
    writeFileSync(output,header.slice(0,-1)+',"districts":{\n'+records.join(',\n')+'\n}}\n',{flag:'wx'});
  }
  return {homes:assigned.size,groups:groups.size,districts:Object.keys(districts).length,digest};
}

if(import.meta.main)console.log(JSON.stringify(shoppingSurvey(...process.argv.slice(2)),null,2));
