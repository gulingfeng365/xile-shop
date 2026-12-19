import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {nearestSeat}=await import('../site/city2d-nation.js');
const {cityNames}=await import('../site/city2d-cities.js');
const {districtSites}=await import('../site/city2d-development.js');
const {landmarks}=await import('../site/city2d-institutions.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const samples=[[8932356.5,7697160,'road-890730573','云埠市'],[7844110,8347480,'plot-ginkgo-006','喜乐城'],[8403990,9476440,'road-1096601895','明渠市']];
function renderDirectory(s,street,landmarks=[]){
 const begin=s.indexOf('  if(national){\n    const city'),end=s.indexOf("\n  if(world63OwnerPlay)\$('destinationSaved')",begin);
 const origin=s.slice(s.indexOf('function finderReadOrigin('),s.indexOf('const mapDistanceTo='));
 if(begin<0||end<0||!origin.includes('const finderWorldPoint='))throw Error('source changed');
 return Function("deps","const {nearestSeat,cityNames,districtSites,street,landmarks}=deps; const national=true,development={},builds={}; const button=(label,fn)=>({label}); const document={createElement:()=>({})};return (feet,room,world63OwnerPlay=true)=>{let [x,y]=feet;const here=()=>room,indoor=()=>room!==null;const result=[];const park={after:(...nodes)=>result.push(...nodes)};"+origin+s.slice(begin,end)+"\nreturn result.map(el=>el.textContent??el.label);};")({nearestSeat,cityNames,districtSites,street,landmarks});
}
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const world=expand(region(simulate(0)),0,()=>{});
const street={}, render=renderDirectory(source,street,landmarks);
for(const [x,y,id,city] of samples)test('actual door selects '+city+' indoor construction directory',()=>{
 const point=world.at(x,y).stops[id];
 assert.deepEqual(point.slice(0,2),[x,y]);street[id]=point;
 const atDoor=render([x,y],null);
 assert.ok(atDoor.includes(city+' · 建设地块'));
 assert.deepEqual(render([420,490],id),atDoor);
 assert.deepEqual(render([161,490],id),atDoor);
 assert.ok(!atDoor.includes('石澳市 · 建设地块'));
});
test('missing frontage does not become a new city directory',()=>{
 assert.deepEqual(render([420,490],'unverified door'),['喜乐城 · 联邦大道',...landmarks.map(q=>q.name)]);
 assert.ok(render([420,490],'unverified door',false).includes('石澳市 · 建设地块'));
});
