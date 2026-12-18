// #29 offline reader contract. Not wired to a production route or storage.
// Only a trusted caller may supply committed rows, exact entitlement and coverage attestation.
const key = (...parts) => JSON.stringify(parts);
const nonempty = s => typeof s === 'string' && s.length > 0;
const whole = n => Number.isSafeInteger(n) && n >= 0;
const validSide = x => x && nonempty(x.firm) && nonempty(x.term) && nonempty(x.owner);
function checked(row) {
 const {scope,generation,actor,request,version,seller,buyer,paid,received,tax} = row;
 if (![scope,actor,request].every(nonempty) || !whole(generation) || (!whole(version) || version===0) || !validSide(seller) ||
     !validSide(buyer) || seller.firm===buyer.firm || ![paid,received,tax].every(whole) ||
     paid===0 || received>paid || tax!==paid-received)
  throw new Error('unverifiable dispatch; no historical backfill');
 const identity = key(scope,generation,actor,request);
 const proof = key(version,seller.firm,seller.term,seller.owner,buyer.firm,buyer.term,buyer.owner,paid,received,tax);
 return {identity,proof,row};
}
export function readDispatches(rows,{grant,coveredFrom,watermark,from,through,cursor=0,limit=20}){
 if (!validSide(grant) || !nonempty(grant.scope) || !whole(grant.generation))
  throw new Error('exact enterprise term entitlement required');
 if (![from,through,cursor,limit].every(whole) || through<from || limit<1 || limit>100 ||
     (cursor!==0&&(cursor<from||cursor>through))) throw new Error('invalid read bounds');
 if (!whole(coveredFrom)||!whole(watermark)||from<coveredFrom||through>watermark)
  return {status:'not-covered',entries:[],next:null};
 const byId = new Map(), byVersion = new Map();
 for(const raw of rows){
  if (!raw || raw.scope!==grant.scope || raw.generation!==grant.generation)
   throw new Error('unscoped evidence; no historical backfill');
  const {identity,proof,row}=checked(raw);
  if(byId.has(identity)&&byId.get(identity).proof!==proof)throw new Error('conflicting dispatch replay');
  if(byVersion.has(row.version)&&byVersion.get(row.version)!==identity)throw new Error('ambiguous commit position');
  byId.set(identity,{proof,row});
  byVersion.set(row.version,identity);
 }
 const matches=x=>x.firm===grant.firm&&x.term===grant.term&&x.owner===grant.owner;
 const projected = [...byId.values()].map(x=>x.row).filter(r=>r.version>=from&&r.version<=through&&r.version>cursor)
  .sort((a,b)=>a.version-b.version).flatMap(r=>
   matches(r.seller)?[{version:r.version,direction:'sent',amount:r.received}]:
   matches(r.buyer)?[{version:r.version,direction:'received',amount:-r.paid}]:[]);
 const entries=projected.slice(0,limit);
 return {status:'covered',entries,next:projected.length>limit?entries.at(-1).version:null};
}
