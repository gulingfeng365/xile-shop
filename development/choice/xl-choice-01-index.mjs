// Public catalogue only: exact keyed, versioned partitions. Private actor
// options and budgets must be joined by an authorized reader outside this cache.
// Never infer that an absent partition or skipped revision is empty.
export const choiceCatalogueAuthority=Symbol('public choice catalogue owner');
const domains=new Set(['shopping','jobs','housing','transport']);
const key=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=180;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const valid=q=>domains.has(q?.domain)&&key(q.epochId)&&key(q.regionId)&&key(q.query);
const slot=q=>JSON.stringify([q.domain,q.epochId,q.regionId,q.query]);
// Allowlisted public fields only; source owner has to explicitly certify public
// visibility per row. No identity or raw domain payload survives projection.
const row=x=>{
 if(x?.visibility!=='public'||!key(x.id)||!key(x.version)||!key(x.source)||!key(x.label))return null;
 return {visibility:'public',id:x.id,version:x.version,source:x.source,label:x.label};
};
export function createPublicChoiceIndex(authority,{maxPartitions=4096,maxRows=4096}={}){
 if(authority!==choiceCatalogueAuthority||!nat(maxPartitions)||maxPartitions<1||!nat(maxRows)||maxRows<1)throw Error('public catalogue authority required');
 const partitions=new Map();
 return Object.freeze({
  apply(event,auth){
   if(auth!==authority||!valid(event)||!nat(event.revision)||!nat(event.sourceWorldVersion)||!['replace','delta'].includes(event.kind))return false;
   const id=slot(event),prior=partitions.get(id);
   if(prior&&(event.revision<=prior.revision||event.sourceWorldVersion<prior.sourceWorldVersion))return false;
   if(!prior&&partitions.size>=maxPartitions)return false;
   const invalidate=()=>{partitions.set(id,{revision:event.revision,sourceWorldVersion:event.sourceWorldVersion,complete:false,rows:new Map()});return false;};
   if(!Array.isArray(event.upsert)||event.upsert.length>maxRows||!Array.isArray(event.remove)||event.remove.length>maxRows)return invalidate();
   const rows=event.upsert.map(row),ids=new Set(rows.map(x=>x?.id));
   if(rows.some(x=>!x)||ids.size!==rows.length||event.remove.some(x=>!key(x))||new Set(event.remove).size!==event.remove.length||event.remove.some(x=>ids.has(x)))return invalidate();
   if(event.kind==='delta'&&(!prior||event.revision!==prior.revision+1||event.parentRevision!==prior.revision)){
    // A missing update invalidates this exact partition, not the whole country.
    return invalidate();
   }
   if(event.kind==='replace'&&event.remove.length)return invalidate();
   const map=event.kind==='replace'?new Map():new Map(prior.rows);
   for(const id of event.remove)map.delete(id);
   for(const r of rows)map.set(r.id,r);
   if(map.size>maxRows)return invalidate();
   const complete=event.complete===true&&(event.kind==='replace'||prior.complete===true);
   partitions.set(id,{revision:event.revision,sourceWorldVersion:event.sourceWorldVersion,complete,rows:map});return true;
  },
  read(q,auth){
   if(auth!==authority||!valid(q)||!nat(q.sourceWorldVersion))return {status:'unverified',complete:false,rows:[]};
   const p=partitions.get(slot(q));
   if(!p||p.sourceWorldVersion!==q.sourceWorldVersion)return {status:'missing-or-stale',complete:false,rows:[]};
   return {status:p.complete?'public-index-complete':'public-index-incomplete',complete:p.complete,revision:p.revision,rows:[...p.rows.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(x=>({...x}))};
  }
 });
}
