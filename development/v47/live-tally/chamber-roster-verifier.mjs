// Read-only game chamber eligibility. Do not pass HTTP request objects to
// createChamberVerifier: the caller must supply server-loaded, approved rules,
// geographic snapshots, frozen roster readers and authority-store readers.
const TIERS = Object.freeze(['federal','state','city','district']);
const NPC_LEVELS = new Set(['interactive','life','political','background']);
const LANES = new Set(['reserved-independent','party-list']);
const STATUS = new Set(['pending','qualified','withdrawn','rejected']);
const idRe = /^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
/** @param {string} label */
function requireId(x,label) {
  if(typeof x!=='string'||!idRe.test(x)||x.normalize('NFC')!==x) throw new TypeError('Invalid '+label);
  return x;
}
function instant(x,label,minimum=0) {
  if(!Number.isSafeInteger(x)||x<minimum||x>253402214399999) throw new TypeError('Invalid '+label);
  return x;
}
function finiteInteger(x,min,max,label) {
  if(!Number.isSafeInteger(x)||x<min||x>max) throw new TypeError('Invalid '+label);
  return x;
}
function checkRequiredReaders({readRoster,readHistory,readWorldMs}) {
  if([readRoster,readHistory,readWorldMs].some(x=>typeof x!=='function')) throw new TypeError('Missing authority reader');
}
function indexDirectory(directory,contest) {
  if(!directory||directory.approved!==true||directory.revision!==contest.directoryRevision||
     directory.frozenWorldMs!==contest.frozenWorldMs||!Array.isArray(directory.units)||!directory.units.length) {
    throw new Error('Approved geography does not match the frozen contest');
  }
  const index=new Map();
  for(const u of directory.units) {
    const id=requireId(u?.id,'geography unit');
    if(index.has(id)||!TIERS.includes(u.tier)) throw new Error('Invalid or duplicate geography unit');
    const parentId=u.parentId===null?null:requireId(u.parentId,'parent unit');
    index.set(id,{id,tier:u.tier,parentId});
  }
  const roots=[...index.values()].filter(u=>u.tier===TIERS[0]);
  if(roots.length!==1||roots[0].parentId!==null) throw new Error('Approved directory must have one federal root');
  for(const u of index.values()) {
    const t=TIERS.indexOf(u.tier);
    if(t>0&&index.get(u.parentId)?.tier!==TIERS[t-1]) throw new Error('Invalid parent geography tier');
  }
  const scope=index.get(contest.scopeId);
  if(!scope||scope.tier!==contest.tier) throw new Error('Contest chamber does not exist at the approved tier');
  return index;
}
function validateLevels(levels) {
  if(!Array.isArray(levels)||levels.length!==4) throw new Error('Four approved seat rows required');
  // The existing constitutional module's `levels` is ordered federal-to-local.
  return levels.map((r,i)=>{
    const seats=finiteInteger(r?.seats,1,10000,'seat count');
    const reserved=finiteInteger(r.reserved,0,seats,'reserved seat count');
    if(r.tier!==undefined&&r.tier!==TIERS[i]) throw new Error('Invalid constitutional tiers');
    return Object.freeze({tier:TIERS[i],seats,reserved});
  });
}
function snapshotContest(c,scopeRules) {
  const fields=['id','scopeId','directoryRevision','rosterRevision','ruleVersion','periodId'];
  const numbers=['frozenWorldMs','nominationOpensWorldMs','nominationClosesWorldMs',
    'pollsOpenWorldMs','pollsCloseWorldMs','termStartsWorldMs','termEndsWorldMs'];
  const v={};
  if(!c||!TIERS.includes(c.tier)) throw new TypeError('Invalid contest tier');
  for(const k of fields) v[k]=requireId(c[k],k);
  for(const k of numbers) v[k]=instant(c[k],k);
  if(!(v.frozenWorldMs<=v.nominationOpensWorldMs&&v.nominationOpensWorldMs<v.nominationClosesWorldMs&&
       v.nominationClosesWorldMs<=v.pollsOpenWorldMs&&v.pollsOpenWorldMs<v.pollsCloseWorldMs&&
       v.pollsCloseWorldMs<=v.termStartsWorldMs&&v.termStartsWorldMs<v.termEndsWorldMs))
    throw new Error('Invalid contest world-time order');
  const caps=scopeRules[TIERS.indexOf(c.tier)];
  if(c.seats!==caps.seats||c.reserved!==caps.reserved) throw new Error('Contest seat limits differ from approved constitution');
  return Object.freeze({...v,...caps});
}
function franchisePolicy(f,ruleVersion) {
  if(!f||f.ruleVersion!==ruleVersion||!['march-1','feb-28'].includes(f.leapDay)) throw new Error('Approved franchise rules required');
  return Object.freeze({minAgeYears:finiteInteger(f.minAgeYears,0,200,'minimum age'),
    offsetMinutes:finiteInteger(f.offsetMinutes,-720,840,'franchise clock offset'),leapDay:f.leapDay});
}
const civil=(ms,offset)=>new Date(ms+offset*60000);
const utcDate=(year,month,day)=>{const d=new Date(0); d.setUTCFullYear(year,month,day); return d;};
function ageAtLeast(birth,frozen,{minAgeYears,offsetMinutes,leapDay}) {
  const b=civil(birth,offsetMinutes), f=civil(frozen,offsetMinutes);
  const year=b.getUTCFullYear()+minAgeYears, month=b.getUTCMonth(), day=b.getUTCDate();
  const shifted=utcDate(year,month,day);
  if(month===1&&day===29&&shifted.getUTCMonth()===2&&leapDay==='feb-28') shifted.setUTCDate(0);
  return utcDate(f.getUTCFullYear(),f.getUTCMonth(),f.getUTCDate()).getTime()>=shifted.getTime();
}
function grants(array) {
  if(!Array.isArray(array)||array.length>4||array.some(x=>!TIERS.includes(x))||new Set(array).size!==array.length)
    throw new Error('Malformed frozen rights');
  return new Set(array);
}
function eligibility(row,contest,directory,policy) {
  if(!row) return {eligible:false,code:'NOT_IN_FROZEN_ROSTER'};
  if(!['player','npc'].includes(row.source)||typeof row.alive!=='boolean'||typeof row.registered!=='boolean') throw new Error('Malformed frozen person');
  if(row.source==='npc'&&!NPC_LEVELS.has(row.npcTier)) throw new Error('Malformed NPC tier');
  const birth=instant(row.bornWorldMs,'birth world time',-62135596800000);
  const home=directory.get(requireId(row.homeUnitId,'home unit'));
  if(!home||birth>contest.frozenWorldMs) throw new Error('Unreconciled frozen person locality or birth');
  const eligibleTiers=grants(row.voteTiers), candidateTiers=grants(row.candidateTiers);
  if([...candidateTiers].some(t=>!eligibleTiers.has(t))) throw new Error('Candidate rights exceed voter rights');
  if(!row.alive||!row.registered||(row.source==='npc'&&row.npcTier==='background')||
     !ageAtLeast(birth,contest.frozenWorldMs,policy)) return {eligible:false,code:'FRANCHISE_NOT_MET'};
  let unit=home;
  while(unit&&unit.tier!==contest.tier) unit=directory.get(unit.parentId);
  if(unit?.id!==contest.scopeId||!eligibleTiers.has(contest.tier))
    return {eligible:false,code:'OUTSIDE_ELIGIBLE_CHAMBER'};
  return {eligible:true,candidate:candidateTiers.has(contest.tier),source:row.source};
}
const overlap=(start,end,c)=>start<c.termEndsWorldMs&&end>c.termStartsWorldMs;
function historyConflicts(history,c,request) {
  if(!history||!Array.isArray(history.nominations)||!Array.isArray(history.offices)) throw new Error('Invalid authority history');
  for(const office of history.offices) {
    requireId(office?.scopeId,'office scope');
    if(!TIERS.includes(office.tier)) throw new Error('Invalid office tier');
    const start=instant(office.termStartsWorldMs,'office start'),end=instant(office.termEndsWorldMs,'office end');
    if(start>=end) throw new Error('Invalid office window');
    if(overlap(start,end,c)) return 'OVERLAPPING_OFFICE_TERM';
  }
  for(const n of history.nominations) {
    requireId(n?.contestId,'prior contest');
    if(!STATUS.has(n.status)||!LANES.has(n.lane)) throw new Error('Invalid nomination record');
    const slate=n.lane==='reserved-independent'?(n.slateId===null?null:undefined):requireId(n.slateId,'prior slate');
    if(slate===undefined) throw new Error('Invalid prior independent lane');
    const start=instant(n.termStartsWorldMs,'nomination term start'),end=instant(n.termEndsWorldMs,'nomination term end');
    if(start>=end) throw new Error('Invalid prior term window');
    if(n.status!=='pending'&&n.status!=='qualified') continue;
    if(n.contestId===c.id) return n.lane===request.lane&&slate===request.slateId?'ALREADY_RECORDED':'CONTEST_NOMINATION_CONFLICT';
    if(overlap(start,end,c)) return 'OVERLAPPING_NOMINATION';
  }
  return null;
}
const reject=code=>Object.freeze({eligible:false,code});
export function createChamberVerifier({levels,directory,contest,franchise,readRoster,readHistory,readWorldMs}={}) {
  checkRequiredReaders({readRoster,readHistory,readWorldMs});
  const c=snapshotContest(contest,validateLevels(levels));
  const scope=indexDirectory(directory,c);
  const policy=franchisePolicy(franchise,c.ruleVersion);
  async function readPeople(cids) {
    if(!Array.isArray(cids)||cids.length<1||cids.length>512) throw new TypeError('Expected 1–512 targeted CIDs');
    const ids=cids.map(x=>requireId(x,'CID'));
    const expected=new Set(ids);
    if(ids.length!==expected.size) throw new Error('Duplicate queried CID');
    const envelope=await readRoster({cids:[...ids],revision:c.rosterRevision,
      directoryRevision:c.directoryRevision,frozenWorldMs:c.frozenWorldMs,periodId:c.periodId});
    if(!envelope||envelope.revision!==c.rosterRevision||envelope.directoryRevision!==c.directoryRevision||
       envelope.frozenWorldMs!==c.frozenWorldMs||envelope.periodId!==c.periodId||!Array.isArray(envelope.rows)) {
      throw new Error('Wrong authoritative roster snapshot');
    }
    const byCid=new Map();
    for(const row of envelope.rows) {
      if(!expected.has(row?.cid)||byCid.has(row.cid)) throw new Error('Extraneous or duplicate authoritative CID');
      byCid.set(row.cid,row);
    }
    return ids.map(cid=>[cid,byCid.get(cid)]);
  }
  /** INTERNAL: selection of requested CIDs, never a full-register scan or public roster dump. */
  async function selectEligible(cids) {
    return (await readPeople(cids)).map(([cid,row])=>Object.freeze({cid,...eligibility(row,c,scope,policy)}));
  }
  /** Authenticated actor/clock/history must come from server; this function never writes. */
  async function verifyNomination({actor,cid,lane,slateId=null}={}) {
    requireId(cid,'CID');
    if(!actor||!['player','npc'].includes(actor.source)) throw new Error('Trusted nomination actor required');
    const principal=requireId(actor.principalId,'verified principal');
    if(!LANES.has(lane)||(lane==='reserved-independent'&&slateId!==null)) throw new TypeError('Invalid nomination lane');
    if(lane==='party-list') requireId(slateId,'slate ID');
    const worldMs=instant(await readWorldMs(),'authority clock');
    if(worldMs<c.nominationOpensWorldMs||worldMs>=c.nominationClosesWorldMs) return reject('NOMINATIONS_CLOSED');
    const [[,row]]=await readPeople([cid]);
    if(!row||row.source!==actor.source||row.principalId!==principal) return reject('NO_MATCHING_NOMINATION_IDENTITY');
    const result=eligibility(row,c,scope,policy);
    if(!result.eligible) return reject(result.code);
    if(!result.candidate) return reject('NO_CANDIDATE_RIGHT');
    const history=await readHistory({cid,worldMs,periodId:c.periodId,contestId:c.id,scopeId:c.scopeId,ruleVersion:c.ruleVersion});
    if(!history||history.cid!==cid||history.worldMs!==worldMs||history.periodId!==c.periodId||
       history.contestId!==c.id||history.scopeId!==c.scopeId||history.ruleVersion!==c.ruleVersion) throw new Error('Wrong authoritative nomination history');
    const revision=requireId(history.revision,'authority history revision');
    const affiliation=history.affiliation;
    if(!['independent','party'].includes(affiliation?.kind)) throw new Error('Invalid authority affiliation');
    const approved=affiliation.approvedSlates;
    if(!Array.isArray(approved)||approved.length>1000) throw new Error('Invalid approved slates');
    const slateIds=approved.map(s=>requireId(s,'approved slate'));
    if(new Set(slateIds).size!==slateIds.length||(affiliation.kind==='independent'&&slateIds.length)) throw new Error('Invalid authority affiliation');
    if((lane==='reserved-independent'&&affiliation.kind!=='independent')||
       (lane==='party-list'&&(affiliation.kind!=='party'||!slateIds.includes(slateId)))) return reject('AFFILIATION_NOT_ELIGIBLE');
    const conflict=historyConflicts(history,c,{lane,slateId});
    if(conflict) return reject(conflict);
    // The consuming storage layer MUST verify historyRevision and world window
    // atomically with a global per-CID office/nomination constraint before any append.
    return Object.freeze({eligible:true,recorded:false,contestId:c.id,periodId:c.periodId,
      scopeId:c.scopeId,cid,lane,slateId,source:row.source,
      rosterRevision:c.rosterRevision,directoryRevision:c.directoryRevision,
      historyRevision:revision,checkedWorldMs:worldMs,validUntilWorldMs:c.nominationClosesWorldMs});
  }
  return Object.freeze({contest:c,selectEligible,verifyNomination});
}
