import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {linkStep} from './host.mjs';
import {surveyRegionalGroup,releasedRegionalGroups} from './bus-survey.mjs';
import {silverGroup,busObstruction} from './bus.mjs';
import {auditBusTable} from './bus-audit.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';
import {busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';
import {busDirectory,busRoot,busManifest} from './bus-reader.mjs';
import {sealBusRows,busReview} from './bus-seal.mjs';

const fixture=await linksFixture(),{pin,original,view}=fixture,groundAt=linkGround(fixture);
const spec=releasedRegionalGroups().find(s=>s.key==='city-physical-bus:0:9403:11569:9399:11565');
const {group}=await surveyRegionalGroup(spec,{original,groundAt});
const silver=await silverGroup(original,groundAt);
const bytes=v=>Buffer.from(JSON.stringify(v));
const sha=b=>createHash('sha256').update(b).digest('hex');
const source=sha(bytes({pin,keys:[null,(spec.runs??[spec]).map(r=>r.key)]}));
const files=new Map();
const readSync=key=>files.get(key);
const rows=[silver,group].map((g,i)=>{
  const id=String(i).padStart(4,'0'),name='r-'+id+'.json',key=g.key;
  const raw=bytes(g),data=bytes({codec:'gzip',data:gzipSync(raw).toString('base64')});
  files.set(busRoot+name,data);
  const services=[...new Set(g.calls.map(c=>c.service))];
  return {id,key,services,result:{id,key,review:busReview,status:'verified',legs:services.length,name,source,city:g.city,
    digest:sha(data),raw:raw.length,bytes:data.length,stations:g.stations.map(s=>[s.siteId,s.name,...s.street])}};
});
function seal(checked=rows){
  return sealBusRows({pin,rows:checked,source,read:readSync,write:(k,b)=>files.set(k,b)});
}
const {anchor,manifest}=seal();
const bus=busRoot+'r-0001.json',city=busRoot+'c-00.json';
const from=group.stations[0];
const option=busOptions(group,from.siteId).find(q=>q.stops===6);
const leg=busLeg(group,option);
const read=async k=>Uint8Array.from(files.get(k)).buffer;
const fresh=over=>busDirectory({pin,view:{pin},busTablePin:anchor,read,...over});

test('seal includes each surveyed group, every vehicle call and its signed city index',()=>{
  assert.deepEqual(manifest.stats,{calls:14,groups:2,services:7,stops:9,journeys:44,unavailable:{}});
  assert.deepEqual(anchor,seal().anchor);
  assert.equal(anchor.bytes,files.get(busManifest).length);
  for(const q of [anchor,...manifest.routes,...manifest.cities]){
    assert.equal(sha(files.get(q.key)),q.digest);
    assert.ok(q.bytes<=1_000_000);
  }
  assert.throws(()=>seal([...rows,rows[0]]),/duplicate/);
  for(const patch of [{source:'stale'},{name:'..\/x'},{digest:'0'.repeat(64)},{status:'error'},{stations:[]}]){
    const copy=structuredClone(rows);Object.assign(copy[1].result,patch);
    assert.throws(()=>seal(copy),/bus seal/);
  }
});

test('read only the needed city index, then one verified group, and preserve exact original motion',async()=>{
  const asked=[];
  const directory=fresh({read:async k=>{asked.push(k);return read(k)}});
  const rows=await directory.nearby(from.street,800);
  const found=rows.find(q=>q.siteId===from.siteId);
  assert.ok(found?.service&&found.routeName&&found.city===group.city);
  assert.equal(found.headwayMs,Math.ceil(group.period));
  assert.equal(found.source,'regional');assert.equal(found.originalTrial,false);
  assert.equal(found.fleet,'v-city');
  assert.deepEqual(asked,[busManifest,city]);
  const result=await directory.group(from.siteId);
  assert.deepEqual(result,JSON.parse(JSON.stringify(group)));
  assert.deepEqual(asked,[busManifest,city,bus]);
  assert.deepEqual(await directory.group(leg.destination.siteId),result);
  assert.equal(await directory.group('regional:../../other:stop'),null);
  assert.equal(await directory.group('regional:'+group.key+':unknown'),null);
  assert.deepEqual(asked,[busManifest,city,bus]);
  const outside=await directory.nearby([0,0],800);
  assert.deepEqual(outside,[]);
  assert.deepEqual(asked,[busManifest,city,bus]);
});

test('stale pins, swapped dimensions, malformed paths and changed bytes fail closed',async()=>{
  const mismatch={...anchor,pin:{...pin,revision:pin.revision+'-old'}};
  await assert.rejects(()=>fresh({busTablePin:mismatch}).group(from.siteId));
  for(const key of [busManifest,bus,city]){
    const reader=fresh({read:async k=>{
      const data=await read(k);
      if(k===key)new Uint8Array(data)[1]^=64;
      return data;
    }});
    await assert.rejects(()=>key===city?reader.nearby(from.street,800):reader.group(from.siteId));
  }
  for(const patch of [{key:'links/bus-map/../manifest.json'},{raw:10},{bytes:2_000_000}]){
    const doc=structuredClone(manifest);
    Object.assign(doc.routes[1],patch);
    const body=bytes(doc);
    const replayed={...anchor,bytes:body.length,digest:sha(body)};
    const asked=[];
    const reader=fresh({busTablePin:replayed,read:async k=>{asked.push(k);return k===busManifest?body:read(k)}});
    await assert.rejects(()=>reader.group(from.siteId));
    assert.ok(!asked.includes(patch.key));
  }
});

test('actor recovers an interlined six-stop ride and hands off only at its checked pavement',async()=>{
  const point=leg.origin.street;
  const ground={point,scene:'street',pin,seq:91,motionMs:1_000,district:view.districtAt(...point)};
  const subject={epochId:'offline-links',epochAt:0,cid:'test-service',generation:1};
  const scope='7'.repeat(64);
  let record=null,charged=0;
  const tickets={
    quote:()=>({amount:4,free:false,payable:true,currency:'联邦币'}),
    authorize:r=>{
      charged++;
      return {ok:true,free:false,amount:4,receipt:{id:'test/'+r.runId,amount:4,...r}};
    }
  };
  const run=async(nowMs,id,fields={},over={})=>{
    const body=id?{seq:record?.seq??0,id,...fields}:null;
    const clock={motionMs:nowMs,worldMs:50*nowMs,rate:50,paused:false,revision:1,protocol:'world63-dual-phase-v1'};
    const result=await linkStep({...fixture,pin,ground,body,record,tick:7,nowMs,clock,subject,scope,tickets,
      rights:{},read,busTablePin:anchor,...over});
    if(result.changed)record=structuredClone(result.state);
    return result;
  };
  const {siteId,service,to}=option,request={siteId,service,to};
  const nearby=await run(1_000,'nearby');
  assert.ok(nearby.reply.stations.some(q=>q.siteId===siteId&&q.canStart));
  assert.equal((await run(1_000,'inspect',{siteId})).reply.station.options.length,6);
  const plan=(await run(1_000,'plan',request)).reply.plan;
  assert.deepEqual(plan.fromPoint,point);
  const entered=await run(1_000,'wait',request);
  const train=entered.reply.pose.run;
  const t=Math.max(train.openMs,entered.reply.pose.readyMs);
  const {runId,offer}=(await run(t)).reply.actions[0];
  assert.equal((await run(t,'board',{runId,offer})).ok,true);
  assert.equal(charged,1);
  const actual=Math.floor((train.departMs+train.arriveMs)/2);
  const damaged=await run(actual,null,{},{
    busTablePin:{...anchor},read:async k=>k===bus?new ArrayBuffer(0):read(k)
  });
  assert.equal(damaged.ok,false);
  assert.equal(damaged.reply.held,true);
  assert.equal(damaged.changed,false);
  const mid=await run(actual);
  assert.equal(mid.reply.pose.stage,'ride');
  assert.equal(mid.reply.pose.vehicle.vehicleId,group.vehicleId);
  const late=await run(train.clearMs+9_000);
  assert.equal(late.reply.pose.stage,'platform');
  assert.equal(late.land,undefined);
  const exit=await run(train.clearMs+9_000,'exit');
  const ack=await run(exit.reply.pose.stageEndsMs,'ack');
  assert.deepEqual(ack.land,leg.destination.street);
  assert.equal(record.trip,null);
  assert.equal(charged,1);
});


test('independent audit replays every signed ride through the host, including the Silver trial',async()=>{
  const params={fixture,specs:[silverRightBus,spec]};
  const report=await auditBusTable(read,anchor,params);
  assert.deepEqual(report.errors,[]);
  assert.equal(report.counts.stops,9);assert.equal(report.counts.journeys,44);
  assert.equal(report.counts.replayed,44);assert.equal(report.counts.trials,2);
  assert.equal(report.counts.through,30);
  assert.equal(report.counts.rescheduled,0);
  await assert.rejects(()=>auditBusTable(read,{...anchor,digest:'f'.repeat(64)},params));
});

test('turning overhang must clear a retained airport lift even when the axle misses the shaft',()=>{
  const rows=group.calls[0].rows;
  const [t,x,y,heading]=rows[0],q=[t+1,x+Math.cos(heading),y+Math.sin(heading),heading,1];
  const rect=[x-Math.sin(heading)*24-2,y+Math.cos(heading)*24-2,4,4];
  const open={lookup:()=>({blocks:[]}),clear:()=>true};
  const closed={...open,lookup:()=>({blocks:[],tile:{airfieldShaft:{rect}}})};
  assert.equal(busObstruction([rows[0],q],[open]),null);
  assert.equal(busObstruction([rows[0],q],[closed]).type,'new-structure');
});
