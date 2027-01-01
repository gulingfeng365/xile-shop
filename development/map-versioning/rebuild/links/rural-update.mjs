// Audit only the changed feeders of a capacity-only replacement. Verify
// the old timetable, path, approved anchor and vehicle count for every
// replacement before exercising all new doors, ticket slots and arrivals.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {busFleet} from '../../../../site/city2d-rebuild-link-bus.js';
import {ruralManifest} from '../corridors/rural/reader.mjs';
import {auditRuralLinks} from './rural-audit.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
function read(root,pin){
  const bytes=ref=>{
    const b=readFileSync(join(root,ref.key));
    assert.equal(hash(b),ref.digest);
    assert.equal(b.length,ref.bytes);return b;
  };
  assert.equal(pin.key,ruralManifest);
  const m=JSON.parse(bytes(pin));
  assert.deepEqual(m.pin,pin.pin);
  return {m,body:i=>{
    const ref=m.routes[i];assert.match(ref.key,/^links\/rural-map\/g-[a-f0-9]{16}\.json$/);
    const x=JSON.parse(bytes(ref));
    assert.ok(x.codec==='gzip'&&ref.raw>0&&ref.raw<=6_000_000);
    const blob=gunzipSync(Buffer.from(x.data,'base64'),{maxOutputLength:ref.raw});
    assert.equal(blob.length,ref.raw);return JSON.parse(blob);
  }};
}
export function replacement(old,next){
  const common=g=>{
    const {fleet,vehicleId,vehicles,dispatchTag,stations,...q}=g;
    assert.ok(vehicles.length>0&&vehicles[0]===vehicleId&&new Set(vehicles).size===vehicles.length);
    return {...q,slots:vehicles.length,stations:stations.map(({door,...station})=>station)};
  };
  assert.deepEqual(common(old),common(next));
  const before=busFleet(old.fleet),after=busFleet(next.fleet);
  assert.ok(after.capacity>before.capacity);
  assert.notEqual(old.dispatchTag,next.dispatchTag);
  return {group:old.key,oldFleet:old.fleet,fleet:next.fleet,capacity:after.capacity,
    slots:next.vehicles.length,stops:next.stations.length,periodMs:next.period};
}

export async function changedRuralLinks(base,previous,root,pin){
  const a=read(base,previous),b=read(root,pin);
  assert.deepEqual(a.m.pin,b.m.pin);assert.deepEqual(a.m.stats,b.m.stats);
  assert.equal(a.m.routes.length,b.m.routes.length);
  const changes=[],indices=[];
  for(const [i,r] of a.m.routes.entries()){
    const s=b.m.routes[i];
    if(r.digest===s.digest){assert.deepEqual(r,s);continue}
    assert.ok(r.group===s.group&&r.city===s.city&&r.tag!==s.tag);
    assert.deepEqual(r.lines,s.lines);
    indices.push(i);changes.push(replacement(a.body(i),b.body(i)));
  }
  assert.ok(indices.length);
  const report=await auditRuralLinks(root,pin,{indices});
  return {...report,previous:previous.digest,changes};
}
if(import.meta.main){
  const [base,first,root,last,...extra]=process.argv.slice(2);
  assert.ok(base&&first&&root&&last&&!extra.length,
    'rural-update.mjs PREVIOUS PREVIOUS_SURVEY_SHA ROOT NEW_SURVEY_SHA');
  const anchor=(root,digest)=>{
    const file=readFileSync(join(root,'survey.json'));
    assert.equal(hash(file),digest);
    return JSON.parse(file).ruralTablePin;
  };
  const q=await changedRuralLinks(base,anchor(base,first),root,anchor(root,last));
  console.log(JSON.stringify(q));
  if(q.errors.length)process.exitCode=1;
}
