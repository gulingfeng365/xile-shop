import {choiceDirectoryAuthority} from './xl-choice-01-public-directory.mjs';
// G has no copy of A's geometry/registry. The original owner supplies CURRENT
// exact pin and an authorized GET transport (its credentials never cached or
// exposed here); only A's existing district/district-pin endpoints are used.
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const pinKeys=['world','revision','manifestDigest','registryDigest'];
const validPin=p=>key(p?.world)&&key(p.revision)&&sha(p.manifestDigest)&&sha(p.registryDigest);
export function createRemoteChoiceRegistry({getCurrentPin,readAuthorized,coalesceServicePins=false,pinBatchMs=0}={},authority){
 if(authority!==choiceDirectoryAuthority||typeof getCurrentPin!=='function'||typeof readAuthorized!=='function'||!Number.isSafeInteger(pinBatchMs)||pinBatchMs<0||pinBatchMs>5||pinBatchMs&&!coalesceServicePins)throw Error('authorized original A read transport required');
 const stats={pinReads:0,districtPinReads:0,pageReads:0,rejections:0,physicalDistrictPinReads:0,coalescedPinReads:0};
 const inFlight=new Map();
 const deny=()=>{stats.rejections++;return null};
 async function request(action,q,fields){
  if(!validPin(q)||!key(q.districtId))return deny();
  const params=Object.fromEntries([...pinKeys,'districtId',...fields].filter(k=>q[k]!==undefined).map(k=>[k,q[k]]));
  try{
   const r=await readAuthorized({method:'GET',path:'/shadow-registry/'+action,query:params});
   if(r?.status!==200||typeof r.data!=='object'||r.data===null)return deny();
   const d=r.data;
   if(d.registryDigest!==q.registryDigest||d.districtId!==q.districtId||d.activationEligible!==false)return deny();
   if(q.expectedDistrictDigest!==undefined&&d.districtDigest!==q.expectedDistrictDigest)return deny();
   return d;
  }catch{return deny()}
 }
 return Object.freeze({
  async pin(){stats.pinReads++;try{const p=await getCurrentPin();return validPin(p)?Object.fromEntries(pinKeys.map(k=>[k,p[k]])):deny()}catch{return deny()}},
  async readDistrictPin(q){
   stats.districtPinReads++;
   // Opt-in ONLY for one stable public catalogue service principal. Never
   // share in-flight calls across actor credential contexts. Completed
   // responses/auth decisions are not retained; subsequent reads reauthorize.
   if(!coalesceServicePins||!validPin(q)||!key(q.districtId)){
    stats.physicalDistrictPinReads++;return request('district-pin',q,['expectedDistrictDigest'])
   }
   const k=JSON.stringify([...pinKeys.map(x=>q[x]),q.districtId,q.expectedDistrictDigest??null]);
   if(inFlight.has(k)){stats.coalescedPinReads++;return structuredClone(await inFlight.get(k))}
   if(inFlight.size>=296)return deny();
   stats.physicalDistrictPinReads++;
   const p=(async()=>{if(pinBatchMs)await new Promise(r=>setTimeout(r,pinBatchMs));return request('district-pin',q,['expectedDistrictDigest'])})().finally(()=>inFlight.delete(k));inFlight.set(k,p);
   return structuredClone(await p);
  },
  async readDistrict(q){stats.pageReads++;return request('district',q,['offset','limit','expectedDistrictDigest'])},
  stats(auth){return auth===authority?{...stats}:null}
 });
}
