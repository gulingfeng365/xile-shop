// Serialization for a detached survey only. The release owner must choose
// the accepted map, coverage, rights and schedule, then pin the exact bytes.
// This module never writes to a live asset directory or signs a launch.
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {requirePin} from '../../../../../site/city2d-map-contract.js';
import {hash,encode,sha} from '../../artifact.mjs';
import {ruralReplacements} from './replacement.mjs';
import {dispatchTag,validRuralGroup,ruralManifest,ruralRoot,ruralFormat} from './reader.mjs';

export const groupKey=anchors=>'f'+hash(anchors).slice(0,16);

export async function ruralPack(pin,groups,write){
  requirePin(pin);
  assert(Array.isArray(groups)&&groups.length>0&&groups.length<=9999);
  assert(typeof write==='function');
  const routes=[],cities=[],byCity=new Map(),ids=new Set(),stops=new Set(),ownership=new Set(),services=new Set();
  const conversions=new Set();
  const sorted=groups.slice().sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
  let largest=0,files=0,total=0;
  function put(key,data){
    const bytes=encode(data);
    assert(bytes.length<=1_000_000,key+' is too large');
    files++;total+=bytes.length;largest=Math.max(largest,bytes.length);
    const ref={key,digest:sha(bytes),bytes:bytes.length};
    write(key,bytes);
    return ref;
  }
  for(const group of sorted){
    assert(validRuralGroup(group)&&!ids.has(group.key)&&group.dispatchTag===await dispatchTag(group));
    ids.add(group.key);
    const {key,city,dispatchTag:tag}=group;
    for(const vehicle of group.vehicles){
      assert(!ownership.has(vehicle));ownership.add(vehicle);
    }
    for(const c of group.calls){
      assert(!services.has(c.service));services.add(c.service);
    }
    if(!byCity.has(city))byCity.set(city,[]);
    for(const [index,s] of group.stations.entries()){
      assert(!stops.has(s.siteId));stops.add(s.siteId);
      byCity.get(city).push([s.siteId,s.name,...s.street,s.service,s.anchorId,s.anchor,
        group.calls.find(c=>c.from===index).name,group.fleet,Math.ceil(group.period/group.vehicles.length),s.approach]);
    }
    const bytes=encode(group),z=gzipSync(bytes,{level:9});
    assert(bytes.length<=4_000_000);
    const file=put(ruralRoot+'g-'+key.slice(1)+'.json',{codec:'gzip',data:z.toString('base64')});
    const lines=ruralReplacements(group).map(q=>q.lineId);
    for(const id of lines){
      assert(!conversions.has(id));conversions.add(id);
    }
    routes.push({group:key,city,tag,raw:bytes.length,lines,...file});
  }
  for(const [city,stops] of [...byCity].sort(([a],[b])=>a-b)){
    const x=stops.map(s=>s[2]),y=stops.map(s=>s[3]);
    const bounds=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
    const file=put(ruralRoot+'c-'+String(city).padStart(2,'0')+'.json',{city,stops});
    cities.push({city,stops:stops.length,bounds,...file});
  }
  const stats={conversions:conversions.size,groups:groups.length,cities:cities.length,vehicles:ownership.size,stops:stops.size,calls:services.size};
  const file=put(ruralManifest,{format:ruralFormat,pin,stats,cities,routes});
  return {ruralTablePin:{...file,pin},stats,files,total,largest};
}
