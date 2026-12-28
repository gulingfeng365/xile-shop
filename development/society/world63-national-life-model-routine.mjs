// Model owner only, no public HTTP or write. Original immutable #1316 bundle
// remains the only model reader/algorithm. The selected opening correspondence
// is an anonymous model reference, never a real person/household/job match.
export const originalModelRoutineAuthority=Symbol('private original sealed model routine');
export const originalModelSource='79767f5394c1d64939ad17af81202a39cef624ec';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Z0-9-]{3,40}$/.test(x),N=(x,m=0,M=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=m&&x<=M;
const fields=['modelSource','root','epochId','epochAt','district','referenceOrdinal','mappingDigest'];
const strict=(v,keys)=>v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const categories=Object.freeze({home:'rest',rest:'rest',inactive:'rest',retired:'rest',cancelled:'rest',outbound:'travel',returning:'travel',working:'work',workLunch:'work',delivering:'work',study:'learning',schoolLunch:'learning',homework:'learning',training:'learning',seeking:'seeking',shopping:'provisioning',market:'provisioning',takeout:'provisioning',collectMeal:'provisioning',preparing:'meal',cooking:'meal',dinner:'meal',eatingOut:'meal',accompanying:'social',helping:'social'});
export const allowedModelRoutineCategories=Object.freeze([...new Set(Object.values(categories))]);
const fail=code=>({ok:false,code,modelOnly:true,actualAssignment:false,authorizesIdentityAssignment:false,authorizesActualActivity:false,writes:0});
const mode='owner-approved-model-private-routine-v1';
export function createOriginalSealedModelRoutineReader({createNationalLife,nationalLifeAuthority,readOpeningReference,readClock,lifeNamespace,validLifeProgress,fingerprint,parseBytes,now=Date.now}={}){
 let busy=false;
 return async function read(env,q,authority){
  const archive=env?.WORLD63_NATIONAL_LIFE_ARCHIVE,inputs=env?.WORLD63_NATIONAL_LIFE_INPUTS;
  const root=env?.WORLD63_NATIONAL_LIFE_SOURCE;
  const ready=()=>env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_DUAL_PHASE==='cutover-v1'&&env.WORLD63_NATIONAL_LIFE_VIEW==='owner-approved-model-aggregate-v1'&&env.WORLD63_NATIONAL_LIFE_MODEL_ROUTINE===mode&&env.WORLD63_NATIONAL_LIFE_SOURCE===root&&env.WORLD63_NATIONAL_LIFE_ARCHIVE===archive&&env.WORLD63_NATIONAL_LIFE_INPUTS===inputs;
  if(authority!==originalModelRoutineAuthority||busy||!ready()||!archive?.get||!inputs?.get||![createNationalLife,readOpeningReference,readClock,lifeNamespace,validLifeProgress,fingerprint,parseBytes,now].every(f=>typeof f==='function')||!strict(q,fields)||q.modelSource!==originalModelSource||!H(q.root)||q.root!==root||!H(q.mappingDigest)||typeof q.epochId!=='string'||q.epochId!==env.WORLD63_NATIONAL_LIFE_EPOCH_ID||String(q.epochAt)!==env.WORLD63_NATIONAL_LIFE_EPOCH_AT||!N(q.epochAt,1)||!K(q.district)||!N(q.referenceOrdinal,1,25000000))return fail('model-routine-not-open');
  busy=true;
  try{
   const scope={epochId:q.epochId,epochAt:q.epochAt,root},prefix=lifeNamespace(scope,root);if(!prefix)return fail('model-epoch-unverified');
   const clock=await readClock(env);
   if(clock?.ok!==true||clock.source!=='formal-committed-processed-clock-v1'||clock.epochId!==q.epochId||clock.epochAt!==q.epochAt||!N(clock.worldVersion,1)||!N(clock.processedWorldMs,q.epochAt)||!N(clock.clockRevision))return fail('model-clock-unverified');
   async function object(store,key,limit){
    if(!ready())return null;const f=await store.get(key);
    if(!f||!N(f.size,1,limit)||!ready())return null;const bytes=new Uint8Array(await f.arrayBuffer());
    if(bytes.length!==f.size||!ready())return null;return {f,bytes,digest:await fingerprint(bytes)};
   }
   async function readCurrent(){
    const [p,l]=await Promise.all([object(archive,prefix+'progress',2048),object(archive,prefix+'owner-lease',2048)]);
    if(!p||!l||p.f.customMetadata?.digest!==p.digest||l.f.customMetadata?.digest!==l.digest||!l.f.etag||!p.f.etag)return null;
    const v=parseBytes(p.bytes),lease=parseBytes(l.bytes);
    // Reuse original read rule: only last completely sealed day. Avoid
    // expensive reader while model writer lease is held, even if expired.
    if(!validLifeProgress(v,scope)||!N(v.day,2)||v.offset!==0||!H(v.closedHash)||v.worldVersion>clock.worldVersion||v.processedWorldMs>clock.processedWorldMs||v.clockRevision>clock.clockRevision||lease?.state!=='free'||lease.root!==root||lease.epochId!==q.epochId||lease.epochAt!==q.epochAt||typeof lease.token!=='string'||!/^[a-f0-9-]{36}$/.test(lease.token)||!N(lease.startedAt,0,now())||!N(lease.expiresAt,lease.startedAt)||lease.expiresAt-lease.startedAt>16*60*1000)return null;
    return {v,pointerDigest:p.digest,pointerEtag:p.f.etag,leaseDigest:l.digest,leaseEtag:l.f.etag};
   }
   const before=await readCurrent();if(!before)return fail('model-last-sealed-day-unavailable');
   const day=before.v.day-1,seal=before.v.closedHash;
   const catalogueObject=await object(inputs,'national-life-inputs/'+root+'/catalogue.json',512*1024);
   if(!catalogueObject||catalogueObject.digest!==root)return fail('model-input-catalogue-unverified');
   const catalogue=parseBytes(catalogueObject.bytes),row=catalogue?.rows?.find(x=>x.district===q.district);
   if(!Array.isArray(catalogue?.rows)||catalogue.rows.length!==296||!row||!N(row.ordinalFirst,1,25000000)||!N(row.ordinalLast,row.ordinalFirst,25000000)||!N(q.referenceOrdinal,row.ordinalFirst,row.ordinalLast)||!H(row.digest)||!N(row.population,1,250000))return fail('model-reference-outside-bounded-original-district');
   const districtObject=await object(inputs,'national-life-inputs/'+root+'/districts/'+q.district+'.json',4*1024*1024);
   if(!districtObject||districtObject.digest!==row.digest)return fail('model-original-district-input-unverified');
   const opening=await readOpeningReference(districtObject.bytes,row,q.referenceOrdinal),slot=opening?.slot;
   if(!N(slot,row.ordinalFirst,row.ordinalLast)||opening?.slot!==slot||opening.ordinal!==q.referenceOrdinal||opening.inverseOrdinal!==q.referenceOrdinal||opening.district!==q.district||opening.modelOnly!==true||opening.actualAssignment!==false||!['model-employed','unclassified'].includes(opening.status))return fail('model-opening-reference-inverse-unverified');
   const reader=await createNationalLife({root,catalogue,loadSource:async district=>{
    // Original openDistrict only requires this one original input shard.
    if(district!==q.district)throw Error('model-routine-district-fence');
    return districtObject.bytes;
   },get enabled(){return ready()},archive:{get:key=>ready()?archive.get(prefix+key):null}},nationalLifeAuthority);
   const run=await reader.openDistrict(day,q.district,seal);
   if(run?.formal!==false||run.day!==day||run.district!==q.district||typeof run.dayTrace!=='function')return fail('model-original-reader-unverified');
   const trace=await run.dayTrace(slot);if(trace?.slot!==slot||trace.day!==day||!Array.isArray(trace.points)||trace.points.length!==1440)return fail('model-original-daily-trace-unverified');
   const blocks=[];
   for(let minute=0;minute<1440;minute++){
    const point=trace.points[minute],raw=point?.[0];
    if(!Array.isArray(point)||point.length!==3||typeof raw!=='string'||!Object.hasOwn(categories,raw))return fail('model-original-activity-unrecognized');
    const category=categories[raw],last=blocks.at(-1);
    // Never export travel mode, coordinates, household, wage, named employer,
    // slot number, original activity object or any formal identity.
    if(last?.category===category)last.endMinute=minute+1;
    else blocks.push({startMinute:minute,endMinute:minute+1,category});
   }
   if(blocks.length>32)return fail('model-routine-unbounded');
   const after=await readCurrent(),freshClock=await readClock(env);
   if(!after||after.pointerDigest!==before.pointerDigest||after.pointerEtag!==before.pointerEtag||after.leaseDigest!==before.leaseDigest||after.leaseEtag!==before.leaseEtag||!ready()||freshClock?.ok!==true||freshClock.source!==clock.source||freshClock.epochId!==clock.epochId||freshClock.epochAt!==clock.epochAt||freshClock.clockRevision!==clock.clockRevision||freshClock.worldVersion<clock.worldVersion||freshClock.processedWorldMs<clock.processedWorldMs)return fail('model-sealed-pointer-or-owner-changed');
   return Object.freeze({ok:true,source:'original-sealed-national-model-routine-v1',modelSource:originalModelSource,root,epochId:q.epochId,epochAt:q.epochAt,district:q.district,mappingDigest:q.mappingDigest,sealedDay:day,sealDigest:seal,referenceBasis:opening.status==='model-employed'?'anonymous-opening-position-reference':'anonymous-unclassified-slot-reference',modelOnly:true,actualAssignment:false,authorizesIdentityAssignment:false,authorizesActualActivity:false,blocks:Object.freeze(blocks.map(Object.freeze)),writes:0});
  }catch{return fail('model-sealed-routine-read-unavailable')}
  finally{busy=false}
 };
}
