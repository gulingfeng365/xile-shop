// Compare the actual signed movements to the envelopes used by the
// independent rural planner. A short-turn extension may reuse the checked
// base and request only its new rows. This does not test inter-bus timing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {reserveOwners} from '../corridors/rural/conflicts.mjs';
import {busManifest} from './bus-reader.mjs';
import {transitSize} from '../../../../site/city2d-vehicles.js';
import {busFleet} from '../../../../site/city2d-rebuild-link-bus.js';
import {metre} from '../../../../site/city2d-grid.js';

const sha=b=>createHash('sha256').update(b).digest('hex');
export function sweptReserve(group,owner){
  assert.equal(owner.id,group.key);
  const bus=busFleet(group.fleet);
  assert.ok(bus&&(!group.fleet||group.fleet==='v-city'));
  const [l,w]=transitSize['公交'];
  const radius=Math.max(Math.hypot(l,w),Math.hypot(bus.length,bus.width))/2;
  // The sampler interpolates positions linearly between rows while the
  // heading turns. The endpoint hull plus the half-diagonal bounds every
  // corner continuously, including angles not recorded in a sample.
  let margin=Infinity,rows=0;
  for(const c of group.calls)for(const [,x,y] of c.rows){
    margin=Math.min(margin,x-owner.left,owner.right-x,y-owner.top,owner.bottom-y);
    rows++;
  }
  assert.ok(rows>0&&Number.isFinite(margin));
  return {id:group.key,city:group.city,rows,radiusM:radius/metre,marginM:(margin-radius)/metre};
}
export function auditBusReserve(read,anchor,{shortTurns=false}={}){
  assert.equal(anchor.key,busManifest);
  const bytes=read(anchor.key);
  assert.equal(bytes.length,anchor.bytes);assert.equal(sha(bytes),anchor.digest);
  const m=JSON.parse(bytes),ref=new Map(reserveOwners().filter(o=>o.kind==='bus').map(o=>[o.id,o]));
  assert.deepEqual(m.pin,anchor.pin);assert.equal(m.routes.length,m.stats.groups);
  const rows=[];
  for(const r of m.routes){
    if(shortTurns&&!r.shortTurn)continue;
    assert.match(r.key,/^links\/bus-map\/r-\d{4}\.json$/);
    const data=read(r.key);
    assert.equal(sha(data),r.digest);assert.equal(data.length,r.bytes);
    const packed=JSON.parse(data);
    assert.equal(packed.codec,'gzip');assert.ok(r.raw>0&&r.raw<=6_000_000);
    const payload=gunzipSync(Buffer.from(packed.data,'base64'),{maxOutputLength:r.raw});
    assert.equal(payload.length,r.raw);
    const group=JSON.parse(payload);
    assert.equal(group.key,r.group);assert.equal(group.city,r.city);assert.equal(group.calls.length,r.calls);
    assert.equal(!!group.shortTurn,!!r.shortTurn);
    rows.push({...sweptReserve(group,ref.get(r.group)),digest:r.digest});
  }
  assert.ok(rows.length>0);
  if(shortTurns)assert.equal(rows.length,m.stats.shortTurns);
  const outside=rows.filter(r=>r.marginM<0);
  return {pin:m.pin,digest:anchor.digest,shortTurns,groups:rows.length,owners:ref.size,
    samples:rows.reduce((n,q)=>n+q.rows,0),minMarginM:Math.min(...rows.map(q=>q.marginM)),outside,rows};
}
if(import.meta.main){
  const [root,pin,flag,...unknown]=process.argv.slice(2);
  assert.ok(root&&pin&&!unknown.length&&(!flag||flag==='--short-turns'),
    'bus-reserve.mjs ROOT INDEPENDENT_PIN [--short-turns]');
  const report=auditBusReserve(key=>readFileSync(join(root,key)),JSON.parse(readFileSync(pin)),{shortTurns:!!flag});
  console.log(JSON.stringify(report));
  if(report.outside.length)process.exitCode=1;
}
