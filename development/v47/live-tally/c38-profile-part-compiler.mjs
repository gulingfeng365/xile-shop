// Materialize or replay one private profile part from the exact eligibility
// projection. Publish/sign a manifest only after every part is reconciled.
import {buildNpcPoliticalProfile} from './npc-political-profile.mjs';
import {npcV2ProfileDocumentHash as digest} from './npc-v2-frozen-profile-source.mjs';
const H=/^[a-f0-9]{64}$/;
const safe=x=>typeof x==='string'&&H.test(x);
const needed=(ok,e)=>{if(!ok)throw Error('c38-profile-compiler:'+e);};
const contextFields=['clockRevision','profileLogicDigest','privateTraitsRoot'];
const facts=['age','occupation','incomeBand','educationLevel','trustBp','serviceBp'];
const fixed=(x,fields)=>Object.fromEntries(fields.map(k=>[k,x[k]]));
export function newC38ProfilePartCompiler({eligibility,prepareTraits,prepareLifeFacts}={}){
 needed(typeof eligibility?.readPart==='function'&&typeof prepareTraits==='function'&&typeof prepareLifeFacts==='function','unconfigured');
 return async function compile({fence,expectedBasis,commitment,part,pin,retainPage}={}){
  needed(fence&&(retainPage===undefined||typeof retainPage==='function')&&pin?.scope==='fictional-npc-only'
    &&[pin.identityRoot,pin.profileLogicDigest,pin.privateTraitsRoot].every(safe)&&pin.clockRevision===fence?.clockRevision
    &&pin.frozenWorldMs===fence?.cutoffWorldMs&&pin.population===fence?.population&&Number.isSafeInteger(part)&&part>=0,'wrong-frozen-context');
  const privatePin=Object.freeze({...pin}),first=part*50000+1;
  const [traits,life]=await Promise.all([prepareTraits({pin:privatePin,part}),prepareLifeFacts({pin:privatePin,part,expectedBasis})]);
  needed(traits?.verified===true&&traits.part===part&&traits.root===privatePin.privateTraitsRoot&&typeof traits.get==='function'
    &&life?.verified===true&&life.part===part&&life.expectedBasis===expectedBasis
    &&contextFields.every(k=>life[k]===privatePin[k])&&typeof life.get==='function','bad-profile-source-proof');
  // The final manifest hash does not exist yet. Validate semantic shape against
  // a placeholder, but never include a self-referential root in page bytes.
  const shapePin=Object.freeze({...privatePin,snapshotRoot:'0'.repeat(64)});
  let pending=[],seen=0,eligible=0;
  const pages=[];
  async function flush(){
   const page=pages.length, offset=first+page*500;
   const pageText=JSON.stringify({format:'xile-npc-v2-profile-page/1',part,page,first:offset,rows:pending});
   needed(new TextEncoder().encode(pageText).byteLength<=524288,'page-too-large');
   const hash=await digest(pageText);
   if(retainPage)await retainPage(Object.freeze({part,page,digest:hash,text:pageText}));
   pages.push(hash);pending=[];
  }
  const roll=await eligibility.readPart({fence,expectedBasis,part,commitment,visit(row){
   needed(row?.ordinal===first+seen++&&typeof row.eligible==='boolean','non-consecutive-identity');
   let profile=null;
   if(row.eligible){
    const world=life.get(row), traitsFor=traits.get(row);
    needed(world?.verified===true&&world.cid===row.cid&&world.ordinal===row.ordinal
      &&world.profileLogicDigest===privatePin.profileLogicDigest&&safe(world.evidenceRoot)
      &&traitsFor?.scope==='fictional-traits-only','unverified-life-record');
    // Age and district use the same canonical projection as eligibility.
    needed(world.age===row.age&&world.district===row.district,'life-qualification-drift');
    profile={scope:'fictional-npc-only',cid:row.cid,...fixed(world,facts),
      participationBp:traitsFor.participationBp,party:traitsFor.party,values:traitsFor.values};
    buildNpcPoliticalProfile({character:{...profile,snapshotRoot:shapePin.snapshotRoot,identityRoot:shapePin.identityRoot},pin:shapePin});
    eligible++;
   }
   pending.push({ordinal:row.ordinal,cid:row.cid,eligible:row.eligible,district:row.district,profile});
   if(pending.length===500)return flush();
  }});
  if(pending.length)await flush();
  needed(seen===roll.count&&eligible===roll.registered&&pages.length===Math.ceil(roll.count/500),'roll-profile-count-drift');
  const text=JSON.stringify({format:'xile-npc-v2-profile-directory/1',contestId:fence.contestId,identityRoot:privatePin.identityRoot,
   frozenWorldMs:privatePin.frozenWorldMs,part,first,count:roll.count,pages});
  return Object.freeze({part,profileDirectoryText:text,profileDirectoryDigest:await digest(text),roll});
 };
}
