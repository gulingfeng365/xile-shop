import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRebuildWorld} from '../site/city2d-rebuild-world.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';

const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const base='../development/map-versioning/rebuild/rail-map/';
const read=path=>JSON.parse(readFileSync(new URL(base+path,import.meta.url),'utf8'));
const pin=read('pin.json'),id='YD-XL-XLC-YX';
const legacy=new Set(read('directory.json').flatMap(d=>d.doors));
const district=openDistrict(read('districts/'+id+'.json'));
const a=[7397460,8168760],b=[7398300,8168760];
// This real west-edge Xisha Street tile has no mounted door. Its west
// neighbour is the retained four-lane tile; both share the real pin.
const p=[streetX(9405),streetY(11561)],west=[streetX(9404),streetY(11561)];

// Run the exact two host sections, substituting only drawing and registry
// outputs. This catches missing invalidation in their real call sites.
function hostSurface(streets){
  const regStart=host.indexOf('  function register(tile,add){');
  const regEnd=host.indexOf("  world.venues.set('school'",regStart);
  const rasterStart=host.indexOf('       const store=yawAngle?grounds:cache;');
  const rasterEnd=host.indexOf('       ctx.drawImage(img',rasterStart);
  assert.ok([regStart,regEnd,rasterStart,rasterEnd].every(i=>i>=0));
  const cache=new Map(),grounds=new Map(),street={},locNames={},guideLines={};
  let bakes=0;
  const factory=new Function('rebuilt','cache','grounds','street','locNames','guideLines','back','fieldAt','blockArt','renderedBlock',
    host.slice(regStart,regEnd)+'\nreturn {register,raster:(tile,yawAngle)=>{'+host.slice(rasterStart,rasterEnd)+'return img;}}');
  const rebuilt={world:streets,measuredKey:k=>legacy.has(k.slice(5))};
  const surface=factory(rebuilt,cache,grounds,street,locNames,guideLines,{street(){throw Error('unexpected core')}},t=>t.fieldPhase??null,
    (t,flat,resolution,stage)=>({fieldPhase:stage,bake:++bakes}),t=>t);
  return {...surface,cache,grounds,street,locNames,guideLines,bakes:()=>bakes};
}

function mount(){
 let activePin=Object.freeze(pin),event;
 const blank=key=>Object.freeze({district:key,at:()=>null,around:()=>[]});
 const map={pin:()=>activePin,view:()=>({manifest:{directory:{digest:pin.manifestDigest}},isLegacy:k=>legacy.has(k),cached:()=>null}),
  subscribe:(_,fn)=>{event=fn},district:async key=>key===id?district:blank(key)};
 const streets=createRebuildWorld(map),s=hostSurface(streets);
 const native=expand(region(simulate(0)),0,s.register),world=streets.install(native,s.register);
 return {world,streets,s,revision(tile){
   activePin=Object.freeze({...pin,revision:pin.revision+'-test'});
   // Simulate the existing revision event with an uncached new district.
   // The next ensure must reacquire it, not render the previous raster.
   const bounds=tile.rebuild.bounds;
   event({current:activePin,districts:[{district:id,bounds,parts:[{bounds}]}]});
 }};
}
test('actual measured empty-door tile, retained street, and same-key replacements invalidate and reuse correctly',async()=>{
 const f=mount(),{streets,world,s}=f;
 await streets.ensure(...a);
 const old=world.at(...p);assert.ok(!old.rebuild);
 const oldRaster=s.raster(old,0);s.raster(old,1);
 await streets.ensure(...b);
 const next=world.at(...p);
 assert.ok(next.rebuild);assert.deepEqual(Object.keys(next.stops),[]);
 assert.equal(next.key,old.key);assert.notEqual(next,old);
 const fresh=s.raster(next,0),flat=s.raster(next,1),left=world.at(...west);
 assert.notEqual(oldRaster,fresh);assert.ok(left.fourLane&&!left.rebuild);
 const leftRaster=s.raster(left,0),leftFlat=s.raster(left,1);
 const start=s.bakes();
 for(let n=0;n<100;n++){
   assert.equal(world.at(...p),next);assert.equal(world.at(...west),left);
   assert.equal(s.raster(next,0),fresh);assert.equal(s.raster(next,1),flat);
   assert.equal(s.raster(left,0),leftRaster);assert.equal(s.raster(left,1),leftFlat);
 }
 assert.equal(s.bakes(),start);
 await streets.ensure(...a);
 assert.equal(s.cache.has(next.key),false);assert.equal(s.grounds.has(next.key),false);
 await streets.ensure(...b);
 const replacement=world.at(...p);assert.notEqual(replacement,next);
 const swap=s.raster(replacement,0),swapFlat=s.raster(replacement,1);
 assert.notEqual(swap,fresh);assert.notEqual(swapFlat,flat);
 f.revision(replacement);
 assert.equal(streets.ready(...b),false);await streets.ensure(...b);
 const revised=world.at(...p);assert.notEqual(revised,replacement);
 assert.notEqual(s.raster(revised,0),swap);
 assert.notEqual(s.raster(revised,1),swapFlat);
});
test('unregister clears both caches once even for no doors or only retired door keys, normal stop registry remains correct',()=>{
 const {s}=mount(),empty={key:110,rebuild:true,stops:{}};
 const phase0=s.raster(empty,0);
 empty.fieldPhase=1;assert.notEqual(s.raster(empty,0),phase0);
 s.raster(empty,1);s.register(empty,false);
 assert.equal(s.cache.has(empty.key),false);assert.equal(s.grounds.has(empty.key),false);
 const retired={key:112,stops:{[legacy.values().next().value]:[0,0,'旧址','进入']},lots:[],boxes:[]};
 s.raster(retired,0);s.raster(retired,1);s.register(retired,false);
 assert.equal(s.cache.has(retired.key),false);assert.equal(s.grounds.has(retired.key),false);
 const occupied={key:111,rebuild:true,stops:{'test-door':[0,0,'真实门','进入']}};
 s.register(occupied,true);assert.equal(s.street['test-door'],occupied.stops['test-door']);
 assert.equal(s.locNames['test-door'],'真实门');assert.equal(s.guideLines['test-door'],'进入。');
 s.raster(occupied,0);s.raster(occupied,1);s.register(occupied,false);
 assert.equal(s.cache.has(occupied.key),false);assert.equal(s.grounds.has(occupied.key),false);
 assert.equal(s.street['test-door'],undefined);
 assert.equal(s.locNames['test-door'],undefined);assert.equal(s.guideLines['test-door'],undefined);
});
