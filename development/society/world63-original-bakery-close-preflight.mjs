// Server-only preflight for original single bakery contract; no change to owner
// authorization or write path. Results are booleans/status only, never IDs.
const E='national-initial-world.formal.v2',AT=1802479753842,O=46,F='402',SITE='district-33-6:1/base-0',START=1804741582031,END=1804755982031;
const HASH='804140a52677750bcf5166c47b6c125f13a868de0cfaa278ca0a5a3ea625ba68';
const enc=x=>new TextEncoder().encode(JSON.stringify(x)), hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join(''),sha=async x=>hex(await crypto.subtle.digest('SHA-256',enc(x)));
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const stateHash=async x=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x))));
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(), safe=x=>Number.isSafeInteger(x)&&x>=0;
const result=(status,extra={})=>({status,authorizesClose:false,authorizesPay:false,attendanceConfirmed:false,positionChanged:false,writes:0,...extra});
export const originalBakeryCloseReadAuthority=Symbol('original bakery close preflight read only');
export function createOriginalBakeryClosePreflight({readClock,expectedHistoricalHash=HASH}={},authority){
 if(authority!==originalBakeryCloseReadAuthority||typeof readClock!=='function')return null;
 return async db=>{
 try{
 const row=await get(db,`SELECT w.version, json_extract(w.body,'$.now') AS now,m.cid,m.generation,m.revision,m.current_json,m.state_hash,m.last_request,m.last_world_ms,d.scope_hash,d.post_receipt,d.actor_receipt,j.request_id choice,j.employer_id,j.site_id,f.body firm,
  (SELECT count(*) FROM world63_formal_job_choice_receipts x WHERE x.epoch_id=m.epoch_id AND x.epoch_at=m.epoch_at AND x.ordinal=m.ordinal AND x.outcome='candidate-selected' AND x.firm_key='402' AND x.shift_start=? AND x.shift_end=?) candidate_count
 FROM society_world w JOIN society_pop_members m ON m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.generation=1 AND m.source_kind='generated-npc'
 JOIN world63_formal_entry_actor_decisions d ON d.epoch_id=m.epoch_id AND d.epoch_at=m.epoch_at AND d.ordinal=m.ordinal AND d.cid=m.cid AND d.generation=m.generation
 JOIN world63_formal_job_choice_receipts j ON j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=m.generation AND j.post_receipt=d.post_receipt AND j.outcome='candidate-selected' AND j.firm_key=? AND j.site_id=? AND j.role_key='base:0' AND j.shift_start=? AND j.shift_end=? AND j.wage_quote=12
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=j.firm_key
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`,START,END,E,AT,O,F,SITE,START,END);
 if(!row||row.candidate_count!==1||!safe(row.version)||!safe(row.now))return result('historical-source-unverified');
 const assignment='entry-assignment:'+await sha([row.post_receipt,row.site_id]), request='entry-leave:'+await sha([row.actor_receipt,assignment]);
 if(await sha([E,AT,O,row.cid,1,assignment,row.choice,F,'base:0',row.employer_id])!==expectedHistoricalHash)return result('historical-subject-mismatch');
 const state=JSON.parse(row.current_json),firm=JSON.parse(row.firm);
 if(await stateHash(state)!==row.state_hash)return result('member-state-unverified');
 const post=firm.formalPopPosts?.find(p=>p.requestId===row.post_receipt&&p.ordinal===O&&p.siteId===SITE&&p.budgetPlan?.scopeHash===row.scope_hash&&p.shiftEnd===END);
 if(!post)return result('original-post-unverified');
 const hist=await get(db,`SELECT revision,event_type,request_id,world_ms,next_state_hash FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=1 AND request_id=?`,E,AT,O,row.cid,row.last_request);
 if(!hist||hist.revision!==row.revision||hist.world_ms!==row.last_world_ms||hist.next_state_hash!==row.state_hash)return result('member-event-unverified');
 const old=await get(db,`SELECT revision FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=1 AND event_type='appointment' AND json_extract(next_state_json,'$.occupation.assignmentId')=?`,E,AT,O,row.cid,assignment);
 if(!old||old.revision>row.revision)return result('appointment-unverified');
 const leave=await get(db,`SELECT event_type,world_ms,revision,json_extract(payload_json,'$.data.assignmentId') assignment FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=1 AND request_id=?`,E,AT,O,row.cid,request);
 if(leave)return leave.event_type==='leave'&&leave.revision>old.revision&&leave.world_ms>=END&&leave.assignment===assignment?result('canonical-closure-already-committed',{worldVersion:row.version}):result('closure-receipt-conflict');
 if(state.occupation?.assignmentId!==assignment||state.attendance?.duty==='on-duty'||state.lifeState!=='active')return result('unrelated-assignment-or-duty-owner-required');
 if(row.now<END)return result('contract-not-ended',{worldVersion:row.version,historicalSourceVerified:true,closureBusinessClockVerified:false});
 const clock=await readClock();
 if(clock?.paused!==false||!safe(clock.worldMs)||clock.worldMs<row.now||clock.worldMs-row.now>300000)return result('clock-unverified',{worldVersion:row.version,historicalSourceVerified:true,closureBusinessClockVerified:false,requiresOriginalSignedScope:true});
 const current=await get(db,`SELECT w.version,m.revision,m.state_hash FROM society_world w JOIN society_pop_members m ON m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? WHERE w.singleton=1`,E,AT,O);
 if(!current||current.version!==row.version||current.revision!==row.revision||current.state_hash!==row.state_hash)return result('source-advanced-retry');
 return result('ready-for-existing-signed-closure',{worldVersion:row.version,historicalSourceVerified:true,closureBusinessClockVerified:true,contractEnded:true,requiresOriginalSignedScope:true});
 }catch{return result('source-unavailable')}
 }
}
