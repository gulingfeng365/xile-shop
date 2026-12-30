import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
// CITY_NATIONAL=1 XILE_SIGNED_MAP_ROOT=<exact signed rail-map directory>
// node tools/world63-historic-native-facades.test.mjs
process.env.CITY_NATIONAL='1';
const root=process.env.HISTORIC_CANDIDATE_ROOT??fileURLToPath(new URL('../',import.meta.url));
const originalRoot=process.env.HISTORIC_ORIGINAL_ROOT;
const signed=process.env.XILE_SIGNED_MAP_ROOT??join(root,'development/map-versioning/rebuild/rail-map');
const readerRoot=process.env.HISTORIC_READER_ROOT??root;
const use=(r,name)=>import(pathToFileURL(join(r,'site','city2d-'+name+'.js')).href);
const {openMapSnapshot}=await use(readerRoot,'map-reader');
const {expand}=await use(root,'roam'),{region,simulate}=await use(root,'region');
const {nativeProjection,historicFacadesEnabled}=await use(root,'rebuild-native');
// Optional independently preserved pre-fix release module. Without it,
 // omission of the authoritative pin exercises the unchanged retirement path.
const oldProjection=originalRoot?(await use(originalRoot,'rebuild-native')).nativeProjection:
  view=>nativeProjection({isLegacy:id=>view.isLegacy(id)});
