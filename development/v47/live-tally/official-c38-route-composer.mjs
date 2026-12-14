// Integration module for sealed official NPC contests only. Existing civic
// routes are left intact, and no production host or authorization is hardcoded.
import {buildOfficialReferendumHttp} from './official-referendum-http.mjs';
import {buildReferendumProgressHttp} from './referendum-live-progress.mjs';
import {createOfficialStationStore} from './official-station-read-store.mjs';
const NAME=/^c38-ref-[A-Za-z0-9_-]{1,54}$/;
const EXACT=/^\/api\/(?:admin\/)?governance\/referendums\/([^/]+)\/(?:progress|result|publish)$/;
const unavailable=()=>Response.json({error:'verified-official-route-unavailable'},{status:503,headers:{'cache-control':'private,no-store'}});
export function newOfficialC38Routes({origin,progress,publisher,authenticateOwner,readReleaseState,stationProgress:stationOverride,stationStore}={}){
 if(stationOverride!==undefined&&stationStore!==undefined)throw Error('duplicate-station-provider');
 const stationProgress=stationStore===undefined?stationOverride:createOfficialStationStore(stationStore);
 if(typeof progress?.read!=='function'||typeof publisher?.publish!=='function'||typeof authenticateOwner!=='function'
  ||typeof readReleaseState!=='function'||(stationProgress!==undefined&&typeof stationProgress!=='function'))throw Error('official-c38-route-config');
 async function loadOfficialStatus(id){
  const x=await progress.read(id);
  if(x===null)return null;
  if(x?.available!==true||x.source!=='official'||x.id!==id)throw Error('official-tally-not-ready');
  const phase=x.phase==='counted-awaiting-certification'?'counting':x.phase;
  let stations=null;
  if(stationProgress&&phase!=='cancelled')try{stations=await stationProgress({id,phase:x.phase,closedAt:x.closedAt,asOfGameMs:x.asOfGameMs,
    playerRegistered:x.player?.registered,politicalNpcRegistered:x.politicalNpc?.registered});}catch{}
  const data={id,source:'official',phase,opensAt:x.opensAt,closesAt:x.closesAt,stations};
  if(phase==='certified')Object.assign(data,{certified:x.certificationVerified===true,player:x.player,
   politicalNpc:x.politicalNpc,combined:x.combined,outcome:x.outcome});
  return data;
 }
 const result=buildOfficialReferendumHttp({origin,loadOfficialStatus,authenticateWrite:authenticateOwner,publisher});
 const progressRoute=buildReferendumProgressHttp({origin,progress,stationProgress});
 return async function officialC38(request){
  const match=EXACT.exec(new URL(request.url).pathname);
  if(!match||!NAME.test(match[1]))return null;
  // Old player-only referenda keep their own endpoint; a disabled new contest
  // must show unavailability rather than falling through to a legacy vote.
  let release;
  try{release=await readReleaseState(match[1]);}catch{return unavailable();}
  if(release?.confirmed!==true||release.scope!=='official-c38-joint-release'||release.status!=='enabled')return unavailable();
  return await progressRoute(request)??await result(request)??unavailable();
 };
}
