import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherLayer} from '../site/city2d-art.js';
function draw(sky,t,w,h,d){
 const commands=[],push=method=>(...args)=>commands.push([method,...args]);
 const ctx={save:push('save'),restore:push('restore'),setTransform:push('setTransform'),
  fillRect:push('fillRect'),beginPath:push('beginPath'),stroke:push('stroke'),
  moveTo:push('moveTo'),lineTo:push('lineTo'),
  createRadialGradient(...args){commands.push(['gradient',...args]);return {addColorStop:push('colorStop')}}};
 weatherLayer(ctx,sky,t,w,h,d);
 return commands;
}
const count=(commands,k)=>commands.filter(c=>c[0]===k).length;
const counts=(sky,w,h,d)=>{const v=draw(sky,1700,w,h,d);return [count(v,'moveTo'),count(v,'gradient')]};
test('existing high-quality weather still draws every original drop and gradient',()=>{
 for(const [sky,rain,fog] of [['小雨',36,0],['大雨',100,0],['暴雨',165,0],['浓雾',0,8],['阴天',0,0],['晴',0,0]]){
  assert.deepEqual(counts(sky,390,844,1),[rain,fog]);
  assert.deepEqual(counts(sky,844,390,1),[rain,fog]);
 }
});
test('high device-pixel viewport workload matches the reviewed historical quality budgets',()=>{
 assert.deepEqual(counts('小雨',390,844,2),[23,0]);
 assert.deepEqual(counts('大雨',390,844,2),[65,0]);
 assert.deepEqual(counts('暴雨',390,844,2),[107,0]);
 assert.deepEqual(counts('浓雾',390,844,2),[0,5]);
 assert.deepEqual(counts('小雨',1920,1080,2),[12,0]);
 assert.deepEqual(counts('大雨',1920,1080,2),[35,0]);
 assert.deepEqual(counts('暴雨',1920,1080,2),[57,0]);
 assert.deepEqual(counts('浓雾',1920,1080,2),[0,3]);
 assert.deepEqual(counts('晴',1920,1080,2),[0,0]);
});
test('only weather particle count changes; same authoritative motion instant is stable and canvas is restored',()=>{
 for(const sky of ['暴雨','浓雾']){
  const a=draw(sky,1900,1920,1080,2),b=draw(sky,1900,1920,1080,2);
  assert.deepEqual(a,b);
  assert.notDeepEqual(a,draw(sky,2200,1920,1080,2));
  assert.deepEqual(a[0],['save']);assert.deepEqual(a.at(-1),['restore']);
  assert.ok(a.some(c=>c[0]==='fillRect'));
  const point=a.filter(c=>c[0]==='moveTo'||c[0]==='gradient');
  assert.ok(point.length>0&&point.every(c=>c.slice(1).every(Number.isFinite)));
  // Same geometry, all three backing-pixel budgets. Medium and low are
  // deterministic subsets of the full pattern, across the same viewport.
  const points=(d)=>draw(sky,1900,390,844,d).filter(c=>c[0]==='moveTo'||c[0]==='gradient');
  const full=points(1),medium=points(2),low=points(4);
  for(const sampled of [medium,low]){
   assert.ok(sampled.length<full.length);
   for(const p of sampled)assert.ok(full.some(q=>JSON.stringify(q)===JSON.stringify(p)));
  }
  assert.deepEqual(points(1),full);
  assert.ok(medium.length>low.length);
 }
});
