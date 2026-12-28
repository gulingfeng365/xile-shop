// XL-RT-01 private formal NPC decision bridge to #1316's existing model.
// The original opening crosswalk is NOT an identity assignment. Only an
// explicitly verified model-correspondence owner may supply a mapping.
// Never import model household, wallet, employment, location or wages.
export const npcModelIntentAuthority=Symbol('private approved model correspondence');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max,same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const modelSource='79767f5394c1d64939ad17af81202a39cef624ec';
const categories={
 home:'rest',rest:'rest',retired:'rest',inactive:'rest',cancelled:'rest',
 study:'learning',schoolLunch:'learning',
 outbound:'livelihood_planning',working:'livelihood_planning',workLunch:'livelihood_planning',
 returning:'rest',shopping:'provisioning_planning',market:'provisioning_planning',collectMeal:'provisioning_planning',delivering:'provisioning_planning',takeout:'provisioning_planning',cooking:'self_care',preparing:'self_care',eatingOut:'self_care',accompanying:'social',social:'social',leisure:'leisure'
};
const deny=code=>({ok:false,code,modelOnly:true,authorizesActualActivity:false,actualPosition:null,actualAssignment:null,writes:0});
export function createNpcModelIntentBridge({readCanonicalIdentity,readApprovedModelCorrespondence,readSealedModelMember,verifyCorrespondence,now=Date.now}={}){
 const admitted=new WeakSet();
 async function read(env,q,authority){
  if(authority!==npcModelIntentAuthority||![readCanonicalIdentity,readApprovedModelCorrespondence,readSealedModelMember,verifyCorrespondence,now].every(f=>typeof f==='function')||!N(q?.ordinal,1,25000000)||!K(q.epochId)||!N(q.epochAt,1)||!K(q.originDistrict)||!N(q.elapsedModelDay,1)||!N(q.minute,0,1439))return deny('model-intent-unavailable');
  try{
   const identity=await readCanonicalIdentity(env,{ordinal:q.ordinal,epochId:q.epochId,epochAt:q.epochAt});
   if(identity?.verified!==true||identity.canonical!==true||!same(identity,q,['epochId','epochAt','ordinal','originDistrict'])||!K(identity.cid)||!N(identity.generation,1)||identity.active!==true)return deny('canonical-identity-unverified');
   const binding=await readApprovedModelCorrespondence(env,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,originDistrict:q.originDistrict,cid:identity.cid,generation:identity.generation});
   if(binding?.verified!==true||binding.source!=='formal-model-slot-correspondence-v1'||binding.modelSource!==modelSource||binding.modelOnly!==true||binding.authorizesIdentityAssignment!==false||!same(binding,identity,['epochId','epochAt','ordinal','originDistrict','cid','generation'])||!N(binding.slot,1,25000000)||!H(binding.mappingDigest)||!H(binding.archiveRoot)||!K(binding.approvalReceipt)||!N(binding.issuedRealMs)||!N(binding.expiresRealMs,binding.issuedRealMs+1)||now()<binding.issuedRealMs||now()>=binding.expiresRealMs||await verifyCorrespondence(env,binding,identity)!==true)return deny('approved-model-correspondence-required');
   // The original model runs once. Its private sealed read owner may return
   // an entire family; project only the exact selected slot's activity.
   const result=await readSealedModelMember(env,{archiveRoot:binding.archiveRoot,mappingDigest:binding.mappingDigest,originDistrict:binding.originDistrict,slot:binding.slot,day:q.elapsedModelDay,minute:q.minute});
   if(result?.verified!==true||result.modelOnly!==true||result.modelSource!==modelSource||!same(result,binding,['archiveRoot','mappingDigest','originDistrict','slot'])||result.day!==q.elapsedModelDay||result.minute!==q.minute||!H(result.sealDigest)||!Object.hasOwn(categories,result.activity))return deny('sealed-model-intent-unverified');
   if(await verifyCorrespondence(env,binding,identity)!==true||now()>=binding.expiresRealMs)return deny('model-correspondence-changed');
   const plan=Object.freeze({ok:true,source:'approved-model-intent-only-v1',modelOnly:true,authorizesActualActivity:false,activity:categories[result.activity],elapsedModelDay:q.elapsedModelDay,minute:q.minute,actualPosition:null,actualAssignment:null,writes:0});admitted.add(plan);return plan;
  }catch{return deny('model-intent-unavailable')}
 }
 return Object.freeze({read,isVerifiedIntent:x=>admitted.has(x)});
}
