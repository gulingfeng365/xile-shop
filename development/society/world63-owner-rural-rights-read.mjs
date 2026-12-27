// Owner-only, read-only inspection of published rural physical housing.
// The caller supplies the existing session resolver, canonical geometry
// owner and exact deployment-pinned catalogue. No client-supplied identity,
// map, manifest, lease, price, funds, or authorization is accepted.
import {openRuralTenureShardManifest,openRuralTenureShard,readPublishedRuralTenureShard,readPublishedRuralTenureGroup,ruralTenureCatalogueAuthority as A} from './world63-rural-tenure-catalogue.mjs';
export const ownerRuralRightsAuthority=Symbol('internal owner rural rights inspection');
export const ruralRightsPath='/api/world/world63/owner-rural-housing/rights';
const ORIGIN='https://xn--fjqs1p.shop',MODE='owner-approved-rural-rights-read-v1',MULTI='owner-approved-rural-rights-multi-v1',EXTENSION='owner-approved-rural-rights-extension-v1',H=/^[a-f0-9]{64}$/,N=n=>Number.isSafeInteger(n)&&n>=0;
const HEAD="SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie, X-Xile-Rural-Shard, X-Xile-Rural-Group'}});
const fail=(code,status)=>reply({ok:false,code,authorizesWrite:false},status);
export function createOwnerRuralRightsRead(deps,authority){
 if(authority!==ownerRuralRightsAuthority||!deps||!['authorize','readManifest','readShard','readGeometry','interiorPlan','residentialUnits'].every(k=>typeof deps[k]==='function')||!deps.approval||deps.approval.verifiedPublishedMap!==true||!H.test(deps.approval.approvedManifestSha)||!H.test(deps.approval.sourceRawSha)||!H.test(deps.approval.sourceMainSha))return null;
 // The deployment pins this provenance, it does not come from the request.
 const extension=deps.cataloguePolicy==='r631-new-physical-22263-v1';if(deps.cataloguePolicy!==undefined&&!extension)return null;const scope=extension?{shards:23,homes:22263,groups:8,mode:EXTENSION}:{shards:18,homes:17298,groups:6,mode:MULTI};const approval=Object.freeze({...deps.approval});let manifestPromise;
 const manifest=async()=>{if(!manifestPromise)manifestPromise=(async()=>openRuralTenureShardManifest(await deps.readManifest(),approval,A))().catch(()=>null);const m=await manifestPromise;if(!m)manifestPromise=undefined;return m};
 return async(request,env)=>{
  const url=new URL(request.url);if(url.origin!==ORIGIN||url.pathname!==ruralRightsPath||url.search||url.hash)return fail('not-found',404);
  if(request.method!=='GET')return fail('read-only',405);
  const mode=env?.WORLD63_RURAL_RIGHTS_MODE,multi=mode===scope.mode;if(extension?!multi:mode!==MODE&&!multi)return fail('disabled',404);
  let uid;try{uid=await deps.authorize(request,env)}catch{return fail('authentication-unavailable',503)}
  if(typeof uid!=='string'||!uid)return fail('authentication-required',401);
  if(typeof env.XILE_OWNER_UID!=='string'||uid!==env.XILE_OWNER_UID)return fail('owner-required',403);
  const x=request.headers.get(multi?'X-Xile-Rural-Group':'X-Xile-Rural-Shard');if(typeof x!=='string'||(multi?!/^[0-7]$/.test(x)||Number(x)>=scope.groups||request.headers.has('X-Xile-Rural-Shard'):!/^(0|[1-9][0-9]{0,3})$/.test(x)||request.headers.has('X-Xile-Rural-Group')))return fail(multi?'invalid-group':'invalid-shard',400);
  const id=Number(x);if(!env.XILE_DB?.prepare)return fail('formal-db-unavailable',503);
  try{
   const m=await manifest();if(!m)return fail('published-manifest-unverified',503);
   if(multi&&(m.shards.length!==scope.shards||m.totalHomes!==scope.homes||typeof deps.readCurrentRightsAndFenceGroup!=='function'||extension&&(m.scope!=='r631-new-physical-22263-v1'||m.priorVerifiedHomesExcluded!==17298||m.priorSourceRawSha!=='fc60a9f0363b27e1c36eea50e2a053dbff379daf7f9c7f0edea640546ebeffbb')))return fail('published-group-scope-unverified',409);
   const ids=multi?Array.from({length:Math.min(3,scope.shards-id*3)},(_,i)=>id*3+i):[id],opened=[];for(const i of ids){if(!m.shards[i])return fail(multi?'invalid-group':'invalid-shard',400);const s=await openRuralTenureShard(await deps.readShard(m.shards[i]),m,i,A);if(!s)return fail('published-shard-unverified',409);opened.push(s)}
   const w=await env.XILE_DB.prepare(HEAD).first();if(!w||!N(w.worldVersion)||!N(w.worldMs)||!N(w.epochAt)||typeof w.epochId!=='string')return fail('formal-world-unverified',409);
   const geometry=await deps.readGeometry(env,{...w,clockTransparent:true});if(!geometry||!H.test(geometry.geometryDigest)||geometry.epochId!==w.epochId||geometry.epochAt!==w.epochAt||geometry.worldVersion<w.worldVersion)return fail('current-national-geometry-unverified',409);
   if(multi){
    const out=await readPublishedRuralTenureGroup(env.XILE_DB,{shards:opened,geometry,interiorPlan:deps.interiorPlan,residentialUnits:deps.residentialUnits,readCurrentRightsAndFenceGroup:q=>deps.readCurrentRightsAndFenceGroup(env.XILE_DB,q),epochId:w.epochId,epochAt:w.epochAt},A);if(!out?.ok)return fail(out?.code??'current-group-rights-unverified',409);
    const tenure=Object.create(null),groupShards=[];let published=0,verified=0,unverified=0,verifiedBeds=0,publicCandidates=0;
    for(const g of out.groups){
     const items=g.rightsSnapshot?.items??[];if(items.length!==g.geometryVerified||g.physicalPublished!==g.geometryVerified+g.geometryUnverified)return fail('rights-count-inconsistent',409);
     published+=g.physicalPublished;verified+=g.geometryVerified;unverified+=g.geometryUnverified;groupShards.push({shardId:g.shardId,publishedPhysicalHomes:g.physicalPublished,geometryVerified:g.geometryVerified,geometryUnverified:g.geometryUnverified,rightsComplete:g.geometryUnverified===0});
     for(const t of items){const a=tenure[t.tenure]??={homes:0,verifiedBeds:0};a.homes++;a.verifiedBeds+=t.verifiedBeds;verifiedBeds+=t.verifiedBeds;if(t.publicInitialEligibilityNeedsSpecificLegalApproval===true)publicCandidates++}
    }
    return reply({ok:true,scope:extension?'one-read-only-fixed-r631-new-physical-group':'one-read-only-fixed-published-physical-group',groupId:id,groupShards,manifestSha:m.manifestSha,sourceMainSha:m.sourceMainSha,shards:m.shards.length,publishedPhysicalHomes:published,geometryVerified:verified,geometryUnverified:unverified,verifiedBeds,rightsSnapshotVersion:out.rightsSnapshotVersion,rightsCompleteForGroup:unverified===0,tenure,publicCandidatesNeedingSpecificLegalApproval:publicCandidates,actualPrivateRentalListing:null,actualRentQuote:null,actualNewLease:0,actualNewTitle:0,actualNewAssignment:0,authorizesWrite:false});
   }
   const out=await readPublishedRuralTenureShard(env.XILE_DB,{shard:opened[0],geometry,interiorPlan:deps.interiorPlan,residentialUnits:deps.residentialUnits,verifyCurrentMap:()=>deps.readGeometry(env,{epochId:w.epochId,epochAt:w.epochAt,worldVersion:geometry.worldVersion,clockTransparent:true}),readCurrentRightsAndFence:typeof deps.readCurrentRightsAndFence==='function'?q=>deps.readCurrentRightsAndFence(env.XILE_DB,q):undefined,epochId:w.epochId,epochAt:w.epochAt},A);
   if(!out?.ok)return fail(out?.code??'current-rights-unverified',409);
   // Return counts only. Neither the owner session ID, occupant identities,
   // individual house addresses, title records nor rights rows leave the server.
   const items=out.rightsSnapshot?.items??[],tenure=Object.create(null);let verifiedBeds=0,publicCandidates=0;
   for(const t of items){const k=t.tenure;const a=tenure[k]??={homes:0,verifiedBeds:0};a.homes++;a.verifiedBeds+=t.verifiedBeds;verifiedBeds+=t.verifiedBeds;if(t.publicInitialEligibilityNeedsSpecificLegalApproval===true)publicCandidates++}
   const ready=items.length===out.geometryVerified,complete=ready&&out.geometryUnverified===0;
   if(!ready)return fail('rights-count-inconsistent',409);
   return reply({ok:true,scope:'one-read-only-published-physical-shard',shardId:id,manifestSha:m.manifestSha,sourceMainSha:m.sourceMainSha,shards:m.shards.length,publishedPhysicalHomes:out.physicalPublished,geometryVerified:out.geometryVerified,geometryUnverified:out.geometryUnverified,verifiedBeds,rightsSnapshotVersion:out.rightsSnapshot?.worldVersion??null,rightsCompleteForShard:complete,tenure,publicCandidatesNeedingSpecificLegalApproval:publicCandidates,actualPrivateRentalListing:null,actualRentQuote:null,actualNewLease:0,actualNewTitle:0,actualNewAssignment:0,authorizesWrite:false});
  }catch{return fail('formal-inspection-unavailable',503)}
 };
}
