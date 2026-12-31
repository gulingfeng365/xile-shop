// Current source, actual signed parent geometry, genuine original-proof
// roster and candidate sidecar. Default production is *closed*. Only this
// explicit isolated preflight mounts the proposed original historical wall.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
process.env.CITY_NATIONAL='1';
const root=fileURLToPath(new URL('../',import.meta.url)),repo=root;
const use=(r,n)=>import(pathToFileURL(join(r,'site','city2d-'+n+'.js')).href);
const {openMapSnapshot}=await use(root,'map-reader');
const {expand}=await use(root,'roam'),{region,simulate}=await use(root,'region');
const {nativeProjection,historicNativeDoor,nativeHistoricExit,nativeHistoricStoredOrigin,historicNativePreflightAuthority:H}=await use(root,'rebuild-native');
const {districtWindow,combineRebuildDistricts,createRebuildWorld,historicNativeWorldPreflightAuthority:W}=await use(root,'rebuild-world');
const {streetGround}=await use(root,'rebuild-ground'),{streetRow}=await use(root,'grid');
const signed=process.env.XILE_SIGNED_MAP_ROOT??join(repo,'development/map-versioning/rebuild/rail-map'),read=k=>readFileSync(join(signed,k)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true,limit:24}),raw=expand(region(simulate(0)),0,()=>{});
const old=nativeProjection(view),untrusted=nativeProjection(view,{historicNativePreflight:true}),candidate=nativeProjection(view,{historicNativePreflight:H}),normal=old.streets(raw),historic=candidate.streets(raw);
const rows=JSON.parse(readFileSync(join(repo,'tools/fixtures/world63-historic-native-doors-v1.json'))).rows;
const sort=a=>a.map(x=>JSON.stringify(x)).sort(),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stats={defaultClosed:0,unsignedClosed:0,exactShell:0,measuredUnchanged:0,originalTreeOnly:0,noOldVenue:0,actualFootAnchors:0,roadsSame:0,blockedNewObject:0,coldPinCache:false};
let current=null,first=null;
let publicEngine=null;
// Optional real public S3/Worker asset closure with test-candidate native
// module applied. This is not a substitute for signed view or production QA.
if(process.env.XILE_PUBLIC_NATIVE_ROOT){
 const p=process.env.XILE_PUBLIC_NATIVE_ROOT,{expand}=await use(p,'roam'),{region,simulate}=await use(p,'region'),
   {nativeProjection,historicNativeDoor,historicNativePreflightAuthority}=await use(p,'rebuild-native');
 const raw=expand(region(simulate(0)),0,()=>{});
 publicEngine={raw,old:nativeProjection(view).streets(raw),now:nativeProjection(view,{historicNativePreflight:historicNativePreflightAuthority}).streets(raw),historicNativeDoor};
 stats.dualPhysicalEqual=0;
}
for(const r of rows){
 const p=r.point,[x,y]=p,i=Math.floor(x/840),j=streetRow(y),tile=raw.at(x,y),before=old.project(tile),after=candidate.project(tile);
 assert(!historicNativeDoor(before,r.id));assert.deepEqual(untrusted.project(tile),before);stats.defaultClosed++;stats.unsignedClosed++;
 assert(!view.districtFor(r.id));assert(!candidate.venues(raw.venues).has(r.id));stats.noOldVenue++;
 if(r.state==='measured-replaced'){assert.deepEqual(after,before);stats.measuredUnchanged++;continue}
 const q=historicNativeDoor(after,r.id);assert(q&&q.geometryOnly&&!q.mayEnter);assert.deepEqual(q.point,r.point);assert.deepEqual(q.collisionHull,r.collisionHull);
 stats.exactShell++;
 const [a,b,w,h]=r.collisionHull,local=[a-tile.x,b-tile.y,w,h];
 const overlap=(u,v)=>u[0]<v[0]+v[2]&&v[0]<u[0]+u[2]&&u[1]<v[1]+v[3]&&v[1]<u[1]+u[3];
 const oldTrees=tile.boxes.filter(b=>overlap(b,local));
 assert(oldTrees.every(k=>tile.trees.some(t=>same([t[0]-11,t[1]-12,22,16],k))));
 assert(oldTrees.every(k=>!after.boxes.some(x=>same(x,k))));stats.originalTreeOnly+=oldTrees.length;
 assert(after.boxes.some(k=>same(k,local)));assert(!before.boxes.some(k=>same(k,local)));
 // An additional unproven object in this current parcel blocks reconstruction.
 const bad={...tile,boxes:[...tile.boxes,[local[0]+2,local[1]+2,12,13,'isolated-foreign-solid']]};
 assert(!historicNativeDoor(candidate.project(bad),r.id));stats.blockedNewObject++;
 const ids=districtWindow(x,y),key=ids.join('|');
 if(current?.key!==key){const area=combineRebuildDistricts(await Promise.all(ids.map(id=>view.district(id,pin))));
   current={key,ground:streetGround(area,historic),oldGround:streetGround(area,normal)}}
 const {ground,oldGround}=current,cell=ground.lookup(i,j);
 assert(!cell.changed);assert(ground.clear(p,p,8));assert(!ground.historicExit(p,[p[0],p[1]-40]));
 assert(ground.anchors(p).some(n=>[...ground.neighbours(n.node)].length&&n.path.every((q,k)=>!k||ground.clear(n.path[k-1],q,8))));stats.actualFootAnchors++;
 for(const axis of [0,1])for(const d of [-1,0])assert.deepEqual(ground.segment(i+(axis?0:d),j+(axis?d:0),axis),oldGround.segment(i+(axis?0:d),j+(axis?d:0),axis));stats.roadsSame++;
 if(publicEngine){
   const oldPub=publicEngine.old.at(...p),activePub=publicEngine.now.at(...p),publicQ=publicEngine.historicNativeDoor(activePub,r.id);
   assert.deepEqual(publicQ,q);assert.deepEqual(sort(activePub.boxes),sort(after.boxes));assert.deepEqual(sort(activePub.trees),sort(after.trees));
   for(const k of oldTrees)assert(!publicEngine.raw.at(...p).boxes.some(t=>same(t,k)));
   assert(!publicEngine.historicNativeDoor(oldPub,r.id));stats.dualPhysicalEqual++;
 }
 if(!first)first=r;
}
assert.equal(stats.defaultClosed,520);assert.equal(stats.unsignedClosed,520);assert.equal(stats.exactShell,240);assert.equal(stats.measuredUnchanged,280);
assert.equal(stats.originalTreeOnly,448);assert.equal(stats.noOldVenue,520);assert.equal(stats.blockedNewObject,240);
assert.equal(stats.roadsSame,240);assert.equal(stats.actualFootAnchors,240);if(publicEngine)assert.equal(stats.dualPhysicalEqual,240);
// The real mounted world uses default close even at an original place,
// unless explicit isolated preflight. Switching pin disables that evidence.
let currentPin=pin,notify;
const map={pin:()=>currentPin,view:()=>view,district:(id,p)=>view.district(id,p),subscribe(_k,f){notify=f}};
const closed=createRebuildWorld(map),a=closed.install(raw,()=>{});assert(await closed.ensure(...first.point));assert(!historicNativeDoor(a.at(...first.point),first.id));
const w=createRebuildWorld(map,{historicNativePreflight:W}),b=w.install(raw,()=>{});assert(await w.ensure(...first.point));assert(historicNativeDoor(b.at(...first.point),first.id));
currentPin={...pin,manifestDigest:'0'.repeat(64)};notify({current:currentPin,districts:[]});assert(!historicNativeDoor(b.at(...first.point),first.id));
currentPin=pin;notify({current:pin,districts:[]});assert(historicNativeDoor(b.at(...first.point),first.id));stats.coldPinCache=true;
console.log(JSON.stringify(stats));
