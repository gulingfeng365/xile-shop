// Existing authenticated self household read; only already-read evidence.
// No fresh identity, certificate, household or other-person lookups.
// The current formal life and an account-level marriage receipt are distinct.
export function projectOwnHouseholdLifecycle(row){
 const evidence=row?.marriageRegistered;
 return {
  scope:'authenticated-self-existing-native-evidence',
  accountIssuedMarriageRecord:evidence===1?'record-found':evidence===0?'no-matching-record':'unverified',
  currentLifeMarriageStatus:null,
  formalHouseholdType:null,
  coResidentCount:null,
  splitHouseholdStatus:null,relocationHistory:null,birthParentStatus:null,retirementStatus:null,
  sharedRights:false
 }
}
const verify=(v,m)=>{if(!v)throw Error(m)};
const unique=(s,b,a)=>{verify(s.split(b).length===2,'anchor drift: '+b.slice(0,110));const next=s.replace(b,()=>a);verify(next.split(a).length===2&&next.replace(a,()=>b)===s,'inverse');return next};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
export function lifeStatusPlan(){
 const pos='export function formalHouseholdProjection(row){';
 const p='  residence:personalResidence(p,row.tick),';
 const a=" add('p','已核实本人；共同居住成员人数尚未登记核实。资料家人 '+num(data.membership.namedProfileContacts)+'（虚构档案称呼，不是同住成员）。');";
 return [
  {id:'same-snapshot-projection',before:pos,after:projectOwnHouseholdLifecycle.toString()+'\n'+pos},
  {id:'preserve-old-membership-compatibility',before:p,after:'  lifecycleEvidence:projectOwnHouseholdLifecycle(row),\n'+p},
  {id:'render-verified-account-record-not-marriage-or-residence-right',before:a,after:a+`
 add('h3','家庭生命周期 · 本人证据');
 const life=data.lifecycleEvidence;
 if(life?.scope==='authenticated-self-existing-native-evidence'&&life.sharedRights===false){
  const marriage={'record-found':'查到本账号关联的一份或多份已签发婚姻记录','no-matching-record':'本账号未查到符合条件的已签发婚姻记录','unverified':'本账号签发记录待核验'};
  add('p','婚姻登记凭证：'+(marriage[life.accountIssuedMarriageRecord]??'待核验')+'。此为账号证据，不证明本代角色婚姻，也不等于与任何人同住；无记录不代表单身。');
 }else add('p','婚姻登记凭证：待核验。');
 add('p','现只核实本人为正式角色；同住登记未核实，不能据此认定家庭户或单人户。');
 add('p','分户迁居、亲子出生关系及退休历史：目前缺少本角色正式生活事件核验，均未知。住址、档案联系人及历史模型人口均不授予亲属或共享住房、资产权利。');`}
 ]
}
export function patchOwnHouseholdLifecycle(source){
 verify(source.includes('formalHouseholdSQL')&&source.includes('sameCurrentHouseholdReadLife')&&source.includes('function createHouseholdPageLifecycle()')&&source.includes('cashWeek:projectOwnCashWeek'),'live module drift');
 const plan=lifeStatusPlan();let next=source;for(const p of plan)next=unique(next,p.before,p.after);
 let old=next;for(const p of [...plan].reverse())old=unique(old,p.after,p.before);verify(old===source,'complete inverse');
 return {next,plan};
}
export async function composeOwnHouseholdLifecycle(parts,pin){
 verify(parts instanceof Map&&parts.size===pin.moduleCount,'module count drift');
 const main=parts.get('worker.js'),source=parts.get('formal-household-economy.mjs');
 verify(await sha(main)===pin.mainSha&&await sha(source)===pin.moduleSha,'exact parent drift');
 const {next,plan}=patchOwnHouseholdLifecycle(source),out=new Map(parts);
 out.set('formal-household-economy.mjs',next);
 const restored=undoOwnHouseholdLifecycle(out,plan);verify([...parts].every(([k,v])=>restored.get(k)===v),'complete module inverse');
 return {next:out,rollback:plan,proof:{mainSha:await sha(main),before:pin.moduleSha,after:await sha(next),inverse:await sha(restored.get('formal-household-economy.mjs')),unchangedModules:parts.size-1,formalWrites:0,additionalQueries:0,moduleOnly:true}}
}
export function undoOwnHouseholdLifecycle(parts,plan){
 const out=new Map(parts);let source=out.get('formal-household-economy.mjs');for(const p of [...plan].reverse())source=unique(source,p.after,p.before);out.set('formal-household-economy.mjs',source);return out
}
