import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {identity,locate,routinePhase,sidewalk,day}=await import('../site/city2d-routine.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');

const world=expand(region(simulate(0)),0,()=>{});
const start=day-28_800_000,now=seconds=>start+seconds*1000;
const people=Array.from({length:19},(_,s)=>identity('local-9397-11596-'+s));
const actors=[people[0],people[3]],exit=[25650,25800],arrival=[28800,28950];
const origin=[7894116,8349064],door=[7894494,8349064],length=378;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<14;
const ready=(q)=>q?.room==='street'&&q.activity==='出门通勤';
const gamma=.025;
// Proposal only. Reparametrize the existing path inside each resident's
// unmodified departure/arrival interval. The easing derivative stays
// above 1-(.055+.025)*pi > .74. No timestamp, roster or ticket is altered.
function along(p,rank,f,adjust=true){
 const m=Math.sin(Math.PI*f);
 return length*(f+m*((p.seed%11)-5)*.011+(adjust?(rank===0?1:-1)*gamma*m*m:0));
}
const at=(p,t)=>locate(world,p,now(t),[]);
const shift=(p,rank,t)=>{
 const q=at(p,t);
 if(!ready(q))return q;
 const f=routinePhase(p,now(t)).f;
 const x=origin[0]+along(p,rank,f);
 return {...q,x}
};

test('two authored people share a lawful road-free straight strip even with 150 different start seconds',()=>{
 assert.deepEqual(actors.map(p=>[p.name,p.job]),[['徐梨','排版员'],['陆言','排版员']]);
 const paths=actors.map(p=>sidewalk(world,at(p,exit[0]-1).door,at(p,arrival[1]+1).door));
 assert.ok(paths.every(q=>q.total===length));
 for(const [r,p] of actors.entries()){
  assert.deepEqual(at(p,exit[r]-1).door,origin);
  assert.deepEqual(at(p,arrival[r]).door,door);
  assert.equal(ready(at(p,exit[r]-1)),false);assert.equal(ready(at(p,exit[r])),true);
  assert.equal(ready(at(p,arrival[r]-1)),true);assert.equal(at(p,arrival[r]).activity,'在岗');
  assert.equal(along(p,r,0),0);assert.equal(along(p,r,1),length);
 }
 for(let x=origin[0];x<=door[0];x+=.5){
  assert.ok(!blocker('street',x,origin[1],world,true));
  assert.notEqual(pedestrianRoadPlace(world.at(x,origin[1]),x,origin[1]),'road');
 }
});

test('same entrances and arrival: compare actual old points to a narrow isolated longitudinal easing',()=>{
 let count=0,old=0,proposed=0,oldOther=0,newOther=0,closest=Infinity,oldMin=Infinity,max=0;
 for(let t=7*3600;t<8*3600+1200;t+=10){
  const roster=people.map(p=>at(p,t)),a=roster[0],b=roster[3],other=roster.filter((q,i)=>q?.room==='street'&&![0,3].includes(i));
  const shifted=actors.map((p,r)=>shift(p,r,t));
  for(const [r,q] of [a,b].entries())if(ready(q)){
   const phase=routinePhase(actors[r],now(t));
   assert.ok(Math.abs(q.x-(origin[0]+along(actors[r],r,phase.f,false)))<1e-7);
   assert.equal(q.y,origin[1]);
   oldOther+=Number(other.some(m=>near(m,q)));newOther+=Number(other.some(m=>near(m,shifted[r])));
   max=Math.max(max,Math.abs(shifted[r].x-q.x));
  }
  if(ready(a)&&ready(b)){
   count++;old+=Number(near(a,b));proposed+=Number(near(...shifted));
   oldMin=Math.min(oldMin,Math.hypot(a.x-b.x,a.y-b.y));
  }
 }
 for(let t=exit[1];t<arrival[0];t+=.25){
  const xy=actors.map((p,r)=>along(p,r,routinePhase(p,now(t)).f));
  closest=Math.min(closest,xy[0]-xy[1]);
 }
 assert.deepEqual([count,old,proposed,oldOther,newOther],[300,250,0,0,0]);
 assert.ok(oldMin>5.46&&oldMin<5.47);
 assert.ok(max>9.44&&max<=9.451);
 assert.ok(closest>14.566&&closest<14.567);
 console.log({source:'杏花商街',count,old,proposed,closest,max,arrivals:arrival,started:exit});
});
