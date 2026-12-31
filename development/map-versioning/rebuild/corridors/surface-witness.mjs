// Independent replay of the reported *original* bus/tram contacts, at
// the actual integral motion millisecond, using the native painted set
// and road contact implementation. A successful replay disqualifies
// that timetable only. A new one still needs full continuous separation.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {railClock} from '../../../../site/city2d-corridors.js';
import {tramPose} from '../../../../site/city2d-npc-street-mobility.js';
import {tramGroundBody} from '../../../../site/city2d-vehicles.js';
import {stationaryRoadOverlap} from '../../../../site/city2d-traffic.js';
import {load,put,sha} from '../artifact.mjs';
import {checked,approved} from './evidence.mjs';
import {linkSources} from './surface-index.mjs';
import {receipts} from './surface-proofs.mjs';

const witnessDigest='0448987d236168c92b783e217f38e7f86222ddf810417d73aa0b980a7c9044ee';
const near=(x,y)=>Math.abs(x-y)<1e-5;
export function contactAt(runtime,g,v){
  const {bus,original}=runtime;
  assert.equal(g.key,v.id);assert.equal(g.city,v.city);assert.equal(g.period,v.period);
  const {t,cycle,leg,bus:expected,tram}=v.witness;
  assert(Number.isSafeInteger(t)&&t>=0&&Number.isInteger(cycle));
  const call=g.calls[leg];assert(call);
  const elapsed=t-cycle*g.period-call.offset-bus.busDwellMs;
  assert(elapsed>=-bus.busDwellMs&&elapsed<=call.travel);
  const [,x,y,angle]=bus.busPathSample(call.rows,elapsed);
  assert(near(x,expected[0])&&near(y,expected[1])&&near(angle,expected[2]));
  const fleet=bus.busFleet(g.fleet);
  const body={x,y,c:Math.cos(angle),s:Math.sin(angle),halfLength:fleet.length/2,halfWidth:fleet.width/2,
    level:'surface'};
  assert([1,-1].includes(tram[2]));
  const tile=original.at(tram[0],tram[1]),q=tramPose(tile,t,tram[2]);
  assert(q&&near(q.x,tram[0])&&near(q.y,tram[1])&&tile.avenue.city===g.city);
  const edge=tile.avenue.edge,left=tile.x+(edge<0?360:0);
  const shape=tramGroundBody(q.x,q.y,tram[2],edge?{left,right:left+480}:null);
  const reportedContact=stationaryRoadOverlap(body,shape);
  const result={group:g.key,city:g.city,service:call.service,t,edge:!!edge,
    reportedContact,contact:reportedContact};
  if(reportedContact||!edge)return result;
  // The operator's envelope witness can involve the part clipped off at
  // a terminal block. Do not count that sample. Look within two seconds
  // on the same stop-to-stop movement, same tram and same tile only.
  for(let dt=1;dt<=2000;dt++)for(const change of [dt,-dt]){
    const at=t+change;
    if(at<0||elapsed+change< -bus.busDwellMs||elapsed+change>call.travel)continue;
    const hit=tramPose(tile,at,tram[2]);
    if(!hit||railClock(at,tram[2]).cycle!==railClock(t,tram[2]).cycle)continue;
    const visible=tramGroundBody(hit.x,hit.y,tram[2],{left,right:left+480});
    if(!visible)continue;
    const [,u,v,h]=bus.busPathSample(call.rows,elapsed+change);
    const moved={...body,x:u,y:v,c:Math.cos(h),s:Math.sin(h)};
    if(!stationaryRoadOverlap(moved,visible))continue;
    return {...result,contact:true,nearby:{t:at,bus:[u,v,h],tram:[hit.x,hit.y,tram[2]],
      visibleLengthU:2*visible.halfLength}};
  }
  return result;
}
export async function replayContacts(root){
  const raw=join(root,'links-bus-packed-v1'),receipt=receipts[0];
  const pin=checked(join(raw,'links-bus-pin.json'),receipt.packed);
  const manifest=load(join(raw,pin.key),pin);
  assert.deepEqual(manifest.pin,approved);
  const review=checked(join(root,'links-bus-separation-v1.json'),receipt.separation);
  assert.equal(review.digest,pin.digest);
  const excluded=new Set(review.errors.map(q=>q.group));
  const b=readFileSync(join(root,'links-witness.jsonl'));
  assert.equal(sha(b),witnessDigest);
  const rows=b.toString().trim().split('\n').map(s=>JSON.parse(s));
  assert.deepEqual(new Set(rows.map(q=>q.id)),excluded);assert.equal(rows.length,excluded.size);
  const runtime=await linkSources(),results=[];
  assert.equal(manifest.source,runtime.source);
  const entries=new Map(manifest.routes.map(r=>[r.group,r]));
  for(const r of rows){
    const info=entries.get(r.id),pack=load(join(raw,info.key),info);
    const bytes=gunzipSync(Buffer.from(pack.data,'base64'),{maxOutputLength:info.raw});
    assert.equal(bytes.length,info.raw);
    const group=JSON.parse(bytes);
    results.push(contactAt(runtime,group,r));
  }
  const confirmed=results.filter(v=>v.contact).length;
  return {mode:'original-bus-tram-contacts',pin:approved,anchor:pin,
    digest:witnessDigest,ownerSource:runtime.source,checked:results.length,confirmed,
    asReported:results.filter(q=>q.reportedContact).length,
    unresolved:results.length-confirmed,cities:new Set(results.map(q=>q.city)).size,
    results,activeSchedules:null,purchases:null,formalWrites:0};
}
if(import.meta.main){
  const [root,out]=process.argv.slice(2);assert(out,'ROOT OUT');
  const report=await replayContacts(root);
  console.log(put(out,report),report.confirmed,report.unresolved);
}
