// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-finder-silver-cold-discovery.mjs
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';import {simulate,region,originY,width} from '../site/city2d-region.js';import {streetStops,blocker} from '../site/city2d-geometry.js';import {expand} from '../site/city2d-roam.js';import {silverRightBusSurvey,silverRightRunAt} from '../site/city2d-physical-bus.js';import {streetBusStandingPoint} from '../site/city2d-traffic.js';import {searchDestinations,busFinderIdentity,destinationSearchTerm} from '../site/city2d-destination-search.js';
const actual=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const get=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j);};
const fix=get(actual,"function destinationEntries(){","const resetDestinationSearch=");
const alias=fix.replace("  const silverReady=silverRightSurvey.state(world)==='operating';\n  if(next===busLookup&&silverReady===finderSilverReady)return;\n  finderSilverReady=silverReady;","  if(next===busLookup)return;").replace("  finderSilverReady=silverRightSurvey.state(world)==='operating';\n","").replace(",finderSilverReady=false;", ";");
const base=alias.replace("  const aliases=[id+mode+'站'];\n  // The published metro stops share their place names with street bus stops.\n  // Keep the named rail entrance discoverable for the ordinary “某某站” query.\n  if(mode==='地铁'&&existingRailStops.has(id)&&!id.endsWith('站'))aliases.push(id+'站');\n","").replace("detail:mode+'入口 · 乘车条件另行核对',aliases,","detail:mode+'入口 · 乘车条件另行核对',aliases:[id+mode+'站'],");
const sources={base,alias,fix};
const exactFrame=get(actual,"  if(silverRightSurvey.relevant(x,y))getSilverRightRoute();","  updateSilverApproachWait();");
const originalRoute=get(actual,"function getSilverRightRoute","const silverLine=");
function harness(source,preheat=false){
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const silverRightSurvey=silverRightBusSurvey({timer:()=>0});
 const q='银杏路',to='大学路',x=7843625,y=8346762,destination=[7843645,8347164],phase=1;
 const stream={state:()=>null,finderStatus:()=>null,requestFinder:()=>null,requestFinderStop:()=>null,finderServices:()=>[],pump:()=>false};
 const tile=world.at(x,y),i=Math.floor(tile.x/width),j=11593;
 const transportStops=new Map([[q,{name:q,i,j}],[to,{name:to,i:i+1,j}]]);
 const input={value:''},released={open:true},results=[],tripApproval={open:false};
 const deps={world,x,y,width,originY,cityNames:['喜乐城'],nearestSeat:()=>0,transportStops,metro2Stops:[q,'喜乐市政厅'],
  regionalBus:stream,apricotLocal:stream,apricotSix:stream,xuelinFinderState:()=>null,campusFederalValidation:stream,
  silverRightSurvey,silverRightRunAt,streetBusStandingPoint,walkable:(x,y)=>!blocker('street',x,y,world,true),
  finderWorldPoint:()=>[x,y],searchDestinations,busFinderIdentity,destinationSearchTerm,input,tripApproval,
  readPhase:()=>phase,results,$:()=>released,openTransit:{},refreshTripPlanning:()=>{}};
 const rowFns=originalRoute+'\n function transitPlatformPoint(q,mode){return mode==="公交"?silverRightPlatform(q.name):{x:'+destination[0]+',y:'+destination[1]+'}};'+
 ' const line={route:"silver-bus:01",name:"银杏 1 路",mode:"公交"};const silverService={services:()=>getSilverRightRoute()?[{from:"银杏路",to:"大学路",line},{from:"大学路",to:"银杏路",line}]:[]};'+
 ' function destinationEntries(){const rows=[{key:"door:bus",name:"车站",aliases:["银杏路站牌"],near:[x,y]}];'+
 get(source,' const existingRailStops',' if(coastScope()')+get(source,' const operating=[',' return rows')+'return rows;}';
 const ui=get(source,' let catalogue=[],',' const select=entry');
 const updatePart=get(source,'  busLookup=readBusLookup();',"  $('lines').hidden=");
 const bootPart=get(source," return (term='')=>","\n}");
 const frame='function tick(){let serviceChanged=false;const qingheBefore=null,regionalBefore=null,campusBefore=null,civicRef=null,xuelinBefore=null,finderXuelin=null,offscreenXuelin=null;'+exactFrame+'}';
 const shim='let refreshFinderBusLookup;function renderMatches(term){results.push(searchDestinations(catalogue,term,[x,y]).map(q=>q.key));}'
  +'function update(){busSearchName=destinationSearchTerm(input.value).replace(/站牌$/u,"站");const priorRegional=null;'+updatePart+'renderMatches(input.value,false)}';
 const f=Function(...Object.keys(deps),rowFns+shim+ui+frame+'const search=(()=>{'+bootPart+'})();return {search,tick,phase:readPhase,results,ready:()=>silverRightSurvey.state(world),route:getSilverRightRoute}');
 released.addEventListener=()=>{};
 const api=f(...Object.values(deps));assert.equal(api.phase(),1);
 const advance=()=>{for(let n=0;n<500&&api.ready()!=='operating';n++)api.tick();assert.equal(api.ready(),'operating');return api.results.at(-1);};
 if(preheat){assert.equal(api.ready(),'idle');advance();}
 api.search('银杏路站');const opening=api.results.at(-1);const before=api.ready();
 if(!preheat){assert.equal(before,'validating');advance();}
 const sameOpen=api.results.at(-1);api.search('银杏路站牌');const afterReopen=api.results.at(-1);
 const station=api.route().stations[0];assert.equal(station.name,q);assert.deepEqual([station.footX,station.footY],[x,y]);
 return {before,opening,sameOpen,afterReopen};
}
const cases={};for(const n of Object.keys(sources)){cases[n]={cold:harness(sources[n]),warm:harness(sources[n],true)};}
for(const n of ['base','alias']){assert(!cases[n].cold.sameOpen.includes('bus:银杏路'));assert(cases[n].warm.opening.includes('bus:银杏路'));
 assert(cases[n].cold.afterReopen.includes('bus:银杏路'));}
assert(!cases.base.warm.opening.includes('station:地铁:银杏路'));
assert(cases.alias.warm.opening.includes('station:地铁:银杏路'));
assert(cases.fix.cold.sameOpen.includes('station:地铁:银杏路')&&cases.fix.cold.sameOpen.includes('bus:银杏路'));
assert(cases.fix.cold.afterReopen.includes('bus:银杏路'));
console.log(JSON.stringify(cases));