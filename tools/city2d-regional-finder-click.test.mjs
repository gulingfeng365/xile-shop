import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {destinationAccess} from '../site/city2d-destination-search.js';

test('clicking a known remote stop previews its exact verified ground location, not a ride',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const a=source.indexOf('function selectFormalDestination('),b=source.indexOf('function openCivicRoute(',a);
 const c=source.indexOf(' const select=entry=>',b),d=source.indexOf(' function renderMatches(',c);
 assert.ok(a>=0&&b>a&&c>b&&d>c);
 const [x,y]=[6998340,7822445] // surveyed 鹿鸣湖畔站牌 curb
 const calls=[], count={};
 let doorValid=true;
 const el={tripIntro:{},autoPublicTrip:{checked:true},motorwayMode:{checked:false},travel:{close:()=>calls.push(['close'])}};
 const click=vm.runInNewContext(source.slice(a,b)+source.slice(c,d)+'\n;select',{
  count,car:false,cab:false,cycleRide:false,passage:false,silverRide:false,bridgeRide:false,coastRide:false,
  autoTrip:null,transitGuide:null,$:id=>el[id],walkable:(u,v)=>doorValid&&u===x&&v===y,
  destinationAccess,offerAutomaticTrip:(...args)=>calls.push(['preview',...args]),
  guideWalkingDestination:(...args)=>calls.push(['guide',...args]),
 });
 const entry={key:'bus:鹿鸣湖畔',name:'鹿鸣湖畔站牌',point:()=>doorValid?[x,y]:null};
 click(entry);
 assert.deepEqual(calls,[['close'],['preview','鹿鸣湖畔站牌',x,y]]);
 calls.length=0;
 doorValid=false;click(entry);
 assert.deepEqual(calls,[]);
 assert.match(count.textContent,/没有核对到可步行入口/);
});
