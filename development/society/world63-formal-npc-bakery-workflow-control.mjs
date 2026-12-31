// Default-OFF owner-only HTTP adapter. No runtime wiring or secrets. A verified
// signed server scope is mandatory even for inspection; same original pin as
// zero opening. Only fixed stages, never arbitrary actor or funds selectors.
import {createBakeryWorkflow,bakeryWorkflowAuthority} from './world63-formal-npc-bakery-workflow.mjs';
const SITE='district-33-6:1/base-0',EPOCH='national-initial-world.formal.v2',AT=1802479753842,ORDINAL=46,FIRM='402',ROLE='base:0',HASH='804140a52677750bcf5166c47b6c125f13a868de0cfaa278ca0a5a3ea625ba68';
export const formalBakeryWorkflowControlPath='/api/world/world63/society/formal-npc-bakery-work/control';
const ORIGIN='https://xn--fjqs1p.shop',MODES=new Map(['inspect','reserve','walk','produce','complete','pay'].map(x=>['owner-approved-bakery-'+x+'-v1',x]));
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const reply=(v,s=200)=>Response.json(v,{status:s,headers});
const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),x=>x.toString(16).padStart(2,'0')).join('');
const F=(db,s,...a)=>db.prepare(s).bind(...a).first();
export function createFormalBakeryWorkflowControl({authorize,readApprovedScope,readScene,readApprovedBudget}={}){
 return async (r,env)=>{
  const stage=MODES.get(env.WORLD63_FORMAL_BAKERY_WORK_MODE);if(!stage)return reply({error:'not-open'},404);
  const u=new URL(r.url);if(u.origin!==ORIGIN||u.pathname!==formalBakeryWorkflowControlPath||u.search||!['GET','POST'].includes(r.method))return reply({error:'invalid-request'},400);
  if(typeof authorize!=='function'||typeof readApprovedScope!=='function'||typeof readScene!=='function'||typeof readApprovedBudget!=='function')return reply({error:'owner-contract-unavailable'},503);
  try{
   const uid=await authorize(r,env);if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return reply({error:'not-authorized'},403);
   const scope=await readApprovedScope(env,{stage,ownerUid:uid,ordinal:ORDINAL,subjectHash:HASH});
   if(!scope||scope.verified!==true||scope.operation!==stage||scope.subjectHash!==HASH||scope.epochId!==EPOCH||scope.epochAt!==AT||scope.ordinal!==ORDINAL||scope.firmKey!==FIRM||scope.roleKey!==ROLE||scope.siteId!==SITE||scope.amount!==12)return reply({error:'signed-scope-not-verified'},403);
   if(r.method==='POST'){
    if(r.headers.get('origin')!==ORIGIN||r.headers.get('content-type')!=='application/json'||r.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({error:'invalid-request'},403);
    const raw=await r.text();if(raw.length>80)return reply({error:'invalid-request'},400);
    let body;try{body=JSON.parse(raw)}catch{return reply({error:'invalid-request'},400)}if(!body||Object.keys(body).length!==1||body.op!==stage||stage==='inspect')return reply({error:'operation-not-open'},403);
   }
   const db=env.XILE_DB,m=await F(db,"SELECT m.cid,m.generation,m.revision,json_extract(m.current_json,'$.occupation.assignmentId') assignment,j.request_id choice,j.firm_key,j.role_key,j.employer_id,j.site_id,j.wage_quote,j.shift_start,j.shift_end,json_extract(m.current_json,'$.attendance.duty') attendance FROM society_pop_members m JOIN world63_formal_job_choice_receipts j ON j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=m.generation AND j.outcome='candidate-selected' WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.occupation.employerId')=j.employer_id AND json_extract(m.current_json,'$.occupation.roleKey')=j.role_key AND json_extract(m.current_json,'$.occupation.sector')=6",EPOCH,AT,ORDINAL);
   if(!m||m.site_id!==SITE||m.wage_quote!==12||m.shift_start!==scope.shiftStart||m.shift_end!==scope.shiftEnd||await hash([EPOCH,AT,ORDINAL,m.cid,m.generation,m.assignment,m.choice,m.firm_key,m.role_key,m.employer_id])!==HASH)return reply({error:'exact-job-no-longer-current'},409);
   // Existing account is a prerequisite, not auto-opened here.
   const account=await F(db,'SELECT p.principal_key FROM society_npc_economic_principals p JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL WHERE p.epoch_id=? AND p.epoch_at=? AND p.ordinal=? AND p.cid=? AND p.generation=? AND b.frozen=0',EPOCH,AT,ORDINAL,m.cid,m.generation);
   if(!account)return reply({error:'actual-economic-account-missing'},409);
   const res=await F(db,'SELECT reservation_id FROM world63_npc_wage_reservations WHERE principal_key=? AND choice_id=?',account.principal_key,m.choice);
   if(r.method==='GET')return reply({ok:true,scopeVerified:true,stage,accountReady:true,reservationExists:!!res,attendanceRecorded:!!m.attendance,authorizesPay:false});
   const q={epochId:EPOCH,epochAt:AT,ordinal:ORDINAL,choiceId:m.choice,reservationId:res?.reservation_id};
   // No body selectors/amount. Independently signed mode and grant still apply.
   const workflow=createBakeryWorkflow(db,{readScene:x=>readScene(env,x),readApprovedBudget:x=>readApprovedBudget(env,x,scope)},bakeryWorkflowAuthority);
   if(stage==='pay'){
    const c=res&&await F(db,'SELECT completion_id FROM world63_npc_work_completion WHERE reservation_id=?',res.reservation_id);
    if(!c||scope.approvesWagePayment!==true)return reply({error:'completed-work-payment-scope-required'},409);
    q.completionId=c.completion_id;q.requestId='npc-bakery-sole-wage:'+await hash([c.completion_id,HASH]);
   }
   const out=await workflow[stage](q);return reply({ok:out.ok===true,stage,arrived:out.arrived===true,replayed:out.replayed===true,receiptConfirmed:out.ok===true,authorizesPay:false},out.ok?200:409);
  }catch{return reply({error:'workflow-source-or-schema-unavailable'},503)}
 };
}
