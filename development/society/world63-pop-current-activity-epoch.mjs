// Source-only private owner for a NEW current model segment. No HTTP/router,
// no deployment configuration, no real world/asset/identity/economic writes.
// Real clock/read authority adapters must be wired and independently verified.
import {measurePopulationPartition,ACTIVITY_MAX_STEP_MS,ACTIVITY_STATE_POLICY,ACTIVITY_POLICY} from './world63-pop-national-daily-activity.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {admittedWorldClock} from './world-clock-contract.mjs';

export const CURRENT_SEGMENT_MODE='formal-population-current-segment-v1';
export const currentSegmentAuthority=Symbol('new current model segment owner only');
const S=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const strict=(x,keys)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const fieldKeys=['mode','scopeId','databaseHash','migrationApprovalReceipt','approvalReceipt',...pins,'baselineWorldVersion','baselineWorldMs','baselineClockRevision','baselineClockWorldMs','endWorldMs','issuedRealMs','expiresRealMs','simulationOnly','authorizesActualActivity','historicalGapPolicy','approvedPartitionCount','approvedInitializedCount','entries'];
const entryKeys=['stateId','receiptId','stateHash','initializationApprovalId','initializationApprovalHash','originDistrict','firstOrdinal','lastOrdinal','initializedCount','oldSequence','oldHash','oldThroughWorldMs','previousScopeId','currentSequence','currentHash','currentThroughWorldMs'];
const districts=new Map(populationIndexInfo().districts.map(x=>[x.district,x]));
export const CURRENT_REGISTRATION_CLOCK_POLICY='committed-head-only';
const committedRegistration=s=>s?.registrationClockPolicy===CURRENT_REGISTRATION_CLOCK_POLICY;
const signedKeys=s=>committedRegistration(s)?[...fieldKeys,'registrationClockPolicy']:fieldKeys;
const exactCommittedHead=(w,s)=>w?.epoch_id===s.epochId&&w.epoch_at===s.epochAt&&w.world_version===s.baselineWorldVersion&&w.world_ms===s.baselineWorldMs;
const stableEntries=x=>x.entries.map(e=>entryKeys.map(k=>e[k]));
const tuple=x=>signedKeys(x).map(k=>k==='entries'?stableEntries(x):x[k]);
export const currentSegmentSigningBytes=x=>new TextEncoder().encode(JSON.stringify(tuple(x)));
const hex=a=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join('');
const dehex=s=>Uint8Array.from(s.match(/../g),x=>Number.parseInt(x,16));
const hashBytes=async b=>hex(await crypto.subtle.digest('SHA-256',b));
const hash=async x=>hashBytes(new TextEncoder().encode(JSON.stringify(x)));
export const currentSegmentScopeDigest=x=>hashBytes(currentSegmentSigningBytes(x));
const P=(x)=>Object.fromEntries(pins.map(k=>[k,x[k]]));
const same=(x,y,keys)=>keys.every(k=>x?.[k]===y?.[k]);
const flag={simulationOnly:true,formalPresence:false,rightsAuthority:false,actualEmploymentAdded:0,actualAttendanceAdded:0,actualPurchasesAdded:0,actualAssetWrites:0,actualOccupancyWrites:0,worldClockWrites:0,historicalGapPolicy:'not-simulated'};
const deny=(code,extra={})=>({ok:false,code,...flag,...extra});
const ok=(code,extra={})=>({ok:true,code,...flag,...extra});
const bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
function validEntry(e,s){const d=districts.get(e?.originDistrict);return strict(e,entryKeys)&&d&&H(e.stateId)&&H(e.receiptId)&&H(e.stateHash)&&S(e.initializationApprovalId)&&H(e.initializationApprovalHash)&&N(e.firstOrdinal,d.ordinalFirst,d.ordinalLast)&&N(e.lastOrdinal,e.firstOrdinal,Math.min(d.ordinalLast,e.firstOrdinal+511))&&N(e.initializedCount,1,e.lastOrdinal-e.firstOrdinal+1)&&N(e.oldSequence,1)&&H(e.oldHash)&&N(e.oldThroughWorldMs,s.epochAt,s.baselineWorldMs)&&((e.previousScopeId===null&&e.currentSequence===0&&e.currentHash===null&&e.currentThroughWorldMs===s.baselineWorldMs)||(S(e.previousScopeId)&&e.previousScopeId!==s.scopeId&&N(e.currentSequence)&&H(e.currentHash)&&N(e.currentThroughWorldMs,e.oldThroughWorldMs,s.baselineWorldMs)))}
function validScope(s,at){
 if(!strict(s,[...signedKeys(s),'scopeDigest','signatureHex'])||s.mode!==CURRENT_SEGMENT_MODE||!S(s.scopeId)||!H(s.databaseHash)||!S(s.migrationApprovalReceipt)||!S(s.approvalReceipt)||!S(s.epochId)||!N(s.epochAt,1)||pins.slice(2).some(k=>!H(s[k]))||!N(s.baselineWorldVersion,1)||!N(s.baselineWorldMs,s.epochAt)||!N(s.baselineClockRevision)||!N(s.baselineClockWorldMs,s.baselineWorldMs,s.baselineWorldMs+300000)||!N(s.endWorldMs,s.baselineWorldMs+1,s.baselineWorldMs+86400000)||!N(s.issuedRealMs,1)||!N(s.expiresRealMs,s.issuedRealMs+1,s.issuedRealMs+21600000)||s.issuedRealMs>at||at>=s.expiresRealMs||s.simulationOnly!==true||s.authorizesActualActivity!==false||s.historicalGapPolicy!=='not-simulated'||!H(s.scopeDigest)||!(/^[a-f0-9]{128}$/.test(s.signatureHex)))return false;
 if(!Array.isArray(s.entries)||!N(s.approvedPartitionCount,1,1322)||s.approvedPartitionCount!==s.entries.length||!N(s.approvedInitializedCount,1,599999))return false;
 if(committedRegistration(s)&&s.entries.some(e=>e.previousScopeId===null||e.currentSequence<=0))return false;
 if(s.entries.some((e,i)=>!validEntry(e,s)||i>0&&s.entries[i-1].lastOrdinal>=e.firstOrdinal)||new Set(s.entries.map(e=>e.stateId)).size!==s.entries.length||new Set(s.entries.map(e=>e.receiptId)).size!==s.entries.length||s.entries.reduce((n,e)=>n+e.initializedCount,0)!==s.approvedInitializedCount)return false;
 return true
}
const pinsToSql={epochId:'epoch_id',epochAt:'epoch_at',manifestId:'manifest_id',sourceIdentityRoot:'source_identity_root',allocationHash:'allocation_hash',baseRangePlanHash:'base_range_plan_hash',appendTrancheId:'append_tranche_id'};
const stored=['state_id','receipt_id','state_hash','activity_approval_id','approval_hash','sequence','previous_hash','from_world_ms','through_world_ms','world_version','processed_world_ms','clock_world_ms','clock_revision','approved_real_ms','active_count','overlay_count','current_overlay_ordinals','overlay_digest','activity_ms_json','current_activity_json'];
const rowHash=(r,policy)=>hash([policy,...stored.map(k=>r[k])]);
const baselineCols=['scope_id','scope_digest','scope_json','signature_hex',...pins.map(k=>pinsToSql[k]),'baseline_world_version','baseline_world_ms','baseline_clock_revision','baseline_clock_world_ms','end_world_ms','issued_real_ms','expires_real_ms','opened_real_ms','approved_partition_count','approved_initialized_count'];
const baselineSQL='INSERT INTO world63_pop_current_activity_epoch_v1('+baselineCols.join(',')+') VALUES('+baselineCols.map(()=>'?').join(',')+')';
const tickCols=stored.slice();tickCols.splice(7,0,'tick_hash');
const tickSQL='INSERT INTO world63_pop_current_activity_tick_v1('+tickCols.join(',')+') VALUES('+tickCols.map(()=>'?').join(',')+')';
const canonScope=s=>JSON.stringify(Object.fromEntries([...signedKeys(s),'scopeDigest','signatureHex'].map(k=>[k,k==='entries'?s.entries.map(e=>Object.fromEntries(entryKeys.map(x=>[x,e[x]]))):s[k]])));
const baselineValues=(s,at)=>[s.scopeId,s.scopeDigest,canonScope(s),s.signatureHex,...pins.map(k=>s[k]),s.baselineWorldVersion,s.baselineWorldMs,s.baselineClockRevision,s.baselineClockWorldMs,s.endWorldMs,s.issuedRealMs,s.expiresRealMs,at,s.approvedPartitionCount,s.approvedInitializedCount];
const headSQL='SELECT * FROM world63_pop_current_activity_tick_v1 WHERE state_id=? ORDER BY sequence DESC LIMIT 1',oldHeadSQL='SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=? ORDER BY sequence DESC LIMIT 1';
const worldSQL="SELECT w.version world_version,json_extract(w.body,'$.now') world_ms,e.request_id epoch_id,e.world_ms epoch_at FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
function clockOf(v){try{const c=admittedWorldClock(v,{dual:true});return !c.paused&&N(c.revision)&&N(c.worldMs,1)?c:null}catch{return null}}
function worldMatches(w,s,c){return w?.epoch_id===s.epochId&&w.epoch_at===s.epochAt&&N(w.world_version,s.baselineWorldVersion)&&N(w.world_ms,s.baselineWorldMs)&&!!c&&N(c.revision,s.baselineClockRevision)&&N(c.worldMs,Math.max(w.world_ms,s.baselineClockWorldMs))&&c.worldMs-w.world_ms<=300000}
function validPartition(p,s,e,w){
 const d=districts.get(e.originDistrict),n=e.lastOrdinal-e.firstOrdinal+1;if(p?.ok!==true||p.rightsAuthority!==false||p.policyId!==ACTIVITY_STATE_POLICY||!same(p,s,pins)||!same(p,e,['stateId','receiptId','stateHash','initializationApprovalId','initializationApprovalHash','originDistrict','firstOrdinal','lastOrdinal'])||p.count!==n||p.baselineCity!==d.city||!H(p.sourceDigest)||!H(p.currentOverlayDigest)||!N(p.initializationWorldMs,s.epochAt,s.baselineWorldMs)||!N(p.sourceObservedWorldMs,p.initializationWorldMs,w.world_ms)||p.worldVersion!==w.world_version||p.processedWorldMs!==w.world_ms)return false;
 const bs=[p.initializedBitmap,p.adultBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap],len=Math.ceil(n/8);if(bs.some(b=>!(b instanceof Uint8Array)||b.length!==len)||!Array.isArray(p.currentOverlayOrdinals))return false;
 let initialized=0,overlay=[];for(let i=0;i<len*8;i++){if(i>=n){if(bs.some(b=>bit(b,i)))return false;continue}if(bit(bs[0],i)&&bit(bs[2],i)||bit(bs[1],i)&&!bit(bs[0],i))return false;if(bit(bs[0],i))initialized++;if(bit(bs[3],i))overlay.push(e.firstOrdinal+i)}
 return initialized===e.initializedCount&&JSON.stringify(overlay)===JSON.stringify(p.currentOverlayOrdinals)
}
// Never return the large immutable scope JSON to a Worker. Compare its exact
// canonical bytes inside SQLite and return only small metadata. This retains
// complete row equality, not merely a claimed digest or partial projection.
const baselineMetadataCols=baselineCols.filter(k=>k!=='scope_json');
const readBaseline=(db,id,s)=>db.prepare('SELECT '+baselineMetadataCols.join(',')+',CASE WHEN scope_json = ? COLLATE BINARY THEN 1 ELSE 0 END exact_scope_json FROM world63_pop_current_activity_epoch_v1 WHERE scope_id=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=?)').bind(canonScope(s),id,id).first();
function rowMatchesScope(r,s){return r&&r.exact_scope_json===1&&same(r,{scope_id:s.scopeId,scope_digest:s.scopeDigest,signature_hex:s.signatureHex,...Object.fromEntries(pins.map(k=>[pinsToSql[k],s[k]])),baseline_world_version:s.baselineWorldVersion,baseline_world_ms:s.baselineWorldMs,baseline_clock_revision:s.baselineClockRevision,baseline_clock_world_ms:s.baselineClockWorldMs,end_world_ms:s.endWorldMs,issued_real_ms:s.issuedRealMs,expires_real_ms:s.expiresRealMs,approved_partition_count:s.approvedPartitionCount,approved_initialized_count:s.approvedInitializedCount},baselineMetadataCols.filter(k=>k!=='opened_real_ms'))}
// Source-only compatibility for independent trusted callers without the
// compiled private scope. Bounded responses reassemble exact immutable JSON;
// the normal production host always supplies its already signed private scope.
async function readScopeByChunks(db,id){
 const meta=await db.prepare('SELECT length(scope_json) chars,scope_digest FROM world63_pop_current_activity_epoch_v1 WHERE scope_id=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=?)').bind(id,id).first();
 if(!meta||!N(meta.chars,1,1500000)||!H(meta.scope_digest))return null;
 const chunks=[];for(let pos=1;pos<=meta.chars;pos+=32768){const r=await db.prepare('SELECT substr(scope_json,?,?) part FROM world63_pop_current_activity_epoch_v1 WHERE scope_id=? AND scope_digest=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=?)').bind(pos,32768,id,meta.scope_digest,id).first();if(typeof r?.part!=='string'||!r.part.length)return null;chunks.push(r.part)}
 const json=chunks.join('');if(Array.from(json).length!==meta.chars)return null;const s=JSON.parse(json);return s?.scopeId===id&&s.scopeDigest===meta.scope_digest?s:null
}
async function runBatch(db,stmts){try{const r=await db.batch(stmts);return r?.length===stmts.length&&r.every(x=>x?.success===true&&x.meta?.changes===1)}catch{return false}}
async function parallelMap(rows,f){const out=[];for(let i=0;i<rows.length;i+=4)out.push(...await Promise.all(rows.slice(i,i+4).map(f)));return out}
export function createCurrentModelSegmentOwner({deploymentApproval=null,privateScope=null,readVerifiedDatabaseIdentity,readInitializedPartition,readInitializedPartitions,readClock,now=()=>Date.now()}={}){
 // deploymentApproval is a compiled trusted pin, never a user request or mutable env assertion.
 const approved=async(env,s,verifyAt=now())=>{if(!env?.XILE_DB?.batch||!deploymentApproval||deploymentApproval.mode!==CURRENT_SEGMENT_MODE||deploymentApproval.verifiedFormalDatabase!==true||!H(deploymentApproval.publicKeyHex)||deploymentApproval.scopeDigest!==s?.scopeDigest||deploymentApproval.databaseHash!==s.databaseHash||typeof readVerifiedDatabaseIdentity!=='function'||!validScope(s,verifyAt)||await currentSegmentScopeDigest(s)!==s.scopeDigest)return false;const proof=await readVerifiedDatabaseIdentity(env);if(proof?.verified!==true||proof.databaseHash!==s.databaseHash)return false;try{const key=await crypto.subtle.importKey('raw',dehex(deploymentApproval.publicKeyHex),'Ed25519',false,['verify']);return await crypto.subtle.verify('Ed25519',key,dehex(s.signatureHex),currentSegmentSigningBytes(s))}catch{return false}};
 const knownGap=s=>({approvedPartitions:s.approvedPartitionCount,approvedInitializedCount:s.approvedInitializedCount,baselineWorldMs:s.baselineWorldMs,historicalGapExcludedPartitionCount:s.entries.filter(e=>e.previousScopeId===null&&e.oldThroughWorldMs<s.baselineWorldMs).length,renewedPartitionCount:s.entries.filter(e=>e.previousScopeId!==null).length,historicalGapModeledPersonMs:0,historyReplayed:false});
 async function open(env,s,authority){
  if(authority!==currentSegmentAuthority||typeof readClock!=='function'||!s)return deny('authority-invalid');
  try{if(!await approved(env,s))return deny('signed-scope-unverified');const db=env.XILE_DB,r=await readBaseline(db,s.scopeId,s);
   if(r)return rowMatchesScope(r,s)?ok('baseline-already-durable-no-resubmit',{...knownGap(s),confirmedNewBaselines:0,confirmedNewTicks:0}):deny('baseline-collision');
   const w=await db.prepare(worldSQL).first();if(!exactCommittedHead(w,s))return deny('current-world-head-not-exact');
   // A committed-only renewal registers existing durable receipts, not elapsed
   // activity. D1 trigger rechecks committed head, predecessor and old/current cursor.
   // It does not need a live or caught-up clock, nor cause economic settlement.
   if(!committedRegistration(s)){
    const c=clockOf(await readClock(env));if(!worldMatches(w,s,c)||c.revision!==s.baselineClockRevision)return deny('current-world-head-not-exact');
    const next=clockOf(await readClock(env));if(!next||next.revision!==c.revision||next.worldMs<c.worldMs||!worldMatches(w,s,next))return deny('scope-or-clock-changed');
   }
   if(!await approved(env,s))return deny('scope-or-clock-changed');
   const at=now();
   const nominal=await runBatch(db,[db.prepare(baselineSQL).bind(...baselineValues(s,at))]),stored=await readBaseline(db,s.scopeId,s);
   return rowMatchesScope(stored,s)?ok(nominal?'baseline-opened-no-history-ticks':'baseline-durable-recovered-no-resubmit',{...knownGap(s),confirmedNewBaselines:nominal?1:null,confirmedNewTicks:0}):deny('baseline-write-not-confirmed',{noResubmit:true,confirmedNewBaselines:null,confirmedNewTicks:0})
  }catch{return deny('baseline-unavailable',{noResubmit:true})}
 }
 async function advanceWave(env,q,authority){
  if(authority!==currentSegmentAuthority||typeof readInitializedPartition!=='function'||typeof readClock!=='function'||!strict(q,['scopeId','partitions'])||!S(q.scopeId)||!Array.isArray(q.partitions)||!q.partitions.length||q.partitions.length>12||q.partitions.some(e=>!strict(e,['receiptId','expectedSequence'])||!H(e.receiptId)||!N(e.expectedSequence))||new Set(q.partitions.map(e=>e.receiptId)).size!==q.partitions.length)return deny('wave-authority-or-shape-invalid');
  try{const db=env.XILE_DB,s=privateScope??await readScopeByChunks(db,q.scopeId);if(!s||s.scopeId!==q.scopeId)return deny('baseline-missing-or-revoked');if(!await approved(env,s))return deny('signed-scope-unverified');const b=await readBaseline(db,q.scopeId,s);if(!b)return deny('baseline-missing-or-revoked');if(!rowMatchesScope(b,s))return deny('signed-scope-unverified');
   const w=await db.prepare(worldSQL).first(),c=clockOf(await readClock(env));if(!worldMatches(w,s,c))return deny('current-clock-head-unverified');
   const entries=new Map(s.entries.map(e=>[e.receiptId,e])),at=now(),requests=q.partitions.map(req=>({req,e:entries.get(req.receiptId)}));
   if(requests.some(x=>!x.e))return deny('partition-not-in-current-segment',{noResubmit:true,confirmedNewTicks:0,confirmedDurableTicks:0});
   // Use only the existing original initializer's verified grouped reader.
   // Each group gets one fresh signed archive verification and one exact D1
   // snapshot containing every lane's original state and canonical overlays.
   // Never replace an unavailable group with cached state or an assumed world head.
   const groups=[];for(let i=0;i<requests.length;i+=3)groups.push(requests.slice(i,i+3));
   const qs=groups.map(g=>g.map(x=>({...P(s),receiptId:x.e.receiptId})));
   const batch=typeof readInitializedPartitions==='function';
   let sourceGroups;
   if(batch){
    sourceGroups=await parallelMap(qs,async group=>{
     if(group.length===1)return [await readInitializedPartition(env,group[0])];
     const result=await readInitializedPartitions(env,group);
     return Array.isArray(result)&&result.length===group.length?result:group.map(()=>null);
    });
   }else{
    // Preserve the original single-reader contract for existing isolated callers.
    const singles=await parallelMap(qs.flat(),query=>readInitializedPartition(env,query));
    sourceGroups=groups.map((_,i)=>singles.slice(i*3,i*3+3));
   }
   const sources=sourceGroups.flat(),sourceValid=sources.length===requests.length&&requests.every((x,i)=>validPartition(sources[i],s,x.e,w));
   if(!sourceValid){
    // No write was even prepared. If the real committed head advanced while
    // the source read was outstanding, distinguish that verified event from
    // a stationary-head source proof failure; never auto-repeat this request.
    const observed=await db.prepare(worldSQL).first();
    const changed=!!observed&&same(w,observed,['epoch_id','epoch_at'])&&N(observed.world_version,w.world_version)&&N(observed.world_ms,w.world_ms)&&!same(w,observed,['world_version','world_ms']);
    return deny(changed?'current-source-head-changed-before-write':'initialized-source-unverified',{noResubmit:true,confirmedNewTicks:0,confirmedDurableTicks:0,preWriteHeadChanged:changed,sourceVerification:'not-confirmed',expectedWorldVersion:w.world_version,observedWorldVersion:observed?.world_version??null,groupedSourceRead:batch});
   }
   const prep=await parallelMap(requests.map((x,i)=>({...x,p:sources[i]})),async({req,e,p})=>{
    const old=await db.prepare(oldHeadSQL).bind(e.stateId).first();if(!old||!same(old,{state_id:e.stateId,receipt_id:e.receiptId,state_hash:e.stateHash,sequence:e.oldSequence,tick_hash:e.oldHash,through_world_ms:e.oldThroughWorldMs},['state_id','receipt_id','state_hash','sequence','tick_hash','through_world_ms'])||await rowHash(old,ACTIVITY_POLICY)!==e.oldHash)return {error:'old-head-changed-or-unverified'};
    const h=await db.prepare(headSQL).bind(e.stateId).first(),seq=h?.sequence??0;
    if(h&&(!same(h,{state_id:e.stateId,receipt_id:e.receiptId,state_hash:e.stateHash},['state_id','receipt_id','state_hash'])||await rowHash(h,CURRENT_SEGMENT_MODE)!==h.tick_hash||h.world_version>w.world_version||h.processed_world_ms>w.world_ms||h.clock_revision>c.revision||h.clock_world_ms>c.worldMs))return {error:'current-head-unverified-or-regressed'};
    if((h&&h.activity_approval_id!==s.scopeId&&(h.sequence!==e.currentSequence||h.tick_hash!==e.currentHash||h.through_world_ms!==e.currentThroughWorldMs))||(!h&&e.currentSequence!==0))return {error:'renewal-anchor-mismatch'};
    if(req.expectedSequence!==seq)return {error:'current-head-conflict'};
    const from=h?.through_world_ms??e.currentThroughWorldMs,through=Math.min(w.world_ms,c.worldMs,s.endWorldMs,from+ACTIVITY_MAX_STEP_MS);
    if(from<e.currentThroughWorldMs||from>through)return {error:'current-window-regressed'};
    if(through===from)return {unchanged:true,receiptId:e.receiptId,sequence:seq,throughWorldMs:from};
    const m=measurePopulationPartition(p,from,through),r={state_id:e.stateId,receipt_id:e.receiptId,state_hash:e.stateHash,activity_approval_id:s.scopeId,approval_hash:s.scopeDigest,sequence:seq+1,previous_hash:h?.tick_hash??e.currentHash??s.scopeDigest,from_world_ms:from,through_world_ms:through,world_version:w.world_version,processed_world_ms:w.world_ms,clock_world_ms:c.worldMs,clock_revision:c.revision,approved_real_ms:at,active_count:m.activeCount,overlay_count:p.currentOverlayOrdinals.length,current_overlay_ordinals:JSON.stringify(p.currentOverlayOrdinals),overlay_digest:p.currentOverlayDigest,activity_ms_json:JSON.stringify(m.activityMs),current_activity_json:JSON.stringify(m.currentActivityCounts)};
    r.tick_hash=await rowHash(r,CURRENT_SEGMENT_MODE);return {r}
   });
   if(prep.some(v=>v.error))return deny(prep.find(v=>v.error).error,{noResubmit:true});
   const rows=prep.filter(v=>v.r).map(v=>v.r),unchanged=prep.filter(v=>v.unchanged);if(!rows.length)return ok('up-to-date-or-bound-exhausted',{confirmedNewTicks:0,confirmedDurableTicks:0,unchanged,...knownGap(s)});
   const next=clockOf(await readClock(env)),w2=await db.prepare(worldSQL).first();
   const clockStillAdmissible=!!next&&next.revision===c.revision&&next.worldMs>=c.worldMs&&worldMatches(w2,s,next);
   const stillApproved=clockStillAdmissible&&await approved(env,s);
   if(!stillApproved||!same(w,w2,['world_version','world_ms','epoch_id','epoch_at'])){
    const safeHeadChange=stillApproved&&w2.epoch_id===w.epoch_id&&w2.epoch_at===w.epoch_at&&w2.world_version>w.world_version&&w2.world_ms>=w.world_ms;
    return deny('current-scope-or-clock-changed-before-commit',{noResubmit:true,confirmedNewTicks:0,confirmedDurableTicks:0,preWriteHeadChanged:safeHeadChange,...(safeHeadChange?{expectedWorldVersion:w.world_version,observedWorldVersion:w2.world_version}:{})});
   }
   const nominal=await runBatch(db,rows.map(r=>db.prepare(tickSQL).bind(...tickCols.map(k=>r[k]))));
   const durable=await parallelMap(rows,async r=>{const found=await db.prepare('SELECT * FROM world63_pop_current_activity_tick_v1 WHERE state_id=? AND sequence=?').bind(r.state_id,r.sequence).first();return found&&found.tick_hash===r.tick_hash&&await rowHash(found,CURRENT_SEGMENT_MODE)===r.tick_hash?found:null});
   if(!durable.every(Boolean))return deny('current-wave-write-unconfirmed',{noResubmit:true,confirmedNewTicks:null,confirmedDurableTicks:null});
   const after=await db.prepare(worldSQL).first(),headAdvanced=!same(w,after,['world_version','world_ms','epoch_id','epoch_at']);
   return ok(nominal?'current-wave-committed':'current-wave-durable-recovered-no-resubmit',{confirmedNewTicks:nominal?rows.length:null,confirmedDurableTicks:rows.length,activeModelActorsAtTicks:durable.reduce((n,x)=>n+x.active_count,0),modeledPersonMs:durable.reduce((n,x)=>n+JSON.parse(x.activity_ms_json).reduce((a,b)=>a+b,0),0),ticks:durable.map(x=>({receiptId:x.receipt_id,sequence:x.sequence,tickHash:x.tick_hash,fromWorldMs:x.from_world_ms,throughWorldMs:x.through_world_ms,activeModelActors:x.active_count})),unchanged,headAdvanced,noResubmit:headAdvanced||!nominal,...knownGap(s)})
  }catch{return deny('current-wave-unavailable',{noResubmit:true})}
 }
 async function inspect(env,s,authority){if(authority!==currentSegmentAuthority)return deny('authority-invalid');try{if(!await approved(env,s))return deny('signed-scope-unverified');const b=await readBaseline(env.XILE_DB,s.scopeId,s);if(b&&!rowMatchesScope(b,s))return deny('baseline-collision');return ok('verified-current-scope',{scopeOpened:!!b})}catch{return deny('signed-scope-unverified')}}
 async function inspectDurable(env,s,authority){
  // Verify an immutable open receipt at its actual recorded opening time only.
  // This is strictly read-only evidence after expiry; never reused for writes.
  if(authority!==currentSegmentAuthority||!s||now()<s.expiresRealMs)return deny('expired-durable-read-authority-invalid');
  try{const b=await readBaseline(env.XILE_DB,s.scopeId,s);if(!rowMatchesScope(b,s)||!N(b.opened_real_ms,s.issuedRealMs,s.expiresRealMs-1)||!await approved(env,s,b.opened_real_ms))return deny('expired-durable-baseline-unverified');return ok('verified-expired-durable-baseline',{...knownGap(s),expired:true,readOnly:true})}catch{return deny('expired-durable-baseline-unverified')}
 }
 return Object.freeze({open,advanceWave,inspect,inspectDurable})
}
