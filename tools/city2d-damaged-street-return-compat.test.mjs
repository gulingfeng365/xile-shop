import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const memory=readFileSync(new URL('../site/city2d-visual-return.js',import.meta.url),'utf8');
const a=map.indexOf('function streetReturnCache('),last=map.indexOf('const visualReturn=streetReturnGuard?',a),b=map.indexOf('\n',last);
assert.ok(a>=0&&last>a&&b>last);
const part=memory.split('/* Same-tab resume of a pedestrian intent only.')[0].replace(/^export /gm,'');
const make=new Function(`
 const scope='c'.repeat(64);
 const key='xile.world63.visual-return.v1:'+scope;
 const foreign='xile.world63.visual-return.v1:fixture-uid';
 let received=scope;
 const original=JSON.stringify({version:1,mode:'national-63',x:8932707,y:7697868});
 const values=new Map([[key,original],[foreign,'unrelated']]);
 const reads=[],writes=[];
 const localStorage={getItem(k){reads.push(k);return values.get(k)??null},setItem(k,v){writes.push(k);values.set(k,v)}};
 const world63OwnerPlay=true,world={at:()=>true};
 const performance={now:()=>0};
 const society={visualReturnScope:()=>received};
 const walkable=(x,y)=>x===7843240&&y===8347160;
 ${part}
 ${map.slice(a,b)}
 return {visualReturn,streetReturnGuard,scope,key,foreign,reads,writes,values,original,setScope:s=>{received=s}};
`);
test('released visual-return helper has no new methods; the new map guards its original automatic write',()=>{
 const f=make();
 assert.equal(f.visualReturn.needsDefaultEntry,undefined);
 assert.equal(f.visualReturn.enterDefault,undefined);
 assert.equal(f.visualReturn.observe(f.scope),null);
 assert.deepEqual(f.reads,[f.key]);
 assert.equal(f.streetReturnGuard.needsDefaultEntry(f.scope),true);
 assert.equal(f.visualReturn.remember(7843240,8347160,true),false);
 assert.deepEqual(f.writes,[]);
 assert.equal(f.values.get(f.key),f.original);
 const fresh=make();fresh.values.delete(fresh.key);
 assert.equal(fresh.visualReturn.observe(fresh.scope),null);
 assert.equal(fresh.streetReturnGuard.needsDefaultEntry(fresh.scope),false);
});
test('consent and original bytes must match; only then can the existing helper read/write normally',()=>{
 const f=make();f.visualReturn.observe(f.scope);
 f.setScope('d'.repeat(64));assert.equal(f.streetReturnGuard.enterDefault(f.scope,7843240,8347160),false);
 f.setScope(f.scope);f.values.set(f.key,'newer value');
 assert.equal(f.streetReturnGuard.enterDefault(f.scope,7843240,8347160),false);
 f.values.set(f.key,f.original);
 assert.equal(f.streetReturnGuard.enterDefault(f.scope,7843240,8347160),true);
 assert.deepEqual(f.writes,[f.key]);
 assert.equal(JSON.parse(f.values.get(f.key)).scene,'street');
 assert.equal(f.streetReturnGuard.needsDefaultEntry(f.scope),false);
 assert.ok(f.reads.every(k=>k===f.key));assert.equal(f.values.get(f.foreign),'unrelated');
 assert.equal(f.visualReturn.remember(7843240,8347160,true),true);
});
