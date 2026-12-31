// Offline, conservative proof for independent urban services. No timetable
// alignment is assumed. A whole tram avenue is treated as continuously
// occupied, including the articulation and both endpoints. Reuse already
// verified swept bounds. For a short-turn increment visit new pairs only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {reserveOwners} from '../corridors/rural/conflicts.mjs';
import {busFormat,busManifest} from './bus-reader.mjs';
import {rail} from '../../../../site/city2d-corridors.js';
import {metre} from '../../../../site/city2d-grid.js';
import {tramLength,transitSize} from '../../../../site/city2d-vehicles.js';
import {busFleet,turnDelta} from '../../../../site/city2d-rebuild-link-bus.js';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const distance=(a,b)=>Math.hypot(Math.max(0,a.left-b.right,b.left-a.right),Math.max(0,a.top-b.bottom,b.top-a.bottom));
const inset=(a,x,y=x)=>({left:a.left+x,right:a.right-x,top:a.top+y,bottom:a.bottom-y});
const [length,width]=transitSize['公交'];
const tramWidth=transitSize['有轨电车'][1];
const eps=1e-5;

export function tramClearance(a,b,zone,depth=0){
  // The bus centre interpolates linearly. Bound the rotation of *every*
  // corner by its swept arc about the midway heading (including wraparound).
  const delta=turnDelta(a[3],b[3]),angle=a[3]+delta/2;
  const arc=Math.hypot(length,width)*Math.abs(delta)/4;
  const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  const dx=(length*c+width*s)/2+arc,dy=(width*c+length*s)/2+arc;
  const box={left:Math.min(a[1],b[1])-dx,right:Math.max(a[1],b[1])+dx,
    top:Math.min(a[2],b[2])-dy,bottom:Math.max(a[2],b[2])+dy};
  const margin=distance(box,zone);
  if(margin>eps||depth===10)return margin;
  const m=[0,(a[1]+b[1])/2,(a[2]+b[2])/2,angle];
  return Math.min(tramClearance(a,m,zone,depth+1),tramClearance(m,b,zone,depth+1));
}

function checkBytes(read,ref){
  assert.match(ref.key,/^links\/bus-map\/(manifest|r-\d{4})\.json$/);
  const bytes=read(ref.key);
  assert.ok(bytes.length<=1_000_000&&bytes.length===ref.bytes&&sha(bytes)===ref.digest);
  return bytes;
}
function checkReserve(blob,digest,pin){
  assert.equal(sha(blob),digest);
  const q=JSON.parse(blob);assert.deepEqual(q.pin,pin);return q;
}
function service(read,ref){
  const z=JSON.parse(checkBytes(read,ref));
  assert.ok(z.codec==='gzip'&&ref.raw>0&&ref.raw<=6_000_000);
  const bytes=gunzipSync(Buffer.from(z.data,'base64'),{maxOutputLength:ref.raw});
  assert.equal(bytes.length,ref.raw);
  const group=JSON.parse(bytes),fleet=busFleet(group.fleet);
  assert.equal(group.key,ref.group);assert.equal(group.calls.length,ref.calls);
  assert.ok(fleet?.id==='v-city'&&fleet.length===length&&fleet.width===width);
  return group;
}

