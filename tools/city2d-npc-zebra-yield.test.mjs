import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createRoadClearance} from '../site/city2d-traffic.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function crossingWalkers(');
const end=source.indexOf('let lastFootFrame=',start);
const sample=new Function(source.slice(start,end)+';return crossingWalkers')();
const foot={id:'walker',x:91,y:20,halfLength:7,halfWidth:7,c:1,s:0,kind:'pedestrian',level:'surface'};
const zebra=(x,y)=>x===91&&y===20?'zebra':null;

test('only the last visible surface crossing blocks the approaching traffic',()=>{
 const list=[foot,{...foot,x:92},{...foot,level:'underpass'},{...foot,kind:'car'}];
 assert.deepEqual(sample(list,16,zebra),[{...foot,roadPlace:'zebra',halfLength:8.25,halfWidth:8.25}]);
 assert.equal(foot.halfLength,7);
 assert.equal(foot.halfWidth,7);
 assert.equal(sample([{...foot,halfWidth:12}],16,zebra)[0].halfWidth,12);
 assert.equal(foot.roadPlace,undefined);
 for(const dt of [-1,251,Infinity,NaN])assert.deepEqual(sample(list,dt,zebra),[]);
 assert.deepEqual(sample([],16,zebra),[]);
 assert.match(source,/const solid=\[\.\.\.obstacles,\.\.\.crossers,/);
});
test('an ordinary car yields to an NPC on a zebra crossing',()=>{
 const resolve=createRoadClearance();
 const body=v=>({...v,c:1,s:0,halfLength:30,halfWidth:12,level:'surface',kind:'car'});
 const car={x:91,y:20,route:'h1/1/1',axis:0,angle:0};
 const [held]=resolve([car],sample([foot],16,zebra),0,body);
 assert.ok(held.x+30<foot.x-7);
 assert.equal(held.brake,true);
 assert.equal(held.yieldPrompt,'您先过');
});
