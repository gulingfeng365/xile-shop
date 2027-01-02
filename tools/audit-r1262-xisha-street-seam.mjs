// Pure static native geometry audit of the exact R1262 source and signed map.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=x=>createHash('sha256').update(x).digest('hex'),read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(hash(b),h,p);return b};
const [workerPath,entryPath,mapRoot]=process.argv.slice(2);
assert.ok(workerPath&&entryPath&&mapRoot,'worker entry signed-map-root required');
assert.equal(process.env.CITY_NATIONAL,'1','static national coordinate frame required');
const worker=read(workerPath,'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b'),entry=read(entryPath,'c472c0fcd19c6102d65bf7662ff7da60a84f7b183b363598cbbc3404045fc4b9');
const map=new Map();for(const b of [worker,entry])for(const m of b.toString().matchAll(/"\/(city2d-[A-Za-z0-9_.-]+)":"([A-Za-z0-9+/=]+)"/g))map.set(m[1],m[2]);
const loaded=new Map();
registerHooks({resolve(spec,ctx,next){if(spec.startsWith('xile-static:'))return{url:spec,shortCircuit:true};if(ctx.parentURL?.startsWith('xile-static:')&&spec.startsWith('./'))return{url:'xile-static:'+spec.slice(2).split('?')[0],shortCircuit:true};return next(spec,ctx)},load(url,ctx,next){if(!url.startsWith('xile-static:'))return next(url,ctx);const name=url.slice(12),b=map.get(name);assert.ok(b,'missing original module '+name);const source=gunzipSync(Buffer.from(b,'base64'));loaded.set(name,hash(source));return{source:source.toString(),format:'module',shortCircuit:true}}});
const {region,simulate}=await import('xile-static:city2d-region.js'),{expand}=await import('xile-static:city2d-roam.js'),{nativeProjection}=await import('xile-static:city2d-rebuild-native.js'),{openDistrict}=await import('xile-static:city2d-rebuild-district.js'),{combineRebuildDistricts,districtWindow,measuredTile}=await import('xile-static:city2d-rebuild-world.js'),{streetGround}=await import('xile-static:city2d-rebuild-ground.js'),{streetX,streetY}=await import('xile-static:city2d-rebuild-block.js'),{onRoad,layout}=await import('xile-static:city2d-streets.js');
const manifest=JSON.parse(read(mapRoot+'/manifest.json','306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27')),directory=JSON.parse(read(mapRoot+'/directory.json',manifest.directory.digest));
assert.equal(manifest.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
const i=9405,j=11560; // HUD shows column+1,row+1.
const ids=districtWindow(streetX(i),streetY(j));assert.ok(ids.includes('YD-XL-XLC-YX'));
const districts=ids.map(id=>{const row=manifest.districts.find(d=>d.id===id);assert.ok(row);return openDistrict(JSON.parse(read(mapRoot+'/districts/'+id+'.json',row.digest)))});
const area=combineRebuildDistricts(districts),legacy=new Set(directory.flatMap(d=>d.doors));
// Existing static retained geometry constructor, no game/player/browser or time advancement.
const retained=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,retained);
const left=ground.lookup(i-1,j),right=ground.lookup(i,j);assert.equal(left.changed,false);assert.equal(right.changed,true);const tile=left.tile;assert.equal(tile.fourLane,true);assert.equal(tile.rural,false);assert.equal(layout(tile).cy,440);
const boundary=i*840,center=streetY(j),signed=measuredTile(ground,area,i,j),s=ground.segment(i-1,j,0);
assert.deepEqual(s.points,[[7899780,8323640],[7900620,8323640]]);assert.equal(s.id,'street/junction-240802644/junction-240802645');assert.deepEqual(s.restrictions,[]);assert.deepEqual(s.lanes.map(l=>l.width),[72,72]);assert.equal(tile.streetSection(0,840).half,72);
const samples=[-132,-73,-72,-71,0,71,72,73,132].map(d=>[d,onRoad(tile,boundary-1,center+d),signed.rebuild.onRoad(boundary+1,center+d)]);
assert.deepEqual(samples.filter(q=>Math.abs(q[0])<=71).map(q=>q.slice(1)),[[true,true],[true,true],[true,true]]);
assert.deepEqual(samples.filter(q=>Math.abs(q[0])===132).map(q=>q.slice(1)),[[false,false],[false,false]]);
const transitions=signed.rebuild.walkwayTransitions;assert.equal(transitions.length,2);assert.ok(transitions.every(p=>p.axis===0&&p.half===12&&p.points.length===7));
console.log(JSON.stringify({entry:hash(entry),worker:hash(worker),revision:manifest.revision,manifest:hash(fs.readFileSync(mapRoot+'/manifest.json')),window:ids,loaded:[...loaded].sort((a,b)=>a[0].localeCompare(b[0])),native:{i:i-1,j,key:tile.key,area:tile.area,fourLane:tile.fourLane,halfWidthAtBoundary:tile.streetSection(0,840).half},signed:{i,j,bounds:signed.rebuild.bounds,segment:s.id,points:s.points,lane:s.lanes,sidewalks:s.sidewalks,restrictions:s.restrictions,block:right.blocks.map(b=>[b.i,b.j,b.nx,b.ny]),transitions},boundary,center,samples,sourceOnly:true,officialGameplayAcceptance:false,geometryChanged:false}));
