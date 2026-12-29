import assert from 'node:assert/strict';
import test from 'node:test';
import {metre as m} from '../../../site/city2d-grid.js';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {metroLine} from './metro-plan.mjs';
import {auditRailClearance} from './rail-link-check.mjs';
import {planRailLinks,auditRailLinks} from './rail-link.mjs';

const district='YD-TEST-D01';
const pt=(x,y)=>[(5000+x)*m,(5000+y)*m];
const boundary={type:'Polygon',coordinates:[[[0,0],[10,0],[10,10],[0,10],[0,0]]]};
const dry={boundary,water:()=>null};
function gate(id,[x,y]){
  return {id,plotId:id,name:id,point:pt(x,y-2.25),shaft:pt(x,y),district};
}
const line=(id,a,b,depthM=18)=>metroLine(id,id,district,[gate(id+'0',a),gate(id+'1',b)],{depthM});
const map=(lines,passages=[])=>({format:mapFormat,city:'TEST',state:'TEST',legacy:[],places:[],specs:[],
  district,metro:{lines},passages});
const crossing=(d=40)=>[line('A',[-2000,0],[0,0]),line('B',[d,0],[2200,0],30)];
const direct={a:'A1',b:'B0',viaM:12};
const plan=(lines,options=dry,passages=[])=>planRailLinks(map(lines,passages),options);

test('the same line can interchange at two different platforms without renumbering any gate',()=>{
  const lines=[...crossing(),line('C',[-2000,40],[-2000,2100],42)];
  const before=structuredClone(lines),result=plan(lines);
  assert.deepEqual(lines,before);
  assert.deepEqual(result.links,[{a:'A0',b:'C0',viaM:12},direct]);
  assert.equal(result.stats.multiStationLines,1);
  assert.equal(result.stats.stations,4);
  assert.equal(result.stats.lines,3);
  assert.deepEqual(plan([...lines].reverse()),result);
  assert.deepEqual(auditRailLinks(map(lines),dry,result.links),result.stats);
  for(const wrong of [[],[direct],[...result.links,direct],[...result.links.slice(0,-1),{...direct,viaM:6}]]){
    assert.throws(()=>auditRailLinks(map(lines),dry,wrong),/unverified/);
  }
});

test('a transfer traverses the two platform walks, two timed lifts and the horizontal gallery',()=>{
  const {stats,links}=plan(crossing());
  assert.deepEqual(links,[direct]);
  assert.equal(stats.maxCorridorM,40);
  assert.equal(stats.maxTransferM,4+6+40+18+4);
  assert.equal(stats.maxTransferMs,2*Math.ceil(4/1.4*1000)+4000+3000+4000+9000+Math.ceil(40/1.4*1000));
  assert.deepEqual(plan(crossing(300)).links,[direct]);
  assert.deepEqual(plan(crossing(301)).links,[]);
});

test('a shared city lift retains independent platform IDs and both vertical legs on each side',()=>{
  const lines=[line('A',[-2000,0],[0,0],30),line('B',[0,0],[0,2000],42)];
  const [a,b]=[lines[0].stations[1],lines[1].stations[0]];
  for(const [s,p] of [[a,pt(0,12)],[b,pt(-12,0)]]){
    s.hub='main';s.galleryDepthM=s.depthM-6;
    s.access=[s.point,s.shaft,p,s.platform];
  }
  const {links,stats}=plan(lines);
  assert.deepEqual(links,[direct]);
  assert.equal(stats.hubs,1);assert.equal(stats.corridors,0);
  assert.equal(stats.maxTransferM,12+8+18+12+8+30);
  assert.equal(stats.maxTransferMs,2*(Math.ceil(12/1.4*1000)+Math.ceil(8/1.4*1000))+4*4000+48000/2);
  b.shaft[0]+=m;
  assert.throws(()=>plan(lines),/inconsistent city hub/);
});

test('dry ends do not imply a safe underground crossing through a district hole or river',()=>{
  const hole=[[5.015,4.995],[5.025,4.995],[5.025,5.005],[5.015,5.005],[5.015,4.995]];
  const punched={...boundary,coordinates:[...boundary.coordinates,hole]};
  assert.deepEqual(plan(crossing(),{...dry,boundary:punched}).links,[]);
  const water=(a,b)=>a[0]<pt(20,0)[0]&&b[0]>pt(20,0)[0]?'river':null;
  assert.deepEqual(plan(crossing(),{boundary,water}).links,[]);
  const edge=(a,b)=>a[1]===pt(0,7)[1]&&b[1]===a[1]?'shore':null;
  assert.deepEqual(plan(crossing(),{boundary,water:edge}).links,[]);
});

