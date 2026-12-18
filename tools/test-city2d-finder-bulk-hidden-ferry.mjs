// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-finder-bulk-hidden-ferry.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {createCoastFerry,coastFerryStops,planCoastAutoTrip} from '../site/city2d-coast-ferry.js';
import {publicTripModes,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {bulkTransitModes} from '../site/city2d-destination-search.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const service=createCoastFerry(world);assert.ok(service?.at(0));
const [a,b]=coastFerryStops;
const harbor={x:a.x,y:a.landY},destination={x:b.x,y:b.landY},ginkgo={x:coreX,y:coreY};
const walk=(from,to)=>walkingConnectionDistance(from,to,{width:world.w,walkable:service.walkable});
class Node{
 children=[];checked=false;disabled=false;parent=null;
 constructor(kind){this.kind=kind}
 append(...q){for(const n of q)if(n instanceof Node){n.parent=this;this.children.push(n)}}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null}
 contains(n){return this===n||this.children.some(x=>x.contains(n))}
 setAttribute(){}
 querySelectorAll(k){const acc=[];for(const v of this.children){
  if(v.kind==='input'&&v.value&&!v.disabled&&(!k.includes(':checked')||v.checked))acc.push(v);
  acc.push(...v.querySelectorAll(k));
 }return acc}
}
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const lo=source.indexOf("  const filters=document.createElement('fieldset');filters.id='publicModeFilters';"),hi=source.indexOf('   const stationsOnly'.slice(1),lo);
assert.ok(lo>=0&&hi>lo);assert.ok(source.includes("#publicModeFilters input[value]:checked:enabled"));
let open=true,refreshPublicCoastMode;
const scope=()=> 'test-coast-existing-scope';
const factory=Function('document','button','bulkTransitModes','publicTripModes','coastScope','society','coastService',
 "let refreshPublicCoastMode;"+source.slice(lo,hi)+"return {filters,all,refreshPublicCoastMode}");
const ui=factory({createElement:k=>new Node(k)},()=>new Node('button'),bulkTransitModes,publicTripModes,scope,
 {live:()=>open,trafficTime:()=>0},service);
const checked=()=>new Set(ui.filters.querySelectorAll('input[value]:checked:enabled').map(v=>v.value));
const plan=(from,modes=checked())=>planCoastAutoTrip({service,scope:scope(),running:open,phase:0,modes,from,to:destination,walk});
ui.refreshPublicCoastMode();assert.deepEqual([...checked()],['公交','地铁','渡轮']);
assert.equal(plan(harbor)?.kind,'coast-ferry');assert.equal(plan(ginkgo),null);
open=false;ui.refreshPublicCoastMode();assert.deepEqual([...checked()],['公交','地铁']);
ui.all.onclick();assert.deepEqual([...checked()],[]);assert.equal(plan(ginkgo),null);
open=true;ui.refreshPublicCoastMode();assert.deepEqual([...checked()],[]);assert.equal(plan(harbor),null);
ui.all.onclick();assert.deepEqual([...checked()],['公交','地铁','渡轮']);assert.equal(plan(harbor)?.kind,'coast-ferry');
const ferry=ui.filters.querySelectorAll('input[value]:enabled').find(x=>x.value==='渡轮');
ferry.checked=false;ferry.onchange();open=false;ui.refreshPublicCoastMode();open=true;ui.refreshPublicCoastMode();
assert.deepEqual([...checked()],['公交','地铁']);assert.equal(plan(harbor),null);
assert.ok(!ui.filters.querySelectorAll('input[value]:enabled').some(x=>x.value==='高铁'||x.value==='普通铁路'));
console.log(JSON.stringify({cities:[ginkgo,harbor],ferry:'disabled across detached bulk clear; reenabled only explicitly',boarding:false}));
