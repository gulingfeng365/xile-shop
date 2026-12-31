import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDistrict,readBlock} from '../../site/city2d-rebuild-district.js';
import {createRebuildWorld,districtWindow} from '../../site/city2d-rebuild-world.js';
import {streetRect} from '../../site/city2d-rebuild-block.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';
import {npcSceneSample} from '../../site/city2d-routine.js';

const MAP=process.env.REBUILD_DISTRICT,PIN=process.env.REBUILD_PIN,enabled=!!(MAP&&PIN),pt=[7889016,8451248];
function immutable(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))immutable(v)}return x}
async function fixture(){
 const bytes=readFileSync(MAP),pin=JSON.parse(readFileSync(PIN));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');
 const raw=JSON.parse(bytes),dm=openDistrict(immutable(raw),{cacheLimit:128,seal:immutable}),legacy=new Set(raw.legacy.map(r=>r[0]));
 // Real rebuild world and default LRU sizes. The read fixture supplies
 // only the one already verified district and original native world.
 const map={pin:()=>pin,view:()=>({manifest:{directory:{digest:pin.manifestDigest}},isLegacy:id=>legacy.has(id)}),
  district:async id=>{assert.equal(id,dm.district);return dm},subscribe(){}};
 const w=createRebuildWorld(map),native=expand(region(simulate(0)),0,()=>{});w.install(native,()=>{});await w.ensure(...pt);
 return {raw,dm,pin,w,ground:w.ground(),clock:npcSceneSample(1805046631409)};
}
function counter(ground){
 let walks=0,clears=0,blocked=false;const g={walk(...args){walks++;return ground.walk(...args)},clear(...args){clears++;return !blocked&&ground.clear(...args)}};
 return {g,walks:()=>walks,clears:()=>clears,block:v=>blocked=v};
}
const sample=(s,t,c,mode='start')=>s.sample(t,c.artMs,c.hour,1.5/50,mode);
test('real signed blocks evicted by actual rebuild world LRU reuse only same exact measured geometry and never change walking model outputs',{skip:!enabled,timeout:30000},async()=>{
 const f=await fixture(),tile=f.w.at(...pt),a=counter(f.ground),b=counter(f.ground),old=createRebuildWalkers({ground:a.g}),candidate=createRebuildWalkers({ground:b.g,pin:f.pin});
 assert.ok(tile?.rebuild&&tile.rebuild.blocks.every(Object.isFrozen));const coldOld=sample(old,tile,f.clock),coldNew=sample(candidate,tile,f.clock);assert.deepEqual(coldNew,coldOld);
 const baseline=a.walks(),first=b.walks();assert.ok(first>0&&baseline===first);
 // Move through > default 144 tile-cache and 128 block-cache capacities
 // without changing real district/pin/ground. No player state is mutated.
 const locations=f.raw.places.flatMap(p=>p.blocks).map(r=>streetRect(...r.slice(0,4)))
  .map(r=>[r[0]+Math.min(420,r[2]/2),r[1]+Math.min(280,r[3]/2)])
  .filter(p=>districtWindow(...p).join('|')===f.dm.district)
  .sort((a,b)=>Math.hypot(a[0]-pt[0],a[1]-pt[1])-Math.hypot(b[0]-pt[0],b[1]-pt[1])).slice(10,240);
 const visited=new Set();for(const p of locations){const t=f.w.at(...p);if(t?.rebuild)visited.add(t.key)}
 assert.ok(visited.size>144);assert.equal(f.w.ground(),f.ground);
 const returned=f.w.at(...pt);assert.notEqual(returned,tile);
 assert.equal(returned.rebuild.blocks.length,tile.rebuild.blocks.length);
 for(const q of returned.rebuild.blocks){
  const previous=tile.rebuild.blocks.find(b=>b.i===q.i&&b.j===q.j&&b.first===q.first);
  assert.ok(previous);assert.notEqual(previous,q);assert.deepEqual(previous,q);
 }
 const t0=performance.now(),oldOutput=sample(old,returned,f.clock),oldMs=performance.now()-t0;
 const clearBefore=b.clears(),t1=performance.now(),newOutput=sample(candidate,returned,f.clock),newMs=performance.now()-t1;
 assert.deepEqual(newOutput,oldOutput);assert.deepEqual(oldOutput,coldOld);
 const oldCalls=a.walks()-baseline,newCalls=b.walks()-first;
 assert.ok(oldCalls>0&&newCalls<oldCalls,'reconstructed real signed blocks must not rerun all original graph searches');
 assert.ok(b.clears()>clearBefore,'all stored paths are swept again before rehydration');
 // Repeat with the optimized branch first to avoid mistaking a warm
 // graph caused by the baseline for cache improvement.
 for(const p of locations)f.w.at(...p);
 const again=f.w.at(...pt);assert.notEqual(again,returned);
 const a0=a.walks(),b0=b.walks(),bStart=performance.now(),bRows=sample(candidate,again,f.clock),newFirstMs=performance.now()-bStart,
  aStart=performance.now(),aRows=sample(old,again,f.clock),oldSecondMs=performance.now()-aStart;
 assert.deepEqual(bRows,aRows);assert.deepEqual(aRows,coldOld);assert.equal(b.walks()-b0,0);assert.equal(a.walks()-a0,oldCalls);
 console.log(JSON.stringify({actualVisitedTiles:visited.size,recreatedBlocks:returned.rebuild.blocks.length,oldGraphCalls:oldCalls,newGraphCalls:newCalls,oldMs,newMs,reverseOrder:{newFirstMs,oldSecondMs},sameOutput:true,formalPresence:false}));
});
test('active measured model retains exact ID/footpoint, active clearance guard, pin-off/invalidation and mutable/changed geometry cannot inherit cached paths',{skip:!enabled,timeout:30000},async()=>{
 const f=await fixture(),a=counter(f.ground),candidate=createRebuildWalkers({ground:a.g,pin:f.pin}),baseline=createRebuildWalkers({ground:f.ground});
 let original=null,models=null;
 // Find an actually walking local visual model in the real current camera
 // area; this is the existing door-to-door artwork, never a formal resident.
 for(let dy=-1800;dy<=1800&&!original;dy+=480)for(let dx=-1800;dx<=1800&&!original;dx+=480){
  const t=f.w.at(pt[0]+dx,pt[1]+dy);if(!t?.rebuild)continue;
  const rows=sample(candidate,t,f.clock);assert.deepEqual(rows,sample(baseline,t,f.clock));
  if(rows.length){original=t;models=rows}
 }
 assert.ok(original&&models.length);assert.ok(models.every(q=>q.modelOnly&&!q.formalPresence&&!q.actualDuty));
 const recreated=immutable(structuredClone(original.rebuild.blocks));
 const sameTile={...original,rebuild:{...original.rebuild,blocks:recreated}},calls=a.walks(),beforeClear=a.clears();
 const same=sample(candidate,sameTile,f.clock);assert.deepEqual(same,models);assert.ok(a.walks()-calls<original.rebuild.blocks.reduce((n,b)=>n+Math.floor(b.lots.length/2),0));assert.ok(a.clears()>beforeClear);
 a.block(true);assert.deepEqual(sample(candidate,sameTile,f.clock),[],'current active segment clear is authoritative even after cache rehydration');
 a.block(false);assert.deepEqual(sample(candidate,sameTile,f.clock),models);
 // A map object with changed measured contents does not equal its old
 // signed signature. Synthetic test-only mutation never touches official map.
 const changed=structuredClone(original.rebuild.blocks);changed[0].lots[0].point[0]+=1;immutable(changed);
 const modified={...original,rebuild:{...original.rebuild,blocks:changed}},start=a.walks();
 sample(candidate,modified,f.clock);assert.ok(a.walks()>start,'changed real door geometry must rerun original route proof');
 const mutable=structuredClone(original.rebuild.blocks),mutableTile={...original,rebuild:{...original.rebuild,blocks:mutable}},n=a.walks();
 sample(candidate,mutableTile,f.clock);assert.ok(a.walks()>n,'unfrozen sources cannot inherit signed stable cache');
 // A direct off or explicit history-mode invalidation discards both
 // admissions and cache; returning cannot bypass a fresh graph proof.
 assert.deepEqual(sample(candidate,sameTile,f.clock,'off'),[]);let after=a.walks();
 sample(candidate,sameTile,f.clock);assert.ok(a.walks()>after);candidate.invalidate();after=a.walks();sample(candidate,sameTile,f.clock);assert.ok(a.walks()>after);
 const wrongPin={...f.pin,manifestDigest:'1'.repeat(64)},newSampler=createRebuildWalkers({ground:a.g,pin:wrongPin}),before=a.walks();
 sample(newSampler,sameTile,f.clock);assert.ok(a.walks()>before,'new revision has its own empty cache');
 console.log(JSON.stringify({visibleModels:models.length,sameOriginalFootpoints:true,activeClearGuard:true,formalPresence:false,formalWrites:0}));
});
test('current host scopes the immutable walker cache to approved verified map pin and resets on source or permission changes',()=>{
 const body=readFileSync(new URL('../../site/city2d-rebuild-game.js',import.meta.url),'utf8');
 assert.match(body,/pin=binding\.mode==='approved'\?world\.pin\(\):null/);
 assert.match(body,/if\(ground!==currentGround\|\|!samePin\)\{[\s\S]*?sampler\.rebindGround\(currentGround,pin\)/);
 assert.match(body,/if\(!retained\)\{sampler\?\.invalidate\(\);sampler=createRebuildWalkers/);
 assert.match(body,/if\(info\.mode!=='live-v1'\)sampler\?\.invalidate\(\)/);
});

test('bounded exact-signature cache evicts old measured routes after enough other signed blocks, no unlimited model history',{skip:!enabled,timeout:30000},async()=>{
 const f=await fixture(),a=counter(f.ground),s=createRebuildWalkers({ground:a.g,pin:f.pin}),tile=f.w.at(...pt),block=tile.rebuild.blocks[0],one=b=>({rebuild:{blocks:[b],bounds:b.envelope}});
 sample(s,one(block),f.clock);const first=a.walks();assert.ok(first>0);
 sample(s,one(immutable(structuredClone(block))),f.clock);assert.equal(a.walks(),first,'before pressure exact signed block does not rerun graph');
 const rows=f.raw.places.flatMap(p=>p.blocks.map(r=>({p,r,box:streetRect(...r.slice(0,4))})))
  .sort((a,b)=>Math.hypot(a.box[0]-pt[0],a.box[1]-pt[1])-Math.hypot(b.box[0]-pt[0],b.box[1]-pt[1])).slice(12,420);
 for(const {p,r} of rows)sample(s,one(immutable(readBlock(f.raw,p,r))),f.clock);
 const before=a.walks();const q=sample(s,one(immutable(structuredClone(block))),f.clock);
 assert.ok(a.walks()>before,'older exact route must have been evicted after bounded signed-block cache pressure');
 assert.ok(q.every(p=>p.modelOnly&&!p.formalPresence));
 console.log(JSON.stringify({distinctActualSignedBlockPressure:rows.length,olderGraphRecomputed:a.walks()-before,formalWrites:0}));
});
