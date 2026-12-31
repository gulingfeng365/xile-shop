import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkpointRailArrival,confirmedPendingRailArrival,clearPendingRailArrival} from '../../site/city2d-rail-resume.js';
import {patchRailVisualCity,railVisualPatchPlan} from '../world63-rail-placed-visual-packed.mjs';
const old=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8'),candidate=patchRailVisualCity(old),patches=railVisualPatchPlan();
const helper=patches.find(p=>p.id==='validate-newer-visual'),helperText=helper.next.slice(0,-helper.old.length);
const rail={checkpointRailArrival,confirmedPendingRailArrival,clearPendingRailArrival};
const wrappers=new Function('checkpointRailArrival','confirmedPendingRailArrival','Date',helperText+'\nreturn {railVisualCheckpoint,railVisualArrival,markRailVisualPlacement};')(checkpointRailArrival,confirmedPendingRailArrival,{now:()=>1000});
const resume=source=>source.slice(source.indexOf('function resumeStreetView('),source.indexOf('// Capture the latest physics position'));
const runner=new Function('env','with(env){'+helperText+resume(candidate)+'\nreturn resumeStreetView()}');
const oldRunner=new Function('env','with(env){'+resume(old)+'\nreturn resumeStreetView()}');
const hook=source=>source.match(/railArrivalSaved:\(\)=>\{[\s\S]*?\n \},/)[0].replace(/,$/,'');
const runHook=new Function('env','with(env){return ({'+hook(candidate)+'}).railArrivalSaved()}'),oldHook=new Function('env','with(env){return ({'+hook(old)+'}).railArrivalSaved()}');
const pinScope='a'.repeat(64),line={mode:'高铁',name:'SYN-G102',path:['站甲','站乙'],seconds:503,km:42.3};
const trip={id:'fixture-only',line:line.name,from:'站甲',to:'站乙',generation:2,cid:'fixture-only-cid',worldScope:pinScope,motionProtocol:'world63-dual-phase-v1',timing:'distance-v2',departMotion:1000,arriveMotion:504000,departedAt:100};
const flight={cid:trip.cid,generation:2,railJourney:trip,railHistory:[]},receipt={id:trip.id,line:trip.line,from:trip.from,to:trip.to,cid:trip.cid,worldScope:pinScope,generation:2,departedAt:100,arrivedAt:600,confirmedMotion:504000},arrived={cid:trip.cid,generation:2,railHistory:[receipt]};
const eq=(v,e,msg)=>assert.deepEqual(v,e,msg);
const newer={version:2,mode:'national-63',scene:'street',x:500,y:600,at:2000},older={...newer,at:900};
function fixture({failMark=false,persistVisual=false}={}){
 const rows=new Map(),box={failMark:false},store=()=>({getItem:k=>rows.get(k)??null,setItem:(k,v)=>{if(box.failMark)throw Error('session write fixture');rows.set(k,v)},removeItem:k=>rows.delete(k)});
 eq(wrappers.railVisualCheckpoint(store,pinScope,trip,flight,line),true,'marker');box.failMark=failMark;
 const hookEnv={society:{visualReturnScope:()=>pinScope,tradeSnapshot:()=>({me:arrived})},world63OwnerPlay:true,visualReturn:{},visualScope:pinScope,confirmedPendingRailArrival,sessionStorage:store(),transportLines:[line],metro:{name:'站乙'},railArrivalPoseAt:()=>({scene:'indoor',locationId:'metro-222'}),markRailVisualPlacement:wrappers.markRailVisualPlacement,savedRailArrivalPose:()=>persistVisual,here:()=> 'metro-222',clearPendingRailArrival};
 return {rows,store,box,hookEnv,get marker(){return rows.size?JSON.parse([...rows.values()][0]):null}}
}
function run(fix,pose,over={}){
 let saved=pose,applied=[];const packet={readOnly:true,preview:false,visualReturnScope:pinScope,me:arrived,...over.packet};
 const env={ruralResumeWaiting:false,visualReturn:{observe:()=>saved,pose:()=>saved,locked:()=>false},world:{at:()=>({key:222,terminal:{name:'站乙'},stops:{'metro-222':[1234,5678]}})},society:{visualReturnScope:()=>pinScope,tradeSnapshot:()=>packet,live:()=>over.live!==false,sessionRejected:()=>over.rejected===true},world63OwnerPlay:true,visualScope:pinScope,lastSafeStreet:null,ruralViewKey:'',ruralRestoreCandidate:null,ruralTerrain:null,mapEntryPainted:false,readBoardedRide:()=>over.boarded??null,sessionStorage:fix.store(),stableStreetView:()=>over.stable!==false,...rail,Date:{now:()=>1000},transportLines:[line],routeStop:name=>name==='站乙'?{i:1,j:2}:null,width:840,originY:j=>j*720,ruralRegionReady:()=>true,coordStreet:(x,y)=>Number.isFinite(x)&&Number.isFinite(y),walkable:(x,y)=>!(over.block&&x===pose.x&&y===pose.y),applySavedPose:p=>{if(over.badIndoor&&p.locationId===pose.locationId)return false;applied.push(p);saved=p;return true},railArrivalPoseAt:id=>saved?.locationId===id?saved:null,savedRailArrivalPose:id=>over.persist!==false&&saved?.locationId===id,originPose:()=>({scene:'street',x:10,y:20}),coreX:0,coreY:0,preferLocalPose:(local)=>local,localStorage:{getItem:()=>null,setItem:()=>{}}};
 const result=(over.old?oldRunner:runner)(env);return {result,applied,remaining:fix.rows.size,marker:fix.marker}
}
test('actual original R797 logic reproduces overwritten newer local pose after confirmed arrival visual write fails',()=>{
 const z=fixture();oldHook(z.hookEnv);eq(z.marker.placedAt,undefined,'old code had no persisted placement');
 const r=run(z,newer,{old:true});eq(r.applied[0].locationId,'metro-222');eq(r.remaining,0)
});
test('city-only residual fix preserves real receipt/role semantics, all 18 isolated cases',()=>{
 let z=fixture();eq(confirmedPendingRailArrival(z.store,pinScope,flight,[line]),null);eq(z.rows.size,1);runHook(z.hookEnv);eq(z.marker.placedAt,1000);eq(z.rows.size,1);let r=run(z,newer);eq(r.applied,[newer]);eq(r.remaining,0);
 z=fixture();r=run(z,newer);eq(r.applied[0].locationId,'metro-222');
 z=fixture();runHook(z.hookEnv);r=run(z,older);eq(r.applied[0].locationId,'metro-222');
 z=fixture();runHook(z.hookEnv);r=run(z,newer,{block:true});eq(r.applied[0].locationId,'metro-222');
 for(const v of [{packet:{readOnly:false}},{packet:{preview:true}},{packet:{visualReturnScope:'b'.repeat(64)}},{rejected:true},{live:false}]){z=fixture();runHook(z.hookEnv);r=run(z,newer,v);eq(r.applied[0].locationId,'metro-222')}
 z=fixture();runHook(z.hookEnv);const indoor={...newer,scene:'indoor',locationId:'building-new',floor:2};r=run(z,indoor);eq(r.applied,[indoor]);
 z=fixture();runHook(z.hookEnv);r=run(z,{...newer,scene:'indoor',locationId:'metro-ride-123',floor:1});eq(r.applied[0].locationId,'metro-222');
 z=fixture();runHook(z.hookEnv);r=run(z,indoor,{badIndoor:true});eq(r.applied[0].locationId,'metro-222');
 z=fixture({failMark:true});runHook(z.hookEnv);eq(z.marker.placedAt,undefined);r=run(z,newer,{persist:false});eq(r.applied[0].locationId,'metro-222');eq(z.marker.placedAt,undefined);
 z=fixture({persistVisual:true});runHook(z.hookEnv);eq(z.rows.size,0);
 z=fixture();runHook({...z.hookEnv,railArrivalPoseAt:()=>null});eq(z.marker.placedAt,undefined);
 z=fixture();runHook(z.hookEnv);eq(wrappers.railVisualCheckpoint(z.store,pinScope,trip,flight,line),true);eq(z.marker.placedAt,1000);const other={...trip,id:'other-fixture'};eq(wrappers.railVisualCheckpoint(z.store,pinScope,other,{...flight,railJourney:other},line),true);eq(z.marker.placedAt,undefined);
 z=fixture();r=run(z,newer,{packet:{me:flight}});eq(r.applied,[newer]);eq(r.remaining,1);
 z=fixture();runHook(z.hookEnv);r=run(z,newer,{boarded:{id:'fixture'}});eq(r.applied.length,0);eq(r.remaining,1);
});
