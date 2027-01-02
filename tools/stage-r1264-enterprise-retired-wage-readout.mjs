// Exact R1264 source-only UI stage; no ledger, authority or transaction edits.
import { createHash } from 'node:crypto';
export const originalEntrySHA="dfa339fb54e5470c8299847f7c9c83d8f8979fd8208315a1a3db263e686d71aa";
export const enterpriseSourceSHA="bed607b1173b1abb42f73ea2569a0e7e1506fd3009cb0168cfe050e7fc5ff223";
export const enterpriseCandidateSHA="7bcadaad06db71f8aff5eaed4200b42eda224bd10e912394d2c76b3d3b9b6801";
export const citySourceSHA="2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b";
export const cityCandidateSHA="fb61ff0fc20d37ad4e8d1608d300fe619c4486b77082e77420d0a62f1b840b62";
export const enterpriseEdits=Object.freeze([
  {
    "before": "if(review.roleReference){\n  const job=review.roleReference;\n  lines.push('参考岗位：'+job.title+' · '+job.wagePerShift+' 联邦币/完整班次（不是本企业已批准工资）。');\n }\n if(Number.isSafeInteger(review.profitReferenceShifts))\n  lines.push('本期已记正净利理论折合 '+review.profitReferenceShifts+' 个参考工班；非可用预算、非招聘名额。');",
    "after": "if(review.roleReference||Number.isSafeInteger(review.profitReferenceShifts))\n  lines.push('原旧固定薪档及其净利折班参考已废止，不作为当前补员、工资预算或招聘名额依据。');\n lines.push('P0-PLN 新制正式雇主报价和可用工资预算待核，不以旧薪折算。');"
  },
  {
    "before": "add('发放工资 12 联邦币','payWages');",
    "after": "add('原工资支出记账 · 扣企业余额12联邦币（非新版岗位工资）','payWages');"
  }
].map(Object.freeze));
export const cityEdit=Object.freeze({before:"./city2d-enterprise.js?v=w63owner2-r149-pr71-licensed-scope-v2-nearby-price-v1-development-order-v1-licensed-service-state-v1",after:"./city2d-enterprise.js?v=w63owner2-r149-pr71-licensed-scope-v2-nearby-price-v1-development-order-v1-licensed-service-state-v1-r1264-retired-wage-readout-v2"});
const H=s=>createHash('sha256').update(s).digest('hex');
function one(s,a,b){if(s.split(a).length!==2)throw new Error('nonunique source anchor');return s.replace(a,b)}
function stage(s,sourceSHA,candidateSHA,edits){
 if(H(s)!==sourceSHA)throw new Error('wrong original source');
 let after=s;for(const e of edits)after=one(after,e.before,e.after);
 let inverse=after;for(const e of [...edits].reverse())inverse=one(inverse,e.after,e.before);
 if(inverse!==s||H(after)!==candidateSHA)throw new Error('candidate or inverse mismatch');
 return after;
}
export function stageEnterprise(source){return stage(source,enterpriseSourceSHA,enterpriseCandidateSHA,enterpriseEdits)}
export function stageCity(source){return stage(source,citySourceSHA,cityCandidateSHA,[cityEdit])}
