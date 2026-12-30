import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as current from '../site/city2d-everyday.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r834-user-ui-7653210ebaa8';
import * as cached from '../site/city2d-everyday.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
const canonical='./city2d-everyday.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r834-user-ui-7653210ebaa8';
test('game and public parcel consumer use one established content-versioned everyday URL',()=>{
 for(const [name,bindings] of [['city2d.js','{everyday,cabinet,parcel}'],['city2d-pocket.js','{parcel}']]){
  const source=readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
  const refs=source.split('\n').filter(line=>line.includes('city2d-everyday.js'));
  assert.deepEqual(refs,[`import ${bindings} from '${canonical}';`],name);
 }
});
function publicBookIllustration(m){
 const ops=[],ctx=new Proxy({},{
  get(target,key){return (...args)=>ops.push([key,...args])},
  set(target,key,value){ops.push([key,value]);return true}
 });
 m.parcel(ctx,5);return ops;
}
test('previous cached URL and current URL preserve original generic book illustration commands',()=>{
 const now=publicBookIllustration(current),old=publicBookIllustration(cached);
 assert.ok(now.length>5);
 assert.deepEqual(old,now);
});
