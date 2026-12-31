import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coastFerryStops} from '../site/city2d-coast-ferry.js';
const source=readFileSync(process.env.XILE_FERRY_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
const game=readFileSync(new URL('../site/city2d-rebuild-game.js',import.meta.url),'utf8');
const shell=readFileSync(new URL('../development/map-versioning/rebuild/worker-bundle-map.mjs',import.meta.url),'utf8');
const part=source.slice(source.indexOf('function openReviewedCoast('),source.indexOf('function updateAutomaticCoast('));
function harness({mode='approved',eligible=true,matchingScope=true,opened=true}={}){
 const a=coastFerryStops[0],b=coastFerryStops[1],scope='real-owner-scope',position=[a.x,a.landY];
 let [x,y]=position,coastRide=null,autoTrip=null,reviewedCoastOpening=null,reads=0,localReads=0;
 const canvas={dataset:{}},document={hidden:false},output=[],observed=[];
 const rebuilt=mode?{managed:mode==='managed-memory',session:{scope:matchingScope?scope:'different-scope',locked:()=>false},active:()=>false,
  async publicTransport(intent,completed,dest){reads++;observed.push({intent,dest});return opened}}:null;
 const coastScope=()=>eligible?scope:null,canPlanAtFeet=()=>true,society={live:()=>true},paused=()=>false;
 const closeNavDialogs=()=>{},stop=()=>{},clearInput=()=>{},transitGuide={cancel(){}},closePerspective=()=>{},cancelAutoTrip=()=>{},tell=v=>output.push(v);
 const coastService={at:()=>{localReads++;return {id:'local',cycle:0,to:b.name,x:a.x,y:a.berthY}}};
 const coastCanBoard=()=>eligible,coastAutoBoard=()=>true,passengerClock=()=>{},setWaypoint=()=>{};
 const api=eval(part+';({openReviewedCoast,boardCoast})');
 return {...api,position,point:()=>[x,y],localRide:()=>coastRide,counts:()=>({reads,localReads}),observed,output,port:a,next:b};
}
test('actual official bundle makes approved map, managed is only preview',()=>{
 assert.match(shell,/const config=json\(\{mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest\}\)/);
 assert.match(game,/managed:binding.mode==='managed-memory'/);
});
for(const mode of ['approved','managed-memory'])test(mode+' reviewed official shore button routes only original formal ferry owner',async()=>{
 const h=harness({mode});assert.equal(h.boardCoast(10,null),true);await Promise.resolve();await Promise.resolve();
 assert.deepEqual(h.counts(),{reads:1,localReads:0});assert.equal(h.localRide(),null);assert.deepEqual(h.point(),h.position);
 assert.deepEqual(h.observed[0].intent,{mode:'ferry',service:'north-bay-ferry:coast-pilot-v1',from:h.port.name,to:h.next.name});
});
test('approved mode with original pilot absent or wrong owner scope never falls back to local sailing',async()=>{
 for(const opts of [{eligible:false},{matchingScope:false}]){
  const h=harness(opts);h.boardCoast(10,null);await Promise.resolve();assert.deepEqual(h.counts(),{reads:0,localReads:0});
  assert.equal(h.localRide(),null);assert.deepEqual(h.point(),h.position);
 }
});
test('the reviewed original owner refusing to open retains the real current shore',async()=>{
 const h=harness({opened:false});h.boardCoast(10,null);await Promise.resolve();await Promise.resolve();
 assert.deepEqual(h.counts(),{reads:1,localReads:0});assert.equal(h.localRide(),null);assert.deepEqual(h.point(),h.position);
});
test('legacy no-bound-map original pilot still uses its isolated prior visual vessel behavior',()=>{
 const h=harness({mode:null});assert.equal(h.boardCoast(10,null),true);assert.deepEqual(h.counts(),{reads:0,localReads:1});assert.ok(h.localRide());
});
test('all official reviewed ferry branches use the same binding and original admission gate, never managed-preview-only',()=>{
 assert.match(source,/const coastScope=\(\)=>coastPilotEnabled&&coastService&&!society\?\.sessionRejected\(\)/);
 assert.match(source,/tripSummary.textContent=rebuilt\?'先核对/);
 assert.match(source,/if\(rebuilt\)\{openReviewedCoast\(plan.from,plan.to,destination\);return\}/);
 const coast=source.slice(source.indexOf('function openReviewedCoast('),source.indexOf('if(coastRide){\n  const trip=coastRide.trip;',source.indexOf('function updateCoastRide(){')));
 assert.doesNotMatch(coast,/rebuilt\?\.managed/);
});
