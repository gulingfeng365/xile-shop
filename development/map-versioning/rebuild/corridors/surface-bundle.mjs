// Local, read-only review of an *independently* anchored owner package.
// The exclusion proof applies only to the exact reviewed timetable.
// Unchanged group digests may reuse witnesses; a changed curb or clock
// must not inherit an old passenger proof.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {sha,hash} from '../artifact.mjs';
import {approved,checked} from './evidence.mjs';

function readRef(root,ref){
  assert(/^links\/bus-map\/(manifest|c-\d{2}|r-\d{4})\.json$/.test(ref.key));
  const bytes=readFileSync(join(root,ref.key));
  assert(bytes.length<=1_000_000&&bytes.length===ref.bytes);
  assert.equal(sha(bytes),ref.digest);return JSON.parse(bytes);
}
export function cityBuses(root,pinDigest,base=null){
  const anchor=checked(join(root,'links-bus-pin.json'),pinDigest);
  assert.deepEqual(anchor.pin,approved);assert.equal(anchor.key,'links/bus-map/manifest.json');
  const m=readRef(root,anchor);
  assert.equal(m.format,'world63-bus-table-v1');assert.deepEqual(m.pin,approved);
  const stops=new Map(),routes=new Map(),city=new Set();
  for(const r of m.cities){
    assert(!city.has(r.city));city.add(r.city);
    const c=readRef(root,r);
    assert.equal(c.city,r.city);assert.equal(c.stops.length,r.stops);
    const [west,north,east,south]=r.bounds;
    for(const row of c.stops){
      const [id,name,x,y,service,routeName,fleet,headwayMs]=row;
      assert(x>=west&&x<=east&&y>=north&&y<=south);
      assert(name&&id&&service&&routeName&&!stops.has(id));
      stops.set(id,{siteId:id,name,point:[x,y],city:r.city,service,routeName,fleet,headwayMs});
    }
  }
  function group(key){
    const ref=routes.get(key);assert(ref?.raw>0&&ref.raw<=6_000_000);
    const raw=readRef(root,ref);
    assert.equal(raw.codec,'gzip');
    const bytes=gunzipSync(Buffer.from(raw.data,'base64'),{maxOutputLength:ref.raw});
    assert.equal(bytes.length,ref.raw);
    const g=JSON.parse(bytes);assert.equal(g.key,key);assert.equal(g.city,ref.city);
    assert.equal(g.calls.length,ref.calls);assert.equal(g.stations.length,ref.stops);
    return g;
  }
  const members=new Map();
  for(const ref of m.routes){
    assert(!routes.has(ref.group));routes.set(ref.group,ref);
    let signs;
    if(base?.routes.get(ref.group)?.digest===ref.digest){
      readRef(root,ref);assert.deepEqual(ref,base.routes.get(ref.group));
      signs=base.members.get(ref.group).map(s=>({siteId:s.siteId,name:s.name,street:s.point}));
    }else signs=group(ref.group).stations;
    const lines=[];
    for(const s of signs){
      const q=stops.get(s.siteId);
      assert(q&&!q.group&&q.name===s.name&&q.city===ref.city);
      assert.deepEqual(q.point,s.street);
      q.group=ref.group;lines.push(q);
    }
    members.set(ref.group,lines);
  }
  assert.equal(m.stats.groups,routes.size);assert.equal(m.stats.stops,stops.size);
  for(const q of stops.values())assert(routes.has(q.group));
  return {root,anchor,source:m.source,routes,stops,members,group,stats:m.stats};
}
export function exclusions(base,file,digest){
  const review=checked(file,digest);
  assert.deepEqual(review.pin,approved);
  assert.equal(review.digest,base.anchor.digest);
  assert.equal(review.groups,base.routes.size);assert.equal(review.checked,base.routes.size);
  const held=new Set(review.errors.map(e=>e.group));
  assert.equal(held.size,review.errors.length);
  for(const q of review.errors){
    assert(base.routes.has(q.group)&&q.clearanceM===0&&q.service);
    assert.equal(q.tramCity,base.routes.get(q.group).city);
    assert(review.checks.some(s=>s.group===q.group&&s.k===q.k&&s.service===q.service&&s.clearanceM===0));
  }
  return held;
}
export function changeSet(base,next,held){
  assert.deepEqual(next.anchor.pin,base.anchor.pin);
  assert.equal(next.source,base.source);
  const removed=[],added=[],kept=[],changed=[];
  for(const [key,r] of base.routes){
    const now=next.routes.get(key);
    if(!now){removed.push(key);continue}
    if(now.digest!==r.digest){changed.push(key);continue}
    assert(!held.has(key),'held group present unchanged '+key);
    assert.deepEqual(next.members.get(key),base.members.get(key));
    kept.push(key);
  }
  for(const key of next.routes.keys())if(!base.routes.has(key))added.push(key);
  return {removed,added,kept,changed};
}

export function activeStops(runtime,book,held=new Set()){
  const sites=[];
  for(const q of book.stops.values()){
    if(held.has(q.group))continue;
    const district=runtime.view.districtAt(...q.point);assert(district);
    sites.push({mode:'bus',key:q.group,siteId:q.siteId,point:q.point,name:q.name,district,city:q.city});
  }
  for(const s of runtime.tram.tramSites){
    const v=runtime.tram.tramSite(runtime.original,s.siteId);
    assert(v&&v.service===s.service&&v.name===s.name&&v.city===s.city);
    const district=runtime.view.districtAt(...v.point);assert(district);
    sites.push({mode:'tram',key:s.service,siteId:s.siteId,point:v.point,name:v.name,district,city:v.city});
  }
  assert.equal(new Set(sites.map(q=>q.siteId)).size,sites.length);
  return sites;
}
export const siteDigest=q=>hash(q.map(v=>[v.mode,v.siteId,v.point,v.key,v.name,v.district,v.city]));
export function districtGeometry(active,base,held,runtime){
  const old=[],byDistrict=Map.groupBy(active,q=>q.district);
  for(const key of held)for(const q of base.members.get(key)){
    const district=runtime.view.districtAt(...q.point);assert(district);
    old.push({...q,district});
  }
  return {byDistrict,old:Map.groupBy(old,q=>q.district)};
}
