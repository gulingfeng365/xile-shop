// Private, append-only candidate store for the separately verified isolated
// fixture binding. No production adapter, migration runner or public routing.
export const isolatedSocialStoreAuthority=Symbol('isolated g10 social receipt store');
const hashPattern=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(x);
const revision=x=>Number.isInteger(x)&&x>=1&&x<=4;
const actions=new Set(['offer','accept','decline','withdraw','confirm','stop']);
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const hex=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
export const g10IsolatedHash=async value=>hex(JSON.stringify(value));
const headSql=`SELECT h.offer,h.revision,h.payload,h.digest,EXISTS(
 SELECT 1 FROM (SELECT next_offer,next_revision,payload,digest FROM g10_social_isolated_receipt_v1 WHERE slot=h.slot ORDER BY rowid DESC LIMIT 1) r
 WHERE r.next_offer=h.offer AND r.next_revision=h.revision AND r.payload=h.payload AND r.digest=h.digest) receipt_bound
 FROM g10_social_isolated_head_v1 h WHERE h.slot=?`;
const receiptSql='SELECT operation,prev_offer,prev_revision,prev_digest,next_offer,next_revision,digest FROM g10_social_isolated_receipt_v1 WHERE slot=? AND actor_key=? AND request_id=?';
function priorKey(head){return head===null?{offer:null,revision:null,digest:null}:{offer:head.offer,revision:head.revision,digest:head.digest}}
const same=(a,b)=>a?.offer===b?.offer&&a?.revision===b?.revision&&a?.digest===b?.digest;
const readHead=async(db,slot)=>{
 const row=await get(db,headSql,slot);
 if(!row)return null;
 if(row.receipt_bound!==1||!key(row.offer)||!revision(row.revision)||!hashPattern(row.digest)||typeof row.payload!=='string'||await hex(row.payload)!==row.digest)throw Error('invalid-isolated-head');
 const state=JSON.parse(row.payload);
 if(state?.offer!==row.offer||state?.revision!==row.revision)throw Error('inconsistent-isolated-head');
 return {offer:row.offer,revision:row.revision,digest:row.digest,state};
};
const miss=()=>({status:'changed'});
export function createIsolatedSocialStore({db,formalDb,slot},authority){
 if(authority!==isolatedSocialStoreAuthority||!db?.prepare||!formalDb?.prepare||db===formalDb||!hashPattern(slot))
  throw new TypeError('dedicated verified isolated binding and owner scope required');
 return Object.freeze({
  read:()=>readHead(db,slot),
  async hasRequest(actorKey,request){
   if(!hashPattern(actorKey)||!key(request))return true;
   return !!await get(db,receiptSql,slot,actorKey,request);
  },
  async commit({actorKey,request,operation,expected,next}={}){
   if(!hashPattern(actorKey)||!key(request)||!actions.has(operation)||!expected||
      !key(next?.offer)||!revision(next?.revision)||next?.receipts?.at(-1)?.request!==request||
      next?.receipts?.at(-1)?.op!==operation)return miss();
   const empty=expected.offer===null&&expected.revision===null&&expected.digest===null;
   if(!empty&&(!key(expected.offer)||!revision(expected.revision)||!hashPattern(expected.digest)))return miss();
   if(operation==='offer'?(next.revision!==1||next.offer===expected.offer):empty||next.offer!==expected.offer||next.revision!==expected.revision+1)return miss();
   const payload=JSON.stringify(next),digest=await hex(payload);
   const exactReceipt=row=>row?.operation===operation&&row.prev_offer===expected.offer&&row.prev_revision===expected.revision&&
    row.prev_digest===expected.digest&&row.next_offer===next.offer&&row.next_revision===next.revision&&row.digest===digest;
   // Pre-read avoids resubmitting a request which already has a receipt, even
   // if the current head was replaced by another interaction cycle.
   let old;
   try{
    old=await get(db,receiptSql,slot,actorKey,request);
    if(old&&!exactReceipt(old))return miss();
    if(!old){
     if(!same(priorKey(await readHead(db,slot)),expected))return miss();
     try{await db.prepare('INSERT INTO g10_social_isolated_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)')
       .bind(slot,actorKey,request,operation,expected.offer,expected.revision,expected.digest,next.offer,next.revision,payload,digest).run()}
     catch{/* a lost response is not evidence the atomic receipt failed */}
    }
    const saved=await get(db,receiptSql,slot,actorKey,request);
    if(!exactReceipt(saved))return miss();
    const current=await readHead(db,slot);
    return same(current,{offer:next.offer,revision:next.revision,digest})?
      {status:'committed',offer:next.offer,revision:next.revision,replayed:!!old}:miss();
   }catch{return {status:'unknown'}}
  }
 });
}
