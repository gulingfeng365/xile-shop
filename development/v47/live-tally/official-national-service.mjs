import {createOfficialAuthority} from './official-launch-manifest-authority.mjs';
import {createOfficialNationalRevokeHttp} from './official-national-revoke-http.mjs';
import {createOfficialNationalBallotHttp} from './official-national-ballot-http.mjs';
import {newOfficialC38Routes} from './official-c38-route-composer.mjs';
import {createOfficialAnnouncementDirectory,attachOfficialAnnouncements} from './official-announcement-directory.mjs';

const ORIGIN='https://xn--fjqs1p.shop';
const slash='/api/governance/referendums/';
const freeze=Object.freeze;
const unavailable=()=>Response.json({error:'verified-election-unavailable'},{status:503,headers:{'cache-control':'private,no-store'}});
export function createOfficialNationalService({
 env,currentUser,sha256,legacyEndpoint,readVerifiedRelease,verifySignerCustody,verifyPublishedTitle,readAdvertisedContestIds,
 readClock,progress,publisherForContest,stationStore
}={}){
 // This service has no default signed authorities and is not its own release switch.
 if(!env?.XILE_ELECTION_DB||typeof legacyEndpoint!=='function')throw Error('national-service:missing-established-legacy');
 const authority=createOfficialAuthority({currentUser,sha256,env,readVerifiedRelease,verifySignerCustody,ownerApprovalMode:'single-owner-v1'});
 const ownerPath=/^\/api\/admin\/governance\/referendums\/c38-ref-[A-Za-z0-9_-]{1,54}\/(?:review|approve)$/;
 const draftPath='/api/admin/governance/referendums/drafts';
 const denied=()=>Response.json({error:'not-authorized'},{status:403,headers:{'cache-control':'private,no-store'}});
 const reserved=/^\/api\/(?:admin\/)?governance\/referendums\/c38-ref-[A-Za-z0-9_-]{1,54}\/(?:ballot|publish|revoke|result|progress)$/;
 const wired=typeof readClock==='function'&&typeof currentUser==='function'&&typeof sha256==='function'
  &&typeof publisherForContest==='function'&&typeof readAdvertisedContestIds==='function'&&typeof verifyPublishedTitle==='function'
  &&typeof progress?.read==='function'&&!!stationStore;
 if(!wired)return async function(request,...args){
  const p=new URL(request.url).pathname;return (reserved.test(p)||ownerPath.test(p)||p===draftPath)?unavailable():legacyEndpoint(request,...args);
 };
 const db=env.XILE_ELECTION_DB;
 const ballot=createOfficialNationalBallotHttp({origin:ORIGIN,db,readClock,readSession:r=>currentUser(r,env),sha256,
  readReleaseState:authority.readReleaseState});
 const revoke=createOfficialNationalRevokeHttp({origin:ORIGIN,db,authenticateOwner:authority.authenticateOwner,readReleaseState:authority.readReleaseState});
 const tally=newOfficialC38Routes({origin:ORIGIN,progress,stationStore,authenticateOwner:authority.authenticateOwner,
  readReleaseState:authority.readReleaseState,publisher:{async publish(capability,id){
   const publisher=await publisherForContest({id,authorize:authority.authorizeFor(id),ownerUid:env.XILE_OWNER_UID});
   if(typeof publisher?.publish!=='function')return {published:false,blockers:['official-publisher-unavailable']};
   return publisher.publish(id,capability);
  }}});
 async function approvedProgress(id){
  const release=await authority.readReleaseState(id);
  if(release.confirmed!==true)return null;
  return progress.read(id);
 }
 const list=createOfficialAnnouncementDirectory({db,readProgress:approvedProgress,verifyPublishedTitle,
  isReleaseEnabled:async()=>{
   const ids=await readAdvertisedContestIds();
   if(!Array.isArray(ids)||ids.length>3)return false;
   return (await Promise.all(ids.map(authority.readReleaseState))).some(x=>x.confirmed===true);
  }});
 const listing=attachOfficialAnnouncements({legacyEndpoint,list});
 return freeze(async function(request,...args){
  try{
   const u=new URL(request.url);
   const authoring=u.pathname===draftPath;
   if(authoring||ownerPath.test(u.pathname)){
    if(u.origin!==ORIGIN||u.search||request.method!=='POST'
     ||request.headers.get('origin')!==ORIGIN||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site')))return denied();
    if(authoring ? !request.body||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')??'')
      : request.body!==null)return denied();
    // Private services recheck the actual owner session and bound decision.
    const service=authoring?env.XILE_OWNER_DRAFTS:env.XILE_OWNER_APPROVAL;
    if(typeof service?.fetch!=='function')return unavailable();
    return await service.fetch(request);
   }
   if(reserved.test(u.pathname)) {
    const handled=u.pathname.startsWith(slash)&&u.pathname.endsWith('/ballot')?await ballot(request):
      u.pathname.endsWith('/revoke')?await revoke(request):await tally(request);
    return handled??unavailable();
   }
   if(u.pathname==='/api/elections')return await listing(request,...args);
   return await legacyEndpoint(request,...args);
  }catch{return unavailable();}
 });
}
