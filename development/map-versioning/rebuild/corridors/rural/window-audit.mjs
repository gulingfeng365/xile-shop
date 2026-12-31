// Independent operator-side readback. Compare each straight segment with
// every time slice it intersects, then query from real clocked passenger
// poses. The table may be compared to its measured pre-upgrade version.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {load,put} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {districtAt} from '../rural-roads.mjs';
import {passengerAPI} from './work-network.mjs';
import {signedGroup} from './window-build.mjs';
import {ruralSliceMs,ruralWindow,ruralWindowFormat,ruralWindowManifest,windowStats} from './window.mjs';

export function fits([x,y,w,h],a,b,r){
  return Math.min(a[0],b[0])>=x+r&&Math.max(a[0],b[0])<=x+w-r&&
    Math.min(a[1],b[1])>=y+r&&Math.max(a[1],b[1])<=y+h-r;
}
export function covered(rows,boxes,r){
  const point=(a,b,t)=>{
    const f=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])));
    return [a[1]*(1-f)+b[1]*f,a[2]*(1-f)+b[2]*f];
  };
  const p=rows[0].slice(1,3);
  assert(fits(boxes[0],p,p,r),'missed berth');
  let sections=0;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    assert(b[0]>a[0]);
    const last=Math.ceil(b[0]/ruralSliceMs);
    for(let j=Math.floor(a[0]/ruralSliceMs);j<last;j++){
      const from=point(a,b,j*ruralSliceMs),to=point(a,b,(j+1)*ruralSliceMs);
      assert(fits(boxes[j+1],from,to,r),'missed moving footprint');
      sections++;
    }
  }
  return sections;
}
function routeBook(root,digest){
  const scan=checked(join(root,'survey.json'),digest);
  const ref=scan.ruralTablePin;
  assert.deepEqual(ref.pin,approved);
  const m=load(join(root,ref.key),ref);
  assert.deepEqual(m.pin,approved);
  assert.equal(m.routes.length,scan.stats.groups);
  const refs=new Map(m.routes.map(q=>[q.group,q]));
  assert.equal(m.routes.length,refs.size);
  return {scan,refs};
}
function changedGroups(root,book,priorRoot,priorDigest){
  const {scan,refs}=book;
  const before=routeBook(priorRoot,priorDigest);
  const study=load(join(root,'study.json'),scan.study);
  assert.equal(study.commuting.baseDigest,priorDigest);
  assert.equal(before.refs.size,refs.size);
  const expected=new Map(study.commuting.adjustments.map(q=>[q.key,q]));
  const delta=[];
  for(const [key,ref] of refs){
    const original=before.refs.get(key);
    if(original?.digest===ref.digest){assert.deepEqual(original,ref);continue}
    const left=signedGroup(priorRoot,original),right=signedGroup(root,ref),change=expected.get(key);
    assert(change&&change.oldTag===left.dispatchTag&&change.tag===right.dispatchTag);
    assert.equal(left.fleet,'v-taxibus');assert.equal(right.fleet,'v-port');
    assert.deepEqual(left.calls,right.calls);assert.equal(left.vehicles.length,right.vehicles.length);
    assert.equal(left.period,right.period);
    assert.equal(left.district,right.district);
    for(const k of ['phaseMs','key','city'])assert.equal(left[k],right[k]);
    const signs=g=>g.stations.map(({door,...station})=>station);
    assert.deepEqual(signs(left),signs(right));
    delta.push({key,district:change.district,before:left.dispatchTag,after:right.dispatchTag,
      fleet:[left.fleet,right.fleet],signs:left.stations.length,vehicles:left.vehicles.length});
    expected.delete(key);
  }
  assert.equal(expected.size,0);
  return {priorDigest,identicalGroups:refs.size-delta.length,delta};
}
export async function readback({root,digest,windowRoot,windowDigest,priorRoot,priorDigest,progress=()=>{}}){
  const api=await passengerAPI();
  const book=routeBook(root,digest),{scan,refs}=book;
  const diff=priorRoot?changedGroups(root,book,priorRoot,priorDigest):null;
  const ruralWindowPin=checked(join(windowRoot,'links-rural-window-pin.json'),windowDigest);
  assert.deepEqual(ruralWindowPin.pin,approved);
  assert.equal(ruralWindowPin.key,ruralWindowManifest);
  const m=load(join(windowRoot,ruralWindowPin.key),ruralWindowPin);
  assert.equal(m.format,ruralWindowFormat);assert.deepEqual(m.pin,approved);
  assert.equal(m.tableDigest,scan.ruralTablePin.digest);
  const files=new Map();
  const reader=ruralWindow({ruralWindowPin,ruralTablePin:scan.ruralTablePin,pin:approved,
    view:{pin:approved,districtAt:(x,y)=>districtAt([x,y])},
    read:key=>{files.set(key,(files.get(key)??0)+1);return readFileSync(join(windowRoot,key))}});
  let groups=0,calls=0,vehicles=0,boxes=0,segments=0,slices=0,slots=0,poses=0,reads=0;
  let peak=0,empty=0,turns=0,fractional=0;
  const seen=new Set(),plates=new Set(),duty=new Set();
  for(const d of m.districts){
    const page=load(join(windowRoot,d.key),d);
    assert.equal(page.district,d.id);assert.equal(page.format,m.format);
    assert.deepEqual(windowStats(page.groups),d.stats);
    for(const q of page.groups){
      assert(!seen.has(q.key));seen.add(q.key);
      const g=signedGroup(root,refs.get(q.key));
      assert.equal(q.tag,g.dispatchTag);assert.equal(q.period,g.period);assert.equal(d.id,g.district);
      assert.deepEqual(q.vehicles,g.vehicles);assert.equal(q.legs.length,g.calls.length);
      for(const id of g.vehicles){assert(!plates.has(id));plates.add(id)}
      const fleet=api.busFleet(g.fleet),radius=Math.hypot(fleet.length,fleet.width)/2;
      assert(Number.isFinite(radius)&&radius>0);
      for(const [i,c] of g.calls.entries()){
        assert(!duty.has(c.service));duty.add(c.service);
        const l=q.legs[i];
        assert.equal(l.siteId,g.stations[c.from].siteId);
        for(const k of ['offset','travel','service'])assert.equal(l[k],c[k]);
        slices+=covered(c.rows,l.boxes,radius);segments+=c.rows.length-1;
        boxes+=l.boxes.length;
        for(let i=1;i<c.rows.length;i++)if(c.rows[i][3]!==c.rows[i-1][3])turns++;
        const direct=api.busOptions(g,l.siteId).find(r=>r.service===l.service&&r.stops===1);
        const leg=api.busLeg(g,direct);
        assert.equal(leg.dispatchTag,q.tag);
        assert.equal(leg.sections[0].service,c.service);
        const h=g.period/g.vehicles.length;
        for(const [j,id] of g.vehicles.entries()){
          const phase=g.period*2+c.offset+j*h,run=api.busCall(leg,Math.ceil(phase));
          assert.equal(run.phase,phase);assert.equal(run.vehicleId,id);
          if(!Number.isInteger(phase))fractional++;
          const moments=[run.dockMs,run.departMs,run.departMs+Math.floor(c.travel/2),run.arriveMs-1,run.arriveMs];
          for(const ms of moments){
            const pose=api.busVehicle(leg,run,ms);
            assert.equal(pose.vehicleId,id);assert(pose.point.every(Number.isFinite));
            for(const span of [0,30000]){
              const rows=await reader.nearby(pose.point,span?240:0,ms-span,d.id,span);
              peak=Math.max(peak,rows.length);reads++;if(!rows.length)empty++;
              const row=rows.find(r=>r.vehicleId===id);
              assert(row&&row.key===q.key&&row.tag===q.tag&&row.vehicleIndex===j&&
                row.services.includes(c.service),'missed '+g.key+'/'+j+'/'+i+'/'+ms);
              assert.equal(new Set(rows.map(r=>r.vehicleId)).size,rows.length);
            }
            poses++;
          }
          slots++;
        }
        calls++;
      }
      vehicles+=g.vehicles.length;groups++;
      if(groups%500===0)progress({groups,calls,poses,peak});
    }
  }
  const stats={groups,calls,vehicles,boxes,districts:m.districts.length};
  assert.deepEqual(m.stats,stats);
  assert.equal(groups,refs.size);
  for(const k of ['groups','calls','vehicles'])assert.equal(scan.stats[k],stats[k]);
  assert.equal(files.size,m.districts.length+1);
  for(const v of files.values())assert.equal(v,1);
  assert.equal(empty,0);
  return {mode:'signed-rural-window-readback',pin:approved,digest,windowDigest,ruralWindowPin,
    stats,proof:{segments,slices,turns,slots,fractional,poses,reads,peak,empty,files:files.size},diff,formalWrites:0};
}
if(import.meta.main){
  const [root,digest,windowRoot,windowDigest,out,priorRoot,priorDigest]=process.argv.slice(2);
  assert(out&&!!priorRoot===!!priorDigest,'TABLE SURVEY_SHA INDEX ANCHOR_SHA OUTPUT [BASE BASE_SHA]');
  const report=await readback({root,digest,windowRoot,windowDigest,priorRoot,priorDigest,
    progress:s=>console.error(new Date().toISOString(),s)});
  console.log(put(out,report),report.stats,report.proof);
}
