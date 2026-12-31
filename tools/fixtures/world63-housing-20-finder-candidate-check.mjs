// Node24 --experimental-vm-modules; stdin JSON {city,shell,helper}, with END_G10_SEARCH_PARSE! delimiter. This test never deploys.
import {SourceTextModule} from 'node:vm';import{gunzipSync}from'node:zlib';import assert from'node:assert/strict';import{test}from'node:test';
const data=await new Promise(resolve=>{let b='';process.stdin.setRawMode?.(true);process.stdin.setEncoding('utf8');process.stdin.on('data',x=>{b+=x;const i=b.indexOf('END_G10_SEARCH_PARSE!');if(i<0)return;process.stdin.pause();process.stdin.setRawMode?.(false);resolve(JSON.parse(b.slice(0,i)))})});
const city=gunzipSync(Buffer.from(data.city,'base64')).toString('utf8'),shell=gunzipSync(Buffer.from(data.shell,'base64')).toString('utf8');
test('actual composed city parses and uses one existing destination index, exact live manifest and cache entry',()=>{
 const m=new SourceTextModule(city);const deps=m.moduleRequests??m.dependencySpecifiers;
 const wanted='./city2d-district-infill-manifest.js?v=districtInfill692-8e069f14-housing1060-v1';assert.equal(deps.filter(x=>(x.specifier??x)===wanted).length,1);
 const exactHelper=data.helper.slice(data.helper.indexOf('export function')).replace(/^export /,'').trim();assert.ok(city.includes(exactHelper));
 assert.equal(city.split('for(const entry of verifiedExpansionDestinations(').length-1,1);
 assert.equal(shell.match(/city2d\.js\?v=[^'"\s<>]+-housing1060-search-v1/g).length,1);
});
test('actual selection hook defers until terrain loads, rechecks current result and closes no stale route',()=>{
 const i=city.indexOf(' const select=entry=>{',city.indexOf('function installDestinationSearch(){')),j=city.indexOf(' let shownMatches=',i);assert.ok(i>=0&&j>i);
 const source=city.slice(i,j);
 let ready=false,job=null,started=0,open=true,entrance=0;const e={name:'南湾区卫星城1 · 扩建片区',key:'physical-infill:9851:11875',near:[8275000,8550000],expansionPhysical:true};
 const deps={matched:[e],blockIndoorFinderRoute:()=>false,deferRuralRoute:(name,u,v,cb)=>{if(ready)return false;job=cb;return true},selectLegacyDistrict:()=>{},finderEntrance:()=>{entrance++;return {name:e.name,point:[8274124,8549388]}},count:{textContent:''},unreachableDestinationCaption:()=>'',dollar:id=>id==='travel'?{open}:{checked:false},nearestSeat:()=>0,x:0,y:0,beginRoad:()=>{},selectFormalDestination:(name,point)=>{started++;assert.deepEqual(point,[8274124,8549388])}};
 const build=new Function('deps',`let {matched,blockIndoorFinderRoute,deferRuralRoute,selectLegacyDistrict,finderEntrance,count,unreachableDestinationCaption,nearestSeat,x,y,beginRoad,selectFormalDestination}=deps;const $=deps.dollar; ${source}\nreturn {select,setMatches:v=>matched=v};`);
 const view=build(deps);view.select(e);assert.equal(entrance,0);assert.equal(started,0);view.setMatches([]);ready=true;job();assert.equal(started,0);view.setMatches([e]);ready=false;view.select(e);open=false;ready=true;job();assert.equal(started,0);open=true;view.select(e);assert.equal(started,1);assert.equal(entrance,1);
});
test('actual Finder entrance refuses approximation for a physical expansion only',()=>{
 const i=city.indexOf('function finderEntrance(entry){'),j=city.indexOf('function openCivicRoute(',i);
 const fn=new Function('resolveMapAccess',city.slice(i,j)+';return finderEntrance')((name,point,opts)=>opts.approximate);
 assert.equal(fn({name:'扩建区',key:'physical-infill:1:2',point:()=>[1,2],expansionPhysical:true}),false);
 assert.equal(fn({name:'旧店',key:'door:road-1',point:()=>[1,2]}),true);
});
