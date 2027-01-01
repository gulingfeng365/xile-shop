import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
process.env.CITY_NATIONAL='1';
const {nativeProjection}=await import('../site/city2d-rebuild-native.js');
const {expand}=await import('../site/city2d-roam.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {streetGround}=await import('../site/city2d-rebuild-ground.js');
const {openDistrict}=await import('../site/city2d-rebuild-district.js');
const {combineRebuildDistricts,measuredTile}=await import('../site/city2d-rebuild-world.js');
const {streetRow,blockKey}=await import('../site/city2d-grid.js');
const {pedestrianRoadPlace,localFootwaySpan,layout,pedestrianWalkingPenalty}=await import('../site/city2d-streets.js');
const raw=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(raw)assert.equal(createHash('sha256').update(raw).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const area=raw?combineRebuildDistricts([openDistrict(JSON.parse(raw))]):null,ground=area?streetGround(area,native):null;
const cache=new Map();
function tile(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}
function node(g,i,j,x,y){
 const p=g.footCorner(i,j,x,y);
 return p?{i,j,x,y,p,key:blockKey(i,j)*4+(x>0?1:0)+(y>0?2:0)}:null;
}
function edge(g,i,j,axis,side,reverse=false){
 const a=node(g,i,j,axis?side:1,axis?1:side),b=node(g,i+1-axis,j+axis,axis?side:-1,axis?-1:side);
 if(!a||!b)return null;
 const first=reverse?b:a,last=reverse?a:b;
 return [...g.neighbours(first)].find(e=>e.node.key===last.key)??null;
}
function tally(path,axis,side){
 let road=0,oldOff=0,measuredOff=0,on=0;
 for(let k=1;k<path.length;k++){
  const a=path[k-1],b=path[k],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=Math.max(1,Math.ceil(d/3));
  for(let z=0;z<m;z++){
   const f=(z+.5)/m,x=a[0]+f*(b[0]-a[0]),y=a[1]+f*(b[1]-a[1]),q=tile(x,y);
   const u=x-q.x,v=y-q.y,pos=axis?v:u,normal=axis?u:v,center=axis?layout(q).cy:420;
   if(Math.abs(pos-center)<180)continue;
   const place=pedestrianRoadPlace(q,x,y);
   if(place==='road')road+=d/m;
   else if(place==='zebra')on+=d/m;
   else if(q.rebuild){
    if(q.rebuild.segments.some(s=>s.sidewalks.some(r=>x>=r[0]&&x<=r[0]+r[2]&&y>=r[1]&&y<=r[1]+r[3])))on+=d/m;
    else measuredOff+=d/m;
   }else{
    const sp=localFootwaySpan(q,axis?'vertical':'horizontal',pos,side);
    if(sp&&normal>=sp[0]&&normal<=sp[1]&&pedestrianWalkingPenalty(q,x,y)===0)on+=d/m;
    else if(sp)oldOff+=d/m;
   }
  }
 }
 return {road,oldOff,measuredOff,on}
}
const cases=[
 {i:9411,j:11564,axis:1,side:1,old:[[7905816,8326676],[7905751,8327134]],minOff:260},
 {i:9404,j:11559,axis:0,side:1,old:[[7899886,8323026],[7900200,8323026],[7900200,8323076],[7900464,8323076]],minOff:238},
 {i:9399,j:11550,axis:0,side:-1,old:[[7895736,8316284],[7896000,8316284],[7896000,8316274],[7896254,8316274]],minOff:188},
];
for(const q of cases)test('original mixed signed pedestrian edge follows retained actual painted strip '+q.i+'/'+q.j,{skip:!raw},t=>{
 const {i,j,axis,side}=q;
 assert.notEqual(ground.lookup(i,j).changed,ground.lookup(i+1-axis,j+axis).changed);
 const before=tally(q.old,axis,side),e=edge(ground,i,j,axis,side);
 assert.ok(e);assert.deepEqual(e.path[0],q.old[0]);assert.deepEqual(e.path.at(-1),q.old.at(-1));
 assert.notDeepEqual(e.path,q.old);assert.ok(e.path.every((p,k)=>!k||ground.clear(e.path[k-1],p)));
 const after=tally(e.path,axis,side);
 assert.equal(before.road,0);assert.equal(after.road,0);assert.ok(before.oldOff>q.minOff);
 assert.ok(after.oldOff<Math.max(70,before.oldOff*.35),JSON.stringify({before,after}));
 assert.ok(after.on>before.on);
 const back=edge(ground,i,j,axis,side,true);assert.ok(back);assert.deepEqual(back.path,e.path.toReversed());
 t.diagnostic(JSON.stringify({i,j,axis,side,before,after,points:e.path.length}));
});
test('actual existing complete walk on the signed old four-lane taper chooses the same allowed street and original endpoints',{skip:!raw},t=>{
 const q=cases[2],a=q.old[0],b=q.old.at(-1),r=ground.walk(a,b,{limit:128}),back=ground.walk(b,a,{limit:128});
 assert.ok(r&&back);assert.deepEqual(r.points[0],a);assert.deepEqual(r.points.at(-1),b);
 assert.deepEqual(r.streets,['street/junction-240573520/junction-240594349','street/junction-240594349/junction-240594350','street/junction-240573521/junction-240594350']);
 assert.ok(r.points.every((p,k)=>!k||ground.clear(r.points[k-1],p)));
 assert.ok(back.points.every((p,k)=>!k||ground.clear(back.points[k-1],p)));
 const p=tally(r.points,q.axis,q.side);assert.ok(p.oldOff<70);assert.equal(p.road,0);
 t.diagnostic(JSON.stringify({distanceM:r.distanceM,reverseM:back.distanceM,painted:p}));
});
test('actual 196 mixed street pairs retain all originally admitted 379 walking edges; no unmarked roadway gains a preferred path',{skip:!raw},t=>{
 let pairs=0,edges=0,off=0,road=0;
 for(let j=11550;j<=11578;j++)for(let i=9390;i<=9440;i++)for(const axis of [0,1]){
  const p=ground.lookup(i,j),q=ground.lookup(i+1-axis,j+axis);
  if(p.changed===q.changed)continue;
  const old=p.changed?q.tile:p.tile;
  if(!old||layout(old).rural||old.lake||old.harbor||old.avenue||old.network?.tunnel||old.place?.canal||old.place?.promenade)continue;
  pairs++;
  for(const side of [-1,1]){
   const e=edge(ground,i,j,axis,side);
   if(!e)continue;
   edges++;
   assert.ok(e.path.every((p,k)=>!k||ground.clear(e.path[k-1],p)));
   const result=tally(e.path,axis,side);off+=result.oldOff+result.measuredOff;road+=result.road;
  }
 }
 assert.equal(pairs,196);assert.equal(edges,379);assert.equal(road,0);assert.ok(off<11000,off.toFixed(3));
 t.diagnostic(JSON.stringify({pairs,edges,oldMeasuredOff:61967.66238463497,nowMeasuredOff:off,unmarkedRoad:road}));
});
test('eight long real street-door routes retain exact original full street selection and recompute the actual preferred path length',{skip:!raw},async t=>{
 const {routeMetres}=await import('../site/city2d-map-contract.js');
 const pairs=[
  [[[7890732,8316306],[7900812,8322587]],683.474,'d03427089d240e156660e9e9ce7430f19047a206efc017dee0dba6d399b525b6'],
  [[[7894092,8316100],[7892412,8329322]],623.094,'63bb01616410f776e6d1d1ead1a36b6c4ea47a0714a7cff6bacac3f201bf225a'],
  [[[7905852,8316150.5],[7905852,8325074]],374.813,'d7f3868cfd5289a8f69412c8b78deaec5e5e104e0a3999c1b55f3215286eab16'],
  [[[7895772,8318282],[7905852,8325074]],705.177,'6ce3e80f5bf2a293ab22bb7ab7fb2f5441fbe97b547f3053b87e61e97f0364cd'],
  [[[7890732,8320625],[7907532,8322580]],785.292,'88b1a059ad7af43c690460d1b61c833c7d14fe8c579e1fa7c25c8f7189c9b394'],
  [[[7902492,8322587],[7910892,8325074]],456.625,'50dd467f8cbb1e1d4596f63193522e2ebd3b7f653609ae16861400fd77eecc7b'],
  [[[7895772,8322630.5],[7892412,8331482]],508.412,'45716623ff751923853600cb760c367482cf9bf38e0368ceebbca0ad98210ab1'],
  [[[7900812,8318465],[7910892,8322630.5]],595.740,'05e4e6f3f5db30f22cda68283241028db7466bb993813c6a7a49f1cfddd3c28a']
 ];
 const results=[];
 for(const [[a,b],was,signature] of pairs){
  const r=ground.walk(a,b,{limit:6000});
  assert.ok(r);assert.deepEqual(r.points[0],a);assert.deepEqual(r.points.at(-1),b);
  assert.equal(createHash('sha256').update(JSON.stringify(r.streets)).digest('hex'),signature);
  assert.ok(Math.abs(routeMetres(r.points)-r.distanceM)<1e-6);
  assert.ok(r.points.every((p,k)=>!k||ground.clear(r.points[k-1],p)));
  assert.ok(r.distanceM>=was-.002&&r.distanceM<=was+15.5);
  results.push({oldM:was,actualM:r.distanceM,streets:r.streets.length});
 }
 t.diagnostic(JSON.stringify(results));
});
