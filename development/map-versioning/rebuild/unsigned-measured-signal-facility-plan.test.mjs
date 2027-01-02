// Pure geometry-contract fixtures only. No game, map mount or actual facility.
import assert from 'node:assert/strict';
import test from 'node:test';
import {nativeMap,draftMeasuredSignalFacility} from './unsigned-measured-signal-facility-plan.mjs';
const dirs=[[1,0],[0,1],[-1,0],[0,-1]],j=10000,i=10000,key=(i,j)=>'junction-'+(10000+j*20829+i);
const p=(i,j)=>[i*840+420,j*720-(j>11593?160:0)+(j===11593?0:160)+280];
const c=p(i,j),jid=key(i,j),copy=x=>JSON.parse(JSON.stringify(x));
const sid=(a,b)=>'street/'+[a,b].sort().join('/');
function fixture(i=10000,j=10000){
 const c=p(i,j),jid=key(i,j);
 const segments=dirs.map(([dx,dy],arm)=>{
  const neighbor=p(i+dx,j+dy),jid2=key(i+dx,j+dy),forward=arm<2,axis=arm%2,normal=1-axis;
  const [start,end]=forward?[c,neighbor]:[neighbor,c],from=forward?jid:jid2,to=forward?jid2:jid;
  const sign=axis?-1:1,shift=(a,d)=>a.map((x,k)=>x+(k===normal?d*36*sign:0));
  const laneF={direction:'forward',width:72,points:[shift(start,1),shift(end,1)]};
  const laneR={direction:'reverse',width:72,points:[shift(end,-1),shift(start,-1)]};
  const lo=[...c];lo[axis]+=(forward?132:-180);lo[normal]-=72;
  const cr=[...lo,axis?144:48,axis?48:144];
  return {id:sid(from,to),from,to,points:[[...start],[...end]],lengthM:Math.abs(end[axis]-start[axis])/24,
   lanes:[laneF,laneR],sidewalks:[-1,1].map(k=>{const w=[...start,0,0];w[axis]+=132;w[normal]+=k*156-24;w[axis+2]=Math.abs(end[axis]-start[axis])-264;w[normal+2]=48;return w}),crossings:[cr],turns:[],restrictions:[]};
 });
 segments.forEach((s,a)=>{const h=(a+2)%4,direction=a<2?'reverse':'forward';s.turns=[{to:segments[h].id,turn:'straight',direction},
  {to:segments[(h+1)%4].id,turn:'right',direction},{to:segments[(h+3)%4].id,turn:'left',direction}]});
 return {map:{...nativeMap},junctionId:jid,center:[...c],selection:'fixture-only',evidence:{districtId:'YD-BC-01-D01',sourceGeometryDigest:'a'.repeat(64),existingFacilitiesDigest:'b'.repeat(64),surfaceReviewDigest:'c'.repeat(64),declaredExistingFacilityAbsent:true},segments};
}
test('geometry-only fixture produces four directional proposed markings but never existing authorization',()=>{
 const x=fixture(),before=JSON.stringify(x),r=draftMeasuredSignalFacility(x);
 assert.equal(r.status,'unsigned-planning-only');
 assert.equal(r.facilityId,'signal-plan/'+jid);
 for(const k of ['sourceAuthenticated','maySign','mayDeploy','officialSignal','stopRuleEnabled'])assert.equal(r[k],false);
 assert.equal(r.formalWrites,0);assert.equal(r.poleLocations,null);assert.equal(r.phasePlan,null);
 assert.equal(r.approaches.length,4);assert.equal(r.existingTurns.length,12);
 for(const a of r.approaches){
  const axis=a.arm%2,normal=1-axis,[u,v]=a.stopLine;
  assert.equal(u[axis],v[axis]);assert.equal(Math.abs(u[axis]-c[axis]),204);assert.equal(v[normal]-u[normal],72);
 }
 assert.equal(JSON.stringify(x),before);
 assert.deepEqual(draftMeasuredSignalFacility({...x,segments:[...x.segments].reverse()}),r);
});
test('the actual non-uniform national core row is preserved in geometry arithmetic only',()=>{
 const x=fixture(10000,11593),r=draftMeasuredSignalFacility(x);assert.equal(r.status,'unsigned-planning-only');
 assert.equal(x.segments[3].lengthM,560/24);assert.equal(x.segments[1].lengthM,720/24);
 assert.equal(r.approaches.length,4);assert.equal(r.sourceAuthenticated,false);
});
test('missing, stale, mixed layer, identity and lane/turn/zebra constraints fail closed',()=>{
 const cases=[
  x=>x.map.manifestDigest='0'.repeat(64),x=>x.evidence.declaredExistingFacilityAbsent=false,
  x=>delete x.evidence.surfaceReviewDigest,x=>x.evidence.districtId='YD-FAKE-01-D01',
  x=>x.center[0]++,x=>x.junctionId='junction-0',x=>x.segments.pop(),
  x=>x.segments[1]=x.segments[0],x=>x.segments[0].bridge={id:'different-level'},
  x=>x.segments[0].level='underpass',x=>x.segments[0].restrictions.push('closed'),
  x=>x.segments[0].lanes[0].width=71,x=>x.segments[0].lanes[0].points.reverse(),
  x=>x.segments[0].lanes[0]=null,x=>x.segments[0].crossings=[],
  x=>x.segments[0].crossings[0][2]--,x=>x.segments[0].sidewalks[0][0]++,x=>x.segments[0].turns.shift(),
  x=>x.segments[0].turns[0].to=x.segments[0].id,
  x=>x.segments[0].turns[0].direction='impossible',
  x=>x.segments[0].from='junction-10000'
 ];
 for(const edit of cases){const x=copy(fixture());edit(x);const r=draftMeasuredSignalFacility(x);
  assert.equal(r.status,'blocked-draft');for(const k of ['sourceAuthenticated','maySign','mayDeploy','officialSignal','stopRuleEnabled'])assert.equal(r[k],false);assert.equal(r.phasePlan,null);assert.equal(r.poleLocations,null);assert.equal(r.formalWrites,0);
 }
});
