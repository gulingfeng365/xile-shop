// Constructed only by original server model; never from HTTP input or applicant data.
export const ownerFundedEconomyAuthority=Symbol('original formal economy offer policy');
export const ownerFundedOfferFeature='owner-approved-funded-offer-v1';
const issued=new WeakSet(),N=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=120;
export function createOwnerFundedOfferEconomy({enabled=false,mode,jobAt,operatingCash,jobOffer,roleOnStrike}={},authority){
 if(authority!==ownerFundedEconomyAuthority||enabled!==true||!['original','linked'].includes(mode)||typeof jobAt!=='function')return null;
 if(mode==='linked'&&[operatingCash,jobOffer,roleOnStrike].some(fn=>typeof fn!=='function'))return null;
 const p=Object.freeze({mode,jobAt,operatingCash,jobOffer,roleOnStrike});issued.add(p);return p
}
export function ownerFundedOfferQuote(policy,s,f,i,role,authority){
 if(authority!==ownerFundedEconomyAuthority||!policy||!issued.has(policy)||!N(i)||s?.firms?.[i]!==f||!N(role)||role>4||!N(f?.cash)||!N(s?.now))return null;
 try{
  const original=policy.jobAt(f,role);if(!key(original?.title)||!N(original.pay)||!original.pay)return null;
  let q=original,cash=f.cash,source='original-role-quote-v1',cashBasis='original-firm-cash-v1';
  // A linked build with its gameplay switch off still protects outstanding
  // deposit obligations using its real operating-cash owner. An old build
  // without that owner cannot safely spend against persisted linked deposits.
  if(typeof policy.operatingCash==='function'){cash=policy.operatingCash(s,f);cashBasis='linked-operating-cash-v1'}
  else if(!s.people||Object.values(s.people).some(p=>p?.finance?.term!=null))return null;
  if(policy.mode==='linked'){
   // The original linked owner provides a non-personal quote and its actual
   // own operating-cash function. No fabricated applicant, owner skills,
   // forecasted earnings, deposit, or plain cash fallback is permitted.
   if(policy.roleOnStrike(s,f,role)!==false)return null;
   q=policy.jobOffer(s,f,role,undefined,i);
   if(!q||q.blocked!==null||q.educationPay!==0||q.certificatePay!==0||q.experiencePay!==0||
    !N(q.technologyPay)||!N(q.contractPay))return null;
   source='linked-nonpersonal-role-quote-v1';
  }
  if(!N(cash)||cash>f.cash||!key(q?.title)||!N(q?.pay)||q.pay<=0||q.pay>10000000)return null;
  return {source,cashBasis,role,title:q.title,quote:q.pay,operatingCash:cash,canFund:cash>=q.pay,
   individualQualificationAndWageUnknown:true,actualVacancy:null,authorizesPay:false}
 }catch{return null}
}
export function ownerFundedOfferQuotes(policy,s,f,i,authority){
 if(authority!==ownerFundedEconomyAuthority||!policy||!issued.has(policy))return null;
 const quotes=[];for(let role=0;role<5;role++){const q=ownerFundedOfferQuote(policy,s,f,i,role,authority);if(q)quotes.push(q)}
 return quotes;
}
// Existing firm cash is spendable; the separately held offer is not expenditure
// and is not a wage. This is for conservation totals, not P&L or available cash.
export function ownerFundedOrganizationCashTotal(s,heldTotal,authority){
 if(authority!==ownerFundedEconomyAuthority||!Array.isArray(s?.firms)||!N(heldTotal))return null;
 let total=heldTotal;
 for(const f of s.firms){if(!N(f?.cash)||!N(total+f.cash))return null;total+=f.cash}
 return total;
}

// One dedicated authorized identity and one existing firm only. The feature
// is off unless all four exact values match the current committed role.
export function readOwnerFundedOfferGate(env,formal,uid,state){
 if(formal!==true||env?.WORLD63_OWNER_FUNDED_JOB_OFFER!==ownerFundedOfferFeature||!key(uid)||env.WORLD63_OWNER_FUNDED_JOB_OFFER_UID!==uid||state?.format!==2)return null;
 const p=state.people?.[uid],cid=env.WORLD63_OWNER_FUNDED_JOB_OFFER_CID,gen=env.WORLD63_OWNER_FUNDED_JOB_OFFER_GENERATION,firm=env.WORLD63_OWNER_FUNDED_JOB_OFFER_FIRM;
 if(!key(cid)||cid.trim()!==cid||p?.cid!==cid||typeof gen!=='string'||!/^([1-9][0-9]{0,8})$/.test(gen)||p.generation!==Number(gen)||typeof firm!=='string'||!/^(0|[1-9][0-9]{0,6})$/.test(firm))return null;
 const i=Number(firm),f=state.firms?.[i];return f?.owner===uid&&f.privateOwner===true?i:null;
}
