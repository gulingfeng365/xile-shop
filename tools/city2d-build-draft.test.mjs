import test from 'node:test';
import assert from 'node:assert/strict';
import {designOf,fitDesign,combine} from '../site/city2d-build-draft.js';
import {generate,validate} from '../site/city2d-build-model.js';
const initial=generate('home:1:101');
const chair={kind:'chair',x:500,y:350,id:'other-player',r:1,stored:false};
test('copy design reuses local stock, never transfers a purchase or sells unmatched objects',()=>{
 const src=structuredClone(initial);
 src.items.push(chair);
 src.items.find(o=>o.kind==='tv').stored=true;
 const design=designOf(src);
 assert.ok(!JSON.stringify(design).includes('"id"'));
 const empty=fitDesign(initial,design);
 assert.equal(validate(empty),'');
 assert.ok(empty.items.find(o=>o.id==='tv').stored);
 assert.ok(empty.items.every(o=>o.id!==chair.id));
 assert.equal(empty.items.length,initial.items.length+1);
 empty.items.at(-1).stored=true;
 const reused=fitDesign(empty,design);
 assert.deepEqual(reused.items.at(-1),{...empty.items.at(-1),stored:false});
 assert.equal(reused.items.length,empty.items.length)
});
test('merge preserves unrelated wall finish, purchase, rotation and assignment',()=>{
 const draft=structuredClone(initial),live=structuredClone(initial);
 draft.items.push(chair);draft.ceiling=1;
 live.items[0].r=1;live.paper=1;
 const merged=combine(initial,draft,live,validate);
 assert.deepEqual(merged,{...live,ceiling:1,items:[...live.items,chair]});
 assert.equal(live.items.length,7)
});
test('same-object, sell vs move, and cross-draft overlaps fail closed',()=>{
 const base=structuredClone(initial);base.items.push(chair);
 const draft=structuredClone(base),live=structuredClone(base);
 draft.items.at(-1).x+=10;
 live.items.pop();
 assert.throws(()=>combine(base,draft,live,validate),/同一处/);
 live.items.push({...chair,x:540});
 assert.throws(()=>combine(base,draft,live,validate),/同一处/);
 live.items[7].id='different';live.items[7].x=510;
 assert.throws(()=>combine(initial,draft,live,validate),/重叠/)
});
