// Private World D1 composition for four-tier parliamentary elections.
import {createOfficialChamberAuthority} from './official-chamber-launch-authority.mjs';
import {createOfficialChamberAllocation} from './official-chamber-launch-allocation.mjs';

const ID=/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
const POLICY='xile-civic-ballot-policy-2026-12-14';
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const migrations=[
 ['view','xile_world_now'],['table','xile_official_territory_version'],['table','xile_official_territory_approval'],
 ['table','xile_chamber_contest'],['table','xile_chamber_nomination'],['table','xile_chamber_history_head'],
 ['table','xile_chamber_contest_stop'],['table','xile_chamber_ballot_basis'],['table','xile_chamber_ballot_seal'],
 ['view','xile_chamber_ballot_cast'],['index','xile_chamber_one_principal_per_contest'],
 ['table','xile_chamber_release_pin'],['trigger','xile_chamber_official_nomination_pin'],
 ['trigger','xile_chamber_official_seal_pins']
];
const topology=`SELECT
  EXISTS(SELECT 1 FROM xile_world_now WHERE rate=50) AS clock,
  EXISTS(SELECT 1 FROM xile_official_territory_version v
    WHERE EXISTS(SELECT 1 FROM xile_official_territory_approval a WHERE a.revision=v.revision
     AND a.role='territory-registrar') AND EXISTS(SELECT 1 FROM xile_official_territory_approval a
     WHERE a.revision=v.revision AND a.role='election-auditor')) AS geography,
  EXISTS(SELECT 1 FROM xile_chamber_contest c WHERE c.rule_version=? AND NOT EXISTS(
    SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id)) AS activeContest`;
const contestState=`SELECT
  EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id) stopped,
  EXISTS(SELECT 1 FROM xile_chamber_release_pin p WHERE p.contest_id=c.contest_id AND p.kind='eligibility') eligibilityPin,
  EXISTS(SELECT 1 FROM xile_chamber_release_pin p WHERE p.contest_id=c.contest_id AND p.kind='slate') slatePin,
  EXISTS(SELECT 1 FROM xile_chamber_ballot_basis b JOIN xile_chamber_ballot_seal s USING(contest_id)
    WHERE b.contest_id=c.contest_id AND b.npc_registered>0 AND b.ballot_format='one-of-two-v1') sealedNpcRoll
 FROM xile_chamber_contest c WHERE c.contest_id=? AND c.rule_version=?`;
const actors=['readApprovedRoster','readPlayerIdentities','readNpcIdentities','readAffiliation',
 'authenticate','readProof','readReleasePin','readPrivatePackage','readServerUtcMs'];
const cleanId=id=>typeof id==='string'&&ID.test(id)&&id.normalize('NFC')===id;

export function createOfficialChamberRuntime({db,enabled=false,...bindings}={}){
 const configured=typeof db?.prepare==='function';
 const declared=actors.every(x=>typeof bindings[x]==='function')
   &&[bindings.actorTagKey,bindings.votingTagKey,bindings.memberTagKey].every(x=>x!==null&&x!==undefined);
 let authority, allocate;
 function resolve(){
  if(authority) return authority;
  authority=createOfficialChamberAuthority({db,...bindings});
  return authority;
 }
 async function preflight(contestId){
  // This method belongs only on the private operations binding. It never scans
  // the population, submits a ballot, mutates D1 or returns a candidate list.
  const blocked=[];
  if(!configured) return {ready:false,blocked:['world-store-unbound']};
  if(enabled!==true) blocked.push('release-disabled');
  if(!declared) blocked.push('private-services-unbound');
  if(contestId!==undefined&&!cleanId(contestId))return {ready:false,blocked:['invalid-contest']};
  const d=primary(db);
  const rs=await d.prepare('SELECT name,type FROM sqlite_master WHERE name GLOB ? OR name=?')
    .bind('xile_chamber_*','xile_world_now').all();
  const all=new Set((rs?.results??[]).map(x=>x.type+':'+x.name));
  const territory=await d.prepare(`SELECT name FROM sqlite_master WHERE type='table'
   AND name IN ('xile_official_territory_version','xile_official_territory_approval')`).all();
  for(const x of territory?.results??[]) all.add('table:'+x.name);
  const missing=migrations.filter(([type,name])=>!all.has(type+':'+name)).map(([,name])=>name);
  if(missing.length) blocked.push('migration-missing');
  if(migrations.slice(0,5).every(([type,name])=>all.has(type+':'+name))&&
     all.has('table:xile_chamber_contest_stop')){
    const basis=await d.prepare(typeof bindings.readNationalStation==='function'?topology.replace('WHERE rate=50',''):topology).bind(POLICY).first();
    if(!basis?.clock) blocked.push('world-clock-unavailable');
    if(!basis?.geography) blocked.push('approved-territories-missing');
    if(!basis?.activeContest) blocked.push('authorised-contest-missing');
  }
  if(contestId===undefined||missing.length){
    if(contestId===undefined) blocked.push('contest-not-selected');
    return {ready:false,blocked,missing};
  }
  const c=await d.prepare(contestState).bind(contestId,POLICY).first();
  if(!c||c.stopped) blocked.push('contest-unavailable');
  if(c&&!c.stopped){
   if(!c.eligibilityPin)blocked.push('eligibility-pin-missing');
   if(!c.slatePin)blocked.push('approved-candidates-missing');
   if(!c.sealedNpcRoll)blocked.push('sealed-npc-roll-missing');
  }
  if(blocked.length) return {ready:false,blocked,missing};
  try{
   const election=await resolve().confirmSealedElection(contestId);
   return {ready:true,election};
  }catch{
   // Operational errors and remote details must not disclose topology/keys.
   return {ready:false,blocked:['signed-authority-rejected']};
  }
 }
 function live(){
  if(enabled!==true||!configured||!declared)throw Error('chamber-runtime:disabled');
  return resolve();
 }
 return Object.freeze({preflight,
  publicBallot:id=>live().publicBallot(id),
  npcPartyBasis:id=>live().npcPartyBasis(id),
  myEligibility:(id,session)=>live().myEligibility(id,session),
  nominate:(id,input,session)=>live().nominate(id,input,session),
  cast:(id,input,session)=>live().cast(id,input,session),
  // Uncertified review only; never expose on the public site.
  deriveUnsignedSeats(id){
   const auth=live();
   allocate??=createOfficialChamberAllocation({db,approvalKeys:bindings.approvalKeys,
    readServerUtcMs:bindings.readServerUtcMs,territoryDirectory:bindings.territoryDirectory,resolveFrozenAuthority:auth.resolveFrozenAuthority,readNationalClock:typeof bindings.readNationalStation==='function'});
   return allocate(id);
  }
 });
}
