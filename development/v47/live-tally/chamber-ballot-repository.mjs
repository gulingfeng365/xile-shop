// No client registration or outcome publication. Cloudflare Workers/D1 profile.
const id=/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
const uu=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const hex64=/^[a-f0-9]{64}$/;
const modes=new Set(['one-of-two-v1','dual-lane-v1']);
const sourceOk=x=>x==='player'||x==='npc';
const okId=x=>typeof x==='string'&&id.test(x)&&x.normalize('NFC')===x;
const te=new TextEncoder();
const toHex=(b)=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const fromHex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const typed=(a,...p)=>{const b=new Uint8Array(1+p.reduce((n,x)=>n+x.length,0));b[0]=a;let i=1;for(const x of p){b.set(x,i);i+=x.length;}return b;};
const digest=async a=>new Uint8Array(await crypto.subtle.digest('SHA-256',a));
const validCount=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
const fail=(code,status)=>Object.freeze({ok:false,code,status});
const success=replayed=>Object.freeze({ok:true,accepted:true,replayed});
function safeEq(a,b) {
 if(typeof a!=='string'||typeof b!=='string'||a.length!==64||b.length!==64) return false;
 let x=0;for(let i=0;i<64;i++) x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;
}
async function hmac(rawKey) {
 if(!(rawKey instanceof Uint8Array)||rawKey.length<32) throw new Error('Missing dedicated authority key');
 const key=await crypto.subtle.importKey('raw',rawKey,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return async body=>toHex(await crypto.subtle.sign('HMAC',key,te.encode(JSON.stringify(body))));
}
function validateContext(context) {
 if(!context||!['contestId','scopeId','periodId','ruleVersion','rosterRevision','directoryRevision'].every(k=>okId(context[k])))
   throw new Error('Missing approved ballot context');
 return context;
}
/** Server-only: registrar and ballot verifier share separate membership key. */
export async function createChamberSubjectTagger(rawKey) {
 const sign=await hmac(rawKey);
 return async({context,cid,source,principalId})=>{
   const c=validateContext(context);
   if(!okId(cid)||!sourceOk(source)||!okId(principalId)) throw new Error('Bad authorized subject');
   return sign(['xile:chamber:subject:v1',c.contestId,c.scopeId,c.periodId,c.ruleVersion,c.rosterRevision,c.directoryRevision,source,cid,principalId]);
 };
}
/** Canonical membership leaf for externally produced frozen Merkle trees. */
export async function chamberBallotLeaf({context,cid,source,subjectTag}) {
 const c=validateContext(context);
 if(!okId(cid)||!sourceOk(source)||!hex64.test(subjectTag??'')) throw new Error('Invalid roll identity');
 return toHex(await digest(typed(0,te.encode(JSON.stringify([
  'xile:chamber:leaf:v1',c.contestId,c.scopeId,c.periodId,c.ruleVersion,c.rosterRevision,c.directoryRevision,source,cid,subjectTag,
 ])))));
}
export async function chamberBallotParent(left,right) {
 if(!hex64.test(left??'')||!hex64.test(right??'')) throw new Error('Invalid Merkle children');
 return toHex(await digest(typed(1,fromHex(left),fromHex(right))));
}
/** The registrar pads to the next power of 2; padding indices can never vote. */
export async function verifyChamberMembership({root,count,index,siblings,leaf}={}) {
 if(!hex64.test(root??'')||!hex64.test(leaf??'')||!validCount(count)||count<1||
    !Number.isSafeInteger(index)||index<0||index>=count||!Array.isArray(siblings)||
    siblings.length!==Math.ceil(Math.log2(count))||siblings.some(x=>!hex64.test(x??''))) return false;
 let h=leaf,k=index;
 for(const sibling of siblings) {
   h=k%2?await chamberBallotParent(sibling,h):await chamberBallotParent(h,sibling);
   k=Math.floor(k/2);
 }
 return safeEq(root,h);
}
const readBasis=`SELECT c.contest_id,c.scope_id,c.period_id,c.rule_version,c.roster_revision,c.directory_revision,c.frozen_world_ms,
 b.ballot_format,b.player_root,b.npc_root,b.player_registered,b.npc_registered
 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
 JOIN xile_chamber_ballot_seal s USING(contest_id) CROSS JOIN xile_world_now w
 WHERE c.contest_id=?1 AND c.polls_open_ms<=w.world_ms AND w.world_ms<c.polls_close_ms
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop q WHERE q.contest_id=c.contest_id)`;
const readNationalBasis=readBasis
 .replace('JOIN xile_chamber_ballot_seal s USING(contest_id) CROSS JOIN xile_world_now w',
 'JOIN xile_chamber_ballot_seal s USING(contest_id) JOIN xile_chamber_national_release n USING(contest_id) CROSS JOIN xile_world_now w')
 .replace('c.polls_open_ms<=w.world_ms AND w.world_ms<c.polls_close_ms',
 "n.poll_open_ms<=(CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END) AND (CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)<n.poll_close_ms");
const readPrior=`SELECT source,request_id,actor_tag,request_tag FROM xile_chamber_ballot_receipt WHERE contest_id=?1 AND cid=?2`;
const writeBallot=`INSERT INTO xile_chamber_ballot_cast
 (contest_id,cid,source,request_id,actor_tag,request_tag,checked_root,checked_roster_revision,checked_directory_revision,
  checked_ballot_format,independent_nomination_id,party_slate_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`;

const writeNationalBallot=writeBallot.replace('xile_chamber_ballot_cast','xile_chamber_national_station_cast')
 .replace('party_slate_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)','party_slate_id,checked_station_id,nonce) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');

function parse(input) {
 if(!input||typeof input!=='object'||Array.isArray(input)) return null;
 const keys=Object.keys(input);
 if(!keys.every(k=>['cid','requestId','independentNominationId','partySlateId'].includes(k))||
    !Object.hasOwn(input,'cid')||!Object.hasOwn(input,'requestId')) return null;
 const {cid,requestId,independentNominationId=null,partySlateId=null}=input;
 if(!okId(cid)||typeof requestId!=='string'||!uu.test(requestId)||
    (independentNominationId!==null&&(typeof independentNominationId!=='string'||!uu.test(independentNominationId)))||
    (partySlateId!==null&&!okId(partySlateId))||(independentNominationId===null&&partySlateId===null)) return null;
 return {cid,requestId:requestId.toLowerCase(),independentNominationId:independentNominationId?.toLowerCase()??null,partySlateId};
}
const sqRace=/xile_chamber_ballot_(duplicate|invalid_choice|stale_or_closed)/;
// Keys and verifier are server bindings; readProof retrieves a candidate Merkle
// proof from the registrar using the authenticated CID (never from HTTP).
export async function createChamberBallotRepository({db,verifier,authenticate,readProof,votingTagKey,memberTagKey,readNationalStation}={}) {
 if(!db||typeof db.prepare!=='function'||!verifier?.contest||typeof verifier.selectEligible!=='function'||
    typeof authenticate!=='function'||typeof readProof!=='function') throw new Error('Missing authoritative ballot bindings');
 if(votingTagKey instanceof Uint8Array&&memberTagKey instanceof Uint8Array&&votingTagKey.length===memberTagKey.length&&
    votingTagKey.every((x,i)=>x===memberTagKey[i])) throw new Error('Receipt and registrar keys must be separate');
 const sign=await hmac(votingTagKey), tagMember=await createChamberSubjectTagger(memberTagKey);
 const c=verifier.contest;
 const context=Object.freeze(validateContext({contestId:c.id,scopeId:c.scopeId,periodId:c.periodId,ruleVersion:c.ruleVersion,
  rosterRevision:c.rosterRevision,directoryRevision:c.directoryRevision}));
 return Object.freeze({
  async cast(input,authContext) {
   const value=parse(input);
   if(!value) return fail('INVALID_BALLOT_REQUEST',400);
   const actor=await authenticate(authContext);
   if(!sourceOk(actor?.source)||!okId(actor.principalId)) return fail('AUTHENTICATION_REQUIRED',401);
   const {cid,requestId,independentNominationId,partySlateId}=value;
   const sub=actor.source;
   const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
   const actorTag=await sign(['xile:chamber:receipt-actor:v1',sub,actor.principalId]);
   const requestTag=await sign(['xile:chamber:receipt-request:v1',actorTag,context.contestId,cid,requestId,independentNominationId,partySlateId]);
   const replay=async()=>{
    const prior=await primary.prepare(readPrior).bind(context.contestId,cid).first();
    if(!prior) return null;
    if(prior.source!==sub||!safeEq(prior.actor_tag,actorTag)) return fail('BALLOT_NOT_AUTHORIZED',403);
    return prior.request_id===requestId&&safeEq(prior.request_tag,requestTag)?success(true):fail('BALLOT_ALREADY_CAST',409);
   };
   const prior=await replay();
   if(prior) return prior;
   const b=await primary.prepare(readNationalStation?readNationalBasis:readBasis).bind(context.contestId).first();
   if(!b) return fail('BALLOT_NOT_OPEN',409);
   if(b.contest_id!==context.contestId||b.scope_id!==context.scopeId||b.rule_version!==context.ruleVersion||
      b.period_id!==context.periodId||b.roster_revision!==context.rosterRevision||
      b.directory_revision!==context.directoryRevision||b.frozen_world_ms!==c.frozenWorldMs||!modes.has(b.ballot_format))
       throw new Error('Authoritative ballot basis mismatch');
   if(independentNominationId&&partySlateId&&b.ballot_format!=='dual-lane-v1') return fail('INVALID_BALLOT_CHOICE',400);
   const root=b[sub==='player'?'player_root':'npc_root'],count=b[sub==='player'?'player_registered':'npc_registered'];
   if(!hex64.test(root??'')||!validCount(count)) throw new Error('Malformed sealed authority root');
   const elig=await verifier.selectEligible([cid]);
   if(elig?.length!==1||elig[0].cid!==cid||elig[0].eligible!==true||elig[0].source!==sub) return fail('BALLOT_NOT_AUTHORIZED',403);
   const proof=await readProof({context,cid,source:sub,root,count});
   const subjectTag=await tagMember({context,cid,source:sub,principalId:actor.principalId});
   const leaf=await chamberBallotLeaf({context,cid,source:sub,subjectTag});
   if(!proof||proof.context?.contestId!==context.contestId||proof.context?.scopeId!==context.scopeId||
      proof.context?.periodId!==context.periodId||proof.context?.ruleVersion!==context.ruleVersion||
      proof.context?.rosterRevision!==context.rosterRevision||proof.context?.directoryRevision!==context.directoryRevision||
      proof.cid!==cid||proof.source!==sub||proof.root!==root||proof.count!==count||
      !await verifyChamberMembership({root,count,leaf,index:proof.index,siblings:proof.siblings}))
       return fail('BALLOT_NOT_AUTHORIZED',403);
   const args=[context.contestId,cid,sub,requestId,actorTag,requestTag,root,context.rosterRevision,
     context.directoryRevision,b.ballot_format,independentNominationId,partySlateId];
   if(readNationalStation){
    const station=await readNationalStation({context,cid,source:sub,participantRoot:root,subjectTag});
    if(station?.contestId!==context.contestId||station.cid!==cid||station.source!==sub||
       station.rosterRevision!==context.rosterRevision||station.directoryRevision!==context.directoryRevision||
       station.participantRoot!==root||!okId(station.id))return fail('BALLOT_NOT_AUTHORIZED',403);
    args.push(station.id,toHex(crypto.getRandomValues(new Uint8Array(16))));
   }
   try {
    await primary.prepare(readNationalStation?writeNationalBallot:writeBallot).bind(...args).run();
   } catch(error) {
    const raced=await replay();
    if(raced) return raced;
    // This actor has a receipt under another CID. Never reveal the original character or vote.
    if(/UNIQUE constraint failed:\s*xile_chamber_ballot_receipt\.contest_id,\s*xile_chamber_ballot_receipt\.actor_tag(?=\s|:|$)/.test(String(error)))
      return fail('BALLOT_ALREADY_CAST',409);
    if(/xile_chamber_ballot_invalid_choice/.test(String(error))) return fail('INVALID_BALLOT_CHOICE',400);
    if(/national_station_(minute_full|service_pending)/.test(String(error)))return fail('POLLING_STATION_MINUTE_FULL',429);
    if(/national_station_register_full/.test(String(error)))return fail('POLLING_STATION_REGISTER_FULL',409);
    if(sqRace.test(String(error))) return fail('BALLOT_NOT_OPEN',409);
    throw error;
   }
   const stored=await replay();
   if(!stored?.ok) throw new Error('Ballot write did not produce its authorized receipt');
   return success(false);
  },
 });
}
