// Actual R1260 source-only integration of reviewed independent patches.
// No runtime, signing, owner grant, deploy or production writes. In
// particular #2640/#2641/#2644 moving-tail, #2634 wage authority and the
// unbacked wage/ordinary absent scope variants are NOT in these candidates.
import {createHash} from 'node:crypto';import{gunzipSync,gzipSync}from'node:zlib';
import{prepareR1260SharedOwnerLeafVariants}from'./compose-r1260-shared-owner-leaf-batch.mjs';
import{edit as drivingEdit}from'./compose-r1260-active-driving-transfer-guard.mjs';
import{workerEdit as expiryWorker,leafEdit as expiryLeaf}from'./compose-r1260-expired-pickup-recovery-client.mjs';
import{edits as departureEdits}from'./compose-r1260-departure-automatic-read.mjs';
import{workerEdit as legacyTransferEdit}from'./compose-r1260-native-occupied-transfer-fence.mjs';
import{edits as parkingOrderEdits,composeParkingOwnerView}from'./compose-r1260-parking-owner-projection-order.mjs';
import{edits as retargetEdits,composePickupRetarget}from'./compose-r1260-pickup-owner-retarget.mjs';
import{stageR1260CurrentRecruitmentLabels}from'./stage-r1260-current-recruitment-qualification-labels.mjs';
import{stageR1260OriginalShiftWageLabels}from'./stage-r1260-original-shift-wage-labels.mjs';
import{stageOriginalLicensedCounterKindGuard}from'./stage-r1260-licensed-counter-kind-guard.mjs';
import{stageR1260LicensedCounterSource}from'./stage-r1260-licensed-counter-ui-guard.mjs';
import{composeR1260MetroAlightWaiting,stageR1260MetroAlightWaiting}from'./stage-r1260-metro-alight-waiting-owner.mjs';
import{composeMallCommonModelLeaf}from'./compose-r1260-mall-common-model.mjs';
import{composeMetricLeaves}from'./compose-r1260-map-metric-ruler.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)},enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const worker='worker.js',entry='world63-map296-entry.mjs',service='pop-service-pilot-runtime.mjs',retail='pop-retail-pilot-runtime.mjs';
const names={city:'city2d.js',society:'city2d-society.js',enterprise:'city2d-enterprise.js',game:'city2d-rebuild-game.js',session:'city2d-rebuild-session.js',access:'city2d-rebuild-access.js',floor:'city2d-rebuild-floor.js',threshold:'city2d-sealed-shop-threshold.js',visitors:'city2d-retail-model-visitors.js',interior3d:'city2d-rebuild-interior3d.js',activity:'city2d-rebuild-activity.js',services:'city2d-rebuild-services.js',physics:'city2d-rebuild-physics.js',mapContract:'city2d-map-contract.js',grid:'city2d-grid.js'};
function slot(source,k){const prefix=JSON.stringify('/'+names[k])+':"',at=source.indexOf(prefix);ck(at>=0&&source.lastIndexOf(prefix)===at,'exact packed '+k);const start=at+prefix.length,end=source.indexOf('"',start),encoded=source.slice(start,end);return{start,end,encoded,raw:gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')}}
function unique(s,b,a,label){ck(b&&s.indexOf(b)>=0&&s.indexOf(b)===s.lastIndexOf(b),'exact anchor '+label);return s.replace(b,()=>a)}
function apply(s,edits,label){let out=s;for(const e of edits){const b=e.before??e.old,a=e.after??e.replacement;out=unique(out,b,a,label);}let reverse=out;for(const e of [...edits].reverse())reverse=unique(reverse,e.after??e.replacement,e.before??e.old,label+' inverse');ck(reverse===s,'inverse '+label);return out}
// For shared import-cycle dependencies a content-derived component token
// is recalculated from all unversioned semantic leaves once. This avoids a
// recursive final hash cycle and avoids sequential/stale standalone tags.
function cache(source,child,tag,expectedCount){const prefix=`'./${names[child]}?v=`,edges=[];let pos=-1;while((pos=source.indexOf(prefix,pos+1))!==-1){const stop=source.indexOf("'",pos+prefix.length);ck(stop>pos,'unterminated cache '+child);const b=source.slice(pos,stop+1);ck(/^'\.\/[A-Za-z0-9.-]+\.js\?v=[A-Za-z0-9.-]+(?:&retry=1)?'$/.test(b)&&!b.includes(tag),'exact cache '+child);edges.push(b)}ck(edges.length===expectedCount,'cache edge count '+child);let out=source;for(const b of new Set(edges)){const a=b.includes('&retry=1')?b.replace('&retry=1','-'+tag+'&retry=1'):b.slice(0,-1)+'-'+tag+"'";out=out.split(b).join(a)}return out}
function pack(source,leaves){const rows=[];for(const [k,next]of Object.entries(leaves)){const b=slot(source,k);if(b.raw===next)continue;const a=gzipSync(Buffer.from(next),{level:9,mtime:0}).toString('base64');ck(gunzipSync(Buffer.from(a,'base64')).toString('utf8')===next,'gzip '+k);rows.push({...b,k,after:a,newRawSha:sha(next),oldRawSha:sha(b.raw),newEncodedSha:sha(a),oldEncodedSha:sha(b.encoded)})}rows.sort((a,b)=>b.start-a.start);let result=source;for(const q of rows)result=result.slice(0,q.start)+q.after+result.slice(q.end);let reverse=result;for(const q of [...rows].reverse())reverse=reverse.slice(0,q.start)+q.encoded+reverse.slice(q.start+q.after.length);ck(reverse===source,'full pack inverse');return{result,rows:rows.map(({k,newRawSha,oldRawSha,newEncodedSha,oldEncodedSha})=>({name:names[k],oldRawSha,newRawSha,oldEncodedSha,newEncodedSha}))}}
function insertLicense(original,candidate,name){const q=stageOriginalLicensedCounterKindGuard(name,original),i=q.edit.start,context=original.slice(i-80,i+100),a=context.slice(0,80)+q.edit.replacement+context.slice(80);return unique(candidate,context,a,name+' licensed kind guard')}
const registry=[{id:'displayAndMetro',display:true,commerce:false,vehicle:false,prs:[2592,2610,2542,2552,2616,2635,2642,2636,2639,2645]}, {id:'vehicleRecovery',display:false,commerce:false,vehicle:true,prs:[2590,2594,2603,2611,2615,2623,2630]}, {id:'licensedCounter',display:false,commerce:true,vehicle:false,prs:[2638]}, {id:'combinedSafe',display:true,commerce:true,vehicle:true,prs:[2592,2610,2542,2552,2616,2635,2642,2636,2639,2645,2590,2594,2603,2611,2615,2623,2630,2638]}];
export function prepareR1260V4SafeReviewed({rosterBytes,sources}){
 const v3=prepareR1260SharedOwnerLeafVariants({rosterBytes,sources}),roster=JSON.parse(rosterBytes),w=sources[worker],e=sources[entry];
 const dis=v3.variants.find(v=>v.id==='displayContinuity').changes,veh=v3.variants.find(v=>v.id==='vehicleRecovery').changes;
 const orig=Object.fromEntries(Object.keys(names).map(k=>[k,slot(k==='grid'?w:e,k).raw]));
 composeParkingOwnerView(orig.city);composePickupRetarget(orig.city);
 const labels=stageR1260CurrentRecruitmentLabels(orig.society),shifts=stageR1260OriginalShiftWageLabels(orig.society),counter=stageR1260LicensedCounterSource(orig.enterprise),metro=composeR1260MetroAlightWaiting({session:orig.session,game:orig.game,city:orig.city});stageR1260MetroAlightWaiting(e);
 const mall=composeMallCommonModelLeaf(Object.fromEntries(['threshold','floor','services','physics','visitors','interior3d'].map(k=>[k,orig[k]]))),metric=composeMetricLeaves({access:orig.access,floor:orig.floor,mapContract:orig.mapContract,grid:orig.grid});
 const candidates=[];
 for(const d of registry){const changes={...(d.display?dis:{})};if(d.vehicle){if(d.display){changes[worker]=apply(changes[worker],[drivingEdit,expiryWorker,legacyTransferEdit],'combined original worker vehicle');changes['vehicle-parking-runtime.mjs']=veh['vehicle-parking-runtime.mjs'];changes['world63-reviewed-park-handoff.mjs']=veh['world63-reviewed-park-handoff.mjs'];}else Object.assign(changes,veh)}
  if(d.commerce){changes[worker]=insertLicense(w,changes[worker]??w,worker);changes[service]=stageOriginalLicensedCounterKindGuard(service,sources[service]).candidate;changes[retail]=stageOriginalLicensedCounterKindGuard(retail,sources[retail]).candidate;}
  const base=changes[entry]??e,leafs=Object.fromEntries(Object.keys(names).filter(k=>k!=='grid').map(k=>[k,slot(base,k).raw]));
  if(d.display){leafs.society=apply(leafs.society,[...labels.edits,...shifts.edits],'new original salary display');ck(leafs.session===orig.session&&leafs.threshold===orig.threshold&&leafs.floor===orig.floor&&leafs.access===orig.access,'known independent semantic leaves');leafs.session=metro.session;leafs.threshold=mall.source;leafs.access=metric.access.source;leafs.floor=metric.floor.source;}
  if(d.vehicle){if(d.display)leafs.city=apply(leafs.city,[expiryLeaf,...departureEdits],'same original vehicle UI');leafs.city=apply(leafs.city,[...parkingOrderEdits,...retargetEdits],'same original parking projection and pickup retarget');}
  if(d.commerce)leafs.enterprise=apply(leafs.enterprise,counter.edits,'same original licensed counter UI');
  const semantic=Object.fromEntries(Object.entries(leafs).map(([k,v])=>[k,sha(v)])),tag='r1260-v4-'+sha(enc(semantic)).slice(0,16),edges=[];
  const pin=(parent,child,count=1)=>{leafs[parent]=cache(leafs[parent],child,tag,count);edges.push({parent:names[parent],child:names[child],count,tag})};
  if(d.display){pin('threshold','floor');pin('visitors','threshold');pin('interior3d','threshold');pin('floor','interior3d');pin('activity','floor');pin('session','floor');pin('game','access');pin('game','session');pin('game','visitors');pin('city','game',2);pin('city','society');}
  if(d.commerce)pin('city','enterprise');
  const packaged=pack(base,leafs);changes[entry]=packaged.result;
  const changed=[],rows=roster.map(r=>{if(!Object.hasOwn(changes,r.name))return r;const code=changes[r.name],next={name:r.name,bytes:Buffer.byteLength(code),sha:sha(code)};changed.push({name:r.name,old:r.sha,new:next.sha,oldBytes:r.bytes,newBytes:next.bytes});return next});
  // Both V3 parent modules are proven exact; no special wage admission or
  // missing formal ordinary scope, nor new moving-tail authority, is mounted.
  candidates.push({id:d.id,prs:d.prs,changes,leaves:leafs,evidence:{id:d.id,prs:d.prs,sourceOnly:true,mayDeploy:false,requiresActualOfficialQA:true,requiresOriginalVehicleOwner:d.vehicle,requiresOriginalLicensedCounterScope:d.commerce,requiresLedgerSpecialApproval:false,ordinaryScopeMounted:false,movingTailMounted:false,changed,unchangedRosterEntries:72-changed.length,candidateRosterDigest:sha(enc(rows)),semanticCacheComponent:tag,edges,packedLeafChanges:packaged.rows,completePackedInverse:true}});
 }
 return {candidates,evidence:{format:'r1260-reviewed-safe-v4',sourceOnly:true,mayDeploy:false,authorizesWrite:false,originalModuleRoster:sha(rosterBytes),originalModuleCount:72,variants:candidates.map(q=>q.evidence)}};
}
