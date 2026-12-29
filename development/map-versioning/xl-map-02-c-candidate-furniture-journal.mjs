// Private candidate floor-edit journal. Bounded in-memory default for the
// isolated demo only; hosts may inject a private durable CAS implementation.
// No public map registry object, formal save, asset or right is written.
const keyOf=k=>JSON.stringify([k.scopeDigest,k.sourcePinDigest,k.graphDigest,k.building,k.floor]);
const validKey=k=>typeof k?.scopeDigest==='string'&&typeof k.sourcePinDigest==='string'&&typeof k.graphDigest==='string'&&/^road-\d+$/.test(k.building??'')&&Number.isSafeInteger(k.floor)&&k.floor>0;
const validSession=(k,s)=>s?.scope==='candidate-floor-furniture-session-v1'&&s.sourcePinDigest===k.sourcePinDigest&&s.building===k.building&&s.floor===k.floor&&typeof s.sessionDigest==='string'&&s.formalWriteAuthorized===false&&s.mayActivate===false;
const auth={candidateOnly:true,formalWriteAuthorized:false,mayActivate:false};
export function createCandidateFurnitureFloorJournal({maxActive=32}={}){
 if(!Number.isSafeInteger(maxActive)||maxActive<1||maxActive>128)throw Error('candidate journal bounds required');
 const entries=new Map();let reads=0,applied=0,conflicts=0,evicted=0;
 return {
  scope:'private-candidate-furniture-journal-v1',
  async read(key){
   if(!validKey(key))return null;reads++;
   const k=keyOf(key),v=entries.get(k);if(!v)return null;
   entries.delete(k);entries.set(k,v);return structuredClone(v);
  },
  async compareAndSwap(key,expectedDigest,next){
   if(!validKey(key)||!validSession(key,next))return {status:'blocked',reason:'private-candidate-journal-key-invalid',...auth};
   const k=keyOf(key),prior=entries.get(k),digest=prior?.sessionDigest??null;
   if(digest!==expectedDigest){conflicts++;return {status:'conflict',currentDigest:digest,...auth};}
   if(prior&&next.revision!==prior.revision+1||!prior&&next.revision!==1)return {status:'blocked',reason:'private-candidate-journal-revision-invalid',...auth};
   entries.delete(k);entries.set(k,structuredClone(next));applied++;
   while(entries.size>maxActive){entries.delete(entries.keys().next().value);evicted++;}
   return {status:'applied',sessionDigest:next.sessionDigest,...auth};
  },
  metrics:()=>({reads,applied,conflicts,evicted,residentSessions:entries.size,maxActive,durable:false})
 };
}
// Injection must be explicit private candidate CAS; never accept public map
// registry/routing/published-asset stores as an implicit furniture journal.
export function isCandidateFurnitureJournal(value){return value?.scope==='private-candidate-furniture-journal-v1'&&typeof value.read==='function'&&typeof value.compareAndSwap==='function';}
