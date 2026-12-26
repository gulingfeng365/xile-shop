import test from 'node:test';
import assert from 'node:assert/strict';
import {markedDetour} from '../site/city2d-journey-guide.js';
for(const vertical of [true,false])for(const sign of [-1,1]){
 const at=(side,n)=>vertical?[side,(sign*n||0)]:[(sign*n||0),side];
 const [x,y]=at(-36,2100);
 const roadPlace=(a,b)=>{
  const [u,v]=vertical?[a,b*sign]:[b,a*sign];
  if(v<12||v>152)return null;
  return v>=14&&v<=148&&Math.abs(u+290)<=12?'zebra':'road'
 };
 const path=(clear,place=roadPlace)=>markedDetour([0,0],{x,y},{roadPlace:place,clear});
 test('marked crossing '+vertical+' '+sign,()=>{
  const open=path(()=>true);
  assert.deepEqual(open,[at(-280,0),at(-280,156)]);
  assert.equal(path((a,b,c,d)=>vertical?b===d:a===c),null);
  assert.equal(path((a,b,c,d)=>vertical?c>=-100:d>=-100),null);
  assert.equal(path(()=>true,(a,b)=>roadPlace(a,b)?'road':null),null);
  assert.equal(path(()=>true,(a,b)=>Math.abs(vertical?b:a)===80?'road':roadPlace(a,b)),null);
 });
}
