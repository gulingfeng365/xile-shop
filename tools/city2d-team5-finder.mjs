// Housing edits must preserve the existing map search. Exercise the same
// update function on raw source and on the packaged owner entry.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {destinationSearchTerm} from '../site/city2d-destination-search.js';
import {cityNames} from '../site/city2d-cities.js';

export function verifyHousingFinder(source){
 const numbered=source.indexOf('function numberedQuery(term){');
 const start=source.indexOf('function update(){',source.indexOf('function installDestinationSearch('));
 const end=source.indexOf('const selectedRoute=',start);
 assert.ok(numbered>=0&&start>=0&&end>start,'missing map search dispatcher');
 const code=source.slice(numbered,source.indexOf('\n}',numbered)+2)+'\n'+source.slice(start,end)+'}\nupdate()';
 const world={},calls=[];
 const cityBuses={numbers:new Map([['2|3',{city:2,query:'大学路东'}]])};
 for(const [value,expected] of [['  杏 花·苑  ','杏花苑'],['松泽市 ３ 路','松泽市大学路东'],['3路','松泽市大学路东']]){
  calls.length=0;
  runInNewContext(code,{input:{value},serial:0,world,x:0,y:0,cross:null,cityNames,cityBuses,nearestSeat:()=>2,
   destinationSearchTerm,regionalBus:{requestFinder:(map,q)=>{assert.equal(map,world);calls.push(['city',q])}},
   requestCampusFinder:q=>calls.push(['campus',q])});
  assert.deepEqual(calls,[['city',expected],['campus',expected]]);
 }
}
