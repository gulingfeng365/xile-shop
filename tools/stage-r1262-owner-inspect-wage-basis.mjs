// Current actual protected-entry employer read-only diagnostic; no new authorization or financial action.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const originalSHA='c4f3a5457f0837dfec0ab70f12330d2894d927fac87995b1831ff083358fb9ba',candidateSHA='a3b3dbfaac1dbb36c6292907938ac9974fc57282fd1d6fe2859cc094fcd30314';
export const ownerInspectWageBasis=Object.freeze([{"old":"adultVerified:!0,actualCash:n.f.cash,budgetPlan:n.job.pay,materialized:n.a.materialized","replacement":"adultVerified:!0,actualCash:n.f.cash,budgetPlan:n.job.pay,budgetPlanBasis:\"legacy-conditional-entry-reference-only\",currentFormalWageQuote:null,approvedFormalBudget:null,authorizesEmployment:!1,materialized:n.a.materialized"},{"old":"...t?.adultVerified===!0?{adultVerified:!0}:{}","replacement":"...t?.adultVerified===!0?{adultVerified:!0,currentFormalWageQuote:null,approvedFormalBudget:null,authorizesEmployment:!1}:{}"},{"old":"if(r.adultVerified)return \"\\u5F53\\u524D\\u6210\\u5E74\\u4E0E\\u5C97\\u4F4D\\u6761\\u4EF6\\u5DF2\\u6838\\u8BC1\\uFF08\\u672A\\u5199\\u5165\\uFF09\"","replacement":"if(r.adultVerified)return \"原签范围内成年与旧岗位条件已核对（未写入）；新制度工资报价与正式预算未核实，此检查不授权新聘或支付。\""}]);
export function stageR1262OwnerInspectWageBasis(source){
 if(typeof source!=='string'||sha(source)!==originalSHA)throw Error('unexpected actual owner entry source');
 let out=source;for(const p of ownerInspectWageBasis){if(out.split(p.old).length!==2||out.includes(p.replacement))throw Error('nonunique original inspect anchor');out=out.replace(p.old,()=>p.replacement)}
 let inverse=out;for(const p of [...ownerInspectWageBasis].reverse()){if(inverse.split(p.replacement).length!==2)throw Error('nonunique inspect inverse');inverse=inverse.replace(p.replacement,()=>p.old)}
 if(inverse!==source||sha(out)!==candidateSHA)throw Error('inspect inverse mismatch');
 return out;
}
