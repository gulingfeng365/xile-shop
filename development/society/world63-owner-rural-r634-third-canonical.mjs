// Canonical server adapter. Bundle with the exact current released site
// map source; never inject a browser map or an old geometry fixture into
// production. The canonical reader independently checks formal D1 epoch,
// actual works, development and firm frontage before/after the read.
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority,residentialWorldGeometryFenceStatement,residentialWorldGeometryFenceFromRow} from './world63-residential-live-topology.mjs';
import {housingTenureReadStatement,housingTenureSnapshotFromRows,housingTenureShardAuthority} from './world63-housing-tenure-shard.mjs';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {createRuralDistrictShardLoader} from '../../site/city2d-rural-district-shard-loader.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import * as ruralMount from '../../site/city2d-rural-parcel-mount.js?v=rural-parcel-batch-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1';
import {createOwnerRuralR634ThirdRead,ownerRuralR634ThirdAuthority} from './world63-owner-rural-r634-third-read.mjs';
export const canonicalOwnerRuralR634ThirdAuthority=Symbol('internal owner rural rights runtime');
// R634 current canonical map uses the exact published district loader/index.
// The main Worker supplies the existing immutable compressed asset bytes;
// no browser/network source, extra DB, new storage or unverified city data.
let prepared,preparedReader;
const ensurePrepared=readPublishedRuralMapAsset=>{
 if(typeof readPublishedRuralMapAsset!=='function')throw Error('current published rural geometry source missing');
 if(preparedReader&&preparedReader!==readPublishedRuralMapAsset)throw Error('different canonical source instance');
 preparedReader=readPublishedRuralMapAsset;
 return prepared??=(async()=>{
  if(ruralDistrictShards.length!==44||ruralDistrictShards.reduce((n,r)=>n+r.homes,0)!==43106||ruralDistrictShards.reduce((n,r)=>n+r.parcels,0)!==33130)throw Error('wrong exact R634 published rural index');
  const index=new Map(ruralDistrictShards.map(r=>[r.asset,r])),origin='https://xn--fjqs1p.shop';
  const loader=createRuralDistrictShardLoader(ruralDistrictShards,{origin,maxResident:44,fetchImpl:async u=>{
   const d=index.get(u.pathname);if(u.origin!==origin||!d||u.searchParams.get('v')!==d.sha256.slice(0,20))return new Response(null,{status:404});
   const encoded=await readPublishedRuralMapAsset(d.asset);if(typeof encoded!=='string'||encoded.length<16||encoded.length>2000000)return new Response(null,{status:404});
   return new Response(new Blob([Uint8Array.from(atob(encoded),v=>v.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip')));
  }});
  ruralMount.configureRuralParcelShards(loader);let homes=0;for(const d of ruralDistrictShards){const x=await ruralMount.prepareRuralParcelDistrict(d.district);if(x.knownEmpty||x.homes!==d.homes)throw Error('wrong published district geometry');homes+=x.homes}
  if(homes!==43106||loader.metrics().resident.length!==44)throw Error('incomplete current published rural geometry');return true;
 })();
};
// No independent stale rights and map snapshots: both SELECT statements
// execute in one native D1 transaction. A concurrent real geometry change
// fails, while ordinary forward clock ticks simply give a fresh snapshot.
async function readCurrentRightsAndFenceGroup(db,q){
 if(!db?.batch||!q?.geometry||!Number.isSafeInteger(q.geometry.worldVersion)||!Number.isSafeInteger(q.geometry.worldMs)||!Array.isArray(q.groups)||q.groups.length<1||q.groups.length>3||!q.groups.every(g=>Array.isArray(g.homes)&&g.homes.length<=1000))return {ok:false,code:'current-rights-geometry-unverified'};
 try{
  const gs=residentialWorldGeometryFenceStatement(db,residentialWorldGeometryAuthority),requests=q.groups.map(g=>({epochId:q.epochId,epochAt:q.epochAt,homes:g.homes})),statements=[gs],indices=[];
  if(!gs)return {ok:false,code:'current-map-unverified'};
  for(const r of requests){if(!r.homes.length){indices.push(null);continue}const s=housingTenureReadStatement(db,r,housingTenureShardAuthority);if(!s)return {ok:false,code:'formal-current-rights-unverified'};indices.push(statements.length);statements.push(s)}
  const results=await db.batch(statements);if(!Array.isArray(results)||results.length!==statements.length||results.some(x=>!x?.success||!Array.isArray(x.results)))return {ok:false,code:'current-rights-geometry-unverified'};
  if(results[0].results.length!==1)return {ok:false,code:'current-map-unverified'};
  const fence=await residentialWorldGeometryFenceFromRow(results[0].results[0],{epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.geometry.worldVersion,worldMs:q.geometry.worldMs},residentialWorldGeometryAuthority);
  if(!fence)return {ok:false,code:'current-map-unverified'};
  if(fence.geometryDigest!==q.geometry.geometryDigest)return {ok:false,code:'current-map-changed'};
  const rights=[];for(let i=0;i<requests.length;i++){const j=indices[i];if(j===null){rights.push(null);continue}const r=await housingTenureSnapshotFromRows(requests[i],results[j].results,housingTenureShardAuthority);if(!r||r.worldVersion!==fence.worldVersion)return {ok:false,code:'formal-current-rights-unverified'};rights.push(r)}
  return {ok:true,fence,rights};
 }catch{return {ok:false,code:'current-rights-geometry-unverified'}}
}
async function readCurrentRightsAndFence(db,q){
 const f=await readCurrentRightsAndFenceGroup(db,{...q,groups:[{homes:q.homes}]});return f?.ok?{...f,rights:f.rights[0]}:f;
}
export function createCanonicalOwnerRuralR634ThirdRights({authorize,readManifest,readShard,approval,readPublishedRuralMapAsset}={},authority){
 if(authority!==canonicalOwnerRuralR634ThirdAuthority)return null;
 return createOwnerRuralR634ThirdRead({authorize,readManifest,readShard,approval,readGeometry:async(env,q)=>{await ensurePrepared(readPublishedRuralMapAsset);return readResidentialWorldGeometry(env,q,residentialWorldGeometryAuthority)},readCurrentRightsAndFence,readCurrentRightsAndFenceGroup,interiorPlan:ruralInteriorPlan,residentialUnits},ownerRuralR634ThirdAuthority);
}

