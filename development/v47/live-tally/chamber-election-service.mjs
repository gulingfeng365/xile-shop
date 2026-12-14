// Server-only chamber composition. Publish this as a private service binding;
// its fetch must not expose a routable endpoint. The site passes an already
// authenticated account UID, never a session cookie or a client-supplied CID.
import {createNationalChamberPublisher,readNationalProgress,publishNationalStation} from './chamber-national-station.mjs';
import {createPartyRegistrar,listRegisteredParties,assertRegisteredPartySlates} from './chamber-party-registry.mjs';
import {createChamberClosedTally} from './chamber-closed-tally.mjs';
const cleanId=x=>typeof x==='string'&&/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u.test(x)&&x.normalize('NFC')===x;
const tiers=new Set(['federal','state','city','district']);
const dbPrimary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const listSql=`SELECT c.contest_id id,c.tier,c.scope_id scope,c.frozen_world_ms freeze,
 (n.contest_id IS NOT NULL) national 
 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
 JOIN xile_chamber_ballot_seal s USING(contest_id) LEFT JOIN xile_chamber_national_release n USING(contest_id)
 CROSS JOIN xile_world_now w
 WHERE c.tier=?1 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop z WHERE z.contest_id=c.contest_id)
 AND (SELECT COUNT(*) FROM xile_chamber_release_pin p WHERE p.contest_id=c.contest_id AND p.kind IN ('eligibility','slate'))=2
 ORDER BY CASE WHEN n.contest_id IS NULL OR n.poll_clock='game' THEN c.polls_close_ms>w.world_ms
 ELSE n.poll_close_ms>w.server_ms END DESC,c.frozen_world_ms DESC LIMIT 24`;
const visibleSql=`SELECT c.tier,c.scope_id scope,c.frozen_world_ms freeze,(n.contest_id IS NOT NULL) national
 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
 JOIN xile_chamber_ballot_seal s USING(contest_id) LEFT JOIN xile_chamber_national_release n USING(contest_id)
 WHERE c.contest_id=?1 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop z WHERE z.contest_id=c.contest_id)
 AND (SELECT COUNT(*) FROM xile_chamber_release_pin p WHERE p.contest_id=c.contest_id AND p.kind IN ('eligibility','slate'))=2`;
const clockSql=`SELECT c.polls_open_ms opensAtMs,c.polls_close_ms closesAtMs,w.world_ms currentMs,
 (SELECT COUNT(*) FROM xile_chamber_ballot_receipt r WHERE r.contest_id=c.contest_id) ballots,
 b.player_registered+b.npc_registered registered
 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
 JOIN xile_chamber_ballot_seal s USING(contest_id) CROSS JOIN xile_world_now w WHERE c.contest_id=?1`;
const scheduledSql=`SELECT n.contest_id id,n.poll_clock clock,
 CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END as current_ms,n.poll_open_ms,n.poll_close_ms
 FROM xile_chamber_national_release n JOIN xile_chamber_ballot_basis b USING(contest_id)
 JOIN xile_chamber_ballot_seal s USING(contest_id) CROSS JOIN xile_world_now w
 WHERE n.poll_open_ms<=(CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop q WHERE q.contest_id=n.contest_id)
 AND EXISTS(SELECT 1 FROM xile_chamber_national_station t WHERE t.contest_id=n.contest_id AND NOT EXISTS (
  SELECT 1 FROM xile_chamber_national_station_report p WHERE p.contest_id=t.contest_id AND p.station_id=t.station_id))
 ORDER BY n.poll_close_ms LIMIT 12`;
const dueStationsSql=`SELECT s.station_id id FROM xile_chamber_national_station s
 WHERE s.contest_id=?1 AND NOT EXISTS(SELECT 1 FROM xile_chamber_national_station_report p
 WHERE p.contest_id=s.contest_id AND p.station_id=s.station_id)
 ORDER BY s.publish_individually,s.station_id LIMIT ?2`;
