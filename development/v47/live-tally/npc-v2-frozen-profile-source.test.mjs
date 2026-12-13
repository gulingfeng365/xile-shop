import test from 'node:test';
import assert from 'node:assert/strict';
import {npcV2ProfileDocumentHash as digest,newPinnedNpcProfileSource} from './npc-v2-frozen-profile-source.mjs';
import {canonicalNpcV2Preset,createNpcV2Receipt,npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {ISSUE_AXES,NPC_POLITICAL_PROFILE_VERSION as version} from './npc-political-profile.mjs';
const n=25_000_000,t=1798103607942,id='qa-frozen-profile-source',identityRoot='a'.repeat(64);
const domain={contestId:id,identityRoot,frozenWorldMs:t};
const h=x=>x.toString(16).padStart(64,'0');
const cid=x=>'PN'+String(x).padStart(9,'0');
const makeProfile=o=>({cid:cid(o),scope:'fictional-npc-only',age:44,occupation:'制造',incomeBand:3,educationLevel:2,serviceBp:5000,trustBp:5000,participationBp:8000,
 party:{scope:'fictional-party',affinity:Object.fromEntries(ISSUE_AXES.map(k=>[k,0])),identificationBp:0},
 values:{scope:'fictional-values',danmeiAffinity:6000,creativeFreedom:6500,socialProgress:6200,pluralism:7000,heritageAttachment:4600}});
async function fixture(mutate){
 const json=JSON.stringify, loaded=[],first=1,count=50_000,part=0;
 const pages=await Promise.all(Array.from({length:100},async(_,page)=>{
   const a={format:'xile-npc-v2-profile-page/1',part,page,first:1+page*500,rows:Array.from({length:500},(_,i)=>{
    const ordinal=1+page*500+i,eligible=i===1;
    return {ordinal,cid:cid(ordinal),eligible,district:i%7,profile:eligible?makeProfile(ordinal):null};
   })};
   mutate?.(a);
   const body=json(a);
   return {body,digest:await digest(body)};
 }));
 const directory=json({format:'xile-npc-v2-profile-directory/1',...domain,part,first,count,pages:pages.map(p=>p.digest)});
 const manifest=json({format:'xile-npc-v2-profile-manifest/1',scope:'fictional-npc-only',...domain,population:n,
  parts:[await digest(directory),...Array.from({length:499},(_,i)=>h(i+1))]});
 const pin={scope:'fictional-npc-only',snapshotRoot:await digest(manifest),identityRoot,frozenWorldMs:t,population:n};
 const deps={readManifestText:async()=>manifest,readDirectoryText:async()=>directory,readPageText:async({page})=>{loaded.push(page);return pages[page].body;}};
 const read=(patch={})=>newPinnedNpcProfileSource({...deps,...patch});
 return {read,manifest,directory,pages,loaded,pin,args:{pin,first,count,part,contestId:id}};
}
test('approved profile manifest streams a complete 50,000-ordinal receipt',async()=>{
 const q=await fixture(),reader=q.read();
 const preset={contestId:id,registry:h(900),snapshotRoot:q.pin.snapshotRoot,identityRoot,population:n,frozenWorldMs:t,effects:[{axis:'housing',change:1,verified:true}],version,memoryRoot:h(901),seed:h(902),authorityPin:h(903),proposalText:'验证虚构城镇的住房政策'};
 const {commitment}=await canonicalNpcV2Preset(preset),frozen={...preset,commitment};
 const root=await npcV2FrozenRollRoot({...frozen,part:0},Array.from({length:100},(_,i)=>cid(2+i*500)));
 const receipt=await createNpcV2Receipt({frozen,shard:{part:0,first:1,count:50_000,registered:100,rollRoot:root},
  readVerifiedShard:reader,readVerifiedMemory:async({root})=>({verified:true,root,lookup:()=>({})}),gameNow:()=>t+3,closesAt:t+1,closedAt:t+2});
 assert.equal(receipt.counts.registered,100);assert.equal(receipt.part,0);
 assert.deepEqual(q.loaded,Array.from({length:100},(_,i)=>i));
});
test('manifest changed after approval or directory substitution rejected before loading any rows',async()=>{
 const f=await fixture();
 await assert.rejects(()=>f.read({readManifestText:async()=>f.manifest+' '})(f.args),/mismatched-digest/);
 await assert.rejects(()=>f.read({readDirectoryText:async()=>f.directory+' '})(f.args),/mismatched-digest/);
 await assert.rejects(()=>f.read()({...f.args,pin:{...f.pin,population:n+1}}),/wrong-manifest/);
 await assert.rejects(()=>f.read()({...f.args,contestId:'another-approved-contest'}),/wrong-manifest/);
 assert.deepEqual(f.loaded,[]);
});
test('oversize and substituted pages stop before exposing rows from the bad page',async()=>{
 const f=await fixture();
 for(const [readPageText,error] of [[async()=>f.pages[1].body,/mismatched-digest/],[async()=>('耐'.repeat(524288)),/document-limit/]]){
  const result=await f.read({readPageText})(f.args);
  await assert.rejects(()=>result.rows.next(),error);
 }
});
test('even hash-valid pages cannot inject a conflicting row identity or source roots',async()=>{
 const f=await fixture(a=>{if(a.page===0)a.rows[499].ordinal--;});
 const result=await f.read()(f.args);
 await assert.rejects(()=>result.rows.next(),/invalid-profile-row/);
 const p=await fixture(a=>{if(a.page===0)a.rows[1].profile.snapshotRoot='a'.repeat(64);});
 const data=await p.read()(p.args);
 await assert.rejects(()=>data.rows.next(),/unbound-profile/);
});