export function separation(read,anchor,base,extra=null){
  assert.equal(anchor.key,busManifest);
  const m=JSON.parse(checkBytes(read,anchor));
  assert.equal(m.format,busFormat);assert.deepEqual(m.pin,anchor.pin);
  const source=checkReserve(base.bytes,base.digest,m.pin);
  assert.deepEqual(source.outside,[]);assert.equal(source.rows.length,source.groups);
  const more=extra&&checkReserve(extra.bytes,extra.digest,m.pin);
  if(more){
    assert.equal(more.scope,'station-extension');
    assert.equal(more.reused.digest,source.digest);assert.deepEqual(more.errors,[]);
    assert.equal(more.added.reserve.length,m.stats.shortTurns);
  }
  assert.equal((more??source).digest,anchor.digest);
  const visited=new Map(source.rows.map(row=>[row.id,row]));
  assert.equal(visited.size,source.groups);
  const pending=new Map((more?.added.reserve??[]).map(row=>[row.id,row]));
  assert.equal(pending.size+visited.size,m.routes.length);
  const domains=reserveOwners(),buses=new Map(domains.filter(s=>s.kind==='bus').map(s=>[s.id,s]));
  const tracks=domains.filter(s=>s.kind==='tram').map(t=>({city:t.id,...inset(t,0,rail.clear-rail.offset-tramWidth/2)}));
  const groups=m.routes.map(ref=>{
    const old=visited.get(ref.group),row=old??pending.get(ref.group);
    if(old)assert.equal(ref.digest,old.digest);
    assert.ok(row&&row.city===ref.city&&!!ref.shortTurn===!old);
    assert.ok(row.marginM>0&&row.rows>0&&Number.isFinite(row.marginM));
    const zone=inset(buses.get(ref.group),row.marginM*metre);
    assert.ok(zone.left<zone.right&&zone.top<zone.bottom);
    return {ref,zone,active:!more||!old};
  });
  assert.equal(new Set(m.routes.map(r=>r.group)).size,groups.length);
  const errors=[],checks=[];
  let busPairs=0,tramPairs=0,minBus=Infinity,minTram=Infinity;
  for(const [i,a] of groups.entries()){
    for(let j=0;j<i;j++){
      const b=groups[j];if(!a.active&&!b.active)continue;
      const margin=distance(a.zone,b.zone);
      if(margin<=eps)errors.push({a:a.ref.group,b:b.ref.group});
      minBus=Math.min(minBus,margin);busPairs++;
    }
    if(!a.active)continue;
    let g;
    for(const track of tracks){
      tramPairs++;
      let clearance=distance(a.zone,track);
      if(clearance<=eps){
        g??=service(read,a.ref);clearance=Infinity;
        let peak;
        for(const call of g.calls){
          assert.ok(call.rows.length>=2);
          for(let k=1;k<call.rows.length;k++){
            const d=tramClearance(call.rows[k-1],call.rows[k],track);
            if(d<clearance){clearance=d;peak={service:call.service,k}}
            if(d<=eps)break;
          }
          if(clearance<=eps)break;
        }
        const row={group:g.key,tramCity:track.city,clearanceM:clearance/metre,...peak};
        checks.push(row);
        if(clearance<=eps)errors.push(row);
      }
      minTram=Math.min(minTram,clearance);
    }
  }
  const tramLaneGapM=(rail.offset*2-tramWidth)/metre;
  const tramSetGapM=(1260-tramLength)/metre;
  assert.ok(tramLaneGapM>0&&tramSetGapM>0);
  return {pin:m.pin,digest:anchor.digest,baseEvidence:base.digest,addedEvidence:extra?.digest,
    groups:groups.length,checked:groups.filter(g=>g.active).length,busPairs,tramPairs,
    minBusM:minBus/metre,minTramM:minTram/metre,tramLaneGapM,tramSetGapM,checks,errors};
}
if(import.meta.main){
  const [root,pin,reserve,digest,added,extraDigest,...rest]=process.argv.slice(2);
  assert.ok(root&&pin&&reserve&&digest&&!!added===!!extraDigest&&!rest.length,
    'bus-separation.mjs ROOT PIN BASE_RESERVE BASE_SHA [INCREMENT INCREMENT_SHA]');
  const result=separation(k=>readFileSync(join(root,k)),JSON.parse(readFileSync(pin)),
    {bytes:readFileSync(reserve),digest},added?{bytes:readFileSync(added),digest:extraDigest}:null);
  console.log(JSON.stringify(result));
  if(result.errors.length)process.exitCode=1;
}
