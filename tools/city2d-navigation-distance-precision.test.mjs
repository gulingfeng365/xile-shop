import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {destinationDistanceLabel} from '../site/city2d-destination-search.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const a=source.indexOf('function compass(){'),b=source.indexOf('function toggleRace',a);
const make=Function('$','waypoint','x','y','metresFor','angle','perspective','walkingSegmentBearing','screenBearing',
 'world63OwnerPlay','path','destinationDistanceLabel',source.slice(a,b)+';return compass');
function render(metres,{official=true,dir={arrow:'→',direction:'右'}}={}){
 const copy={textContent:''},attrs={};
 const bearing={getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v};
 const waypoint={x:24000*3,y:0,name:'喜乐超市',transit:true,mode:'步行'};
 make(id=>id==='bearing'?bearing:copy,waypoint,waypoint.x-24*metres,0,v=>v/24,()=>0,null,()=>dir,()=>dir,
  official,[],destinationDistanceLabel)();
 return {text:copy.textContent,aria:attrs['aria-label']};
}
test('visible and spoken distances distinguish roughly 100 m of progress in a nearby 1 km route',()=>{
 assert.equal(render(1149).text,'→ 喜乐超市 · 直线 1.15 公里');
 assert.equal(render(1051).text,'→ 喜乐超市 · 直线 1.05 公里');
 assert.match(render(1051,{dir:{arrow:'↑',direction:'上'}}).aria,/上方，直线 1\.05 公里/);
 assert.equal(render(1149,{official:false}).text,'→ 喜乐超市 · 1.1 km');
});
test('metre, kilometre and exact-arrival boundaries keep readable nonzero distances',()=>{
 assert.match(render(0).text,/当前位置$/);
 assert.match(render(.25).text,/不足 1 米$/);
 assert.match(render(795).text,/795 米$/);
 assert.match(render(999).text,/999 米$/);
 assert.match(render(1000).text,/1\.00 公里$/);
});
