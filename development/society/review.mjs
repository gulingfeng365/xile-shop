import {permissionReviewOps,permissionReview} from './permission-review.mjs';

// Each source is counted once. A copied order is not separate corroboration.
const sources={
 '签发文件':'命令','原始指令':'命令','补发文件':'命令',
 '经办人记录':'经办人','施压记录':'经办人','现场记录':'现场',
 '违规账簿':'财务','企业申诉':'当事人','律师函':'律师','采访材料':'采访',
 '监察复核':'监察','目击证言':'证人','利益冲突':'登记档案','公开更正':'更正'
};
export function findings(c){
 const origins=Array.from(new Set(c.proof.map(p=>sources[p]).filter(Boolean)));
 const violation=c.authorized&&c.executed&&c.proof.includes('违规账簿');
 const improper=!c.authorized||c.pressured||c.conflict;
 const trace=origins.some(x=>['命令','经办人','现场','登记档案'].includes(x));
 const abuse=improper&&trace&&origins.length>=2;
 const serious=abuse&&(origins.length>=3||c.pressured||c.conflict||c.units>2&&c.executed);
 return {origins,abuse,serious,violation}
}
export function addProof(c,note){
 if(!c.proof.includes(note))c.proof.push(note)
}
export const actions=['withdrawOrder','insist','supplyFile','recuse','correction','standDown',...permissionReviewOps];
export function intervene(s,id,a,check,log){
 const c=s.cases.find(k=>k.id===a.caseId&&!k.result);check(c);
 if(permissionReviewOps.includes(a.type))
  return permissionReview(s,c,id,a,check,type=>intervene(s,id,{type,caseId:c.id},check,log));
 const f=s.firms[c.target],p=s.people[id],job=s.firms[p.firm];
 if(a.type==='correction'){
  check(c.published&&!c.corrected&&job?.city===f.city&&job.sector===11&&c.press);
  check(c.appeal||c.proof.includes('监察复核'),'需要企业回应或监察复核');
  c.corrected=true;addProof(c,'公开更正');
  log(s,f.name+' · 报社补登当事人回复');
  return '更正刊出，避免舆论损失'
 }
 if(a.type==='recuse'){
  check(c.agent===id&&!c.reply);
  const police=s.firms[f.city*12+1];
  const next=police.staff.find(k=>k!==id&&k!==c.boss&&k!==f.owner&&!s.people[k].suspended&&s.people[k].role<3&&!c.past?.includes(k));
  (c.past??=[]).push(id);c.agent=next;
  return next?'已转交同事':'已回避，交由候补职员独立判断'
 }
 check(c.boss===id);
 if(a.type==='standDown'){
  check(c.executed&&f.sealed===c.id);
  f.sealed=0;c.lifted=true;addProof(c,'现场记录');
  log(s,f.name+' · 提前解封，复核继续');
  return '准许复工，保留原有证据'
 }
 check(!c.executed&&!c.withdrawn);
 if(a.type==='withdrawOrder'){
  c.withdrawn=true;c.reply='已撤回';c.due=s.tick+1;
  return '撤回命令，已有证据仍将送审'
 }
 check(['要求补件','拒绝'].includes(c.reply),'仅在部属提出异议后可重新下达');
 if(a.type==='insist'){
  check(!c.pressured);
  c.pressured=true;addProof(c,'施压记录');
 }else{
  check(!c.supplement);
  c.supplement=true;c.formal=true;c.authorized=!!c.grounds;
  addProof(c,'补发文件')
 }
 c.prior=c.reply;delete c.reply;delete c.due;
 return c.pressured?'再次下达，部属仍可拒绝并留痕':'已补发书面文件，等待经办人复核'
}
export function redacted(c,agent,boss,audit,media){
 const review=findings(c);
 return {withdrawn:c.withdrawn,lifted:c.lifted,pressured:c.pressured,corrected:c.corrected,
  vehicles:c.units/2,executed:c.executed,due:c.due,supplement:c.supplement,
  objection:boss&&['要求补件','拒绝'].includes(c.reply)?c.reply:'',
  sources:agent||audit||boss?review.origins:[],mayCorrect:media&&(c.appeal||c.proof.includes('监察复核')),
  grounds:agent&&c.formal||audit||boss?!!c.grounds:undefined}
}
