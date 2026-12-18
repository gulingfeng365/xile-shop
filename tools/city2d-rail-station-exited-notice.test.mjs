import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {terminals}=await import('../site/city2d-hubs.js');
const {transitCabinLocation}=await import('../site/city2d-rail-resume.js');
const {blocker}=await import('../site/city2d-geometry.js');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const a=src.indexOf("  else if(k==='exit'){"),b=src.indexOf('\n  else if(residents[k])',a);
assert.ok(a>=0&&b>a);
const exit=src.slice(a,b).replace("  else if(k==='exit'){","  if(k==='exit'){");
const run=Function('locationId','metro','door','world63OwnerPlay','origin',`
 let officialHomeBuild,rentalEntryFoot,x=420,y=499,roomArt;
 const k='exit',street={[locationId]:door},companyList=[];
 const world={syncFronts(){}},canvas={dataset:{}},destinations=()=>{};
 const inMetro=()=>locationId.startsWith('metro-');
 const officialRentalExit=()=>origin,notes=[],tell=s=>notes.push(s);
 return (()=>{${exit}\nreturn {locationId,point:[x,y],notes}})();
`);
const w=expand(region(simulate(0)),0,()=>{});
const west='喜乐西站',lake='松泽湖站';
test('both G102 directions keep their own cabin collision and named station exterior on exit',()=>{
 for(const [from,to] of [[west,lake],[lake,west]]){
  const id=transitCabinLocation('高铁','G102',from,to)+':1';
  for(const [x,y,expected] of [[420,402,undefined],[420,57,undefined],[420,517,undefined],
    [420,48,'stone'],[420,519,'stone'],[230,510,'stone'],[635,510,'stone'],[490,375,'metal']]){
   assert.equal(blocker(id,x,y,w,true),expected);
  }
  const station=terminals.find(t=>t.name===to),tile=w.at(station.i*width,originY(station.j)),key='metro-'+tile.key,door=tile.stops[key];
  const result=run(key,station,door,true);
  assert.equal(result.locationId,'street');
  assert.deepEqual(result.point,door.slice(0,2));
  assert.deepEqual(result.notes,['已从 '+to+' 出站。']);
 }
});
test('nonrail, session scope and the existing rental exit do not acquire railway feedback',()=>{
 const samples=[
  ['metro-1',{mode:'航空',name:'机场'},[1,2,'机场'],true,undefined,'回到银杏路。'],
  ['metro-1',{mode:'高铁',name:lake},[1,2,west],true,undefined,'回到银杏路。'],
  ['metro-1',{mode:'高铁',name:lake},[1,2,lake],false,undefined,'回到银杏路。'],
  ['rented-1',null,[1,2],true,[20,30],'已回到公寓门前。']
 ];
 for(const [id,station,door,owner,origin,message] of samples){
  const state=run(id,station,door,owner,origin);
  assert.deepEqual(state.point,(origin??door).slice(0,2));
  assert.deepEqual(state.notes,[message]);
 }
});
