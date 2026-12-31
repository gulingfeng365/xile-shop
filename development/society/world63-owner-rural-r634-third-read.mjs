// Source-only proposed third physical scope; no main route registration or mode activation.
import {openRuralTenureShardManifest,openRuralTenureShard,readPublishedRuralTenureGroup,ruralTenureCatalogueAuthority as A} from './world63-rural-tenure-catalogue.mjs';
export const ownerRuralR634ThirdAuthority=Symbol('internal owner R634 new rural physical scope');
export const R634_THIRD_MODE='owner-approved-rural-rights-r634-new-v1';
export const r634ThirdRightsPath='/api/world/world63/owner-rural-housing/rights';
const ORIGIN='https://xn--fjqs1p.shop',SCOPE='r634-new-physical-4021-v1',RAW='aa5814643c363fedc02a6c1ee3837268907d1e5c272cf27447ce93d6ac783d45',MAIN='347ae679d96d9abc879ca4bf86029b59bb151e4357fd637ab759e188d75244f1',PRIOR='488298312d6b3aca6263e744ec3b98cd61206d5e70802c8b22d765d2c5292223',PIN='a231796169929eef9725f30e04ea3e1716cd33fb1e025f7011b23537955ffb04',H=/^[a-f0-9]{64}$/,N=n=>Number.isSafeInteger(n)&&n>=0;
const HEAD="SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie, X-Xile-Rural-Group'}});
const fail=(code,status)=>reply({ok:false,code,authorizesWrite:false},status);
const groupId=req=>{const x=req.headers.get('X-Xile-Rural-Group');return typeof x==='string'&&/^[01]$/.test(x)&&!req.headers.has('X-Xile-Rural-Shard')?Number(x):null};
export function createOwnerRuralR634ThirdRead(deps,authority){
 if(authority!==ownerRuralR634ThirdAuthority||!deps||!['authorize','readManifest','readShard','readGeometry','interiorPlan','residentialUnits','readCurrentRightsAndFenceGroup'].every(k=>typeof deps[k]==='function'))return null;
 const p=deps.approval;if(!p||p.verifiedPublishedMap!==true||p.approvedManifestSha!==PIN||p.sourceRawSha!==RAW||p.sourceMainSha!==MAIN||p.priorSourceRawSha!==PRIOR||p.priorVerifiedHomesExcluded!==39561||p.authorizesWrite!==false)return null;const approval=Object.freeze({...p});let pending;
 const manifest=async()=>{if(!pending)pending=(async()=>openRuralTenureShardManifest(await deps.readManifest(),approval,A))().catch(()=>null);const m=await pending;if(!m)pending=undefined;return m};
 return async(request,env)=>{
  const url=new URL(request.url);if(url.origin!==ORIGIN||url.pathname!==r634ThirdRightsPath||url.search||url.hash)return fail('not-found',404);
  if(request.method!=='GET')return fail('read-only',405);
  if(env?.WORLD63_RURAL_RIGHTS_MODE!==R634_THIRD_MODE)return fail('disabled',404);
  let uid;try{uid=await deps.authorize(request,env)}catch{return fail('authentication-unavailable',503)}
  if(typeof uid!=='string'||!uid)return fail('authentication-required',401);
  if(typeof env.XILE_OWNER_UID!=='string'||uid!==env.XILE_OWNER_UID)return fail('owner-required',403);
  const id=groupId(request);if(id===null)return fail('group-not-approved',403);
  if(!env.XILE_DB?.prepare)return fail('formal-db-unavailable',503);
  try{
   const m=await manifest();if(!m||m.scope!==SCOPE||m.shards.length!==5||m.totalHomes!==4021||m.totalPhysicalBeds!==12877||m.totalPhysicalRooms!==12950||m.priorVerifiedHomesExcluded!==39561||m.priorSourceRawSha!==PRIOR||m.authorizesWrite!==false||m.shards.map(s=>s.homes).join(',')!=='1000,1000,1000,1000,21')return fail('published-group-scope-unverified',409);
   const ids=id===0?[0,1,2]:[3,4],opened=[];for(const i of ids){const s=await openRuralTenureShard(await deps.readShard(m.shards[i]),m,i,A);if(!s)return fail('published-shard-unverified',409);opened.push(s)}
   const w=await env.XILE_DB.prepare(HEAD).first();if(!w||!N(w.worldVersion)||!N(w.worldMs)||!N(w.epochAt)||typeof w.epochId!=='string')return fail('formal-world-unverified',409);
   const geometry=await deps.readGeometry(env,{...w,clockTransparent:true});if(!geometry||!H.test(geometry.geometryDigest)||geometry.epochId!==w.epochId||geometry.epochAt!==w.epochAt||geometry.worldVersion<w.worldVersion)return fail('current-national-geometry-unverified',409);
   const out=await readPublishedRuralTenureGroup(env.XILE_DB,{shards:opened,geometry,interiorPlan:deps.interiorPlan,residentialUnits:deps.residentialUnits,readCurrentRightsAndFenceGroup:q=>deps.readCurrentRightsAndFenceGroup(env.XILE_DB,q),epochId:w.epochId,epochAt:w.epochAt},A);if(!out?.ok)return fail(out?.code??'current-group-rights-unverified',409);
   const tenure=Object.create(null),groupShards=[];let published=0,verified=0,unverified=0,verifiedBeds=0,publicCandidates=0;
   for(const g of out.groups){const items=g.rightsSnapshot?.items??[];if(items.length!==g.geometryVerified||g.physicalPublished!==g.geometryVerified+g.geometryUnverified)return fail('rights-count-inconsistent',409);published+=g.physicalPublished;verified+=g.geometryVerified;unverified+=g.geometryUnverified;groupShards.push({shardId:g.shardId,publishedPhysicalHomes:g.physicalPublished,geometryVerified:g.geometryVerified,geometryUnverified:g.geometryUnverified,rightsComplete:g.geometryUnverified===0});for(const t of items){const a=tenure[t.tenure]??={homes:0,verifiedBeds:0};a.homes++;a.verifiedBeds+=t.verifiedBeds;verifiedBeds+=t.verifiedBeds;if(t.publicInitialEligibilityNeedsSpecificLegalApproval===true)publicCandidates++}}
   if(published!==(id===0?3000:1021))return fail('rights-count-inconsistent',409);
   return reply({ok:true,scope:'one-read-only-fixed-r634-new-physical-group',groupId:id,groupShards,manifestSha:m.manifestSha,sourceMainSha:m.sourceMainSha,priorVerifiedHomesExcluded:39561,shards:m.shards.length,publishedPhysicalHomes:published,geometryVerified:verified,geometryUnverified:unverified,verifiedBeds,rightsSnapshotVersion:out.rightsSnapshotVersion,rightsCompleteForGroup:unverified===0,tenure,publicCandidatesNeedingSpecificLegalApproval:publicCandidates,actualPrivateRentalListing:null,actualRentQuote:null,actualNewLease:0,actualNewTitle:0,actualNewAssignment:0,authorizesWrite:false});
  }catch{return fail('formal-inspection-unavailable',503)}
 };
}
