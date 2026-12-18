import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {junctionLights} from '../../site/city2d-streets.js';
import {trackScene} from '../../site/city2d-boulevard.js';
const canvas=()=>new Proxy({colors:[],fill(){this.colors.push(this.fillStyle)}},
 {get(o,k){return k in o?o[k]:k==='orbit'?null:(()=>{})}});
const colors=[['#ff684d','#ffdc68','#7df3ad'],['#f9603a','#ffd358','#74ed8e']];
test('unsynced official signal shows physical fixtures but no lights; synced phase is immediately restored',async()=>{
 const src=await readFile(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const expr=src.match(/const displayedLights=(.+);/)?.[1];assert.ok(expr);
 const resolve=Function('rule','world63OwnerPlay','world63ReadOnly','roadTime','return '+expr);
 const phases=resolve(null,true,false,null);assert.deepEqual(phases,[]);
 assert.equal(resolve(null,false,false,null),undefined);
 assert.deepEqual(resolve({lights:[2,0]},true,false,50),[2,0]);
 assert.deepEqual(resolve(null,false,true,null),[]);
 const draws=[(c,t,p)=>junctionLights(c,{x:0,y:0,dy:0},t,p),
  (c,t,p)=>trackScene(c,{x:0,y:0,avenue:{}},t,0,[],p)];
 for(let i=0;i<draws.length;i++){
  for(const t of [0,5000]){
   const c=canvas();draws[i](c,t,phases);
   assert.ok(c.colors.length>=12);assert.equal(c.colors.filter(x=>colors[i].includes(x)).length,0);
  }
  const c=canvas();draws[i](c,5000,[2,0]);
  assert.equal(c.colors.filter(x=>x===colors[i][2]).length,2);
  assert.equal(c.colors.filter(x=>x===colors[i][0]).length,2);
 }
});