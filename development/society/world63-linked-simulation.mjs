import {national} from '../../site/city2d-grid.js';
import {cashStatement} from './world63-linked-budget.mjs';
import {jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {careerAct,careerJob,careerView,advanceCareers,hasLanguageCertificate} from './world63-career-development.mjs';
import {laborAct,laborView,laborPay,onStrike,advanceLabor,recordLaborCost} from './world63-labor-relations.mjs';
import {communityActivitiesAct,activitiesView,advanceActivities} from './world63-community-activities.mjs';
import {advanceFinance,financeFacts,financeView,financeAct,settlementView} from './world63-credit-market.mjs';
import {recordOperations} from './world63-firm-books.mjs';

export const linkedAction=a=>['finance','career','labor','communityActivities'].includes(a?.type);
export function linkedEnabled(env,official){
 return national&&(official===true?env.WORLD63_LINKED_SIMULATION==='owner-approved-linked-v1':
  env.SOCIETY==='sandbox'&&env.SOCIETY_LINKED==='isolated')
}
export function settlementEnabled(env,official){
 return national&&official===true&&env.SOCIETY==='enabled'&&env.WORLD63_LINKED_SIMULATION==='owner-approved-linked-settlement-v1'
}
export const settlementAction=a=>a?.type==='finance'&&['withdraw','repay','redeem'].includes(a.op);
export function projectSettlement(projected,s,id,focus,scope,account){
 // Keep partial data separate. Older clients must not infer that the full
 // linked simulation, job offers or new borrowing are available.
 projected.linkedSettlement={scope,cities:focus?.length?focus.slice(0,2):[0],finance:settlementView(s,id,account)}
}
export function linkedAct(s,id,a,check,log,context,homes){
 check(context,'当前世界尚未开放这项服务');
 if(context.settlement){
  check(settlementAction(a),'当前仅可处理已有合约');
  return financeAct(s,id,a,check,context.facts,false,true)
 }
 switch(a.type){
  case 'finance':return financeAct(s,id,a,check,context.facts,homes);
  case 'career':return careerAct(s,id,a,check);
  case 'labor':return laborAct(s,id,a,check,log);
  case 'communityActivities':return communityActivitiesAct(s,id,a,check,{hasLanguageCertificate,log})
 }
}
export function beforeProduction(s,log){
 advanceLabor(s,log);
 advanceFinance(s)
}
export function afterProduction(s,log){
 advanceCareers(s,log,onStrike,studying=>advanceActivities(s,log,{hasLanguageCertificate,studying}))
}
export function jobOffer(s,f,role,p,index){
 if(!f)return;
 const j=careerJob(s,f,role,p,index);
 if(!j)return;
 const pay=laborPay(s,f,role,j.pay);
 return {...j,pay,contractPay:pay-j.pay}
}
// Existing shifts without an agreed wage retain the old pay scale, even if
// the owner activates the feature halfway through a shift. Never reprice an
// escrow from a later promotion, credential, union round or R&D milestone.
export function shiftJob(s,p,enabled){
 const f=s.firms[p.firm],base=jobAt(f,p.role);
 if(!base)return;
 if(p.work)return p.work.terms?{...base,...p.work.terms}:base;
 return enabled?jobOffer(s,f,p.role,p,p.firm):base
}
export function postLabor(s,f,amount,npc,index){
 recordLaborCost(s,f,amount,npc,index);
 recordOperations(f,{wages:amount})
}
export async function projectLinked(db,projected,s,id,focus,scope,version){
 const cities=focus?.length?focus.slice(0,2):[0],p=s.people[id];
 const facts=await financeFacts(db,id,s,version);
 const jobs={};
 for(const [i,f] of s.firms.entries()){
  if(i!==p?.firm&&!cities.includes(f.city))continue;
  jobs[i]=Array.from({length:5},(_,role)=>jobOffer(s,f,role,p,i));
  const crew=projected.firms[i].crew;
  if(crew)for(const [role,worker] of crew.entries()){
   const npc=s.npcs[i*5+role];
   if(!npc)continue;
   if(onStrike(s,f,role,npc))worker.activity='罢工';
   const job=jobOffer(s,f,role,npc,i);
   if(job?.title!==jobAt(f,role)?.title)worker.jobTitle=job.title
  }
 }
 if(p?.work&&jobs[p.firm])jobs[p.firm][p.role]=shiftJob(s,p,true);
 projected.linked={scope,jobs,cities};
 projected.finance=financeView(s,id,cities,facts,projected.homeMarket);
 projected.finance.statement=await cashStatement(db,id,version,s.now,42*shiftMs);
 projected.career=careerView(s,id,cities);
 projected.labor=laborView(s,id,cities);
 projected.activities=activitiesView(s,id,cities,{hasLanguageCertificate})
}
