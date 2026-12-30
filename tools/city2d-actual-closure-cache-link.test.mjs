import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY,contains,overlaps} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance,stationaryRoadOverlap,responseTraffic,responseTrafficGuard} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {rail,express} from '../site/city2d-corridors.js';

const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9402-11561-clock-target.json',import.meta.url)));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);
 assert.deepEqual(raw.footways,fixture.footways);
 for(const p of fixture.places){
  const actual=raw.places.find(q=>q.id===p.id);
  for(const b of p.blocks)assert.deepEqual(actual.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);
 }
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links,gates:new Map()},footways:fixture.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k)
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)
});
const i=9402,j=11561,x=streetX(i),y=streetY(j),tiles=[];
for(let u=i-3;u<=i+3;u++)for(let v=j-2;v<=j+2;v++)tiles.push(world.at(streetX(u),streetY(v)));
const nodes=tiles.map(t=>[t,crossing(t)]).filter(([,n])=>n),view={left:x-2000,right:x+2000,top:y-800,bottom:y+800};
const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;


const trafficUrl=new URL('../site/city2d-traffic.js',import.meta.url),motionUrl=new URL('../site/city2d-ambient-motion.js',import.meta.url);
function reversePatch(source,patch){
 const src=source.split('\n'),p=patch.trimEnd().split('\n'),out=[];let cursor=0,i=2;
 while(i<p.length){
  const m=p[i++].match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);assert.ok(m);
  const start=Number(m[3])-1;assert.ok(start>=cursor);out.push(...src.slice(cursor,start));cursor=start;
  while(i<p.length&&!p[i].startsWith('@@ ')){
   const q=p[i++],prefix=q[0],content=q.slice(1);
   if(prefix===' '||prefix==='+'){assert.equal(src[cursor++],content);if(prefix===' ')out.push(content)}
   else if(prefix==='-')out.push(content);else assert.fail('unexpected unified patch line');
  }
 }
 out.push(...src.slice(cursor));return out.join('\n')
}
const oldTraffic=reversePatch(await readFile(trafficUrl,'utf8'),await readFile(new URL('./fixtures/road-closure-original-traffic.patch',import.meta.url),'utf8'));
const previousClosureMotion=reversePatch(await readFile(motionUrl,'utf8'),
 await readFile(new URL('./fixtures/road-contact-original-ambient.patch',import.meta.url),'utf8'));
const oldMotion=reversePatch(previousClosureMotion.replace('export const ordinaryRoadClosureContract=1;\n',''),
 await readFile(new URL('./fixtures/road-closure-original-ambient.patch',import.meta.url),'utf8'));
