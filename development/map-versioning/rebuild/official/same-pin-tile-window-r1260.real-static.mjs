// Read-only static native source/public signed geometry checks; never starts the game.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const [worldLeaf,geometry,compiler,root]=process.argv.slice(2);
assert(worldLeaf&&geometry&&compiler&&root,'world leaf, actual native geometry dir, approved compiler repository, actual signed map root required');
const proof=JSON.parse(fs.readFileSync(new URL('./same-pin-tile-window-r1260.proof.json',import.meta.url)));
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
const rosterRaw=fs.readFileSync(join(geometry,'exact-asset-roster.json'));
assert.equal(digest(rosterRaw),'cb1cf328635dc9a6089b164d5d24df4b285b3029ee67f5f17973100a87a719ec');
for(const row of JSON.parse(rosterRaw)){const blob=fs.readFileSync(join(geometry,row.name));assert.equal(blob.length,row.bytes);assert.equal(digest(blob),row.sha)}
for(const [name,sha] of Object.entries(proof.compilerPins))assert.equal(digest(fs.readFileSync(join(compiler,name))),sha);
const prevSource=fs.readFileSync(worldLeaf,'utf8');assert.equal(digest(prevSource),proof.actualStandalonePacked.world.before);
let nextSource=prevSource;
for(const [a,b] of proof.worldPairs){assert.equal(nextSource.split(a).length,2);nextSource=nextSource.replace(a,b)}
assert.equal(digest(nextSource),proof.actualStandalonePacked.world.after);
assert.equal(process.env.CITY_NATIONAL,'1','set CITY_NATIONAL=1 for original nationwide compiler coordinates');
const grid=await import(pathToFileURL(join(geometry,"city2d-grid.js")).href);
const block=await import(pathToFileURL(join(geometry,"city2d-rebuild-block.js")).href);
const {nearestSeat}=await import(pathToFileURL(join(geometry,"city2d-nation.js")).href);
const {openDistrict}=await import(pathToFileURL(join(geometry,"city2d-rebuild-district.js")).href);
const {streetGround}=await import(pathToFileURL(join(geometry,"city2d-rebuild-ground.js")).href);
const {bayId,sameRevision}=await import(pathToFileURL(join(geometry,"city2d-map-contract.js")).href);
const {districtScenePolygons}=await import(pathToFileURL(join(compiler,"site/city2d-district-infill-polygons.js")).href);
const {housingSlots}=await import(pathToFileURL(join(compiler,"site/city2d-rebuild-housing.js")).href);
const {hallId,hallName,nativeProjection}=await import(pathToFileURL(join(compiler,"site/city2d-rebuild-native.js")).href);
const {drawRebuildExterior}=await import(pathToFileURL(join(compiler,"site/city2d-rebuild-exterior.js")).href);
const {retainedWorld,surveyTiles}=await import(pathToFileURL(join(compiler,"development/map-versioning/rebuild/settlement-audit.mjs")).href);
const {readArtifact}=await import(pathToFileURL(join(compiler,"development/map-versioning/rebuild/artifact.mjs")).href);
const dep={...grid,...block,nearestSeat,streetGround,bayId,sameRevision,districtScenePolygons,housingSlots,hallId,hallName,nativeProjection,drawRebuildExterior};
function api(src,newer){const a=src.indexOf('const extents='),b=src.indexOf('export function createRebuildWorld',a);const code=src.slice(a,b).replaceAll('export function','function');return Function(...Object.keys(dep),code+';return {districtWindow,combineRebuildDistricts,measuredTile'+(newer?',nextMeasuredFrame,measuredFrames':'')+'};')(...Object.values(dep))}
const prev=api(prevSource,false),next=api(nextSource,true);
const sha=v=>crypto.createHash('sha256').update(v).digest('hex'),raw=fs.readFileSync(root+'/manifest.json'),m=JSON.parse(raw),pin=JSON.parse(fs.readFileSync(root+'/pin.json'));
assert.equal(sha(raw),'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const views=new Map(),shards=new Map();function read(id){if(views.has(id))return views.get(id);const r=fs.readFileSync(root+'/districts/'+id+'.json');assert.equal(sha(r),m.districts.find(x=>x.id===id).digest);const d=JSON.parse(r);shards.set(id,d);const v=openDistrict(d,{cacheLimit:48});views.set(id,v);return v}
const focus='YD-XL-XLC-YX';read(focus);const d=shards.get(focus);let found=null;
for(const place of d.places){for(const q of place.blocks){const i=q[0],j=q[1],pos=[grid?block.streetX(i):0,block.streetY(j)];const a=next.districtWindow(...pos);if(!a.includes(focus))continue;for(const [u,v]of [[1,0],[-1,0],[0,1],[0,-1]]){let b=next.districtWindow(block.streetX(i+u),block.streetY(j+v));if(a.join('|')!==b.join('|')&&b.includes(focus)&&a.length<=12&&b.length<=12){found={i,j,a,b,neighbor:[i+u,j+v]};break}}if(found)break}if(found)break}
if(!found)throw Error('no actual shared district window transition');
for(const id of new Set([...found.a,...found.b]))read(id);
const av=next.combineRebuildDistricts(found.a.map(read)),bv=next.combineRebuildDistricts(found.b.map(read)),native=surveyTiles(retainedWorld(readArtifact(root,pin)));
const g1=streetGround(av,native),g2=streetGround(bv,native);
let candidates=[];for(let y=found.j-4;y<=found.j+4;y++)for(let x=found.i-4;x<=found.i+4;x++)if(g1.lookup(x,y).changed)candidates.push([x,y]);
candidates.sort((a,b)=>Math.hypot(a[0]-found.i,a[1]-found.j)-Math.hypot(b[0]-found.i,b[1]-found.j));candidates=candidates.slice(0,24);
let oldTiles=candidates.map(([i,j])=>next.measuredTile(g1,av,i,j));for(const t of oldTiles)void t.rebuild.walkwayTransitions;
const geo=t=>({key:t.key,lots:t.lots,boxes:t.boxes,stops:t.stops,area:t.area,bounds:t.rebuild.bounds,blocks:t.rebuild.blocks,segments:t.rebuild.segments,crossings:t.rebuild.crossings,bays:t.rebuild.bays,water:t.rebuild.waterRects,gates:[...t.rebuild.gates],transitions:t.rebuild.walkwayTransitions});
const baselineGround=streetGround(av,native);let originalEquivalent=0;
for(let k=0;k<oldTiles.length;k++){
 const [i,j]=candidates[k],before=prev.measuredTile(baselineGround,av,i,j),after=oldTiles[k];
 assert.deepEqual(Object.keys(before.rebuild).sort(),Object.keys(after.rebuild).sort());
 assert.deepEqual(geo(before),geo(after));
 for(const x of [after.x+5,after.x+420,after.x+835])for(const y of [after.y+5,after.y+280,after.y+555])
  for(const m of ['place','onRoad','onFootway'])assert.equal(before.rebuild[m](x,y),after.rebuild[m](x,y));
 originalEquivalent++;
}
const start=performance.now(),plans=oldTiles.map(t=>next.nextMeasuredFrame(t,g2,bv)),rebindMs=performance.now()-start;
let kept=0,evicted=0,checked=0,referenceOk=true;const rows=[];
for(let k=0;k<oldTiles.length;k++){const t=oldTiles[k],p=plans[k],[i,j]=candidates[k],fresh=next.measuredTile(g2,bv,i,j);
 if(!p){evicted++;rows.push({i,j,kept:false,stillMeasured:!!fresh});continue}
 const lot=t.lots,view=t.rebuild,fn=t.rebuild.onRoad;
 p.ref.current=p.next;assert.equal(t.lots,lot);assert.equal(t.rebuild,view);assert.equal(t.rebuild.onRoad,fn);assert(p.next.ground===g2);
 assert(fresh);assert.deepEqual(geo(t),geo(fresh));
 for(const x of [t.x+5,t.x+420,t.x+835])for(const y of [t.y+5,t.y+280,t.y+555]){for(const k of ['onRoad','onFootway','place'])assert.equal(t.rebuild[k](x,y),fresh.rebuild[k](x,y));checked+=3;}
 for(const axis of [0,1])for(const dir of [-1,1])assert.equal(t.rebuild.through(axis,dir),fresh.rebuild.through(axis,dir));
 kept++;rows.push({i,j,kept:true,blocks:p.next.blocks.length,segments:p.next.streetsAt.segments.length,transitions:p.next.transitions.length});
}
const freshGround=streetGround(bv,native),t0=performance.now();let freshCount=0;
for(const [i,j]of candidates){const t=next.measuredTile(freshGround,bv,i,j);if(t){void t.rebuild.walkwayTransitions;freshCount++}}
const rebuildMs=performance.now()-t0;
const budgetOld=streetGround(av,native),budgetNext=streetGround(bv,native),budgetTiles=candidates.map(([i,j])=>next.measuredTile(budgetOld,av,i,j));for(const t of budgetTiles)void t.rebuild.walkwayTransitions;
const bs=performance.now(),deadline=bs+6;let budgetAttempted=0,budgetKept=0,maxProofMs=0;
for(const t of budgetTiles.slice(-8).reverse()){if(performance.now()>=deadline)break;budgetAttempted++;const u=performance.now(),p=next.nextMeasuredFrame(t,budgetNext,bv);maxProofMs=Math.max(maxProofMs,performance.now()-u);if(p)budgetKept++}
const budgetMs=performance.now()-bs;
const sample=oldTiles.find((t,k)=>plans[k]&&t.rebuild.segments.length)||oldTiles[0],sampleFrame=next.measuredFrames.get(sample).current;
const wrap=(base,fields)=>({...base,...fields});
const segmentID=sample.rebuild.segments[0]?.id;assert(segmentID);
const changedRoad=wrap(g2,{segment(i,j,a){const r=g2.segment(i,j,a);return r?.id===segmentID?{...r,restrictions:[...r.restrictions,'no-drive']}:r}});
assert.equal(next.nextMeasuredFrame(sample,changedRoad,bv),null);
const changedBridge=wrap(g2,{lookup(i,j){const r=g2.lookup(i,j);return i===sampleFrame.i&&j===sampleFrame.j?{...r,bridgeWet:[[sample.x,sample.y,10,10]]}:r}});
assert.equal(next.nextMeasuredFrame(sample,changedBridge,bv),null);
const changedTransition=wrap(g2,{walkwayTransitions(i,j){return i===sampleFrame.i&&j===sampleFrame.j?[...g2.walkwayTransitions(i,j),{axis:0,half:1,points:[[0,0],[1,1]]}]:g2.walkwayTransitions(i,j)}});
assert.equal(next.nextMeasuredFrame(sample,changedTransition,bv),null);
const changedBlocks={...bv,around(box){return bv.around(box).map((r,i)=>i? r:{...r})}};
assert.equal(next.nextMeasuredFrame(sample,g2,changedBlocks),null);
const absentGround=wrap(g2,{lookup(i,j){return i===sampleFrame.i&&j===sampleFrame.j?{...g2.lookup(i,j),changed:false}:g2.lookup(i,j)}});
assert.equal(next.nextMeasuredFrame(sample,absentGround,bv),null);
let gateTest=false;for(const gate of bv.metro.gates.values()){const [i,j]=[Math.floor(gate.entry.point[0]/840),grid.streetRow(gate.entry.point[1])];if(!g2.lookup(i,j).changed)continue;const tile=next.measuredTile(g2,bv,i,j);if(!tile?.rebuild.gates.size)continue;const entries=new Map(bv.metro.gates),[id,row]=tile.rebuild.gates.entries().next().value;entries.set(id,{...row,entry:{...row.entry}});assert.equal(next.nextMeasuredFrame(tile,g2,{...bv,metro:{...bv.metro,gates:entries}}),null);gateTest=true;break}assert(gateTest);
const pinned=next.measuredFrames.get(sample);pinned.pin=pin;
assert.equal(next.nextMeasuredFrame(sample,g2,bv,{...pin,revision:'alternate-unknown'}),null);
assert(next.nextMeasuredFrame(sample,g2,bv,pin));
const ref=next.measuredFrames.get(sample),before=ref.current,oldFn=sample.rebuild.through;
ref.current={...before,streetsAt:{...before.streetsAt,through:()=>true}};assert.equal(oldFn(0,1),true);
ref.current={...before,streetsAt:{...before.streetsAt,through:()=>false}};assert.equal(oldFn(0,1),false);ref.current=before;
let positiveTransition=null,scanned=0;
outer:for(const place of d.places)for(const q of place.blocks){
 const [i,j]=q; if(++scanned>1200)break outer;
 if(!g1.lookup(i,j).changed||!g1.walkwayTransitions(i,j).length)continue;
 const tile=next.measuredTile(g1,av,i,j),before=tile.rebuild.walkwayTransitions;
 const plan=next.nextMeasuredFrame(tile,g2,bv);
 if(!plan)continue;
 plan.ref.current=plan.next;
 const fresh=next.measuredTile(g2,bv,i,j);assert.deepEqual(tile.rebuild.walkwayTransitions,fresh.rebuild.walkwayTransitions);
 assert(before.length>0);positiveTransition={i,j,count:before.length};break outer;
}
console.log(JSON.stringify({mixedTransitionOriginalActual:positiveTransition,scanned}));console.log(JSON.stringify({actualSignedPin:pin.manifestDigest,window:found,checkedTiles:oldTiles.length,originalEquivalent,kept,evicted,pointChecks:checked,turnChecks:kept*4,rebindMs,rebuildMs,freshCount,budgetAttempted,budgetKept,budgetMs,maxProofMs,negativeSeams:7,oldMethodRedirects:true,rows,staticOnly:true,actualNativeSurvey:true}));