// Static source seams. No game, runtime, browser, routes, people or DB.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base=new URL('../../../../site/',import.meta.url),world=readFileSync(new URL('city2d-rebuild-world.js',base),'utf8'),city=readFileSync(new URL('city2d.js',base),'utf8'),game=readFileSync(new URL('city2d-rebuild-game.js',base),'utf8');
assert(world.includes('const retained=!registrationRepair.length&&sceneView===reader&&sameRevision(rev,pin)?new Map(active.map(d=>[d.district,d])):null;'));
assert(world.includes('if(!commitSceneWindow(reader,pin,loaded,!!retained))return false;'));
const a=world.indexOf('  function reset(reuse=false,nextActive=active)'),b=world.indexOf('  function repairRegistrations(',a);
assert(a>=0&&b>a);
const resetSource=world.slice(a,b);
function fixture({reuse=true,epochChange=false,cost=2}={}){
 const source=Array.from({length:12},(_,key)=>({key,old:true,ref:{current:'old'}}));
 const tiles=new Map(source.map(t=>[t.key,t])),gates=new Map(),removed=[],attempted=[];
 let time=0,nativeEpoch=1;
 const native={busGroundRevision:()=>nativeEpoch},performance={now:()=>time},combineRebuildDistricts=d=>({districts:d}),streetGround=(area,native)=>({area,native});
 function nextMeasuredFrame(t,nextGround,nextArea,rev){assert.equal(rev.revision,'signed');attempted.push(t.key);time+=cost;if(epochChange)nativeEpoch++;return {ref:t.ref,next:{ground:nextGround,area:nextArea,gates:new Map([['g'+t.key,t.key]])}}}
 function remove(t){removed.push(t.key);tiles.delete(t.key)}
 const make=Function('tiles','gates','native','performance','combineRebuildDistricts','streetGround','nextMeasuredFrame','remove',
 "let rev={revision:'signed'},active=[],area=null,ground=null,retainedRenderTiles=[];"+resetSource+";return {reset,read:()=>({active,area,ground,retainedRenderTiles})}");
 const h=make(tiles,gates,native,performance,combineRebuildDistricts,streetGround,nextMeasuredFrame,remove);
 h.reset(reuse,['signed-district']);return {attempted,removed,source,tiles,gates,...h.read()};
}
{
 const f=fixture();assert.deepEqual(f.attempted,[11,10,9]);assert.deepEqual(f.retainedRenderTiles.map(t=>t.key),[9,10,11]);assert.equal(f.removed.length,9);
 for(const t of f.retainedRenderTiles){assert(f.tiles.get(t.key)===t);assert(t.ref.current.ground===f.ground);assert.equal(f.gates.get('g'+t.key),t.key)}
}
{
 const f=fixture({reuse:false});assert.equal(f.attempted.length,0);assert.equal(f.removed.length,12);assert.equal(f.retainedRenderTiles.length,0);
}
{
 const f=fixture({epochChange:true});assert.equal(f.retainedRenderTiles.length,0);assert.equal(f.removed.length,12);
}
{
 const f=fixture({cost:0});assert.equal(f.attempted.length,8);assert.equal(f.retainedRenderTiles.length,8);
}
{
 const f=fixture({cost:9});assert.equal(f.attempted.length,1);assert.equal(f.retainedRenderTiles.length,1);
}
const i=city.indexOf(' invalidateDistrict:tiles=>{'),j=city.indexOf('\n hold:',i);
assert(i>=0&&j>i);
const handler=city.slice(i,j).trimEnd().replace(/,$/,'');
const aTile={key:1},stale={key:1},other={key:2},nativeTile={key:3};
const cache=new Map([[1,{sourceTile:aTile}],[2,{sourceTile:other}],[3,{sourceTile:nativeTile}]]),grounds=new Map([[1,{sourceTile:stale}],[2,{sourceTile:other}]]);
const run=Function('cache','grounds','let lastPaint=1,groundView=1;const obj={'+handler+'};return {act:obj.invalidateDistrict,read:()=>[lastPaint,groundView]}')(cache,grounds);
run.act([aTile]);assert.deepEqual([...cache.keys()],[1]);assert.equal(grounds.size,0);assert.deepEqual(run.read(),['','']);
assert(game.includes("typeof ui.invalidateDistrict==='function'&&typeof session.world.retainedRenderTiles==='function'"));
assert(game.includes('ui.invalidateDistrict(session.world.retainedRenderTiles());\n        else ui.invalidate();'));
console.log('same-pin window budget/cache static seams 7/7');