const {districtWindow,combineRebuildDistricts,createRebuildWorld}=await use(root,'rebuild-world');
const {streetGround}=await use(root,'rebuild-ground');
const {pedestrianRoadPlace,onRoad}=await use(root,'streets');
const {streetRow,metre}=await use(root,'grid');
const {streetX,streetY,overlaps,frontSetback}=await use(root,'rebuild-block');
const {terrainClear}=await use(root,'rebuild-physics');
const read=k=>readFileSync(join(signed,k)),pin=JSON.parse(read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true,limit:24});
assert(historicFacadesEnabled(pin));
const originalRows=JSON.parse(readFileSync(join(root,'tools/fixtures/world63-historic-520-original-doors.json')));
assert.equal(originalRows.length,520);
const raw=expand(region(simulate(0)),0,()=>{}),base=oldProjection(view),candidate=nativeProjection(view);
const client=nativeProjection({isLegacy:id=>view.isLegacy(id),pin:()=>pin});
let activePin=pin;
const switchable=nativeProjection({isLegacy:id=>view.isLegacy(id),pin:()=>activePin});
const safeNative=candidate.streets(raw),baselineNative=base.streets(raw);
const stats={measuredTiles:0,measuredFootOverlap:0,measuredApproachOverlap:0,exactMeasuredThreshold:0,safeShell:0,retired:0,unchanged:0,exactCollision:0,oldDoorNotRegistered:0,sourceNotMutated:0,oldPointClear:0,streetAnchors:0,roadConnected:0,roadChanged:0,pinReversal:0,tamperDenied:0,physicalAccess:false};
let current=null;const eyes=[],anchorless=[],streetDifferences=[];
function box(abs,tile){return b=>b[0]+tile.x===abs[0]&&b[1]+tile.y===abs[1]&&b[2]===abs[2]&&b[3]===abs[3]}
for(const proof of originalRows){
 const p=proof.p,[x,y]=p,i=Math.floor(x/840),j=streetRow(y),tile=raw.at(x,y),old=tile.lots.find(l=>l.plotId===proof.id),stop=tile.stops[proof.id];
 assert.equal(stop[0],x);assert.equal(stop[1],y);assert.equal(view.districtAt(x,y),proof.d);
 assert.equal(old.levels,proof.levels);if(proof.use)assert.equal(old.use,proof.use);
 const ds=districtWindow(x,y),k=ds.join('|');
 if(current?.k!==k){
  const area=combineRebuildDistricts(await Promise.all(ds.map(id=>view.district(id,pin))));
  current={k,area,ground:streetGround(area,safeNative),oldGround:streetGround(area,baselineNative)}
 }
 const {ground,oldGround,area}=current,oldInfo=oldGround.lookup(i,j);
 const f=stop[4],block=area.at(x,y),pathBox=[x-12,y-12,24,24];
 const around=area.around([Math.min(f[0],x)-12,Math.min(f[1],y)-12,Math.max(f[0]+f[2],x)-Math.min(f[0],x)+24,Math.max(f[1]+f[3],y)-Math.min(f[1],y)+24]);
 const obstacles=around.flatMap(b=>[...b.lots.flatMap(l=>[l.rect,...l.bays]),...b.roads,...b.walks,...b.aprons,...b.crossings,...(b.stations??[]).map(l=>l.rect)]);
 const footOverlap=obstacles.some(b=>overlaps(b,f,8)),approachOverlap=obstacles.some(b=>overlaps(b,pathBox));
 const exactMeasured=[i-1,i,i+1].some(n=>Math.abs(streetX(n)-x)===frontSetback-metre)||
   [j-1,j,j+1].some(n=>Math.abs(streetY(n)-y)===frontSetback-metre);
 if(oldInfo.changed)stats.measuredTiles++;
 if(footOverlap)stats.measuredFootOverlap++;
 if(approachOverlap)stats.measuredApproachOverlap++;
 if(exactMeasured)stats.exactMeasuredThreshold++;
 const originalTerrain={solids:tile.boxes.map(b=>({rect:[tile.x+b[0],tile.y+b[1],b[2],b[3]]})),
   water:tile.water?[{ellipse:[tile.x+tile.water[0],tile.y+tile.water[1],tile.water[2],tile.water[3]]}]:[]};
 assert(terrainClear(originalTerrain,p,p,{radius:8}));
 const bounds=oldInfo.bounds;
 const nativeSafe=(!oldInfo.changed&&!block&&!footOverlap&&!approachOverlap&&
   !tile.lake&&!tile.network?.tunnel&&pedestrianRoadPlace(tile,x,y)!=='road'&&
   oldInfo.tile?.key===tile.key&&!oldInfo.bridgeSolids?.length&&!oldInfo.tile?.airfieldShaft&&
   f[0]>=bounds[0]&&f[1]>=bounds[1]&&f[0]+f[2]<=bounds[0]+bounds[2]&&f[1]+f[3]<=bounds[1]+bounds[3]);
 const r={...proof,oldFoot:f,nativeSafe};
 const before=base.project(tile),after=candidate.project(tile),same=client.project(tile);assert.deepEqual(same,after);
 const site=after.lots.find(l=>l.plotId==='historic-shell/'+r.id);
 assert(candidate.retired(r.id,old));assert(!candidate.venues(new Map([[r.id,old]])).has(r.id));
 assert(!candidate.venues(new Map([[r.id,old]])).has('historic-shell/'+r.id));assert.equal(after.stops[r.id],undefined);
 assert(!view.districtFor(r.id));assert.equal(await view.locate(r.id,pin),null);
 stats.oldDoorNotRegistered++;
 assert.equal(tile.stops[r.id],stop);assert.equal(tile.lots.find(l=>l.plotId===r.id),old);stats.sourceNotMutated++;
 if(!r.nativeSafe){
  assert(!site);assert(after.lots.some(l=>l.plotId==='retired/'+r.id));stats.retired++;
  assert.deepEqual(after,before);stats.unchanged++;continue
 }
 assert(site);stats.safeShell++;
 assert(site.historicFacade&&site.retired&&site.use==='historic-shell');
 for(const k of ['u','v','w','h','footprint','levels','variant','id'])assert.equal(site[k],old[k],k);
 for(const k of ['units','measuredUnits','officeCode','site','firm','schoolIndex','branch','closed','residentialFloors'])assert(!Object.hasOwn(site,k));
 assert.equal(after.stops[site.plotId],undefined);
 assert(after.boxes.some(box(r.oldFoot,after)));assert(!before.boxes.some(box(r.oldFoot,before)));
 stats.exactCollision++;
 // Actual current official signed district + original native terrain.
 const info=ground.lookup(i,j);
 assert(!info.changed);assert(!area.at(x,y));assert(info.terrain.solids.some(b=>JSON.stringify(b.rect)===JSON.stringify(r.oldFoot)));
 assert(terrainClear(info.terrain,p,p,{radius:8}));assert(ground.clear(p,p,8));stats.oldPointClear++;
 const center=[r.oldFoot[0]+r.oldFoot[2]/2,r.oldFoot[1]+r.oldFoot[3]/2];
 assert(!ground.clear(center,center,8));
 const anchors=ground.anchors(p);
 if(anchors.length&&anchors.some(e=>[...ground.neighbours(e.node)].length))stats.streetAnchors++;else anchorless.push({id:r.id,p,anchors:anchors.length,road:pedestrianRoadPlace(tile,x,y),segments:[ground.segment(i,j,0),ground.segment(i,j,1)].map(e=>e?.id)});
 // Existing vehicle road centerline/turns and graph connectivity may not
 // gain or lose any real edge from preserving a known off-road footprint.
 let connected=0;
 for(const axis of [0,1])for(const d of [-1,0]){
  const a=i+(axis?0:d),b=j+(axis?d:0);
  const first=oldGround.segment(a,b,axis),second=ground.segment(a,b,axis);
  assert.deepEqual(first,second);
  if(first&&!first.restrictions.includes('closed')&&!first.restrictions.includes('no-drive'))connected++;
 }
 if(connected)stats.roadConnected++;else streetDifferences.push(r.id);
 // Cache cannot carry these facades across unknown signed revisions.
 activePin=pin;assert(switchable.project(tile).lots.some(l=>l.plotId===site.plotId));activePin={...pin,manifestDigest:'0'.repeat(64)};
 assert.deepEqual(switchable.project(tile),before);activePin=pin;assert(switchable.project(tile).lots.some(l=>l.plotId===site.plotId));stats.pinReversal++;
 // Changed old source footprint or point can never be restored from
 // allowlist alone: test each original source row against forged geometry.
 const badStop=[...stop];badStop[0]++;
 const altered={...tile,stops:{...tile.stops,[r.id]:badStop}};
 assert(!candidate.project(altered).lots.some(l=>l.plotId===site.plotId));stats.tamperDenied++;
 const water={...tile,water:[0,0,100,100]};
 assert(!candidate.project(water).lots.some(l=>l.plotId===site.plotId));
 if(eyes.length<4)eyes.push({point:p,id:r.id,rect:r.oldFoot,level:site.levels,anchors:anchors.length});
}
assert.equal(stats.measuredTiles,280);assert.equal(stats.measuredFootOverlap,207);
assert.equal(stats.measuredApproachOverlap,137);assert.equal(stats.exactMeasuredThreshold,0);
assert.equal(stats.safeShell,240);assert.equal(stats.retired,280);
assert.equal(stats.exactCollision,240);assert.equal(stats.oldPointClear,240);
assert.equal(stats.oldDoorNotRegistered,520);assert.equal(stats.roadConnected,240);assert.equal(stats.streetAnchors,240);
// Exercise the actual client-facing world, not just projection internals.
// The pin callback is the same one consumed by a normal cold entry.
let shellPin=pin,notify;
const map={pin:()=>shellPin,view:()=>view,district:(id,expected)=>view.district(id,expected),
  subscribe(_scope,f){notify=f}};
