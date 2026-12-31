// Server-only operator candidate for existing R3 append-only clock control.
// This module does not authorize an operator, expose an HTTP endpoint, write
// any data, or trigger settlement. The exact statement is only for an already
// authorized, separately confirmed operator in the dedicated clock database.
const actionList=['pause','resume'];
const safeInt=x=>Number.isSafeInteger(x)&&x>=0;
const validAction=x=>actionList.includes(x);
const validIdentity=(actorUid,requestId)=>typeof actorUid==='string'&&actorUid.length>0&&
 actorUid.length<=160&&actorUid.trim()===actorUid&&typeof requestId==='string'&&
 /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(requestId);
const validRevision=x=>safeInt(x)&&x>0&&x<Number.MAX_SAFE_INTEGER;
export const r3TransitionSql=`INSERT INTO xile_world_clock_r3_control
(revision,actor_uid,request_id,op,anchor_server_ms,anchor_world_twice,anchor_motion_ms,run_num,paused)
SELECT s.revision+1,?2,?3,?4,MAX(s.server_ms,r.real_ms),s.world_twice,s.motion_ms,s.run_num,
 CASE ?4 WHEN 'pause' THEN 1 ELSE 0 END
FROM xile_world_clock_r3_now s CROSS JOIN xile_real_instant r
WHERE s.rational=1 AND s.revision=?1 AND s.run_num=?5
 AND ((?4='pause' AND s.paused=0) OR (?4='resume' AND s.paused=1))`;
const clockSql=`SELECT revision,rational,paused,run_num,rate_num,rate_den,server_ms,
world_twice,world_ms,motion_ms,anchor_server_ms,day_index,
(SELECT COUNT(*) FROM xile_world_clock_r3_control) history_rows,
(SELECT COUNT(*) FROM xile_world_segments) legacy_rows
FROM xile_world_clock_r3_now`;
function validSample(s){
 return s?.rational===1&&[0,1].includes(s.paused)&&[3,100].includes(s.run_num)&&s.rate_den===2&&
 s.rate_num===(s.paused?0:s.run_num)&&['revision','server_ms','world_twice','world_ms','motion_ms','anchor_server_ms','day_index','history_rows','legacy_rows'].every(k=>safeInt(s[k]))&&
 s.revision>0&&s.history_rows>0&&s.world_ms===Math.floor(s.world_twice/2)&&s.server_ms>=s.anchor_server_ms;
}
export async function readR3TransitionPreflight(db,{action,expectedRevision,expectedRunNum}={}){
 if(!validAction(action)||!validRevision(expectedRevision)||![3,100].includes(expectedRunNum))return {ok:false,code:'invalid-expectation'};
 try{
 const s=await db.prepare(clockSql).first();
 if(!validSample(s))return {ok:false,code:'clock-unavailable'};
 if(s.revision!==expectedRevision||s.run_num!==expectedRunNum||s.paused!==(action==='pause'?0:1))return {ok:false,code:'stale-expectation',revision:s.revision,paused:s.paused,runNum:s.run_num};
 return {ok:true,source:'existing-r3-clock-readonly',action,sample:s,confirmationRequired:true,writes:0};
 }catch{return {ok:false,code:'clock-unavailable'}}
}
export function prepareR3TransitionParams({action,expectedRevision,expectedRunNum,actorUid,requestId}={}){
 if(!validAction(action)||!validRevision(expectedRevision)||![3,100].includes(expectedRunNum)||!validIdentity(actorUid,requestId))
 throw new TypeError('invalid exact transition parameters');
 return Object.freeze([expectedRevision,actorUid,requestId,action,expectedRunNum]);
}
export async function readR3TransitionConfirmation(db,{action,expectedRevision,expectedRunNum,actorUid,requestId}={}){
 if(!validAction(action)||!validRevision(expectedRevision)||![3,100].includes(expectedRunNum)||!validIdentity(actorUid,requestId))return {ok:false,code:'invalid-expectation'};
 try{
 const r=await db.prepare(`SELECT revision,op,run_num,paused,anchor_server_ms,anchor_world_twice,anchor_motion_ms FROM xile_world_clock_r3_control WHERE request_id=?1 AND actor_uid=?2`).bind(requestId,actorUid).first();
 const s=await db.prepare(clockSql).first();
 if(!r||r.revision!==expectedRevision+1||r.op!==action||r.run_num!==expectedRunNum||r.paused!==(action==='pause'?1:0)||!validSample(s)||s.revision<r.revision||
 !['anchor_server_ms','anchor_world_twice','anchor_motion_ms'].every(k=>safeInt(r[k])))return {ok:false,code:'transition-not-confirmed'};
 // Concurrent later valid transitions do not erase the original receipt, but
 // cannot be represented as a currently active pause or resume.
 const current=s.revision===r.revision;
 if(current&&(s.anchor_server_ms!==r.anchor_server_ms||r.paused!==s.paused||r.run_num!==s.run_num||s.world_twice<r.anchor_world_twice||s.motion_ms<r.anchor_motion_ms||
 (r.paused===1&&(s.server_ms!==r.anchor_server_ms||s.world_twice!==r.anchor_world_twice||s.motion_ms!==r.anchor_motion_ms))||
 (r.paused===0&&(s.world_twice-r.anchor_world_twice!==(s.server_ms-r.anchor_server_ms)*r.run_num||s.motion_ms-r.anchor_motion_ms!==s.server_ms-r.anchor_server_ms))))return {ok:false,code:'clock-continuity-unconfirmed'};
 return {ok:true,receiptConfirmed:true,current,revision:r.revision,currentRevision:s.revision,paused:s.paused,receipt:r,sample:s,writes:0};
 }catch{return {ok:false,code:'clock-unavailable'}}
}
