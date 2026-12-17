import {jobAt} from '../../site/city2d-jobs.js';
import {inCustody} from '../../site/city2d-law.js';

export const permissionReviewOps=['permissionReviewRequest','permissionReviewAttest','permissionReviewResolve'];
const has=(obj,key)=>Object.hasOwn(obj??{},key);
const person=(s,id)=>typeof id==='string'&&has(s.people,id)?s.people[id]:null;
const current=(s,id,city)=>{
 const p=person(s,id),office=p&&s.firms[p.firm];
 if(!office||office.city!==city||!office.open||office.sealed||office.publicOffice||
    office.owner!=null||!office.staff?.includes(id)||p.suspended||p.incident||p.tram||
    inCustody(p.armory?.case))return null;
 const job=jobAt(office,p.role);
 return job?{office,job,role:p.role}:null;
};
const served=c=>c.warned===true||c.executed===true;
const ownerControls=f=>!f.collective&&f.founder==null;
const mayAsk=(s,c,id,f)=>served(c)&&f.owner===id&&!!person(s,id)&&ownerControls(f);
function issuer(s,c,id,f){
 if(c.boss!==id||id===f.owner)return false;
 const held=current(s,id,f.city);
 return !!held&&[0,1].includes(held.office.sector)&&!!held.job.requires;
}
function reviewer(s,c,id,f){
 if(c.agent!==id||id===c.boss||id===f.owner)return false;
 const held=current(s,id,f.city);
 return !!held&&held.office.sector===1&&held.role<3;
}
function availableMotion(s,c,f){
 if(c.result||c.withdrawn||c.lifted||c.due!=null&&c.due<=s.tick)return null;
 if(c.executed)return c.due!=null&&f.sealed===c.id&&c.proof?.includes('现场记录')?'standDown':null;
 return c.warned===true?'withdrawOrder':null;
}
const matches=(q,c,f)=>q&&q.case===c.id&&q.asset===c.target&&q.owner===f.owner&&q.ownerRound===(f.round??0);
const witnessed=(q,now)=>['assigned-review','scene-witness'].includes(q.witness?.kind)&&
 Number.isSafeInteger(q.witness.at)&&q.witness.at>=q.at&&q.witness.at<=now;

function pending(q,c,f,motion){
 return matches(q,c,f)&&!q.outcome&&motion!==null&&q.motion===motion;
}

// The voluntary request concerns the real registered firm and this one
// already-served order. It neither creates an offence nor prolongs the case.
export function permissionReview(s,c,id,a,check,deescalate){
 const f=s.firms[c.target],q=c.permissionReview,motion=availableMotion(s,c,f);
 if(a.type==='permissionReviewRequest'){
  check(mayAsk(s,c,id,f)&&motion!==null&&typeof c.boss==='string'&&issuer(s,c,c.boss,f),
   '只有现任企业主可就已送达的指令申请，且须由原签发机关依法处理');
  check(!q,'已有权属复核记录');
  c.permissionReview={case:c.id,asset:c.target,owner:id,ownerRound:f.round??0,at:s.now,motion};
  return '已申请先核对权属和执行范围；原程序仍继续'
 }
 check(pending(q,c,f,motion)&&a.reviewAt===q.at,'申请状态已变化，请查看案件');
 if(a.type==='permissionReviewAttest'){
  check(reviewer(s,c,id,f)&&!q.witness,'仅在任且独立的指定经办人可以核卷');
  q.witness={kind:'assigned-review',at:s.now,by:id};
  return '已核对在案权属及原指令，等待原签发人决定'
 }
 check(a.type==='permissionReviewResolve'&&issuer(s,c,id,f),'须由仍在任的原签发人处理');
 check(witnessed(q,s.now),'请先取得经办核卷或已有现场证言');
 check(a.motion===motion&&['accept','decline'].includes(a.choice),'请重新查看可办理的事项');
 // Delegate the actual effect to the pre-existing authority checks;
 // the tribunal, original proof, funds and owner remain independent.
 if(a.choice==='accept')deescalate(motion);
 q.outcome=a.choice==='decline'?'declined':motion==='standDown'?'lifted':'withdrawn';
 q.resolvedAt=s.now;
 return q.outcome==='lifted'?'已提前解封，案卷和复核保留':
  q.outcome==='withdrawn'?'已撤回指令，案卷继续归档':'已决定不调整原指令，仍可按原程序申诉';
}

// Called only after the existing witnessed-on-duty submission has succeeded.
// We do not take a player report of coordinates or a chosen NPC as evidence.
export function recordPermissionWitness(s,c,id,index){
 const f=s.firms[c.target],q=c.permissionReview,motion=availableMotion(s,c,f);
 if(!pending(q,c,f,motion)||q.witness||motion!=='standDown'||!c.witnesses?.includes(index)||
    Math.floor(index/5)!==c.target||!c.proof?.includes('目击证言'))return false;
 q.witness={kind:'scene-witness',at:s.now,index,by:id};
 return true;
}

export function permissionReviewView(s,c,id){
 const f=s.firms[c.target],q=c.permissionReview;
 const owner=mayAsk(s,c,id,f),boss=issuer(s,c,id,f),agent=reviewer(s,c,id,f);
 // Do not expose new facts to a journalist, bystander, or former titleholder
 // simply because another part of the case is public.
 if(!(owner||boss||agent))return;
 const motion=availableMotion(s,c,f);
 if(!matches(q,c,f)){
  if(!q&&owner&&motion!==null&&typeof c.boss==='string'&&issuer(s,c,c.boss,f))return {canRequest:true};
  return;
 }
 const open=pending(q,c,f,motion),hasWitness=witnessed(q,s.now);
 return {at:q.at,status:q.outcome??(!open?'closed':hasWitness?'witnessed':'pending'),
  confirmedBy:hasWitness?q.witness.kind:undefined,closedAt:q.resolvedAt,
  canAttest:open&&agent&&!q.witness,canResolve:open&&boss&&hasWitness,...(open&&boss&&hasWitness?{motion}:{})};
}
