import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start='       const store=yawAngle?grounds:cache;';
const end='       ctx.drawImage(img,tile.x,tile.y,width,560+tile.dy);';
assert.equal(source.split(start).length,2);
const begin=source.indexOf(start),finish=source.indexOf(end,begin);
assert.ok(finish>begin);
// Execute only the exact original ground-raster selection fragment with
// isolated visual cache/image stubs. No game, account or transport logic.
const select=new Function('tile','yawAngle','grounds','cache','back','blockArt','renderedBlock','fieldAt',source.slice(begin,finish)+'\nreturn img;');
function fixture(){
 const cache=new Map(),grounds=new Map(),calls=[],street={kind:'back.street'};
 const back={street:()=>street},fieldAt=tile=>tile.phase;
 const blockArt=(tile,flat,resolution,phase)=>{const img={tile,flat,resolution,fieldPhase:phase};calls.push(img);return img};
 const renderedBlock=tile=>tile.marker?{...tile,streetMarker:true}:tile;
 const use=(tile,yaw=0)=>select(tile,yaw,grounds,cache,back,blockArt,renderedBlock,fieldAt);
 return {cache,grounds,calls,street,use};
}
test('hot actual raster remains in the fixed 16-entry cache on return, no extra paint',()=>{
 const f=fixture(),tiles=Array.from({length:17},(_,i)=>({key:i+1,phase:null}));
 for(const t of tiles.slice(0,16))f.use(t);
 const a=f.cache.get(1);assert.equal(f.calls.length,16);
 assert.equal(f.use(tiles[0]),a);assert.equal(f.calls.length,16);
 f.use(tiles[16]);assert.equal(f.cache.size,16);assert.ok(f.cache.has(1));assert.ok(!f.cache.has(2));
 assert.equal(f.use(tiles[0]),a);assert.equal(f.calls.length,17);
});
test('tile identity or actual field phase still invalidates, with source guard and same resolution',()=>{
 const f=fixture(),old={key:4,phase:0},next={key:4,phase:0,marker:true};
 const a=f.use(old);assert.equal(a.sourceTile,old);assert.equal(a.resolution,2);
 f.use({key:5,phase:null});
 const b=f.use(next);assert.notEqual(a,b);assert.equal(b.sourceTile,next);assert.equal(b.tile.streetMarker,true);assert.equal([...f.cache].at(-1)[0],4);
 next.phase=1;const c=f.use(next);assert.notEqual(c,b);assert.equal(c.fieldPhase,1);assert.equal(c.sourceTile,next);
 assert.equal(f.use(next),c);assert.equal(f.calls.length,4);assert.equal(f.cache.size,2);
});
test('north-view core background remains separate; rotated core uses independent original grounds cache',()=>{
 const f=fixture(),core={key:0,phase:null};
 assert.equal(f.use(core,0),f.street);assert.equal(f.cache.size,0);assert.equal(f.grounds.size,0);assert.equal(f.calls.length,0);
 const r=f.use(core,Math.PI/4);assert.equal(r.flat,true);assert.equal(f.grounds.get(0),r);assert.equal(f.cache.size,0);
 f.use({key:1,phase:null},Math.PI/4);assert.equal(f.use(core,Math.PI/4),r);assert.equal([...f.grounds].at(-1)[0],0);assert.equal(f.calls.length,2);
});
