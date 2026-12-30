import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {bridgeDeckRect} from '../site/city2d-rebuild-links.js';
import {drawRebuildExterior} from '../site/city2d-rebuild-exterior.js';

const raw=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(raw)assert.equal(createHash('sha256').update(raw).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const area=raw?combineRebuildDistricts([openDistrict(JSON.parse(raw))]):null,ground=area?streetGround(area,native):null,cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),key=i+','+j;if(!cache.has(key)){const q=ground.lookup(i,j);cache.set(key,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(key)}});
// Record actual Canvas affine operations; sample the exact asphalt rects
// produced by the original painter, never infer pixels from onRoad alone.
class Canvas {
 constructor(){this.t=[1,0,0,1,0,0];this.stack=[];this.fills=[];this.ops=[]}
 save(){this.stack.push([this.t,this.fillStyle])}restore(){[this.t,this.fillStyle]=this.stack.pop()}
 transform(a,b,c,d,e,f){const [g,h,i,j,k,l]=this.t;this.t=[g*a+i*b,h*a+j*b,g*c+i*d,h*c+j*d,g*e+i*f+k,h*e+j*f+l]}
 translate(x,y){this.transform(1,0,0,1,x,y)}
 point(x,y){const [a,b,c,d,e,f]=this.t;return [a*x+c*y+e,b*x+d*y+f]}
 fillRect(x,y,w,h){
  this.ops.push(['fillRect',this.fillStyle,this.t,x,y,w,h]);
  if(this.fillStyle!=='#747f77')return;
  const p=[this.point(x,y),this.point(x+w,y),this.point(x+w,y+h),this.point(x,y+h)],a=p.map(q=>q[0]),b=p.map(q=>q[1]);
  this.fills.push([Math.min(...a),Math.min(...b),Math.max(...a),Math.max(...b)]);
 }
 fillText(...a){this.ops.push(['fillText',this.fillStyle,this.t,...a])}
 ellipse(...a){this.ops.push(['ellipse',this.t,...a])}
 beginPath(){this.ops.push(['beginPath'])}rect(...a){this.ops.push(['rect',this.t,...a])}clip(){this.ops.push(['clip'])}
 moveTo(...a){this.ops.push(['moveTo',this.t,...a])}lineTo(...a){this.ops.push(['lineTo',this.t,...a])}
 roundRect(...a){this.ops.push(['roundRect',this.t,...a])}fill(){this.ops.push(['fill',this.fillStyle])}closePath(){this.ops.push(['closePath'])}
 painted(x,y){return this.fills.some(([l,t,r,b])=>x>l&&x<r&&y>t&&y<b)}
}
const touches=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const covers=(a,b)=>a[0]<=b[0]&&a[1]<=b[1]&&a[0]+a[2]>=b[0]+b[2]&&a[1]+a[3]>=b[1]+b[3];
const paint=(tile,draw=drawRebuildExterior)=>{const c=new Canvas();draw(c,{...tile.rebuild,flat:true});return c};
const endpoint=(tile,x,y)=>tile.rebuild.segments.filter(s=>s.points.some(p=>p[0]===x&&p[1]===y));
const known=[[9560,11562],[9536,11691],[9512,11850],[9494,11968]];
for(const [i,j] of known)test('signed existing single-arm bridge cap is visible without adding a street '+i+'/'+j,{skip:!raw},t=>{
 const x=streetX(i),y=streetY(j),tile=world.at(x,y),segments=endpoint(tile,x,y);
 assert.equal(segments.length,1);assert.ok(segments[0].bridge);assert.deepEqual(segments[0].points.at(-1),[x,y]);
 const cap=[x-72,y,144,72],local=[cap[0]-tile.x,cap[1]-tile.y,cap[2],cap[3]];
 assert.ok(covers(bridgeDeckRect(segments[0].bridge.edge),cap));
 assert.equal(tile.boxes.filter(b=>touches(b,local)).length,0);
 assert.equal(tile.rebuild.waterRects.filter(b=>touches(b,local)).length,0);
 assert.equal(tile.rebuild.through(1,1),false);assert.equal(tile.rebuild.through(1,-1),false);
 const c=paint(tile);
 let count=0,painted=0;
 for(const dy of [4,12,24,36,48,60])for(const dx of [-36,0,36]){
  assert.ok(tile.rebuild.onRoad(x+dx,y+dy));
  assert.ok(clearDriveHull(world,[53,22],x+dx,y+dy,Math.PI/2));
  if(c.painted(x+dx,y+dy))painted++;
  count++;
 }
 assert.equal(painted,count,'actual dry existing road cap is not painted');
 assert.ok(!tile.rebuild.onRoad(x,y+80));assert.ok(!c.painted(x,y+80));
 assert.ok(!c.painted(x-80,y+30));assert.ok(!c.painted(x+80,y+30));
 t.diagnostic(JSON.stringify({count,cap,segment:segments[0].id}));
});
test('all other signed bridges retain actual endpoint paving and original lane directions',{skip:!raw},t=>{
 let ends=0,sides=0;
 for(const row of area.footways.bridges)for(const q of [row.edge.slice(0,2),[row.edge[0]+1-row.edge[2],row.edge[1]+row.edge[2]]]){
  const x=streetX(q[0]),y=streetY(q[1]),tile=world.at(x,y);
  if(!tile.rebuild)continue;
  const segments=endpoint(tile,x,y);
  if(segments.length<2)continue;
  const c=paint(tile);
  for(const s of segments){
   const p=s.points.find(p=>p[0]!==x||p[1]!==y),dx=Math.sign(p[0]-x),dy=Math.sign(p[1]-y);
   const u=x+dx*36-dy*24,v=y+dy*36+dx*24;
   if(tile.rebuild.onRoad(u,v)){
    assert.ok(c.painted(u,v),JSON.stringify({q,u,v}));sides++;
   }
   for(const line of s.lanes){
    const [a,b]=line.points,sign=line.direction==='forward'?1:-1;
    assert.deepEqual([Math.sign(b[0]-a[0]),Math.sign(b[1]-a[1])],s.points[0][0]===s.points[1][0]?[0,sign]:[sign,0]);
   }
  }
  ends++;
 }
 assert.ok(ends>=15);assert.ok(sides>=40);t.diagnostic(JSON.stringify({ends,sides}));
});

