// CITY_NATIONAL=1 node development/society/world63-shore-invite-to-course-join.test.mjs /path/to/e8ff-worktree /path/to/65b1-worktree
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serveIsolatedShorePractice,isolatedShorePracticePolicy} from './world63-lake-shore-practice.mjs';
import {isolatedShoreSwimInvitePolicy} from './world63-swim-optional-invite.mjs';
import {openIsolatedSwimRevisionSource,isolatedSwimRevisionSourcePolicy} from './world63-swim-practice-revision-sqlite.mjs';

const actor={key:'practice-account-A',cid:'practice-CID-A',generation:1};
const epoch={id:'practice-epoch-A',at:1000};
const course=['start','right','up','right','right','down','down','right','up'];
const noShore=Object.freeze({mode:'pending-proof',visible:false,maySettle:false});

// Compose unchanged e8 observation, committed-foot and 1bfc room factories.
// The test host enriches e8's internal role read only from the actual
// fixture actor + its current existing committed movement, never UI state.
function requirePrivateShore(mobility){
 let source,readCount=0,lastProof=null;
 return {
  modules:{...mobility,
   isolatedLakeMotionProducer(options){
    const producer=mobility.isolatedLakeMotionProducer(options);
    source={...options,producer};return producer;
   },
   isolatedCommittedLakeObservation(options){
    const original=mobility.isolatedCommittedLakeObservation(options);
    return async (owner,frameRef)=>{
     const view=await original(owner,frameRef);
     if(view.mode!=='observed-shallows')return view;
     const initial=await source.readHead();
     const {x,y}=initial.initialFoot,tile=source.officialWorld.at(x,y);
     const check=mobility.isolatedPracticeShoreRead({
      policy:mobility.isolatedPracticeShorePolicy,enabled:true,env:{...options.env,WORLD63_LAKE_PRACTICE:'isolated-v1'},
      owner:source.owner,officialWorld:source.officialWorld,lakeTileKey:tile.key,lakeVenue:'mapped-lake:'+tile.key,
      async readLifeHead(){
       const head=await source.readHead();
       const exact=source.producer.readCommittedFoot(owner,{...head,commitId:frameRef});
       if(exact?.motion?.room!=='street'||exact.motion.kind!=='continuous-footing')return null;
       return {...head,room:exact.motion.room,locomotion:'foot'};
      },
      readCommittedFoot:pin=>source.producer.readCommittedFoot(owner,pin)
     });
     const proof=await check(owner,frameRef);readCount++;
     if(!proof.available||proof.frameRef!==frameRef||proof.maySettle!==false)return noShore;
     lastProof=proof;return view;
    };
   }
  },read(){return {readCount,lastProof}}
 };
}

