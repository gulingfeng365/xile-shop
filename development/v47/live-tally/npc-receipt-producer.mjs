// Pure per-shard producer. Invoke only from a trusted scheduler after freezing the poll.
// The secret remains in configured server storage, never in a response or receipt.
const H=/^[a-f0-9]{64}$/;
const cap=50_000;
const utf8=new TextEncoder();
const digest=async record=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(JSON.stringify(record)))),b=>b.toString(16).padStart(2,'0')).join('');
const ok=(v,m)=>{if(!v)throw new RangeError('npc-receipt:'+m);};
const nat=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const hex=x=>typeof x==='string'&&H.test(x);
const ident=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,80}$/.test(x);
function blockRange(total,part) {
 ok(nat(total,1,100_000_000)&&nat(part,0,Math.ceil(total/cap)-1),'part');
 const first=1+part*cap;
 return {first,count:Math.min(cap,total-first+1)};
}
function rowShape(row,ordinal) {
 ok(row?.ordinal===ordinal&&ident(row.cid)&&typeof row.eligible==='boolean','identity');
}
function lockCheck(model,lock) {
 ok(typeof model?.prepare==='function'&&model.registry===lock?.registry&&hex(lock?.commitment)
   &&hex(lock?.seed)&&ident(lock.id)&&nat(model.total,1,100_000_000),'lock');
}
export async function freezeNpcPart(model,lock,part) {
 lockCheck(model,lock);
 const {first,count}=blockRange(model.total,part), plan=await model.prepare(lock);
 let ord=first;
 const eligible=[];
 for(const row of plan.range(first,count)){
   rowShape(row,ord++);
   if(row.eligible)eligible.push(row.cid);
 }
 ok(ord===first+count&&new Set(eligible).size===eligible.length,'identity-coverage');
 return Object.freeze({first,count,registered:eligible.length,rollRoot:await digest(['npc-frozen-part/1',lock.id,lock.registry,lock.commitment,part,eligible])});
}
export async function freezeNpcManifest(model,lock,parts) {
 lockCheck(model,lock);
 ok(Array.isArray(parts)&&parts.length===Math.ceil(model.total/cap),'missing-part');
 const checked=parts.map((p,i)=>{
   const b=blockRange(model.total,i);
   ok(p?.first===b.first&&p.count===b.count&&nat(p.registered,0,b.count)&&hex(p.rollRoot),'frozen-part');
   return Object.freeze({...b,registered:p.registered,rollRoot:p.rollRoot});
 });
 const npcManifest=await digest(['npc-frozen-manifest/1',lock.id,lock.registry,lock.commitment,model.total,
  checked.map(p=>[p.first,p.count,p.registered,p.rollRoot])]);
 return Object.freeze({
   npcManifest,politicalPopulation:model.total,npcRoll:checked.reduce((n,p)=>n+p.registered,0),
   npcParts:Object.freeze(checked.map(({first,count,registered})=>Object.freeze({first,count,registered}))),
   sealedParts:Object.freeze(checked),
 });
}
export async function createNpcReceiptBody({model,lock,manifest,part,gameNow,closedAt,closesAt}) {
 lockCheck(model,lock);
 ok(typeof gameNow==='function'&&nat(closesAt,1,Number.MAX_SAFE_INTEGER)&&nat(closedAt,closesAt,Number.MAX_SAFE_INTEGER)
    &&nat(await gameNow(),closedAt,Number.MAX_SAFE_INTEGER),'poll-not-closed');
 const frozen=await freezeNpcManifest(model,lock,manifest?.sealedParts);
 ok(frozen.npcManifest===manifest.npcManifest&&frozen.politicalPopulation===manifest.politicalPopulation,'wrong-frozen-manifest');
 const {first,count}=blockRange(model.total,part), expected=frozen.sealedParts[part], plan=await model.prepare(lock);
 const eligible=[], rows=[];
 let ord=first, yes=0,no=0;
 for(const row of plan.range(first,count)){
   rowShape(row,ord++);
   if(!row.eligible)continue;
   ok(row.choice==='yes'||row.choice==='no'||row.choice==='abstain','unrecognized-choice');
   eligible.push(row.cid);
   rows.push([row.cid,row.choice]);
   yes+=Number(row.choice==='yes');no+=Number(row.choice==='no');
 }
 ok(ord===first+count&&new Set(eligible).size===eligible.length&&eligible.length===expected.registered,'incomplete-frozen-part');
 ok(await digest(['npc-frozen-part/1',lock.id,lock.registry,lock.commitment,part,eligible])===expected.rollRoot,'changed-frozen-part');
 // Domain-separated randomized digest: identifiers/choices are never returned.
 const ballotRoot=await digest(['npc-ballot-box/1',lock.seed,frozen.npcManifest,part,rows]);
 return Object.freeze({electionId:lock.id,source:'political-npc',part,registry:lock.registry,commitment:lock.commitment,
   ballotRoot,counts:Object.freeze({registered:eligible.length,yes,no,invalid:0,blank:0})});
}
