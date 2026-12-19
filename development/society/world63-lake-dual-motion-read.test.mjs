import assert from 'node:assert/strict';
import {isolatedLakeMotionRead} from './world63-lake-dual-motion-read.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

export async function verifyDualMotionRead(readWorld63LakeSafetyFooting){
 const world=expand(region(simulate(12)),12,()=>{});
 const [u,v,rx,ry]=parkLakeSurface,center=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...center);
 assert.equal(tile.lake,true);assert.equal(lakeFooting(tile,...center)?.kind,'deep');
 const span=(start,end,from,at,motion='linear')=>({kind:'continuous-footing',room:'street',from,at,
  segments:[{from,to:at,start,end,motion}]});
 // Read the existing independently maintained detector. No new game geometry.
 const ray=Array.from({length:24},(_,i)=>Math.PI*i/12).flatMap(a=>{
  const p=k=>[center[0]+k*rx*Math.cos(a),center[1]+k*ry*Math.sin(a)];
  const shallow=p(.84),dry=p(1.04);
  return readWorld63LakeSafetyFooting(world,span(center,shallow,1100,1120))?.region==='shore'&&
   readWorld63LakeSafetyFooting(world,span(shallow,dry,1120,1140))?.region==='dry'?[[shallow,dry]]:[];
 })[0];
 assert.ok(ray,'true public lake geometry must have one clear rim–dry segment');
 const [shallow,dry]=ray;
 const owner={},role={uid:'synthetic-A',cid:'synthetic-role',sessionBinding:'fixture:session-a',generation:2,worldEpoch:'fixture:init',
  epochWorldMs:1000,topologyVersion:'fixture:topology',version:5,processedWorldMs:2500};
 function fixture(opts={}){
  const counts={clock:0,provider:0,detector:0};
  const motion=opts.motion??span(center,center,1100,1120,'held');
  const clock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:4,worldMs:2620,motionMs:motion.at,...opts.clock};
  const env={SOCIETY:opts.society??'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
   WORLD_CLOCK:{fetch:async()=>({ok:true,json:()=>++counts.clock===2?{...clock,...opts.afterClock}:clock})}};
  const adapter=isolatedLakeMotionRead({env,owner,officialWorld:world,
   readLifeHead:async()=>counts.clock===2?{...role,...opts.afterHead}:role,
   readCommittedFoot:async pin=>{
    counts.provider++;
    assert.deepEqual(pin.clock,clock);assert.equal(pin.processedWorldMs,2500);
    assert.equal(pin.x,undefined);assert.equal(pin.y,undefined);assert.ok(Object.isFrozen(pin.clock));
    if(opts.noFrame)return null;
    return {owner,committed:true,source:'isolated-world63-committed-foot-v1',...pin,
     frameRevision:8,blockerRevision:3,motion,...opts.frame};
   },detectFooting:(w,record)=>{
    counts.detector++;assert.strictEqual(w,world);assert.equal(record.at,clock.motionMs);
    return readWorld63LakeSafetyFooting(w,record);
   }});
  return {run:(from=owner,request='fixture:committed-step')=>adapter(from,request),counts};
 }
 for(const [motion,region,completeDeep] of [
  [span(center,center,1100,1120,'held'),'deep',true],
  [span(center,shallow,1100,1120),'shore',false],
  [span(shallow,dry,1120,1140),'dry',false]]){
  const f=fixture({motion});
  assert.deepEqual(await f.run(),{observed:true,region,completeDeep,maySettle:false});
  assert.deepEqual(f.counts,{clock:2,provider:1,detector:1});
 }
 for(const opts of [{noFrame:true},{frame:{committed:false}},{frame:{source:'browser-presence'}},
  {frame:{clock:{protocol:'world63-dual-phase-v1',worldMs:2620,motionMs:1180,paused:false,rate:1.5,revision:4}}},
  {frame:{motion:{kind:'continuous-footing',room:'street',from:1100,at:1120,segments:[],y:center[1],elapsed:20}}},
  {afterClock:{revision:5}},{afterClock:{paused:true,rate:0}},{afterClock:{motionMs:1400}},
  {afterHead:{generation:3}},{afterHead:{sessionBinding:'fixture:session-b'}},{afterHead:{version:6}}]){
  const f=fixture(opts),r=await f.run();
  assert.equal(r.observed,false);assert.equal(r.maySettle,false);assert.equal(f.counts.detector,0);
 }
 const outsider=fixture();assert.equal((await outsider.run({})).observed,false);assert.equal(outsider.counts.clock,0);
 const client=fixture();assert.equal((await client.run(owner,{y:center[1],elapsed:1200})).observed,false);assert.equal(client.counts.clock,0);
 const production=fixture({society:'production'});assert.equal((await production.run()).observed,false);assert.equal(production.counts.clock,0);
}

if(process.argv.length!==3)throw Error('Supply existing b662 lake-exposure module path; this test ships no replacement detector');
const {pathToFileURL}=await import('node:url');
const {resolve}=await import('node:path');
const existing=await import(pathToFileURL(resolve(process.argv[2])));
await verifyDualMotionRead(existing.readWorld63LakeSafetyFooting);
console.log('Verified true-map lake classification and dual-phase gate cases');
