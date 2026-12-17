import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';

test('a paid copy grants a private draft and explicitly published exact-edition review',async t=>{
 const env=sandbox();t.after(()=>env.db.close());env.SOCIETY_CULTURE='isolated';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 const author=await guest(env.db),buyer=await guest(env.db),outsider=await guest(env.db);
 const origin='http://127.0.0.1';let seq=0;
 const send=(actor,a,request)=>worker.fetch(new Request(origin+'/api/world/society',{
  ...(a?{method:'POST',body:JSON.stringify({request:request??'review-step-'+(++seq),...a})}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+actor.token}
 }),env);
 const ok=async(...args)=>{const r=await send(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const org=(actor,a,request)=>ok(actor,{type:'association',...a},request);
 const created=await org(author,{op:'create',city:0,circle:3,name:'镜泉书社'});
 const group=created.associations.groups.find(g=>g.name==='镜泉书社').id;
 await org(author,{op:'register',group,form:0,industry:0,name:'镜泉出版社'});
 const entry={op:'save',type:'culture',title:'雨后桥头',pen:'微芒',genre:'地方纪事',body:'雨水落下，旧桥对岸灯火可见。'};
 const draft=(await ok(author,entry)).culture.drafts[0];
 const published=(await ok(author,{type:'culture',op:'publish',id:draft.id,revision:1,confirm:'in-world-original'})).culture.shelf[0];
 await org(author,{op:'reprint',group,number:published.number,confirm:'license-book-run'});
 const copy=(response)=>response.associations.groups.find(g=>g.id===group).issues[0];
 const issue=copy(await ok(buyer)).id;
 const draftReview={type:'association',op:'reviewDraft',group,issue,revision:0,pen:'岸行者',text:'描写细致，末句收得好。'};
 assert.equal((await send(outsider,draftReview)).status,409);
 const bought=await org(buyer,{op:'buy',group,issue,price:12});
 assert.equal(bought.account.deposit,1988);
 const ready=await ok(buyer,draftReview);
 assert.deepEqual(copy(ready).ownReview,{pen:draftReview.pen,text:draftReview.text,revision:1});
 assert.equal(copy(await ok(author)).ownReview,undefined);
 assert.deepEqual(copy(await ok(outsider)).reviews,[]);
 assert.equal((await send(buyer,draftReview)).status,409);
 const publicReview={type:'association',op:'reviewPublish',group,issue,revision:1,confirm:'in-world-review',text:'未保存的附加正文'};
 assert.equal((await send(buyer,{...publicReview,confirm:false})).status,409);
 const first=await ok(buyer,publicReview,'book-review-public');
 assert.equal(first.account.deposit,1988);
 assert.equal((await ok(buyer,publicReview,'book-review-public')).replay,true);
 assert.deepEqual(copy(await ok(outsider)).reviews,[{pen:draftReview.pen,text:draftReview.text,at:3600000}]);
 const changed=await ok(buyer,{...draftReview,revision:1,text:'另一版草稿仍属私人。'});
 assert.equal(copy(changed).ownReview.revision,2);
 assert.equal(copy(await ok(outsider)).reviews[0].text,draftReview.text);
 delete env.SOCIETY_CULTURE;
 assert.equal(copy(await ok(outsider)).reviews,undefined);
 assert.equal(copy(await ok(buyer)).ownReview,undefined);
 env.SOCIETY_CULTURE='isolated';
 await ok(author,{type:'culture',op:'withdraw',id:draft.id,number:published.number});
 assert.deepEqual(copy(await ok(outsider)).reviews,[]);
 assert.equal(copy(await ok(buyer)).content,entry.body);
 assert.equal(copy(await ok(buyer)).ownReview.text,'另一版草稿仍属私人。');
 assert.equal((await send(buyer,{...publicReview,revision:2})).status,409);
 await org(buyer,{op:'reviewWithdraw',group,issue,revision:1});
 assert.equal(copy(await ok(buyer)).ownReview.publishedRevision,undefined);
});
