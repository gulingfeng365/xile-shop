// Private source-only preflight. This is not a runtime authority, a cutover,
// or a payroll writer. The caller must still provide a genuine original owner.
const nat=x=>Number.isSafeInteger(x)&&x>=0,hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),key=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const outcome=(status,extra={})=>Object.freeze({status,...extra,authorizesEmployment:false,authorizesPay:false,authorizesCutover:false,writes:0});
// A candidate snapshot is a structural review only. In particular, counts
// cannot prove a durable cutoff or legal employment. Do not expose identities.
export function reviewNativeSlotInventory(input){
 try{
 const d=Object.getOwnPropertyDescriptors(input),ks=['firmCount','slotCount','canonicalSlotCount','negativeFundsCount','explicitFormalLinkCount'];
 if(Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(d).length!==ks.length||ks.some(k=>!d[k]?.enumerable||!Object.hasOwn(d[k],'value')))return outcome('invalid-native-inventory');
 const {firmCount,slotCount,canonicalSlotCount,negativeFundsCount,explicitFormalLinkCount}=Object.fromEntries(ks.map(k=>[k,d[k].value]));
 if(![firmCount,slotCount,canonicalSlotCount,negativeFundsCount,explicitFormalLinkCount].every(nat)||firmCount>Math.floor(Number.MAX_SAFE_INTEGER/5)||slotCount!==firmCount*5||canonicalSlotCount!==slotCount||negativeFundsCount>slotCount||explicitFormalLinkCount>slotCount)return outcome('invalid-native-inventory');
 return outcome('observed-native-structure-only',{firmCount,slotCount,mustPreserveExistingFundsAndRights:true,nativeSlotsAreNotFormalHires:true,cutoverAvailable:false,negativeFundsCount,explicitFormalLinkCount});
 }catch{return outcome('invalid-native-inventory')}
}
// These are planning labels only, never a positive wage decision. Without
// the actual first approved cutover owner, neither a count nor an index may
// distinguish a grandfathered slot from a new slot. Even an exact source-
// owned append only proves structure. Existing funds are never reassigned.
export function reviewNativeSlotTransition(input){
 try{
  const d=Object.getOwnPropertyDescriptors(input),names=['before','after','proposedGrowthEvidence'];
  if(Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(d).length!==names.length||names.some(k=>!d[k]?.enumerable||!Object.hasOwn(d[k],'value')))return outcome('unclassified-preserve-existing-owner');
  const a=d.before.value,b=d.after.value,w=d.proposedGrowthEvidence.value;
  const exact=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Reflect.ownKeys(x).length===ks.length&&ks.every(k=>{const p=Object.getOwnPropertyDescriptor(x,k);return p?.enumerable&&Object.hasOwn(p,'value')});
  const scope=['epochId','epochAt','worldVersion','firmCount','slotCount','stateHash'];
  if(!exact(a,scope)||!exact(b,scope)||![a,b].every(x=>key(x.epochId)&&nat(x.epochAt)&&nat(x.worldVersion)&&nat(x.firmCount)&&x.firmCount<=Math.floor(Number.MAX_SAFE_INTEGER/5)&&x.slotCount===5*x.firmCount&&hash(x.stateHash))||a.epochId!==b.epochId||a.epochAt!==b.epochAt||b.worldVersion!==a.worldVersion+1)return outcome('unclassified-preserve-existing-owner');
  if(b.firmCount!==a.firmCount+1||!exact(w,['source','beforeHash','afterHash','firmIndex','npcStart','count'])||w.source!=='proposed-original-owner-growth-evidence-v1'||
   w.beforeHash!==a.stateHash||w.afterHash!==b.stateHash||w.firmIndex!==a.firmCount||w.npcStart!==a.slotCount||w.count!==5)return outcome('unclassified-preserve-existing-owner');
  return outcome('structural-append-candidate-only',{existingSlotsToPreserve:a.slotCount,newStructuralSlots:5,newFormalHires:null,newWageClaim:null,approvalRequired:true});
 }catch{return outcome('unclassified-preserve-existing-owner')}
}
// #2428 is the actual original owner provider, but its present implementation
// expressly limits the offering unit to city*12+6, sector 6, no private owner,
// and base:0. It cannot certify a post-cutover private enterprise. No fallback
// through an old U0 wage, fixed slot, or the national anonymous ordinal.
export function reviewNewEnterpriseEmploymentRoute(input){
 try{
 const d=Object.getOwnPropertyDescriptors(input),ks=['employerKind','firmKey','city','roleKey'];
 if(Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(d).length!==ks.length||ks.some(k=>!d[k]?.enumerable||!Object.hasOwn(d[k],'value')))return outcome('invalid-employer-target');
 const {employerKind,firmKey,city,roleKey}=Object.fromEntries(ks.map(k=>[k,d[k].value]));
 if(!key(firmKey)||!nat(city)||city>=63||!key(roleKey))return outcome('invalid-employer-target');
 if(employerKind==='system-institution'&&firmKey===String(city*12+6)&&roleKey==='base:0')return outcome('existing-restricted-system-bakery-provider-only',{originalOwner:'world63-native-new-wage-vacancy-provider-r1254.mjs',offerVerified:false});
 if(employerKind==='private-enterprise')return outcome('private-employer-native-owner-not-available',{requires:Object.freeze(['original-legal-enterprise-and-worksite','original-current-private-employer-appointment-and-funding-authority','approved-current-native-policy-and-exact-quote','actual-admitted-generated-npc-member','actual-targeted-budget-hold-and-choice','actual-appointment-reservation-attendance-and-completion']),offerVerified:false});
 return outcome('unverified-employer-native-owner');
 }catch{return outcome('invalid-employer-target')}
}
