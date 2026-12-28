import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ruralVisitModules,ruralVisitPatchPlan} from '../world63-rural-visit-scoped-packed.mjs';
const proof=JSON.parse(readFileSync(new URL('./world63-rural-visit-r797-proof.json',import.meta.url),'utf8'));
const {layout,visit}=ruralVisitModules();
const plan=new Function(layout.replace(/^export /gm,'')+'\nreturn spaciousRuralVisitLayout;')();
const mod=new Function('blocker','pedestrianRoadPlace','spaciousRuralVisitLayout',visit.replace(/^import[^\n]+\n/gm,'').replace(/^export /gm,'')+'\nreturn {readRuralVisitResidence,ruralVisitDoor,ruralVisitPose,restoreRuralVisit,ruralVisitReturnFoot,makeRuralVisitView};')((room,x,y,map)=>map.block?.([x,y])??null,()=>null,plan);
function syntheticMap(){
 const rows=[],venues=new Map();
 for(const f of proof.actualCurrentPublicFeederReceipts){
  const [id,door,landing,,profile,gross,rooms,beds,storeys]=f.receipt,home=id+'#101';
  const lot={plotId:id,use:'residential',units:1,residentialRegistrationPending:true,ruralSettlement:f.spec.source,ruralHousingProfile:profile,levels:storeys,w:192,footprint:160,name:f.spec.name};
  const rec={home,door:id,district:f.spec.district,floor:1,room:'101',storeys,actualBedPlaces:beds,doorPoint:door,landing,name:f.spec.name,settlement:f.spec.source,footprintM2:gross/storeys,grossAreaM2:gross};
  const tile={ruralFeeder:{source:f.spec.source},lots:[lot],stops:{[id]:door},ruralHousingCandidate:{receipts:[rec]}};
  venues.set(id,lot);rows.push({home,door,landing,lot,tile});
 }
 return {rows,map:{venues,at(x,y){return rows.find(r=>Math.hypot(x-r.door[0],y-r.door[1])<80)?.tile}}}
}
test('layout every room & fixture reachable; every wall/furniture center blocks',()=>{
 let connected=0,walls=0,rooms=0,beds=0;
 for(const floor of [1,2]){
  const p=plan(floor),cells=[p.entry],seen=new Set([p.entry.join(',')]);assert.ok(p.canWalk(...p.entry));
  for(const [x,y]of cells)for(const [dx,dy]of [[10,0],[-10,0],[0,10],[0,-10]]){const q=[x+dx,y+dy],k=q.join(',');if(!seen.has(k)&&p.canWalk(...q)&&p.canWalk(x+dx/2,y+dy/2)){cells.push(q);seen.add(k)}}
  for(const v of [...p.fixtures,...p.zones]){assert.ok(seen.has(v.point.join(',')),v.id);connected++}
  for(const b of [...p.walls,...p.fixtures.map(x=>x.bounds)]){assert.equal(p.canWalk(b[0]+b[2]/2,b[1]+b[3]/2),false);walls++}
  rooms+=p.zones.length;beds+=p.fixtures.filter(f=>f.kind==='bed').length;
 }
 assert.deepEqual([connected,walls,rooms,beds],[30,37,11,6]);
});
test('synthetic tile fixture from the exact two public feeder receipts, scoped local pose/door fallback and furniture',()=>{
 const {map,rows}=syntheticMap();for(const row of rows){
  const u=mod.readRuralVisitResidence(map,row.home);assert.equal(u.home,row.home);assert.equal(u.physicalOnly,true);assert.equal(u.bedPlaces,6);assert.deepEqual(u.floors.map(f=>[f.floor,f.rooms.length,f.bedPlaces]),[[1,6,2],[2,5,4]]);
  const balcony=plan(2).zones.find(z=>z.kind==='balcony').point,pose=mod.ruralVisitPose(row.home,2,balcony,row.landing);
  assert.deepEqual(mod.restoreRuralVisit(map,pose).feet,balcony);assert.equal(mod.restoreRuralVisit(map,{...pose,floor:99}),null);assert.deepEqual(mod.ruralVisitReturnFoot(map,{...pose,floor:99}),row.landing);
  const other=rows.find(r=>r.home!==row.home);
  assert.equal(mod.ruralVisitReturnFoot(map,{...pose,streetX:other.landing[0],streetY:other.landing[1]}),null);assert.equal(mod.ruralVisitReturnFoot(map,pose,()=>false),null);
  const stale=row.tile.ruralHousingCandidate;row.tile.ruralHousingCandidate={receipts:[]};assert.equal(mod.restoreRuralVisit(map,pose),null);assert.deepEqual(mod.ruralVisitReturnFoot(map,pose),row.landing);row.tile.ruralHousingCandidate=stale;
  const bad={...map,at:(x,y)=>x===row.door[0]&&y===row.door[1]?{...row.tile,stops:{}}:map.at(x,y)};assert.equal(mod.ruralVisitReturnFoot(bad,pose),null);
  const doc={createElement(){return {getContext:()=>({fillRect(){},fillText(){}})}}},a=mod.makeRuralVisitView(row.lot,1,doc),b=mod.makeRuralVisitView(other.lot,1,doc),tv='rural-fixture-tv',p=a.stops[tv].slice(0,2);assert.equal(a.use(tv,...a.entry),undefined);assert.equal(a.use(tv,...p),'电视已打开');assert.equal(b.use(tv,...p),'电视已打开');assert.equal(a.use(tv,...p),'电视已关闭');
 }
});
const patches=ruralVisitPatchPlan(),gateText=patches.find(x=>x.id==='visit-only-entry-and-draw').next,rawGate=gateText.slice(gateText.indexOf('function ruralVisitAllowed(){'),gateText.indexOf('function safeRuralVisitView')),rest=patches.find(x=>x.id==='same-home-local-return-only').next,rawBranch=rest.slice(rest.indexOf("if(typeof saved.locationId"),rest.indexOf('  // Station halls'));
test('actual new controller gate excludes account scope changes and active rides',()=>{
 const base={world63OwnerPlay:true,national:true,data:{me:{},readOnly:true,preview:false,visualReturnScope:'scope'},scope:'scope',currentScope:'scope',live:true,reject:false,busWait:null,autoTrip:null,roadTrip:null,trainRide:null,streetTramRide:null,stable:true};
 const create=(s,gate=rawGate)=>new Function('s',`const world63OwnerPlay=s.world63OwnerPlay,national=s.national,visualScope=s.scope,society={tradeSnapshot:()=>s.data,visualReturnScope:()=>s.currentScope,live:()=>s.live,sessionRejected:()=>s.reject};const {busWait,autoTrip,roadTrip,trainRide,streetTramRide}=s,stableStreetView=()=>s.stable;${gate} return ruralVisitAllowed`)(s);
 assert.equal(!!create(base)(),true);
 const oldGate=rawGate.replace('data.readOnly===true&&data.preview===false&&','');
 for(const packet of [{readOnly:false},{readOnly:undefined},{preview:true},{preview:undefined}]){
  const changed={...base,data:{...base.data,...packet}};
  assert.equal(!!create(changed,oldGate)(),true,'original deferred candidate lacked formal read gate');
  assert.equal(!!create(changed)(),false,'require a current successful formal read, not write/preview packet');
 }
 for(const change of [{world63OwnerPlay:false},{national:false},{scope:null},{currentScope:'other'},{live:false},{reject:true},{busWait:{}},{autoTrip:{}},{roadTrip:{}},{trainRide:{}},{streetTramRide:{}},{stable:false},{data:{...base.data,me:{deceased:true},visualReturnScope:'scope'}},{data:{...base.data,me:{lifeStatus:'deceased'},visualReturnScope:'scope'}},{data:{...base.data,me:{ride:{}},visualReturnScope:'scope'}},{data:{...base.data,me:{railJourney:{}},visualReturnScope:'scope'}},{data:{...base.data,me:{},visualReturnScope:'other'}}])assert.equal(!!create({...base,...change})(),false);
});
test('actual new namespace branch fails closed, generic old indoor continues unchanged',()=>{
 const run=new Function('q',`let x=0,y=0,locationId='street',floor=1,roomArt=null,ruralInterior=null,lastSafeStreet=null,visualChanged=false,lastPaint='',path=[],nav='';const canvas={dataset:{}},world={},walkable=()=>true,ruralVisitAllowed=()=>q.allowed,restoreRuralVisit=()=>q.restoreThrows?(()=>{throw Error('test')})():q.visit,showRuralVisit=()=>q.show,ruralVisitReturnFoot=()=>q.fallback,clearInput=()=>{},destinations=()=>{},refresh=()=>{};function branch(saved){${rawBranch} return 'generic-existing-branch'}const result=branch(q.saved);return {result,x,y,lastSafeStreet,visualChanged,locationId,floor}`);
 const saved={scene:'indoor',locationId:'rural-visit/road-203880457#101',floor:2,x:420,y:500,streetX:10399916,streetY:1761412};
 assert.equal(run({allowed:true,visit:{streetFoot:[10399916,1761412]},show:true,saved}).result,true);
 const r=run({allowed:true,restoreThrows:true,fallback:[10399916,1761412],saved});assert.equal(r.result,true);assert.deepEqual([r.x,r.y],[10399916,1761412]);
 assert.equal(run({allowed:false,visit:{},show:true,fallback:[1,2],saved}).result,false);assert.equal(run({allowed:true,fallback:null,saved}).result,false);
 assert.equal(run({allowed:true,saved:{scene:'indoor',locationId:'road-1',floor:1}}).result,'generic-existing-branch');
 assert.equal(patches.some(p=>p.old.includes("if(lot&&!lot.site&&!lot.closed)")||p.next.includes("if(lot&&!lot.site&&!lot.closed&&")),false);
 assert.equal(proof.isolatedPacked.exteriorStaticMapChanged,false);assert.equal(proof.isolatedPacked.formalWrites,0);assert.equal(proof.isolatedPacked.before,proof.isolatedPacked.inverse);
});