const world=createRebuildWorld(map),mounted=world.install(raw,()=>{});
const first=eyes[0];assert(await world.ensure(...first.point));
const tile=mounted.at(...first.point);assert(tile.lots.some(l=>l.plotId==='historic-shell/'+first.id));
assert(!mounted.venues.has(first.id));assert(!world.door(first.id));
assert(world.ground().lookup(Math.floor(first.point[0]/840),streetRow(first.point[1])).terrain.solids.some(b=>JSON.stringify(b.rect)===JSON.stringify(first.rect)));
 // Simulate a pin change notification only: no forged signed file is opened.
 // The local shell cache must be discarded before any later actual map loads.
shellPin={...pin,manifestDigest:'0'.repeat(64)};notify({current:shellPin,districts:[]});
assert(!mounted.at(...first.point).lots.some(l=>l.plotId==='historic-shell/'+first.id));
assert(!world.ground().lookup(Math.floor(first.point[0]/840),streetRow(first.point[1])).terrain.solids.some(b=>JSON.stringify(b.rect)===JSON.stringify(first.rect)));
shellPin=pin;notify({current:pin,districts:[]});
assert(mounted.at(...first.point).lots.some(l=>l.plotId==='historic-shell/'+first.id));
stats.clientPinAndCache=true;
console.log(JSON.stringify({stats,eyes,anchorless,streetDifferences},null,2));
