import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const worker=readFileSync(new URL('../../../site/_worker.js',import.meta.url),'utf8');
const bridge=worker.slice(worker.indexOf('// BEGIN private chamber HTTP bridge'),worker.indexOf('// END private chamber HTTP bridge'));
const roles={guest:null,member:{id:'member'},admin:{id:'administrator'},owner:{id:'sole-owner'}};
const invoke=new Function('json','sameOrigin','currentUser',bridge+'\nreturn chamberElectionHttp;')(
 (x,status,headers={})=>new Response(JSON.stringify(x),{status,headers}),
 r=>r.headers.get('Origin')===new URL(r.url).origin,async r=>({user:roles[r.headers.get('test-role')??'guest']}));
const input=[];
const env={XILE_OWNER_UID:'sole-owner',XILE_CHAMBER_OPERATIONS:{
 snapshot:async(tier,uid)=>({ok:true,canPublish:true,tier,uid}),
 progress:async(id)=>({ok:true,id}), publish:async(id,uid)=>{input.push([id,uid]);return {ok:true};},
 cast:async(...x)=>{input.push(x);return {ok:true};}
}};
const request=(method,path='',flag='guest',body,origin='https://fiction.invalid')=>new Request('https://fiction.invalid/api/world/chamber-elections'+path,
 {method,headers:{'test-role':flag,origin,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
const action={action:'publish-federal',approvedProposalId:'verified-fixture'};
assert.equal((await invoke(request('POST','','admin',action),env)).status,403);
assert.equal((await invoke(request('POST','','owner',{...action,ownerUid:'forged'}),env)).status,400);
assert.equal((await invoke(request('POST','','owner',action,'https://out.invalid'),env)).status,403);
assert.deepEqual(input,[]);
assert.equal((await (await invoke(request('GET','?tier=federal','admin'),env)).json()).canPublish,false);
assert.equal((await (await invoke(request('GET','?tier=state','owner'),env)).json()).canPublish,false);
assert.equal((await (await invoke(request('GET','?tier=federal','owner'),env)).json()).canPublish,true);
assert.equal((await invoke(request('POST','','owner',action),env)).status,201);
assert.deepEqual(input,[['verified-fixture','sole-owner']]);
const vote={action:'cast',contestId:'verified-contest',requestId:'00000000-0000-4000-8000-000000000000',partySlateId:'democratic-alliance'};
assert.equal((await invoke(request('POST','','member',{...vote,independentNominationId:'extra'}),env)).status,400);
assert.equal((await invoke(request('POST','','guest',vote),env)).status,401);
assert.equal((await invoke(request('POST','','member',vote),env)).status,200);
assert.deepEqual(input[1],['verified-contest',{requestId:vote.requestId,partySlateId:vote.partySlateId},'member']);
assert.equal((await invoke(request('GET'),{})).status,503);
assert.equal((await invoke(request('GET','?tier=federal&contest=fixture'),env)).status,200);
assert.equal((worker.match(/routePath: "\/api\/world\/chamber-elections"/g)||[]).length,1);
console.log('Existing Pages Worker chamber HTTP: session role, origin, one ballot choice and narrow briefing verified');