export function registerWorld63InviteToCourseJoin({mobility,createIsolatedShoreInvitation,html,practiceHtml}){
 test('pinned e8 shore + 65b choice + 1bfc single invitation, then same actor completes and returns',async()=>{
  const observer=requirePrivateShore(mobility);
  const source=openIsolatedSwimRevisionSource({policy:isolatedSwimRevisionSourcePolicy});
  let server;
  try{
   server=await serveIsolatedShorePractice({policy:isolatedShorePracticePolicy,mobility:observer.modules,html,practiceHtml,
    qualificationSource:source,invitationPolicy:isolatedShoreSwimInvitePolicy});
   const origin=new URL(server.url).origin;
   const entry=await fetch(server.url),cookie=entry.headers.get('set-cookie').split(';')[0];
   assert.equal(entry.status,200);
   const get=(p,record=cookie)=>fetch(origin+p,{headers:{cookie:record}});
   const send=(p,body,record=cookie)=>fetch(origin+p,{method:'POST',
    headers:{cookie:record,origin,'content-type':'application/json'},body:JSON.stringify(body)});
   const read=async()=>{const r=await get('/practice/lake/state');assert.equal(r.status,200);return r.json()};
   let shore=await read(),visit=0;
   assert.equal(shore.practiceOffer,null);
   for(;visit<19&&!shore.practiceOffer;){
    const move=await send('/practice/lake/action',{action:shore.toward});
    assert.equal(move.status,200);
    shore=(await move.json()).state;visit++;
   }
   const proven=observer.read();
   assert.ok(proven.readCount>0&&proven.lastProof?.available===true,'e8 result is required by the room');
   assert.equal(shore.mode,'observed-shallows');assert.equal(shore.open,false);
   const publicScope='a'.repeat(64); // existing isolated A display scope, never a credential
   const view={active:true,sessionEpoch:'local-test-session-A',cid:actor.cid,generation:actor.generation,visit,
    scope:publicScope,foot:{kind:'shore',lake:proven.lastProof.lakeVenue,x:shore.marker.x,y:shore.marker.y}};
   let sent=0;
   const client=createIsolatedShoreInvitation({readCurrent:()=>view,consume:body=>{
    sent++;assert.deepEqual(Object.keys(body).sort(),['action','offerId']);
    return send('/practice/lake/action',body);
   }});
   const ticket=client.beginRead(),projection=await read();
   assert.equal(client.accept(ticket,projection),true);
   const visible=client.current();
   assert.equal(visible.enabled,true);assert.equal(sent,0);
   assert.equal((await get('/practice')).status,403,'invite is passive until the deliberate click');
   const foreign=await send('/practice/lake/action',{action:'open',offerId:visible.offerId},'practice_role=different-session');
   assert.equal(foreign.status,401);
   const r=await visible.open();assert.equal(r.status,200);assert.equal(sent,1);
   assert.equal(visible.open(),false,'same handoff cannot open twice');
   const opening=(await r.json()).state;
   assert.equal(opening.open,true);assert.equal(opening.practiceOffer,null);
   assert.ok(observer.read().readCount>proven.readCount,'e8 shore was rechecked at redemption');
   const scene=async()=>{const r=await get('/practice/scene-condition');assert.equal(r.status,200);return r.json()};
   assert.match(await (await get('/practice')).text(),/data-isolated-swim-practice/);
   const before=await scene();assert.equal(before.me.sceneCondition.swimTrained,false);
   assert.equal(before.visualReturnScope,publicScope);assert.equal(before.me.cid,actor.cid);
   const empty=source.read(actor,epoch);assert.equal(empty.qualificationRevision,0);assert.equal(empty.activeReceipt,null);
   let complete;
   for(const action of course){
    const step=await send('/practice/action',{action});assert.equal(step.status,200);
    complete=(await step.json()).state;
   }
   assert.equal(complete.phase,'passed');assert.equal(complete.receiptCount,1);
   const saved=source.read(actor,epoch);assert.equal(saved.qualificationRevision,1);
   assert.equal(saved.activeReceipt.receiptId,complete.receipt.id);
   assert.equal(saved.activeReceipt.actor.key,actor.key);
   const qualified=await scene();
   assert.equal(qualified.readOnly,true);
   assert.equal(qualified.visualReturnScope,before.visualReturnScope);
   assert.deepEqual([qualified.me.cid,qualified.me.generation],[before.me.cid,before.me.generation]);
   assert.equal(qualified.me.sceneCondition.swimTrained,true);
   const vitalFields=packet=>Object.entries(packet.me.sceneCondition).filter(([key])=>key!=='swimTrained');
   assert.deepEqual(vitalFields(qualified),vitalFields(before));
   const close=await send('/practice/lake/action',{action:'close'});assert.equal(close.status,200);
   const returned=(await close.json()).state;
   assert.deepEqual(returned.marker,shore.marker);assert.equal(returned.mode,'observed-shallows');
   assert.equal(returned.open,false);assert.equal(returned.qualification,'trained');
   assert.equal(returned.receipt.id,complete.receipt.id);assert.equal(returned.receiptCount,1);
   assert.equal((await get('/practice/scene-condition')).status,403,'closed practice is no longer open');
  }finally{if(server)await server.close();source.close()}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [mapWorktree,clientWorktree]=process.argv.slice(2);
 if(!mapWorktree||!clientWorktree)throw Error('supply exact e8ff Mobility and 65b1 Render worktrees');
 const pin=(dir,sha)=>assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),sha);
 pin(mapWorktree,'e8ff77790f236c4a0ec7ad74e820efd01ef0f348');
 pin(clientWorktree,'65b1d16cd67649bff74dd698d47ae2a7c1586ee6');
 const from=(dir,name)=>import(pathToFileURL(resolve(dir,'development/society',name)).href);
 const mobility={...await from(mapWorktree,'world63-lake-observation-preview.mjs'),
  ...await from(mapWorktree,'world63-lake-committed-path-producer.mjs'),...await from(mapWorktree,'world63-lake-practice-shore.mjs')};
 const {createIsolatedShoreInvitation}=await from(clientWorktree,'world63-shore-invitation-client.mjs');
 const html=await readFile(new URL('./world63-lake-shore-practice.html',import.meta.url),'utf8');
 const practiceHtml=await readFile(new URL('./world63-swim-practice.html',import.meta.url),'utf8');
 registerWorld63InviteToCourseJoin({mobility,createIsolatedShoreInvitation,html,practiceHtml});
}
