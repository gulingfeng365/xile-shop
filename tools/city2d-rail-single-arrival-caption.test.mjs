import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const src=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const block=src.match(/  let alight=false;[\s\S]*?(?=\n  async function next\(\))/)?.[0];
assert.ok(block);
const render=new Function('enforcePlatforms','railRide','railTrip','trip','line','add','btn','flightHud','panel',
 block+'\nreturn ()=>alight;');
function fixture({official=true,verified=true,mode='高铁',legs=1}={}){
 const elements=[];
 const add=(_parent,t,s)=>elements.push({t,s});
 const btn=(_parent,s,click)=>{const element={t:'button',s,click,textContent:s};elements.push(element);return element};
 const get=render(official,mode==='高铁'||mode==='普通铁路',verified?{}:null,Array(legs),{mode},add,btn,null,{});
 return {elements,get};
}
test('single signed formal train shows automatic terminal alighting, not a pretend cancellation',()=>{
 for(const mode of ['高铁','普通铁路']){
  const {elements,get}=fixture({mode});
  assert.deepEqual(elements,[{t:'small',s:'本班到站后下车'}]);
  assert.equal(get(),false);
 }
});
test('trial, an unconfirmed train, a multi-leg itinerary and other existing travel retain their actions',()=>{
 for(const setup of [{official:false},{verified:false},{legs:2},{mode:'地铁'}]){
  const {elements,get}=fixture(setup);
  assert.equal(elements.length,1);assert.equal(elements[0].t,'button');
  elements[0].click();assert.equal(get(),true);
  assert.equal(elements[0].textContent,'取消下车');
 }
 assert.equal(fixture({mode:'航空'}).elements.length,0);
});