const gitBlob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)).update(Buffer.from([0])).update(s).digest('hex');
assert.equal(gitBlob(oldTraffic),'b8403b323c43d60f87b0c25034b772a9a6ed71eb');
assert.equal(gitBlob(oldMotion),'04b645f7a80be59f18d3c4ae0faf70ea764cf66e');
function dataModule(s,url){
 s=s.replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,url).href));
 return 'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
}
const oldT=dataModule(oldTraffic,trafficUrl),oldM=dataModule(oldMotion,motionUrl);
const lines=host.split('\n').filter(l=>l.includes("from './city2d-traffic.js")||l.includes("from './city2d-ambient-motion.js"));
assert.equal(lines.length,4);
const getURL=l=>l.match(/from '([^']+)';/)?.[1];
assert.equal(getURL(lines[0]),getURL(lines[1]));assert.equal(getURL(lines[2]),getURL(lines[3]));
assert.ok(getURL(lines[0]).endsWith('-acceptedRoadClosureR1014v2')&&getURL(lines[2]).includes('-acceptedRoadClosureR1014v2'));
assert.ok(!lines.filter(l=>l.startsWith('import {')).some(l=>l.includes('responseTrafficGuard')||l.includes('ordinaryRoadClosureContract')));
const helper=host.match(/function roadClosureFrame\(trafficModule,motionModule,scenes,closures,world,solid\)\{[\s\S]*?\n\}\nconst moveAmbientTraffic/)?.[0];assert.ok(helper);
const roadClosureFrame=Function('rail',helper.slice(0,helper.lastIndexOf('\nconst moveAmbientTraffic'))+';return roadClosureFrame;')(rail);
async function link(oldTrafficFlag,oldMotionFlag,legacyHost=false){
 const t=oldTrafficFlag?oldT:trafficUrl.href,m=oldMotionFlag?oldM:motionUrl.href;
 const snippets=lines.filter(l=>!legacyHost||l.startsWith('import {')).map(l=>l.replace(getURL(l),l.includes('city2d-traffic.js')?t:m));
 const ret=legacyHost?'export {createAmbientMotion,responseTraffic,flows};':'export {roadClosureTraffic,roadClosureMotion,createAmbientMotion,responseTraffic,flows,createRoadClearance,junctionTraffic,ordinaryApproachGuard};';
 return import('data:text/javascript;base64,'+Buffer.from(snippets.join('\n')+'\n'+ret).toString('base64'))
}
const real=[await link(true,false),await link(false,true),await link(true,true),await link(false,false)];
const rectangle={l:7896800,r:7897000,t:8324396-72,b:8324396+72},body={x:(rectangle.l+rectangle.r)/2,y:(rectangle.t+rectangle.b)/2,c:1,s:0,halfLength:100,halfWidth:72,level:'surface'};
test('actual old and new module source hashes link with the new namespace host and original old named imports',async()=>{
 for(const [i,m] of real.entries()){
  assert.equal(typeof m.createAmbientMotion,'function');assert.equal(typeof m.responseTraffic,'function');
  assert.equal(typeof m.roadClosureTraffic.responseTrafficGuard,i===1||i===3?'function':'undefined');
  assert.equal(m.roadClosureMotion.ordinaryRoadClosureContract,i===0||i===3?1:undefined);
 }
 const oldHost=await link(false,false,true);
 assert.equal(typeof oldHost.createAmbientMotion,'function');assert.equal(typeof oldHost.responseTraffic,'function')
});
test('all mixed links preserve exact no-closure traffic fields and original physical objects',()=>{
 const setup=m=>({m,move:m.createAmbientMotion(),queue:m.junctionTraffic(),clear:m.createRoadClearance()});
 const sims=real.map(setup),plain=[];
 let count=0;
 for(let t=0;t<=4000;t+=50){
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,t*50)}]));
  const run=s=>{
   const f=roadClosureFrame(s.m.roadClosureTraffic,s.m.roadClosureMotion,[],[],world,plain);
   assert.equal(f.solid,plain);assert.equal(f.stale,false);
   const nominal=tiles.flatMap(q=>s.m.flows(q,t,null,null,world));
   return s.move(s.clear(s.queue(nominal,rules,t,world,visible),f.solid,t,fp,null,world),t,{world,footprint:fp,solid:f.solid,canAdvance:s.m.ordinaryApproachGuard(rules),closurePermit:f.permit,resumeGround,viewport:view,isVisible:visible})
  };
  const [a,b,c,d]=sims.map(run);assert.deepEqual(a,c);assert.deepEqual(b,c);assert.deepEqual(d,c);count+=c.length
 }
 assert.ok(count>1000)
});
for(const [k,m] of real.entries())test('actual link '+k+' protects ordinary local bodies from the active closure and releases the same ID',t=>{
 const move=m.createAmbientMotion(),queue=m.junctionTraffic(),clear=m.createRoadClearance(),id='h11561/9399/1',plain=[];
 let last=null,held=null,released=null,oldGap=0,otherMoved=0;
 for(let phase=0;phase<=17000;phase+=50){
  const active=phase>=4000&&phase<11000?[rectangle]:[],f=roadClosureFrame(m.roadClosureTraffic,m.roadClosureMotion,[],active,world,plain);
  assert.equal(f.stale,active.length!==0&&k!==3);
  if(!active.length||k===3)assert.equal(f.solid,plain);
  else{assert.equal(f.solid.length,1);assert.equal(f.solid[0].kind,'closed-road-compat')}
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,phase*50)}]));
  const nominal=tiles.flatMap(q=>m.flows(q,phase,null,null,world));
  const wanted=m.responseTraffic(queue(nominal,rules,phase,world,visible),[],active,world);
  const out=move(clear(wanted,f.solid,phase,fp,null,world),phase,{world,footprint:fp,solid:f.solid,canAdvance:m.ordinaryApproachGuard(rules),closurePermit:f.permit,resumeGround,viewport:view,isVisible:visible});
  const v=out.find(q=>q.route===id);
  if(v&&phase>=4000&&phase<11000){
   assert.ok(!stationaryRoadOverlap(fp(v),body),'prior outside body cannot pass even under real module mix');
   oldGap=Math.max(oldGap,(wanted.find(q=>q.route===id)?.x??v.x)-v.x)
  }
  if(phase>=4000&&phase<=16000){assert.ok(v&&last);assert.ok(Math.hypot(v.x-last.x,v.y-last.y)<=31);}
  if(v&&phase===10500)held=v;
  if(v&&phase===16000)released=v;
  if(active.length&&out.some(q=>q.route!==id&&!q.stopped&&!q.brake))otherMoved++;
  if(v)last=v;
 }
 assert.ok(held&&released&&held.brake&&held.x+fp(held).halfLength<rectangle.l);
 assert.ok(released.x>rectangle.r&&oldGap>200&&otherMoved>0);
 t.diagnostic(JSON.stringify({link:k,waiting:held.x,released:released.x,oldTargetGap:oldGap,otherMoved}))
});
