// Exact source owner/registration failure seams. No runtime, private data or DB.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../../../site/city2d-rebuild-world.js',import.meta.url),'utf8');
const a=source.indexOf('  function repairRegistrations('),b=source.indexOf('  function install(next,add)',a);
const c=source.indexOf("  map.subscribe('scene'"),d=source.indexOf('  return Object.freeze({\n    install,at',c);
assert(a>=0&&b>a&&c>=0&&d>c);
const mount=source.slice(a,b),subscriber=source.slice(c,d);
const sameRevision=(a,b)=>!!a&&!!b&&a.revision===b.revision&&a.manifestDigest===b.manifestDigest;
const pin=n=>({revision:'revision-'+n,manifestDigest:'digest-'+n}),row=(id,digest)=>({id,digest}),r=(district,mark)=>({district,mark});
function view(p,refs,cached={},dir='dir'){return {pin:p,manifest:{directory:{digest:dir}},ref:id=>refs[id],cached:id=>cached[id]??null,isLegacy:id=>id===dir}}
const P1=pin(1),P2=pin(2),P3=pin(3),oldR=r('A','old'),newR=r('A','new'),other=r('B','same');
const oldView=view(P1,{A:row('A','a1'),B:row('B','b')});
function fixture({initial=oldView,starting=[oldR,other],local='A|B',prepareFailure=false,removeFailure=null,repairFailure=null,staleDuringRemove=false}={}){
 let callback,actual=initial,failPrepare=prepareFailure,failRemove=removeFailure,failRepair=repairFailure;
 const map={view:()=>actual,pin:()=>actual.pin,subscribe:(type,fn)=>{assert.equal(type,'scene');callback=fn}};
 const projectionFor=view=>({view,streets:source=>({view,source}),project:tile=>({view,tile}),retired:id=>view.isLegacy(id)});
 const oldLots=[{plotId:'door-a'},{plotId:'door-b'}],foreign={plotId:'foreign'};
 const tiles=new Map([[1,{key:1,lots:[oldLots[0]]}],[2,{key:2,lots:[oldLots[1]]}]]),external=new Map(tiles),
 doors=new Map(oldLots.map(l=>[l.plotId,l])),gates=new Map([['old-gate',1]]),venues=new Map([...oldLots.map(l=>[l.plotId,l]),['foreign',foreign]]);
 const log=[],original={source:'original'};
 function register(tile,add){
   log.push([add?'register':'remove',tile.key]);
   if(add){if(failRepair===tile.key)throw Error('restore failed');external.set(tile.key,tile)}
   else{external.delete(tile.key);if(staleDuringRemove)actual=view(P3,{A:row('A','a3'),B:row('B','b')});if(failRemove===tile.key)throw Error('remove failed')}
 }
 function combineRebuildDistricts(loaded){if(failPrepare)throw Error('prepare failed');return {loaded}}
 const streetGround=(area,native)=>({area,native});
 const test=Function('map','sameRevision','projectionFor','initial','starting','local','tiles','doors','gates','venues','original','register','combineRebuildDistricts','streetGround','log',
 "let sceneView=initial,directory=initial.manifest.directory.digest,projection=projectionFor(initial),nativeSource=original,native=projection.streets(original),rev=initial.pin,active=starting,localKey=local,generation=0,requested={},retainedRenderTiles=[...tiles.values()],registrationRepair=[],world={venues},area={old:true},ground={old:true,native},newest=tiles.get(2);\n"+
 "function reset(reuse,loaded){log.push(['same-pin-reset',reuse]);active=loaded;area={loaded};ground={area,native}}\n"+
 mount+subscriber+
 "return {read:()=>({sceneView,directory,projection,native,rev,active,localKey,generation,requested,retainedRenderTiles,registrationRepair,area,ground,newest}),commit:commitSceneWindow,repair:repairRegistrations};")
 (map,sameRevision,projectionFor,initial,starting,local,tiles,doors,gates,venues,original,register,combineRebuildDistricts,streetGround,log);
 return {test,log,tiles,external,doors,gates,venues,foreign,set:v=>actual=v,event:(previous,current,affected)=>callback({previous,current,districts:affected.map(district=>({district}))}),repairOK:()=>failRepair=null,removeOK:()=>failRemove=null};
}
{
 const x=fixture(),prior=x.test.read(),fresh=view(P2,{A:row('A','a1'),B:row('B','b')},{},'dir-new');x.set(fresh);x.event(P1,P2,['elsewhere']);
 const q=x.test.read();assert.equal(q.sceneView,fresh);assert.equal(q.rev,P2);assert.equal(q.native.view,fresh);assert.equal(q.ground.native.view,fresh);assert.equal(prior.native.view,oldView);
 assert.deepEqual(q.active,[oldR,other]);assert.deepEqual(x.log,[['remove',1],['remove',2]]);
 assert.equal(x.tiles.size,0);assert.equal(x.external.size,0);assert.equal(x.doors.size,0);assert.equal(x.gates.size,0);assert.deepEqual([...x.venues], [['foreign',x.foreign]]);
}
{
 const x=fixture(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR});x.set(fresh);x.event(P1,P2,['A']);
 assert.deepEqual(x.test.read().active,[newR,other]);assert.deepEqual(x.log,[['remove',1],['remove',2]]);
}
{
 const x=fixture(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{},'dir-new');x.set(fresh);x.event(P1,P2,['A']);
 assert.equal(x.test.read().rev,P1);assert.equal(x.test.read().directory,'dir');assert.equal(x.test.read().localKey,'');assert.deepEqual(x.log,[]);
 assert(x.test.commit(fresh,P2,[newR,other],true));assert.equal(x.test.read().rev,P2);
}
{
 const x=fixture(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR});x.set(fresh);x.event(P1,P2,['elsewhere']);
 assert.equal(x.test.read().localKey,'');assert.equal(x.test.read().rev,P1);assert.deepEqual(x.log,[]);
 const final=view(P3,{A:row('A','a2'),B:row('B','b')},{A:newR});x.set(final);x.event(P2,P3,['B']);
 assert.equal(x.test.read().rev,P1);assert(!x.test.commit(fresh,P2,[newR,other],false));assert.deepEqual(x.log,[]);
}
{
 const x=fixture(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR});x.set(fresh);x.event(P1,P3,['A']);
 assert.equal(x.test.read().generation,0);assert.equal(x.test.read().rev,P1);assert.deepEqual(x.log,[]);
}
{
 const x=fixture({prepareFailure:true}),old=x.test.read(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR},'dir-new');x.set(fresh);
 assert.throws(()=>x.event(P1,P2,['A']),/prepare failed/);const q=x.test.read();
 assert.equal(q.sceneView,oldView);assert.equal(q.rev,P1);assert.equal(q.ground,old.ground);assert.equal(q.projection,old.projection);
 assert.equal(x.tiles.size,2);assert.equal(x.external.size,2);assert.deepEqual(x.log,[]);
}
{
 const x=fixture({removeFailure:2}),old=x.test.read(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR});x.set(fresh);
 assert.throws(()=>x.event(P1,P2,['A']),/remove failed/);const q=x.test.read();
 assert.equal(q.sceneView,oldView);assert.equal(q.rev,P1);assert.equal(q.ground,old.ground);assert.equal(q.localKey,'');
 assert.equal(x.tiles.size,2);assert.equal(x.doors.size,2);assert.equal(x.gates.size,1);assert.equal(x.venues.size,3);assert.equal(x.external.size,2);
 assert.deepEqual(x.log,[['remove',1],['remove',2],['register',1],['register',2]]);assert.equal(q.registrationRepair.length,0);
}
{
 const x=fixture({removeFailure:2,repairFailure:1}),old=x.test.read(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR});x.set(fresh);
 assert.throws(()=>x.event(P1,P2,['A']),/remove failed/);assert.deepEqual(x.test.read().registrationRepair.map(t=>t.key),[1]);
 assert.equal(x.test.read().ground,old.ground);assert.equal(x.tiles.size,2);assert.equal(x.external.size,1);
 assert.throws(()=>x.test.commit(fresh,P2,[newR,other]),/repair pending/);assert.equal(x.test.read().rev,P1);assert.equal(x.tiles.size,2);
 x.repairOK();x.removeOK();assert(x.test.commit(fresh,P2,[newR,other]));assert.equal(x.test.read().rev,P2);assert.equal(x.tiles.size,0);
}
{
 const x=fixture({staleDuringRemove:true}),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR});x.set(fresh);
 assert.throws(()=>x.event(P1,P2,['A']),/owner changed/);assert.equal(x.test.read().rev,P1);assert.equal(x.tiles.size,2);assert.equal(x.external.size,2);
}
{
 const x=fixture(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:other});x.set(fresh);x.event(P1,P2,['A']);
 assert.equal(x.test.read().rev,P1);assert.equal(x.test.read().localKey,'');assert.deepEqual(x.log,[]);
}
{
 const x=fixture(),fresh=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR}),alias=view(P2,{A:row('A','a2'),B:row('B','b')},{A:newR});
 x.set(fresh);assert(!x.test.commit(alias,P2,[newR,other],false));assert.deepEqual(x.log,[]);
}
{
 const x=fixture();assert(x.test.commit(oldView,P1,[oldR,other],true));assert.deepEqual(x.log,[['same-pin-reset',true]]);assert.equal(x.test.read().rev,P1);
}
assert(source.includes('projectionFor=view=>nativeProjection({isLegacy:id=>view.isLegacy(id)})'));
assert(source.includes('venueProjection=nativeProjection({isLegacy:id=>sceneView.isLegacy(id)})'));
assert(source.includes('project:tile=>projection.project(tile),retired:(id,lot)=>projection.retired(id,lot)'));
assert(source.includes('!registrationRepair.length&&sceneView===map.view()&&sameRevision(rev,pin)'));
assert(source.includes('ownerArea!==area||sceneView!==map.view()||registrationRepair.length'));
assert(source.includes('const retained=!registrationRepair.length&&sceneView===reader&&sameRevision(rev,pin)?'));
assert(source.includes('if(registrationRepair.length||sceneView!==map.view()||!sameRevision(rev,pin))return false;'));
console.log('future cross-pin exact resident owner/rollback source seams 12/12');
