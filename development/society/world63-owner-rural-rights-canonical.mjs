// Canonical server adapter. Bundle with the exact current released site
// map source; never inject a browser map or an old geometry fixture into
// production. The canonical reader independently checks formal D1 epoch,
// actual works, development and firm frontage before/after the read.
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority,residentialWorldGeometryFenceStatement,residentialWorldGeometryFenceFromRow} from './world63-residential-live-topology.mjs';
import {housingTenureReadStatement,housingTenureSnapshotFromRows,housingTenureShardAuthority} from './world63-housing-tenure-shard.mjs';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {ruralParcelSettlements} from '../../site/city2d-rural-parcel-manifest.js';
import * as ruralMount from '../../site/city2d-rural-parcel-mount.js?v=rural-parcel-batch-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1';
import {prepareNativeRuralMap} from '../releases/rural-district-shards/native-map-source-compatibility.mjs';
import {createOwnerRuralRightsRead,ownerRuralRightsAuthority} from './world63-owner-rural-rights-read.mjs';
export const canonicalOwnerRuralRightsAuthority=Symbol('internal owner rural rights runtime');
// R621 compatibility uses the exact same mount-module instance as its
// canonical map. It loads the original published geometry, not invented
// roads or homes. All connected districts are loaded because a feeder can
// reach neighbouring tiles. Lazy first authorized request, never at startup.
let prepared;
const ensurePrepared=()=>prepared??=(async()=>{const p=await prepareNativeRuralMap({rows:ruralParcelSettlements,mountModule:ruralMount,all:true});if(p.prepared.length!==31||p.actualHomes()!==16822)throw Error('wrong exact R621 published rural geometry');return p;})();
// No independent stale rights and map snapshots: both SELECT statements
// execute in one native D1 transaction. A concurrent real geometry change
// fails, while ordinary forward clock ticks simply give a fresh snapshot.
async function readCurrentRightsAndFence(db,q){
 if(!db?.batch||!q?.geometry||!Number.isSafeInteger(q.geometry.worldVersion)||!Number.isSafeInteger(q.geometry.worldMs))return {ok:false,code:'current-rights-geometry-unverified'};
 try{
  const gs=residentialWorldGeometryFenceStatement(db,residentialWorldGeometryAuthority),rs=q.homes.length?housingTenureReadStatement(db,q,housingTenureShardAuthority):null;
  if(!gs||q.homes.length&&!rs)return {ok:false,code:'formal-current-rights-unverified'};
  const results=await db.batch(rs?[gs,rs]:[gs]);if(!Array.isArray(results)||results.length!==(rs?2:1)||results.some(x=>!x?.success||!Array.isArray(x.results)))return {ok:false,code:'current-rights-geometry-unverified'};
  if(results[0].results.length!==1)return {ok:false,code:'current-map-unverified'};
  const fence=await residentialWorldGeometryFenceFromRow(results[0].results[0],{epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.geometry.worldVersion,worldMs:q.geometry.worldMs},residentialWorldGeometryAuthority);
  if(!fence)return {ok:false,code:'current-map-unverified'};
  if(fence.geometryDigest!==q.geometry.geometryDigest)return {ok:false,code:'current-map-changed'};
  const rights=rs?await housingTenureSnapshotFromRows(q,results[1].results,housingTenureShardAuthority):null;
  if(rs&&(!rights||rights.worldVersion!==fence.worldVersion))return {ok:false,code:'formal-current-rights-unverified'};
  return {ok:true,fence,rights};
 }catch{return {ok:false,code:'current-rights-geometry-unverified'}}
}
export function createCanonicalOwnerRuralRights({authorize,readManifest,readShard,approval}={},authority){
 if(authority!==canonicalOwnerRuralRightsAuthority)return null;
 return createOwnerRuralRightsRead({authorize,readManifest,readShard,approval,readGeometry:async(env,q)=>{await ensurePrepared();return readResidentialWorldGeometry(env,q,residentialWorldGeometryAuthority)},readCurrentRightsAndFence,interiorPlan:ruralInteriorPlan,residentialUnits},ownerRuralRightsAuthority);
}
