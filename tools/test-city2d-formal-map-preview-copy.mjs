import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const a=source.indexOf("  if(key==='camera'){"),b=source.indexOf("  if(key==='umbrella'||key==='kite')",a);
assert.ok(a>=0&&b>a);
const run=Function('key','canvas','snap','clear','official',source.slice(a,b));

function preview(official){
 const labels={role:'留影',exports:0,opened:0},hash='fixture:image-is-not-a-photo';
 const nodes={h2:{textContent:'银杏路留影'},img:{alt:'刚拍下的街景'},a:{download:'银杏路.png'}};
 run('camera',{toDataURL(type){assert.equal(type,'image/png');labels.exports++;return hash}},
  {querySelector:k=>nodes[k],setAttribute(n,v){assert.equal(n,'aria-label');labels.role=v},
   showModal(){labels.opened++}},()=>{},official);
 assert.equal(nodes.img.src,hash);assert.equal(nodes.a.href,hash);
 assert.equal(labels.exports,1);assert.equal(labels.opened,1);
 return [nodes.h2.textContent,labels.role,nodes.img.alt,nodes.a.download];
}

test('formal map preview agrees with its accessible title and download name',()=>{
 assert.deepEqual(preview(true),['地图留影','地图留影','地图留影','地图留影.png']);
});
test('legacy map preview keeps its existing names',()=>{
 assert.deepEqual(preview(false),['银杏路留影','留影','刚拍下的街景','银杏路.png']);
});