const baseline=process.env.XILE_BRIDGE_EXTERIOR_BASE;
const oldDraw=baseline?await (async()=>{assert.equal(createHash('sha256').update(await readFile(baseline)).digest('hex'),'f44a52eb56646003ce9f86cace42c31d14589a39e5a9c5b85a826264d3864800');return (await import((await import('node:url')).pathToFileURL(baseline))).drawRebuildExterior})():null;
test('all 24 signed bridge-end scene drawing operations preserve all original shapes except the real cap',{skip:!raw||!oldDraw},t=>{
 let before=0,after=0,sites=0,changes=[];
 for(const row of area.footways.bridges)for(const q of [row.edge.slice(0,2),[row.edge[0]+1-row.edge[2],row.edge[1]+row.edge[2]]]){
  const tile=world.at(streetX(q[0]),streetY(q[1]));
  if(!tile.rebuild)continue;
  const a=paint(tile,oldDraw),b=paint(tile);before+=a.ops.length;after+=b.ops.length;sites++;
  let k=0;for(const op of b.ops){
   if(JSON.stringify(a.ops[k])===JSON.stringify(op)){k++;continue}
   assert.deepEqual(op.slice(0,2),['fillRect','#747f77']);assert.deepEqual(op.slice(-2),[144,144]);
   const [ox,oy]=op[2].slice(4),[x,y]=[op[3]+ox+72,op[4]+oy+72],segments=endpoint(tile,x,y);
   assert.equal(segments.length,1);assert.ok(segments[0].bridge);
   assert.ok(covers(bridgeDeckRect(segments[0].bridge.edge),[x-72,y-72,144,144]));
   if(touches(tile.rebuild.bounds,[x-72,y-72,144,144])){assert.equal(endpoint(world.at(x,y),x,y).length,1);changes.push([x,y]);}else changes.push(null);
  }
  assert.equal(k,a.ops.length);
 }
 assert.equal(sites,24);assert.equal(after-before,changes.length);assert.equal(new Set(changes.filter(Boolean).map(q=>q.join('/'))).size,4);
 t.diagnostic(JSON.stringify({sites,before,after,changes}));
});
