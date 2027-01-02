// Static source/receipt race seam only. No UI, game runtime, API or DB.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../../../site/city2d-rebuild-session.js',import.meta.url),'utf8');
const start=source.indexOf('  const canRecoverBuilding=()=>!!buildingFault&&typeof buildingFault.ownedFault');
const end=source.indexOf('  async function flush(keepalive=false)',start);
assert(start>=0&&end>start);
const seam=source.slice(start,end);
assert(source.includes('if(!stillCurrent())return false;\n    if(!loaded||!world.ready(...foot))'));
assert(source.includes('if(!initialBuildingCurrent(candidate))return false;'));
assert(source.includes('if(commitMetro)return commitMetro();'));
assert(source.includes('candidate.ownedFault='));
assert(!seam.includes("exchange('pose'"));assert(!seam.includes("request.action='"));
function deferred(){let resolve;return {promise:new Promise(r=>resolve=r),resolve}}
const pin={revision:'signed',manifestDigest:'a'.repeat(64)},point=[1.5,2.25];
const before=Object.freeze({seq:7,motionMs:123,district:'test-district',scene:'street',point,pin});
const lot={id:'test-door'};
function make({locate=async()=>lot,read=async()=>({life:'same'}),restore=async(s,c,commit)=>c()?(commit?.()??true):false,verifyLife='same'}={}){
 let saved=before,position=[...point],floor=null,lotCurrent=null,steps=[],nativePending=null,buildingFault=null,locked=false,sending=null,fault='pending',reads=0,restores=0,lookups=0,onChanges=0,currentPin=pin,visible=true;
 const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
 const sameRevision=(a,b)=>a?.revision===b?.revision&&a?.manifestDigest===b?.manifestDigest;
 const riding=()=>null,metro={pose:()=>null},map={pin:()=>currentPin,async locate(id){lookups++;return locate(id)}};
 const reviewed=true,temporaryMapFailure=e=>e?.mapTransport===true||[408,502,503,504].includes(e?.status);
 function verified(r){return r.pose??r}
 function verifiedMovementRead(r){if(r.life!==verifyLife)throw Object.assign(Error('life changed'),{code:'owner-life-changed'});return r.pose??r}
 async function readBuildingSceneReceipt(old,request,building,visible,readFn,verify){
  assert.equal(old,before);assert.equal(request.door,building.id);
  reads++;return verify(await readFn())
 }
 function linkLandingRead(current){let failure=null;return {read:async()=>{if(!current())throw Error('stale');try{return await read()}catch(e){failure=e;throw e}},transient:e=>e===failure&&e?.status===503}}
 const restoreScene=async(...args)=>{restores++;return restore(...args)};
 const onChange=()=>onChanges++;
 const names=['saved','position','floor','lot','steps','nativePending','buildingFault','locked','sending','fault'];
 // A closure owns mutable variables exactly as the live source does.
 const factory=Function('before','pin','map','same','sameRevision','riding','metro','verified','verifiedMovementRead','reviewed','temporaryMapFailure','readBuildingSceneReceipt','linkLandingRead','restore','onChange',
 `let saved=before,position=[...before.point],street=[...before.point],floor=null,lot=null,steps=[],nativePending=null,buildingFault=null,locked=false,sending=null,fault='pending';
 ${seam}
 return {sameBuildingOrigin,buildingRecoveryPending,readAndRestoreBuilding,recoverBuildingFault,captureBuildingIntent,initialBuildingCurrent,pendingBuildingCurrent,restoreInitialBuilding,
  setSaved(v){saved=v},setFloor(v){floor=v},setPending(v){buildingFault=v},getPending(){return buildingFault},getFault(){return fault},setFault(v){fault=v},
  setPosition(v){position=v},setStep(v){steps=[v]},setIndoor(v,owner,visit){saved=v;position=[...v.point];street=[...owner.point];lot=owner;floor=visit},current(c){return ()=>sameBuildingOrigin(c)}};`);
 const api=factory(before,pin,map,same,sameRevision,riding,metro,verified,verifiedMovementRead,reviewed,temporaryMapFailure,readBuildingSceneReceipt,linkLandingRead,restoreScene,onChange);
 return {api,owner:{read,transient:e=>e?.status===503},stats:()=>({reads,restores,lookups,onChanges}),changePin:()=>currentPin={...pin,revision:'other'},foreground:()=>visible,setHidden:()=>visible=false};
}
const candidate=()=>({before,request:{pin,action:'enter',seq:before.seq,points:[],door:'test-door'},building:null,visible:[],oldFloor:null,oldLot:null,priorFault:null,ownedFault:'pending',negative:null});
{
 const e=Object.assign(Error('transport'),{mapTransport:true}),c=candidate(),h=make({locate:async()=>{throw e}});
 await assert.rejects(h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true),x=>x===e);
 assert.equal(c.building,null);assert(h.api.buildingRecoveryPending(e,h.owner));assert.equal(h.stats().reads,0);
}
{
 const d=deferred(),c=candidate(),h=make({locate:()=>d.promise});
 const result=h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true);h.api.setSaved({...before});d.resolve(lot);
 assert.equal(await result,false);assert.equal(h.stats().reads,0);assert.equal(h.stats().restores,0);
}
{
 const d=deferred(),c=candidate(),h=make({read:()=>d.promise});c.building=lot;
 const result=h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true);h.api.setFloor({newScene:true});d.resolve({life:'same'});
 assert.equal(await result,false);assert.equal(h.stats().restores,0);
}
{
 const c=candidate(),h=make({read:async()=>({life:'other'})});c.building=lot;
 await assert.rejects(h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true),e=>e.code==='owner-life-changed');
 assert.equal(h.stats().restores,0);
}
{
 const c=candidate(),h=make({restore:async()=>{throw Object.assign(Error('district unavailable'),{mapTransport:true})}});c.building=lot;
 await assert.rejects(h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true),e=>e.code==='building-map-pending');
 assert(h.api.sameBuildingOrigin(c));assert.equal(h.stats().reads,1);assert.equal(h.stats().restores,1);
}
{
 const c=candidate(),h=make({restore:async()=>{throw Error('actor map window superseded')}});c.building=lot;
 await assert.rejects(h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true),e=>e.code==='building-map-pending');
 assert(h.api.sameBuildingOrigin(c));
}
{
 const c=candidate(),h=make({restore:async()=>{throw Error('map data digest mismatch')}});c.building=lot;
 await assert.rejects(h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true),e=>!h.api.buildingRecoveryPending(e,h.owner));
}
{
 const d=deferred(),c=candidate(),h=make({restore:async(s,current)=>{await d.promise;return current()}});c.building=lot;
 const result=h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true);
 await Promise.resolve();await Promise.resolve();h.changePin();d.resolve();
 assert.equal(await result,false);assert.equal(h.api.sameBuildingOrigin(c),false);
}
{
 let tries=0;const c=candidate(),h=make({restore:async(s,current,commit)=>{if(++tries===1)throw Object.assign(Error('map'),{mapTransport:true});return current()?commit():false}});
 c.building=lot;h.api.setPending(c);
 assert.equal(await h.api.recoverBuildingFault(),false);assert.equal(h.api.getPending(),c);
 assert.equal(await h.api.recoverBuildingFault(),true);assert.equal(h.api.getPending(),null);assert.equal(h.api.getFault(),null);
 assert.equal(h.stats().reads,2);assert.equal(h.stats().onChanges,1);
}
{
 const h=make(), indoorBefore={...before,scene:'indoor',door:'house',level:2}, owner={id:'house',point:[20,30]};
 const actual={x:point[0],y:point[1],level:2},visit={pose:()=>actual};
 h.api.setIndoor(indoorBefore,owner,visit);
 const c={before:indoorBefore,request:{pin,action:'level',seq:indoorBefore.seq,points:[],level:3},
  oldFloor:visit,oldLot:owner,building:owner,visible:[]};
 assert(h.api.sameBuildingOrigin(c));
 actual.level=3;assert(!h.api.sameBuildingOrigin(c));
 actual.level=2;actual.x+=1;assert(!h.api.sameBuildingOrigin(c));
}
{
 const c=candidate();c.negative='access-denied';
 const snapshot={life:'same',ok:true,pose:before,journey:{ok:true,pose:null}};
 const h=make({read:async()=>snapshot});
 assert.equal(await h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true),true);
 assert.equal(h.stats().lookups,0);assert.equal(h.stats().reads,0);assert.equal(h.stats().restores,1);
}
{
 const c=candidate();c.negative='access-denied';
 const h=make({read:async()=>({life:'same',ok:true,pose:{...before,seq:8},journey:{ok:true,pose:null}})});
 await assert.rejects(h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true),e=>!h.api.buildingRecoveryPending(e,h.owner));
 assert.equal(h.stats().restores,0);
}
{
 const c=candidate();c.negative='access-denied';
 const h=make({read:async()=>({life:'same',ok:true,pose:before,journey:{ok:true,pose:{active:true}}})});
 await assert.rejects(h.api.readAndRestoreBuilding(c,h.owner,h.api.current(c),()=>true));
 assert.equal(h.stats().restores,0);
}
{
 const d=deferred(),h=make({read:()=>d.promise});h.api.setFault(null);
 const c=h.api.captureBuildingIntent({pin,action:'enter',seq:before.seq,points:[],door:'test-door'});
 c.building=lot;assert(h.api.initialBuildingCurrent(c));
 const result=h.api.readAndRestoreBuilding(c,h.owner,()=>h.api.initialBuildingCurrent(c),()=>true);
 h.api.setFault('foreign-owner');d.resolve({life:'same'});
 assert.equal(await result,false);assert.equal(h.api.getFault(),'foreign-owner');assert.equal(h.stats().restores,0);
}
{
 const d=deferred(),c=candidate(),h=make({restore:async(s,current,commit)=>{await d.promise;return current()?commit():false}});
 c.building=lot;h.api.setPending(c);const pending=h.api.recoverBuildingFault();
 await Promise.resolve();await Promise.resolve();h.api.setFault('foreign-owner');d.resolve();
 assert.equal(await pending,false);assert.equal(h.api.getFault(),'foreign-owner');assert.equal(h.api.getPending(),null);
 assert.equal(h.stats().onChanges,0);
}
{
 let h;h=make({restore:async(s,current,commit)=>{assert(current());const result=commit();h.api.setFault('foreign-after-commit');return result}});
 const c=candidate();c.building=lot;h.api.setPending(c);
 assert.equal(await h.api.recoverBuildingFault(),true);assert.equal(h.api.getFault(),'foreign-after-commit');
 assert.equal(h.api.getPending(),null);assert.equal(h.stats().onChanges,1);
}
{
 let h;h=make({restore:async(s,current,commit)=>{assert(current());h.api.setFault('original-location-notice');return commit()}});
 const c=candidate();c.building=lot;h.api.setPending(c);
 assert.equal(await h.api.recoverBuildingFault(),false);assert.equal(h.api.getFault(),'original-location-notice');
 assert.equal(h.api.getPending(),null);assert.equal(h.stats().onChanges,0);
}
{
 let h;h=make({restore:async(s,current,commit)=>{assert(current());h.api.setFault('foreign-before-commit');return current()?commit():false}});
 h.api.setFault(null);const c=h.api.captureBuildingIntent({pin,action:'enter',seq:before.seq,points:[],door:'test-door'});
 assert.equal(await h.api.restoreInitialBuilding({},c,'scene'),false);assert.equal(h.api.getFault(),'foreign-before-commit');
 assert.equal(h.stats().onChanges,0);
}
{
 let h;h=make({restore:async(s,current,commit)=>{assert(current());const result=commit();h.api.setFault('foreign-after-initial-commit');return result}});
 h.api.setFault(null);const c=h.api.captureBuildingIntent({pin,action:'enter',seq:before.seq,points:[],door:'test-door'});
 assert.equal(await h.api.restoreInitialBuilding({},c,'scene'),true);assert.equal(h.api.getFault(),'foreign-after-initial-commit');
 assert.equal(h.stats().onChanges,1);
}
console.log('building recovery static source seams 19/19');
