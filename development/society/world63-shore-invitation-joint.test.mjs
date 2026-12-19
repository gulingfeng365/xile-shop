// This adapter is only a same-origin Node preflight fixture, not R139 DOM.
// Run: CITY_NATIONAL=1 node development/society/world63-shore-invitation-joint.test.mjs PATH_TO_1bfc PATH_TO_c912
// Uses exact authored JS/HTML where indicated, with a synthetic node (not a browser).
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createIsolatedShoreInvitation} from './world63-shore-invitation-client.mjs';

export function registerShoreInvitationJoint({serve,shorePolicy,invitePolicy,mobility,html,practiceHtml}){
 test('same-origin real invitation: stale GET/old affordance denied; one fresh click reaches exercise ready', async ()=>{
  let clock=0;
  const server=await serve({policy:shorePolicy,mobility,html,practiceHtml,invitationPolicy:invitePolicy,inviteClock:()=>clock});
  try{
   const origin=new URL(server.url).origin,entry=await fetch(server.url);
   assert.equal(entry.status,200);
   const cookie=entry.headers.get('set-cookie').split(';')[0];
   const get=suffix=>fetch(origin+suffix,{headers:{cookie}});
   const post=body=>fetch(server.url+'/action',{method:'POST',
    headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)});
   const read=async()=>{const r=await get('/practice/lake/state');assert.equal(r.status,200);return r.json()};
   // Browser state is synthetic; only native server decides the actual committed
   // map footing. Mirrors view marker/revision locally, never submitted.
   let visit=0,snapshot=await read(),node=null,requests=0;
   const originalReturn=Object.freeze({id:'world63LakeAssist'});
   const host={returnNode:originalReturn};
   const gate=createIsolatedShoreInvitation({
    now:()=>clock,
    readCurrent:()=>({active:!snapshot.open,sessionEpoch:'private-fixture-instance',scope:'9'.repeat(64),
     cid:'practice-CID-A',generation:1,visit,
     foot:{kind:snapshot.mode==='observed-shallows'?'shore':'not-shore',lake:'native-mapped-lake-fixture',
      x:snapshot.marker?.x,y:snapshot.marker?.y}}),
    consume(body){requests++;return post(body)}
   });
   const paint=()=>{
    const show=gate.current();
    if(node?.offer!==show){ // option identity is fixed at paint; old element never picks up latest ticket
     if(node)node.connected=false;
     node=null;
     if(show){
      const candidate={offer:show,connected:true,click(){return candidate.connected&&node===candidate?show.open():false}};
      node=candidate;
     }
    }
    assert.equal(host.returnNode,originalReturn);
    return node;
   };
   const move=async direction=>{
    const r=await post({action:direction});assert.equal(r.status,200);snapshot=(await r.json()).state;
    visit++; gate.invalidate(); paint(); return snapshot;
   };
   const approach=async toward=>{
    for(let i=0;i<19&&snapshot.mode!=='observed-shallows';i++)await move(toward);
    assert.equal(snapshot.mode,'observed-shallows');
   };
   const toward=snapshot.toward, back={east:'west',west:'east',north:'south',south:'north'}[toward];
   assert.ok(back);assert.equal(snapshot.mode,'observed-dry');assert.equal(paint(),null);
   await approach(toward);
   const firstTicket=gate.beginRead(),first=await read();
   assert.ok(first.practiceOffer?.offerId);
   assert.ok(gate.accept(firstTicket,first));
   const obsolete=paint();
   const heldTicket=gate.beginRead(),held=await read(); // actual GET response held until after real movement
   assert.equal(held.practiceOffer.offerId,obsolete.offer.offerId);
   for(let i=0;i<6&&snapshot.mode==='observed-shallows';i++)await move(back);
   assert.equal(snapshot.mode,'observed-dry');
   assert.equal(gate.accept(heldTicket,held),false);
   assert.equal(paint(),null);assert.equal(obsolete.click(),false);assert.equal(requests,0);
   assert.equal((await get('/practice')).status,403);
   await approach(toward);
   const freshTicket=gate.beginRead(),fresh=await read();
   assert.notEqual(fresh.practiceOffer?.offerId,held.practiceOffer.offerId);
   assert.ok(gate.accept(freshTicket,fresh));
   const current=paint();assert.notEqual(current,obsolete);
   assert.equal(obsolete.click(),false);assert.equal(requests,0);
   const opened=await current.click();assert.equal(opened.status,200);
   const state=(await opened.json()).state;
   assert.equal(state.open,true);assert.equal(state.practiceOffer,null);assert.equal(requests,1);
   assert.equal(current.click(),false);assert.equal(requests,1);
   const launched=await get('/practice');
   assert.equal(launched.status,200);assert.match(await launched.text(),/data-isolated-swim-practice/);
   const exercise=await(await get('/practice/state')).json();
   assert.equal(exercise.phase,'ready');assert.equal(exercise.receiptCount,0);
   assert.equal(host.returnNode,originalReturn);
  }finally{await server.close()}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [backend,movement]=process.argv.slice(2);
 if(!backend||!movement)throw Error('Supply the reviewed 1bfc backend and c912 movement worktrees');
 const from=(dir,file)=>pathToFileURL(resolve(dir,'development/society',file));
 const a=await import(from(backend,'world63-lake-shore-practice.mjs').href);
 const b=await import(from(backend,'world63-swim-optional-invite.mjs').href);
 const mobility={...await import(from(movement,'world63-lake-observation-preview.mjs').href),...await import(from(movement,'world63-lake-committed-path-producer.mjs').href)};
 registerShoreInvitationJoint({serve:a.serveIsolatedShorePractice,shorePolicy:a.isolatedShorePracticePolicy,
  invitePolicy:b.isolatedShoreSwimInvitePolicy,mobility,
  html:await readFile(from(backend,'world63-lake-shore-practice.html'),'utf8'),
  practiceHtml:await readFile(from(backend,'world63-swim-practice.html'),'utf8')});
}
