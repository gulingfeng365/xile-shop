// Private same-HTTP-request initializer proof memo. Original verifier still
// executes its exact three live D1 checks on every use; only its expensive
// immutable manifest reconstruction is serialized/reused. Not a new grant.
const fields=['jobId','initializationApprovalId','formalDatabaseHash','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=x=>Number.isSafeInteger(x)&&x>0,same=(a,b,k)=>k.every(v=>a?.[v]===b?.[v]);
const strict=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(v=>Object.hasOwn(o,v));
export function createRequestInitializationProofShare({makeOriginalVerifier,initializationDeploymentApproval,nationalPin}={}){
 const requests=new WeakMap();
 const root=initializationDeploymentApproval;
 const derive=s=>({jobId:s?.initializationJobId,initializationApprovalId:s?.initializationApprovalId,formalDatabaseHash:s?.formalDatabaseHash,...Object.fromEntries(fields.slice(3).map(k=>[k,s?.[k]]))});
 return function forRequest(req,env,s){
  if(!req||typeof req!=='object'||!env?.XILE_DB?.batch||typeof makeOriginalVerifier!=='function'||!Object.isFrozen(root)||root.verified!==true||root.verifiedFormalDatabase!==true||!Object.isFrozen(nationalPin)||nationalPin.verified!==true||nationalPin.simulationOnly!==true||nationalPin.authorizesActualActivity!==false||!s||s.sourcePlanDigest!==nationalPin.sourcePlanDigest)return null;
  const expected=derive(s);
  if(!K(expected.jobId)||expected.initializationApprovalId!==expected.jobId||expected.jobId!==root.jobId||!H(expected.formalDatabaseHash)||expected.formalDatabaseHash!==root.formalDatabaseHash||!K(expected.epochId)||!N(expected.epochAt)||!fields.slice(5).every(k=>H(expected[k]))||!same(expected,nationalPin,fields.slice(2)))return null;
  const identity=env.XILE_DB,prior=requests.get(req);
  if(prior)return prior.db===identity&&same(prior.expected,expected,fields)?prior.reader:null;
  const verifier=makeOriginalVerifier(),source=nationalPin.sourcePlanDigest;
  if(typeof verifier!=='function'||!H(source))return null;
  const good=p=>p?.verified===true&&Object.isFrozen(p)&&p.approvedCount===600000&&p.sourcePlanDigest===source&&same(p,expected,fields.filter(k=>k!=='formalDatabaseHash'))&&Array.isArray(p.slotProofs)&&Object.isFrozen(p.slotProofs)&&p.slotProofs.length===1322;
  let initial=null;
  const reader=async(e,q)=>{
   if(e?.XILE_DB!==identity||!strict(q,fields)||!same(q,expected,fields))return null;
   if(initial===null){
    initial=(async()=>{try{const p=await verifier(e,q);return good(p)?p:null}catch{return null}})();
    return initial;
   }
   const seed=await initial;if(!seed)return null;
   // Real original D1 job/manifest/revocation checks are still mandatory
   // immediately before each handler and queue registration uses the proof.
   // Original verifier's immutable cache must return the same object; a
   // changed raw manifest or a missing/revoked job aborts rather than reuse.
   try{const p=await verifier(e,q);return p===seed&&good(p)?p:null}catch{return null}
  };
  requests.set(req,{db:identity,expected:Object.freeze(expected),reader});
  return reader;
 };
}
