import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {createCoastFerry,coastDeck,coastFerryStops} from '../site/city2d-coast-ferry.js';
import {destinationAccess} from '../site/city2d-destination-search.js';
import {findFootPath} from '../site/city2d-journey-guide.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const part=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return source.slice(i,j)};
const build=new Function('d','coastDeck','destinationAccess',`
 const {state,walks}=d,coastScope=()=>state.scope,coastService=state.service,society={live:()=>state.live};
 const blockIndoorFinderRoute=()=>false,paused=()=>false,
  car=false,cab=false,cycleRide=false,passage=false,silverRide=false,bridgeRide=false,coastRide=false,autoTrip=null;
 const transitGuide={cancel(){}},count={},x=0,y=0;
 const $=id=>id==='autoPublicTrip'?{checked:true}:{close(){},checked:false};
 const offerAutomaticTrip=()=>assertFailure(),beginRoad=()=>assertFailure();
 const assertFailure=()=>{throw Error('pier search can only start walking')};
 const walkable=(x,y)=>state.walkable&&state.service.walkable(x,y);
 const guideWalkingDestination=(name,x,y)=>walks.push({name,x,y});
 `+part('function coastPierFinderEntry(','function indoorFinderReadOnly')+
 part('function selectFormalDestination(','function openCivicRoute')+
 part(' const select=entry=>{\n  if(blockIndoorFinderRoute())',' let shownMatches=')+
 `return {coastPierFinderEntry,select,count}`);
test('real existing two-port geometry yields separate walk-only pier entries, not tickets, and stale or fake endpoints do not navigate',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const service=createCoastFerry(world);assert.ok(service?.result.ok,'pilot route must compile on real national geometry');
 const state={scope:'local-existing-pilot',live:true,walkable:true,service};
 const walks=[],api=build({state,walks},coastDeck,destinationAccess);
 for(const stop of coastFerryStops){
  const pier=api.coastPierFinderEntry(stop);
  assert.match(pier.name,/登船口（步行）/);assert.deepEqual(pier.point(),[stop.x,stop.endY]);assert.notEqual(stop.landY,stop.endY);
  const target=pier.point(),entry=[stop.x,stop.landY];
  const edge=(x,y,a,b)=>Array.from({length:9},(_,i)=>i/8).every(k=>service.walkable(x+(a-x)*k,y+(b-y)*k));
  const path=findFootPath(entry,target,{width:world.w,maxNodes:3500,cell:10,passable:service.walkable,edgePassable:edge});
  const last=path.at(-1);assert.ok(last&&Math.hypot(last[0]-target[0],last[1]-target[1])<16,'arrive within original manual docking radius without teleport');
  api.select(pier);assert.deepEqual(walks.at(-1),{name:pier.name,x:stop.x,y:stop.endY});
  const n=walks.length;
  state.live=false;api.select(pier);assert.equal(walks.length,n);assert.equal(api.coastPierFinderEntry(stop),null);
  state.live=true;state.scope='different-role';api.select(pier);assert.equal(walks.length,n);state.scope='local-existing-pilot';
  assert.equal(api.coastPierFinderEntry({...stop,endY:stop.endY+1}),null);
 }
 assert.equal(walks.length,2);
});