test('passage shafts are reserved and grade separation applies to the horizontal crossing',()=>{
  function tube(depthM,offset){
    const a=gate('P',[20,offset]),b=gate('Q',[20,204]);
    return {depthM,ends:[a,b],path:[a.point,a.shaft,b.shaft,b.point]};
  }
  assert.deepEqual(plan(crossing(),dry,[tube(6,-100)]).links,[direct]);
  assert.deepEqual(plan(crossing(),dry,[tube(6,-5)]).links,[]);
  assert.deepEqual(plan(crossing(),dry,[tube(12,-100)]).links,[]);
  const obstruction=line('C',[20,4],[20,2000],42);
  assert.ok(!plan([...crossing(),obstruction]).links.some(l=>l.a==='A1'&&l.b==='B0'));
});

test('a secondary exit cannot become an interchange or be crossed by a new gallery at the same depth',()=>{
  const c=line('C',[50,500],[50,2200],42),s=c.stations[0];
  const exit=gate('gallery',[50,-100]);
  s.exits=[{...exit,platform:s.platform,depthM:s.depthM,galleryDepthM:12,
    access:[exit.point,exit.shaft,s.shaft,s.platform]}];
  const lines=[...crossing(100),c];
  assert.deepEqual(plan(lines).links,[]);
  s.exits[0].galleryDepthM=24;
  assert.deepEqual(plan(lines).links,[direct]);
  s.exits[0].id='A1';
  assert.throws(()=>plan(lines),/duplicate or invalid entrance/);
});

test('only a second lift starting at least six metres below the concourse can pass under it',()=>{
  const c=line('C',[20,500],[20,2200],42),s=c.stations[0];
  s.galleryDepthM=36;
  s.access=[s.point,s.shaft,pt(20,2),s.platform];
  const lines=[...crossing(),c];
  assert.deepEqual(plan(lines).links,[direct]);
  s.galleryDepthM=18;
  assert.deepEqual(plan(lines).links,[direct]);
  s.galleryDepthM=17;
  assert.deepEqual(plan(lines).links,[]);
  // Raising the top of the *outer* shaft to street level always blocks
  // the new gallery, even when the platform itself sits at 42 m depth.
  s.galleryDepthM=36;
  s.shaft=pt(20,2);
  s.access=[s.point,s.shaft,pt(20,500),s.platform];
  assert.ok(!plan(lines).links.some(l=>l.a==='A1'&&l.b==='B0'));
});

test('near-parallel branches and short walks without a rail time saving do not create hubs',()=>{
  const [a,b]=crossing();
  assert.deepEqual(plan([a,line('B',[40,0],[-3700,0],30)]).links,[]);
  b.headwayMs=9000000;
  assert.deepEqual(plan([a,b]).links,[]);
  const nearby=[line('E',[-2000,26],[0,26],54),line('F',[40,26],[2200,26],66)];
  assert.equal(plan([...crossing(),...nearby]).links.length,1);
});

test('missing, detached and cross-district geometry fails closed',()=>{
  for(const mutate of [
    s=>{s.depthM=4},s=>{s.district='YD-TEST-D02'},s=>{s.id='A0'},
    s=>{s.access[0]=pt(20,20)},s=>{s.shaft=pt(10,10)}
  ]){
    const lines=crossing();mutate(lines[1].stations[0]);
    assert.throws(()=>plan(lines));
  }
  assert.throws(()=>plan(crossing(),{boundary}),/district geometry required/);
});

test('the independent survey checks every leg of a bent connection, regardless of its chord',()=>{
  const lines=crossing(100),s=map(lines);
  const project=(...via)=>auditRailClearance(s,dry,[{...direct,via}]);
  const normal=project(pt(20,30),pt(80,30));
  assert.equal(normal.bent,1);assert.equal(normal.corners,2);
  assert.equal(normal.metres,Math.round((60+2*Math.hypot(20,30))*1000)/1000);
  assert.throws(()=>project(pt(50,160)),/gallery length/);
  assert.throws(()=>project(pt(20,30),pt(20,30)),/duplicate/);
  assert.throws(()=>project(pt(50,0)),/redundant/);
  assert.throws(()=>project(pt(90,20),pt(10,20)),/self-intersecting/);
  lines.push(line('C',[20,34],[20,2300],42));
  assert.throws(()=>project(pt(20,30),pt(80,30)),/shaft/);
  assert.equal(project().corridors,1);
});

test('the independent survey measures a new secondary entrance separately from transfer platforms',()=>{
  const l=line('xlr-through-test',[0,60],[2400,60],30);
  const g=gate('secondary',[50,-40]),s=l.stations[0];
  s.exits=[{...g,depthM:s.depthM,galleryDepthM:12,platform:s.platform,
    access:[g.point,g.shaft,s.shaft,s.platform]}];
  assert.equal(auditRailClearance(map([l]),dry,[]).secondary,1);
  const [a,b]=crossing(100);
  const shard=map([a,b,l]);
  assert.throws(()=>auditRailClearance(shard,dry,[direct]),/shallow rail|same-level/);
});