const prefixed={federal:'联邦议会',state:'州议会',city:'市议会',district:'区议会'};
function combine(parts){
 const acc=new Map();
 for(const x of parts){const key=JSON.stringify([x.lane,x.choice]);const prior=acc.get(key)?.votes??0;
  acc.set(key,{lane:x.lane,id:x.choice,votes:prior+x.votes});}
 return [...acc.values()];
}
export function createChamberElectionService({db,runtime,ownerUid,readPlayerSession,readFrozenProposal,readPublicScope,runNpcAttendance,ownerControls}={}){
 if(!db?.prepare||!runtime?.publicBallot||!runtime?.preflight||typeof readPlayerSession!=='function'||
  typeof readPublicScope!=='function'||typeof ownerUid!=='string'||!ownerUid||typeof readFrozenProposal!=='function')throw Error('chamber-site-unbound');
 const status=async(owner,uid)=>typeof uid==='string'&&uid===owner&&Boolean(await readPlayerSession(uid));
 const auth=async uid=>typeof uid==='string'&&uid?await readPlayerSession(uid):null;
 const ownerPublisher=createNationalChamberPublisher({db,ownerUid,readFrozenProposal,
  verifySession:async uid=>({active:await status(ownerUid,uid),uid})});
 const registerParty=createPartyRegistrar({db,readPlayerSession});
 const closedTally=createChamberClosedTally(db,{readNationalClock:true});
 const get=async(sql,...p)=>dbPrimary(db).prepare(sql).bind(...p).first();
 const all=async(sql,...p)=>{const a=await dbPrimary(db).prepare(sql).bind(...p).all();if(!a?.success)throw Error('chamber-read-failed');return a.results??[];};
 async function progress(id,row){
  const action=(await ownerControls?.status("parliamentary",id))?.action;
  if(action==="delete")return null;
  if(action==="cancel")return {contestId:id,stage:"canceled",choices:[]};
  if(row.national)return readNationalProgress(db,id);
  const v=await get(clockSql,id);if(!v)return null;
  const base={contestId:id,timeBasis:'game',opensAtMs:v.opensAtMs,closesAtMs:v.closesAtMs};
  if(v.currentMs<v.opensAtMs)return {...base,stage:'scheduled'};
  const counts={cast:v.ballots,registered:v.registered,turnout:v.registered?v.ballots/v.registered:0};
  if(v.currentMs<v.closesAtMs)return {...base,...counts,stage:'open'};
  const tally=await closedTally(id);
  const choices=tally?.phase==='counted-awaiting-certification'?combine(tally.choices):[];
  return {...base,...counts,stage:tally?.phase??'counting',choices};
 }
 async function details(id,meta,s){
  const basis=await runtime.publicBallot(id);
  if(!basis||basis.contestId!==id||basis.tier!==meta.tier||basis.scopeId!==meta.scope||!Array.isArray(basis.parties)||!Array.isArray(basis.independents))
   throw Error('chamber-slate-identity-mismatch');
  const parties=basis.parties;
  const epoch=await get('SELECT start_world_ms FROM xile_chamber_party_registry_epoch WHERE singleton=1');
  if(!Number.isSafeInteger(epoch?.start_world_ms))throw Error('chamber-party-registry-unbound');
  if(meta.national||meta.freeze>epoch.start_world_ms)
   await assertRegisteredPartySlates(db,meta.freeze,parties);
  const location=await readPublicScope({contestId:id,tier:meta.tier,scopeId:meta.scope});
  if(typeof location?.name!=='string'||location.name.length<1||location.name.length>100)throw Error('chamber-missing-public-territory');
  const p=await progress(id,meta);if(!p)return null;
  const myEligibility=s&&p.stage==='open'?await runtime.myEligibility(id,s):null;
  return {id,tier:meta.tier,scope:location.name,title:location.name+' · '+prefixed[meta.tier]+'选举',
   parties,independents:basis.independents,eligible:myEligibility?.eligible===true,progress:p};
 }
 return Object.freeze({
  registerParty,
  partyDirectory:()=>listRegisteredParties(db),
  async snapshot(tier,uid){
   if(!tiers.has(tier))return {ok:false,status:400,code:'INVALID_TIER'};
   const s=await auth(uid),list=await all(listSql,tier);
   // Names and candidate lists must be independently signed even though the
   // table has a seal row; fail closed when a package is revoked or missing.
   const outcome=await Promise.allSettled(list.map(x=>details(x.id,x,s)));
   return {ok:true,tier,canPublish:tier==='federal'&&await status(ownerUid,uid),
    parties:await listRegisteredParties(db),
    canRegisterParty:!!s,
    contests:outcome.flatMap(x=>x.status==='fulfilled'&&x.value?[x.value]:[]),
    awaitingVerification:outcome.some(x=>x.status==='rejected'),
    viewer:!!s};
  },
  async progress(id){
   if(!cleanId(id))return {ok:false,status:400,code:'INVALID_CONTEST'};
   const meta=await get(visibleSql,id);if(!meta)return {ok:false,status:404,code:'CONTEST_NOT_FOUND'};
   await runtime.publicBallot(id);
   const value=await progress(id,meta);return value?{ok:true,progress:value}:{ok:false,status:404,code:"CONTEST_NOT_FOUND"};
  },
  async publish(id,uid){
   if(!cleanId(id))return {ok:false,status:400,code:'INVALID_PROPOSAL'};
   return ownerPublisher({approvedProposalId:id},uid);
  },
  async cast(id,input,uid){
   if(!cleanId(id))return {ok:false,status:400,code:'INVALID_CONTEST'};
   const s=await auth(uid);if(!s)return {ok:false,status:401,code:'AUTHENTICATION_REQUIRED'};
   const meta=await get(visibleSql,id);if(!meta)return {ok:false,status:404,code:'CONTEST_NOT_FOUND'};
   if(await ownerControls?.status("parliamentary",id))return {ok:false,status:404,code:"CONTEST_NOT_FOUND"};
   try{return await runtime.cast(id,input,s);}catch(error){if(String(error).includes("formal_contest_stopped"))return {ok:false,status:409,code:"CONTEST_STOPPED"};throw error;}
  },
  // Private scheduled invocation only; never expose webhook initiation. An NPC
  // attendance provider must have signed queue, scoped actor, and idempotency.
  // No synthetic substitute; station reporting counts accepted immutable votes.
  async tick({maxStations=8,maxNpc=40}={}){
   if(!Number.isInteger(maxStations)||maxStations<1||maxStations>20||!Number.isInteger(maxNpc)||maxNpc<1||maxNpc>100)
    throw Error('chamber-tick-budget');
   const contests=await all(scheduledSql),results=[];
   for(const p of contests){
    if(await ownerControls?.status("parliamentary",p.id))continue;
    const readback=await runtime.preflight(p.id);
    if(!readback.ready){results.push({id:p.id,state:'blocked'});continue;}
    if(p.current_ms<p.poll_close_ms){
     if(typeof runNpcAttendance!=='function'){results.push({id:p.id,state:'signed-npc-provider-unbound'});continue;}
     const {attempted}=await runNpcAttendance({contestId:p.id,currentMs:p.current_ms,closesAtMs:p.poll_close_ms,clock:p.clock,maxNpc,
      cast:(ballot,verifiedNpcSession)=>runtime.cast(p.id,ballot,verifiedNpcSession)});
     if(!Number.isSafeInteger(attempted)||attempted<0||attempted>maxNpc)throw Error('chamber-npc-provider-exceeded-budget');
     results.push({id:p.id,state:'open',attempted});
    }else{
     const due=await all(dueStationsSql,p.id,maxStations),physical=await Promise.allSettled(due.map(s=>publishNationalStation(db,p.id,s.id)));
     results.push({id:p.id,state:'reporting',reported:physical.filter(x=>x.status==='fulfilled'&&x.value===true).length,
      failed:physical.filter(x=>x.status==='rejected').length});
    }
   }
   return results;
  }
 });
}
