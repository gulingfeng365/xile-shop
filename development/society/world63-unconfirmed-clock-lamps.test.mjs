import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {junctionLights} from '../../site/city2d-streets.js';
const makeCanvas=()=>new Proxy({lamps:[],arc(){this.lamp=true},beginPath(){this.lamp=false},fill(){
 if(this.lamp)this.lamps.push(this.fillStyle);this.lamp=false
}},{get(o,k){return k in o?o[k]:(()=>{})}});
test('R117 reproduction: lamp painting falls back to an unverified phase while official route time is null',async()=>{
 const map=await readFile(new URL('../../site/city2d.js',import.meta.url),'utf8');
 assert.match(map,/const rule=roadTime!==null&&node\?\.signal&&instruction\(/);
 assert.match(map,/animateBlock\(ctx,tile,streetTime,track\?\.dir\?\?cab\?\.direction,actors,rule\?\.lights\)/);
 assert.match(map,/const traffic=ambientTime===null\?\[\]/);
 // A deterministic small urban layout; no user/session/time modifications.
 const tile={x:0,y:0,dy:0,roadTier:2,center:true,key:'reproduction'};
 const green=streetTime=>{const c=makeCanvas();junctionLights(c,tile,streetTime,undefined);return c.lamps.map((v,i)=>v==='#7df3ad'?i:-1).filter(i=>i!==-1)};
 assert.deepEqual(green(0),[2,5]);
 assert.deepEqual(green(5000),[8,11]);
});
