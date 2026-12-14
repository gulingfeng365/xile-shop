// Server-only compatibility adapter, not a chamber directory. "district" is
// the private station compiler's join key. Here it is a counting bucket only:
// no statutory boundaries, offices or invented places. No signing or enrollment.
import {approvedNationalStationDirectory,nationwideStationId,nationwideStationScope,nationwideStationVersion,c38NationalStationId} from './official-national-station-policy.mjs';
const need=(x,msg)=>{if(!x)throw Error('national-counting-map:'+msg)};
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const freeze=Object.freeze;
const slots=approvedNationalStationDirectory(nationwideStationScope);
const bucket=stationId=>'count-only:'+stationId;
const assignments=freeze(slots.filter(x=>x.sourceIndex!==null).map(x=>freeze({
 station:x.sourceIndex,districtId:bucket(x.id),stationId:x.id
})));
const stations=freeze(slots.map(x=>freeze({id:x.id,district:x.sourceIndex===null?null:bucket(x.id)})));
const fields=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin'];
export const nationalCountingMapRoot=()=>digest([nationwideStationVersion,nationwideStationScope,nationwideStationId,
 assignments.map(x=>[x.station,x.districtId,x.stationId])]);
// pin MUST be from the server's verified and immutable contest authority, not
// from the caller or a JSON file. A policy decision alone is not a voter roll.
export async function createNationalCountingMap({pin,readVerifiedNationalRoster}={}){
 const p=freeze({...pin}),directoryRoot=await nationalCountingMapRoot(),directoryRevision=nationwideStationVersion;
 need(p.verified===true&&p.scopeId===nationwideStationScope&&p.tier==='federal'&&p.onlineStationId===nationwideStationId
  &&p.directoryRevision===directoryRevision&&p.directoryRoot===directoryRoot&&typeof p.id==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(p.id)
  &&Number.isSafeInteger(p.frozenWorldMs)&&p.frozenWorldMs>=1767225600000&&p.frozenWorldMs<=253402271999999
  &&[p.registry,p.commitment,p.npcManifest,p.snapshotRoot,p.authorityPin,p.rosterRoot,p.playerRollRoot].every(hash)
  &&typeof p.revision==='string'&&p.revision.length&&typeof p.periodId==='string'&&p.periodId.length,'unverified-national-context');
 const ctx=freeze(Object.fromEntries(fields.map(k=>[k,p[k]])));
 const crosswalkRoot=await digest(['xile-frozen-c38-station-partitions/1','crosswalk',ctx,directoryRevision,directoryRoot,
  assignments.map(x=>[x.station,x.districtId,x.stationId])]);
 const all=new Set(slots.map(x=>bucket(x.id)));
 const directory=freeze({
  async read({revision,expectedRoot,frozenWorldMs}){
   need(revision===directoryRevision&&expectedRoot===directoryRoot&&frozenWorldMs===p.frozenWorldMs,'wrong-pinned-map');
   // No .units: deliberately incompatible with the four-tier chamber verifier.
   return freeze({verifierDirectory:freeze({approved:true,revision,frozenWorldMs,scope:nationwideStationScope}),
    readTerritory(type,id){
     if(type!=='district'||!all.has(id))return null;
     return freeze({official:true,root:directoryRoot,scope:nationwideStationScope,
      lineage:freeze([freeze({id:nationwideStationScope,tier:'federal'}),freeze({id,tier:'counting-only'})])});
    }});
  }
 });
 async function readApprovedCrosswalk(context){
  need(fields.every(k=>context?.[k]===ctx[k]),'wrong-crosswalk-context');
  return freeze({...ctx,verified:true,directoryRoot,directoryRevision,crosswalkRoot,assignments});
 }
 // The pre-approved roster attests the national franchise for the individual,
 // including residence where required; never infer it from a nickname or UID.
 async function readRoster(request){
  const matches=['revision','directoryRevision','periodId','frozenWorldMs'];
  need(typeof readVerifiedNationalRoster==='function'&&matches.every(k=>request?.[k]===p[k])&&Array.isArray(request.cids)
    &&request.cids.length>0&&request.cids.length<=512&&new Set(request.cids).size===request.cids.length,'unbound-roster-query');
  const args=freeze({...request,cids:freeze([...request.cids]),...ctx,rosterRoot:p.rosterRoot,playerRollRoot:p.playerRollRoot});
  const r=await readVerifiedNationalRoster(args);
  need(r?.verified===true&&r.frozen===true&&[...matches,...fields,'rosterRoot','playerRollRoot'].every(k=>r[k]===args[k])
   &&Array.isArray(r.rows)&&r.rows.length===args.cids.length,'unverified-national-roster');
  const rows=r.rows.map((v,i)=>{
   need(v?.cid===args.cids[i]&&v.nationalEligible===true&&v.alive===true&&v.registered===true
    &&Array.isArray(v.voteTiers)&&v.voteTiers.includes('federal'),'national-franchise-required');
   let station;
   if(v.source==='player'){
    need(v.activeAtFreeze===true&&v.principalId!==v.cid&&!/^PN[0-9]{9}$/.test(v.principalId),'inactive-account');
    station=nationwideStationId;
   }else{
    need(v.source==='npc'&&v.npcTier==='political'&&v.eligible===true&&hash(v.stationSourceRoot)
      &&['birth','census','residence'].includes(v.stationOrigin)&&v.district===Math.floor(v.station/16),'unverified-c38-residence');
    station=c38NationalStationId(v.station);
   }
   return freeze({...v,homeUnitId:bucket(station)});
  });
  return freeze({...args,rows:freeze(rows)});
 }
 return freeze({directory,readApprovedCrosswalk,readRoster,stations,crosswalkRoot,directoryRevision,directoryRoot});
}

