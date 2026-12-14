// Materialize or replay private profile pages using the same eligibility
// projection. Publish/sign a manifest only after every part is reconciled.
import {buildNpcPoliticalProfile} from './npc-political-profile.mjs';
import {npcV2ProfileDocumentHash as digest} from './npc-v2-frozen-profile-source.mjs';
const H=/^[a-f0-9]{64}$/;
const safe=x=>typeof x==='string'&&H.test(x);
const needed=(ok,e)=>{if(!ok)throw Error('c38-profile-compiler:'+e);};
const contextFields=['clockRevision','profileLogicDigest','privateTraitsRoot'];
const facts=['age','occupation','incomeBand','educationLevel','trustBp','serviceBp'];
const fixed=(x,fields)=>Object.fromEntries(fields.map(k=>[k,x[k]]));
const encoder=new TextEncoder();
function pageText(part,page,first,rows){
 const text=JSON.stringify({format:'xile-npc-v2-profile-page/1',part,page,first,rows});
 needed(encoder.encode(text).byteLength<=524288,'page-too-large');
 return text;
}
export function newC38ProfilePartCompiler({eligibility,prepareTraits,prepareLifeFacts}={}){
 needed(typeof eligibility?.readPart==='function'&&typeof eligibility?.readPage==='function'
  &&typeof prepareTraits==='function'&&typeof prepareLifeFacts==='function','unconfigured');
 const contexts=new Map();
 async function prepare({fence,expectedBasis,part,pin}){
  needed(fence&&pin?.scope==='fictional-npc-only'&&[pin.identityRoot,pin.profileLogicDigest,pin.privateTraitsRoot].every(safe)
    &&pin.clockRevision===fence.clockRevision&&pin.frozenWorldMs===fence.cutoffWorldMs&&pin.population===fence.population
    &&safe(expectedBasis)&&fence.basisDigest===expectedBasis&&Number.isSafeInteger(part)&&part>=0&&part<Math.ceil(fence.population/50000),'wrong-frozen-context');
  const privatePin=Object.freeze({...pin});
  const cacheKey=JSON.stringify([expectedBasis,part,privatePin.identityRoot,privatePin.frozenWorldMs,privatePin.population,...contextFields.map(k=>privatePin[k])]);
  let loaded=contexts.get(cacheKey);
  if(!loaded){
   loaded=Promise.all([prepareTraits({pin:privatePin,part}),prepareLifeFacts({pin:privatePin,part,expectedBasis})]);
   if(contexts.size>=2)contexts.delete(contexts.keys().next().value);
   contexts.set(cacheKey,loaded);
  }
  let traits,life;
  try{[traits,life]=await loaded;}catch(err){if(contexts.get(cacheKey)===loaded)contexts.delete(cacheKey);throw err;}
  needed(traits?.verified===true&&traits.part===part&&traits.root===privatePin.privateTraitsRoot&&typeof traits.get==='function'
    &&life?.verified===true&&life.part===part&&life.expectedBasis===expectedBasis
    &&contextFields.every(k=>life[k]===privatePin[k])&&typeof life.get==='function','bad-profile-source-proof');
  // A placeholder validates the scorer's field contract without placing an
  // impossible self-referential final manifest hash inside the profile page.
  const shapePin=Object.freeze({...privatePin,snapshotRoot:'0'.repeat(64)});
  function profile(row){
   let payload=null;
   if(row.eligible){
    const world=life.get(row),traitsFor=traits.get(row);
    needed(world?.verified===true&&world.cid===row.cid&&world.ordinal===row.ordinal
     &&world.profileLogicDigest===privatePin.profileLogicDigest&&safe(world.evidenceRoot)
     &&traitsFor?.scope==='fictional-traits-only','unverified-life-record');
    needed(world.age===row.age&&world.district===row.district,'life-qualification-drift');
    payload={scope:'fictional-npc-only',cid:row.cid,...fixed(world,facts),
      participationBp:traitsFor.participationBp,party:traitsFor.party,values:traitsFor.values};
    buildNpcPoliticalProfile({character:{...payload,snapshotRoot:shapePin.snapshotRoot,identityRoot:shapePin.identityRoot},pin:shapePin});
   }
   return {ordinal:row.ordinal,cid:row.cid,eligible:row.eligible,district:row.district,profile:payload};
  }
  return {privatePin,profile};
 }
 async function compile({fence,expectedBasis,commitment,part,pin,retainPage}={}){
  needed(retainPage===undefined||typeof retainPage==='function','invalid-page-sink');
  const {privatePin,profile}=await prepare({fence,expectedBasis,part,pin});
  const first=part*50000+1,pages=[];
  let pending=[],seen=0,eligible=0;
  async function flush(){
   const page=pages.length,text=pageText(part,page,first+page*500,pending);
   const hash=await digest(text);
   if(retainPage)await retainPage(Object.freeze({part,page,digest:hash,text}));
   pages.push(hash);pending=[];
  }
  const roll=await eligibility.readPart({fence,expectedBasis,part,commitment,visit(row){
   needed(row?.ordinal===first+seen++&&typeof row.eligible==='boolean','non-consecutive-identity');
   pending.push(profile(row));eligible+=Number(row.eligible);
   if(pending.length===500)return flush();
  }});
  if(pending.length)await flush();
  needed(seen===roll.count&&eligible===roll.registered&&pages.length===Math.ceil(roll.count/500),'roll-profile-count-drift');
  const text=JSON.stringify({format:'xile-npc-v2-profile-directory/1',contestId:fence.contestId,identityRoot:privatePin.identityRoot,
    frozenWorldMs:privatePin.frozenWorldMs,part,first,count:roll.count,pages});
  return Object.freeze({part,profileDirectoryText:text,profileDirectoryDigest:await digest(text),roll});
 }
 // Produce the signed source snapshot BEFORE the separate entropy commitment
 // exists. Begin from the trusted eligibility fence, not a stand-in vote key.
 // Page bytes are identical to compile() and readPage() and independent of the
 // later commitment. Only approved candidates can ask the surrounding worker
 // to persist these directory/page digests.
 async function compileProfiles({fence,expectedBasis,part,pin,retainPage}={}){
  needed(retainPage===undefined||typeof retainPage==='function','invalid-page-sink');
  const {privatePin,profile}=await prepare({fence,expectedBasis,part,pin});
  const first=part*50000+1,count=Math.min(50000,fence.population-first+1),pages=[];
  needed(typeof eligibility.readPartProfiles==='function','authoritative-profile-pass-required');
  let eligible=0,seen=0,rows=[];
  async function flush(){
   const page=pages.length,start=first+page*500;
   const text=pageText(part,page,start,rows),hash=await digest(text);
   if(retainPage)await retainPage(Object.freeze({part,page,digest:hash,text}));
   pages.push(hash);rows=[];
  }
  const partData=await eligibility.readPartProfiles({fence,expectedBasis,part,visit(row){
   needed(row?.ordinal===first+seen&&typeof row.eligible==='boolean','non-consecutive-identity');
   seen++;rows.push(profile(row));eligible+=Number(row.eligible);
   if(rows.length===500)return flush();
  }});
  if(rows.length)await flush();
  needed(partData?.basisDigest===expectedBasis&&partData.part===part&&partData.first===first&&
   partData.count===count&&seen===count&&partData.registered===eligible&&pages.length===Math.ceil(count/500),'incomplete-source-profile-part');
  needed(pages.length>0&&new Set(pages).size===pages.length,'source-page-replay');
  const text=JSON.stringify({format:'xile-npc-v2-profile-directory/1',contestId:fence.contestId,identityRoot:privatePin.identityRoot,
   frozenWorldMs:privatePin.frozenWorldMs,part,first,count,pages});
  return Object.freeze({part,first,count,eligible,profileDirectoryText:text,profileDirectoryDigest:await digest(text)});
 }
 async function readPage({fence,expectedBasis,part,page,pin,expectedPageDigest}={}){
  needed(safe(expectedPageDigest),'missing-approved-page-digest');
  const {profile}=await prepare({fence,expectedBasis,part,pin}),rows=[];
  const result=await eligibility.readPage({fence,expectedBasis,part,page,visit:row=>{rows.push(profile(row));}});
  needed(rows.length===result.count&&rows.length<=500,'incomplete-single-page');
  const text=pageText(part,page,result.first,rows);
  needed(await digest(text)===expectedPageDigest,'reconstructed-page-digest-mismatch');
  return text;
 }
 return Object.freeze(Object.assign(compile,{readPage,compileProfiles}));
}
