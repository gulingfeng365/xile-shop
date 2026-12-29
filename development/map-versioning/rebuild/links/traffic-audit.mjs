// Offline: independently compare what another pedestrian sees at a stop to
// the actual dispatcher used to board. Use a per-asset inventory; no actor
// records, service tokens, network access or operating changes are needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {districtAtKm} from '../../../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../../../site/city2d-grid.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {busOptions,busLeg,busCall,busVehicle,busFleet} from '../../../../site/city2d-rebuild-link-bus.js';
import {streetBusPose,linkChassis} from '../../../../site/city2d-rebuild-link-traffic.js';
import {roadVehicleFootprint} from '../../../../site/city2d-traffic.js';
import {readTraffic} from './traffic.mjs';
import {physicalTableKey} from './tables.mjs';
import {windowKey} from './windows.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=q=>Buffer.from(JSON.stringify(q));
const districtAt=(x,y)=>districtAtKm([x/pixelsPerKm,y/pixelsPerKm]);
export function approvedLayers(table,windows){
  const sources=new Map(),stamps={};
  const load=(doc,isTable)=>{
    assert.equal(sha(doc.bytes),doc.sha);
    const data=JSON.parse(doc.bytes);
    assert.equal(data.files,data.objects.length);
    assert.equal(data.objectDigest,sha(JSON.stringify(data.objects)));
    const [key]=Object.keys(data.linkTables);
    assert.ok(key&&!stamps[key]);Object.assign(stamps,data.linkTables);
    const anchor=stamps[key],pin=anchor.pin;
    const timetable=isTable?anchor:stamps[key.replace('WindowPin','TablePin')];
    assert.deepEqual(pin,data.pin);
    for(const r of data.objects){
      const label=isTable?physicalTableKey(pin,anchor,r.source):windowKey(pin,timetable,anchor,r.source);
      assert.ok(!sources.has(label)&&r.key===label);
      sources.set(label,()=>{const b=readFileSync(join(doc.root,r.source));assert.equal(b.length,r.bytes);assert.equal(sha(b),r.digest);return b});
    }
    return anchor;
  };
  const anchor=load(table,true),index=load(windows,false);
  const read=key=>sources.get(key)();
  const manifest=JSON.parse(read(physicalTableKey(anchor.pin,anchor,anchor.key)));
  assert.equal(index.tableDigest,anchor.digest);
  return {manifest,anchor,index,read,stamps};
}

export async function auditVisibility(table,windows,{start=0,end=Infinity,progress}={}){
  const {manifest,anchor,index,read,stamps}=approvedLayers(table,windows);
  const pin=anchor.pin,view={pin,districtAt};
  end=Math.min(end,manifest.routes.length);
  assert.ok(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&end>start);
  const counts={groups:0,vehicles:0,frames:0,openDoors:0,visibleStops:0,maxVehicles:0,maxStops:0,maxBytes:0,maxObjects:0};
  const duties=[],errors=[];
  for(let i=start;i<end;i++){
    const ref=manifest.routes[i],key=physicalTableKey(pin,anchor,ref.key);
    const files=new Set();
    try{
      const b=read(key);assert.equal(sha(b),ref.digest);
      const unpacked=gunzipSync(Buffer.from(JSON.parse(b).data,'base64'),{maxOutputLength:ref.raw});
      const g=JSON.parse(unpacked),vehicles=g.vehicles??[g.vehicleId];
      assert.equal(g.key,ref.group);
      for(const [slot,id] of vehicles.entries()){
        const call=g.calls[(i+slot)%g.calls.length],s=g.stations[call.from],to=g.stations[call.to];
        const point=s.street,district=districtAt(...point);
        const request=busOptions(g,s.siteId).find(o=>o.service===call.service&&o.to===to.name&&o.stops===1);
        assert.ok(request);
        const leg=busLeg(g,request);
        const nowMs=Math.ceil(Math.floor(2476900000/g.period)*g.period+
          slot*(g.period/vehicles.length)+call.offset);
        const run=busCall(leg,nowMs);
        assert.ok(run?.vehicleId===id&&run.dockMs===nowMs);
        const ground={pin,seq:3,scene:'street',district,point,motionMs:nowMs};
        const clock={motionMs:nowMs,worldMs:50*nowMs,revision:1,paused:false,protocol:railMotionProtocol};
        const r=await readTraffic({pin,view,linkTables:stamps,ground,clock,nowMs,body:{id:'traffic',seq:0},
          read:key=>{files.add(key);return read(key)}});
        assert.ok(r.ok);const q=r.traffic;
        assert.deepEqual(q.partial,[]);
        assert.ok(q.stops.some(t=>t.siteId===s.siteId&&t.name===s.name));
        const list=q.vehicles.filter(v=>v.vehicleId===id);
        assert.equal(list.length,1);
        const v=list[0],fleet=busFleet(g.fleet);
        for(const t of [0,350,5300,8999,9000,9500,11667,15000,22200,28790]){
          if(t>=run.arriveMs-nowMs)continue;
          const actual=busVehicle(leg,run,nowMs+t);
          const visible=streetBusPose(v,t,district,districtAt,anchor.digest);
          if(districtAt(...actual.point)!==district||Math.hypot(actual.point[0]-point[0],actual.point[1]-point[1])>q.rangeM*24+.0001){
            assert.equal(visible,null);continue;
          }
          assert.ok(visible&&visible.vehicleId===id&&visible.service===call.service);
          assert.ok(Math.hypot(visible.x-actual.point[0],visible.y-actual.point[1])<.0001);
          assert.equal(visible.stopped,actual.stopped);
          assert.ok(Math.abs(visible.doors-actual.doors)<.0001);
          if(actual.canBoard){assert.equal(visible.doors,1);counts.openDoors++}
          const hull=roadVehicleFootprint(linkChassis(visible));
          assert.equal(hull.halfLength*2,fleet.length);assert.equal(hull.halfWidth*2,fleet.width);
          counts.frames++;
        }
        counts.maxVehicles=Math.max(counts.maxVehicles,q.vehicles.length);
        counts.maxStops=Math.max(counts.maxStops,q.stops.length);
        counts.visibleStops+=q.stops.length;
        counts.maxBytes=Math.max(counts.maxBytes,raw(q).length);
        counts.vehicles++;
      }
      counts.maxObjects=Math.max(counts.maxObjects,files.size);
      counts.groups++;duties.push([ref.group,ref.digest,vehicles.length]);
    }catch(e){
      errors.push({i,group:ref.group,reason:e.message.slice(0,160),at:e.stack.split('\n').find(s=>s.includes('/links/'))});
    }
    progress?.({i,groups:counts.groups,vehicles:counts.vehicles,errors:errors.length});
  }
  return {pin,table:anchor.digest,index:index.digest,start,end,total:manifest.routes.length,counts,dutyDigest:sha(raw(duties)),errors};
}
if(import.meta.main){
  const [base,file,digest,root,list,token,start='0',end='Infinity',...extra]=process.argv.slice(2);
  assert.ok(base&&file&&digest&&root&&list&&token&&!extra.length,
    'traffic-audit.mjs TABLE_ROOT INVENTORY SHA INDEX_ROOT INVENTORY SHA [START END]');
  const doc=(root,file,sha)=>({root,bytes:readFileSync(file),sha});
  const q=await auditVisibility(doc(base,file,digest),doc(root,list,token),
    {start:Number(start),end:Number(end),progress:r=>{if(r.i%100===0||r.errors)console.error(JSON.stringify(r))}});
  console.log(JSON.stringify(q));
  if(q.errors.length)process.exitCode=1;
}
