// All sealed national reads pass through a single privacy boundary. The lower
// HTTP serializers validate their complete inputs before any redaction.
import {buildOfficialReferendumHttp} from './official-referendum-http.mjs';
import {buildReferendumProgressHttp} from './referendum-live-progress.mjs';
import {createOfficialStationStore} from './official-station-read-store.mjs';
import {projectOfficialStationDisclosure} from './official-station-progress.mjs';
const NAME=/^c38-ref-[A-Za-z0-9_-]{1,54}$/;
const EXACT=/^\/api\/(?:admin\/)?governance\/referendums\/([^/]+)\/(?:progress|result|publish)$/;
const unavailable=()=>Response.json({error:'verified-official-route-unavailable'},{status:503,headers:{'cache-control':'private,no-store'}});
export function newOfficialC38Routes({origin,progress,publisher,authenticateOwner,readReleaseState,stationProgress:stationOverride,stationStore}={}){
 if(stationOverride!==undefined&&stationStore!==undefined)throw Error('duplicate-station-provider');
 const readStations=stationStore===undefined?stationOverride:createOfficialStationStore(stationStore);
 if(typeof progress?.read!=='function'||typeof publisher?.publish!=='function'||typeof authenticateOwner!=='function'
  ||typeof readReleaseState!=='function'||(readStations!==undefined&&typeof readStations!=='function')
  ||typeof origin!=='string'||!origin.startsWith('https://')||new URL(origin).origin!==origin)throw Error('official-c38-route-config');
 return async function officialC38(request){
  const match=EXACT.exec(new URL(request.url).pathname);
  if(!match||!NAME.test(match[1]))return null;
  try{
   const release=await readReleaseState(match[1]);
   if(release?.confirmed!==true||release.scope!=='official-c38-joint-release'||release.status!=='enabled'||
      (release.id!==undefined&&release.id!==match[1]))return unavailable();
   // Capture exactly the reader object associated with THIS request. A second
   // read could cross checkpoints. Never keep this in the shared route closure.
   let proof=null;
   const stationProgress=readStations?async context=>{
    proof=await readStations(context);
    return proof;
   }:undefined;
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
   const response=await progressRoute(request)??await result(request)??unavailable();
   if(response.status!==200||request.method!=='GET')return response;
   const wire=await response.json();
   if(wire?.id!==match[1])return unavailable();
   const projected=projectOfficialStationDisclosure(proof,wire);
   return Response.json({...wire,...projected,certificationVerified:wire.phase==='certified'},
    {headers:{'cache-control':'private,no-store','x-content-type-options':'nosniff'}});
  }catch{return unavailable();}
 };
}
