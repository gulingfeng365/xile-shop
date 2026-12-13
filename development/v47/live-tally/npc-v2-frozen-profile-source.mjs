// Production candidate: binds every streamed profile page to the contest's
// independently approved snapshotRoot. No production key, network, or D1 here.
const H=/^[0-9a-f]{64}$/;
const ID=/^[A-Za-z0-9_-]{1,64}$/;
const CID=/^PN[0-9]{9}$/;
const PART=50_000,PAGE=500,MAX_POP=100_000_000,MAX_WORLD=253402271999999;
const int=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const valid=(r,x)=>typeof x==='string'&&r.test(x);
const need=(ok,where)=>{if(!ok)throw Error('npc-v2-frozen-profiles:'+where);};
const encoder=new TextEncoder();
export async function npcV2ProfileDocumentHash(text){
 need(typeof text==='string'&&text.length>0&&text.length<=1_048_576,'bad-document');
 const bytes=encoder.encode(text);
 need(bytes.byteLength<=1_048_576,'oversize-document');
 const sum=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(sum),v=>v.toString(16).padStart(2,'0')).join('');
}
async function parse(raw,digest,maxBytes){
 need(typeof raw==='string'&&raw.length<=maxBytes&&encoder.encode(raw).byteLength<=maxBytes,'document-limit');
 need(await npcV2ProfileDocumentHash(raw)===digest,'mismatched-digest');
 try{return JSON.parse(raw);}catch{throw Error('npc-v2-frozen-profiles:invalid-json');}
}
const exact=(row,fields)=>row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).length===fields.length&&fields.every(f=>Object.hasOwn(row,f));
export function newPinnedNpcProfileSource({readManifestText,readDirectoryText,readPageText,requireSourceContext=false}={}){
 need([readManifestText,readDirectoryText,readPageText].every(f=>typeof f==='function'),'missing-private-reader');
 return async function readVerifiedShard({pin,first,count,part,contestId}={}){
  need(pin?.scope==='fictional-npc-only'&&valid(H,pin.snapshotRoot)&&valid(H,pin.identityRoot)
    &&int(pin.population,25_000_000,MAX_POP)&&int(pin.frozenWorldMs,1767225600000,MAX_WORLD)&&valid(ID,contestId)&&int(part,0,1999)
    &&first===1+part*PART&&int(count,1,PART),'invalid-context');
  const contextKeys=['clockRevision','profileLogicDigest','privateTraitsRoot'];
  const withSource=contextKeys.some(k=>pin[k]!==undefined);
  need((!requireSourceContext||withSource)&&(!withSource||(int(pin.clockRevision,1,2147483647)
   &&valid(H,pin.profileLogicDigest)&&valid(H,pin.privateTraitsRoot))),'missing-or-invalid-source-lineage');
  const scope=Object.freeze({contestId,snapshotRoot:pin.snapshotRoot,identityRoot:pin.identityRoot,frozenWorldMs:pin.frozenWorldMs,population:pin.population});
  const m=await parse(await readManifestText(scope),scope.snapshotRoot,262_144);
  need(exact(m,['format','scope','contestId','identityRoot','frozenWorldMs','population','parts',...(withSource?['sourceContext']:[])])&&m.format==='xile-npc-v2-profile-manifest/1'
    &&m.scope==='fictional-npc-only'&&m.contestId===contestId&&m.identityRoot===scope.identityRoot&&m.frozenWorldMs===scope.frozenWorldMs
    &&(!withSource||(exact(m.sourceContext,contextKeys)&&contextKeys.every(k=>m.sourceContext[k]===pin[k])))
    &&m.population===scope.population&&Array.isArray(m.parts)&&m.parts.length===Math.ceil(m.population/PART)
    &&m.parts.every(v=>valid(H,v))&&new Set(m.parts).size===m.parts.length&&part<m.parts.length
    &&count===Math.min(PART,m.population-first+1),'wrong-manifest');
  const shard=Object.freeze({...scope,part,first,count,directoryDigest:m.parts[part]});
  const d=await parse(await readDirectoryText(shard),shard.directoryDigest,16_384);
  need(exact(d,['format','contestId','identityRoot','frozenWorldMs','part','first','count','pages'])
    &&d.format==='xile-npc-v2-profile-directory/1'
    &&['contestId','identityRoot','frozenWorldMs','part','first','count'].every(k=>d[k]===shard[k])
    &&Array.isArray(d.pages)&&d.pages.length===Math.ceil(count/PAGE)
    &&d.pages.every(v=>valid(H,v))&&new Set(d.pages).size===d.pages.length,'wrong-directory');
  const pages=Object.freeze([...d.pages]);
  async function* rows(){
   for(let page=0;page<pages.length;page++){
    const start=first+page*PAGE,size=Math.min(PAGE,count-page*PAGE);
    const route=Object.freeze({...shard,page,pageFirst:start,pageCount:size,pageDigest:pages[page]});
    const data=await parse(await readPageText(route),route.pageDigest,524_288);
    need(exact(data,['format','part','page','first','rows'])&&data.format==='xile-npc-v2-profile-page/1'
      &&data.part===part&&data.page===page&&data.first===start&&Array.isArray(data.rows)&&data.rows.length===size,'wrong-profile-page');
    // No caller sees rows from a corrupted page, even if the bad row was the last one.
    for(let i=0;i<size;i++){
     const row=data.rows[i];
     need(exact(row,['ordinal','cid','eligible','district','profile'])&&row.ordinal===start+i
       &&valid(CID,row.cid)&&typeof row.eligible==='boolean'
       &&(int(row.district,0,9_999_999)||(!row.eligible&&row.district===null)),'invalid-profile-row');
     need(row.eligible?(row.profile?.cid===row.cid&&row.profile?.snapshotRoot===undefined&&row.profile?.identityRoot===undefined
       &&row.profile?.scope==='fictional-npc-only'):row.profile===null,'unbound-profile');
    }
    for(const row of data.rows){
     // Add the final content-addressed roots only after hashing the input document.
     // Embedding its own manifest root in the source bytes is circular.
     if(row.eligible)row.profile={...row.profile,snapshotRoot:scope.snapshotRoot,identityRoot:scope.identityRoot};
     yield row;
    }
   }
  }
  return Object.freeze({verified:true,scope:'fictional-npc-only',snapshotRoot:scope.snapshotRoot,
    identityRoot:scope.identityRoot,frozenWorldMs:scope.frozenWorldMs,rows:rows()});
 };
}
