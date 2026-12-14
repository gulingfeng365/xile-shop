import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfficialNationalService} from './official-national-service.mjs';
test('unprepared national runtime cannot fall through to the human-only site',async()=>{
 const legacy=[];
 const handler=createOfficialNationalService({env:{XILE_ELECTION_DB:{}},legacyEndpoint:async r=>{
  legacy.push(new URL(r.url).pathname);return Response.json({elections:[]});
 }});
 const base='https://xn--fjqs1p.shop';
 const paths=['/api/governance/referendums/c38-ref-a/ballot','/api/governance/referendums/c38-ref-a/progress',
 '/api/admin/governance/referendums/c38-ref-a/publish','/api/admin/governance/referendums/c38-ref-a/revoke','/api/admin/governance/referendums/c38-ref-a/approve',
 '/api/admin/governance/referendums/c38-ref-a/review','/api/admin/governance/referendums/drafts'];
 for(const path of paths)assert.equal((await handler(new Request(base+path))).status,503);
 assert.equal((await handler(new Request(base+'/api/elections'))).status,200);
 assert.deepEqual(legacy,['/api/elections']);
});

test('public entry accepts only same-origin private owner actions, never the legacy controller', async()=>{
 const base='https://xn--fjqs1p.shop', admin='/api/admin/governance/referendums', seen=[];
 const sink=name=>({async fetch(r){
  seen.push([name,new URL(r.url).pathname,r.headers.get('cookie'),r.headers.get('x-arbitrary')]);
  if(name==='draft')return new Response(null,{status:204});
  return Response.json({id:'c38-ref-a',reviewDigest:'a'.repeat(64),approved:true});
 }});
 const handler=createOfficialNationalService({env:{XILE_ELECTION_DB:{prepare(){}},XILE_OWNER_APPROVAL:sink('approval'),XILE_OWNER_DRAFTS:sink('draft')},
  legacyEndpoint:async()=>{throw Error('no fallback');}, readClock:()=>{},currentUser:()=>{},sha256:()=>{},
  publisherForContest:()=>{},readAdvertisedContestIds:()=>[],verifyPublishedTitle:()=>{},progress:{read(){}},stationStore:{db:{prepare(){}},pins:['directory','roll-witness','tally-auditor'].map((role,i)=>({role,keyId:role,publicKey:String(i+1).repeat(64)}))}});
 const post=(p,{host=base,origin=base,site='same-origin',body=null,type}={})=>new Request(host+admin+p,{method:'POST',
  headers:{origin,cookie:'__Host-xile_session='+ 'X'.repeat(43)+'; excluded=no','x-arbitrary':'do not forward','sec-fetch-site':site,'x-xile-civic-review':'intent',...(type?{'content-type':type}:{})},body});
 assert.equal((await handler(post('/c38-ref-a/review'))).status,200);
 assert.equal((await handler(post('/c38-ref-a/approve'))).status,200);
 assert.equal((await handler(post('/drafts',{body:'{}',type:'application/json'}))).status,204);
 for(const r of [post('/c38-ref-a/review?skip=true'),post('/c38-ref-a/review',{host:'https://other.example'}),
  post('/c38-ref-a/approve',{site:'same-site'}),post('/c38-ref-a/approve',{origin:'https://other.example'}),
  post('/c38-ref-a/approve',{body:'{}'}),post('/drafts'),post('/drafts',{body:'{}',type:'text/plain'}),post('/drafts',{body:' '.repeat(4097),type:'application/json'}),
  new Request(base+admin+'/c38-ref-a/review')])assert.equal((await handler(r)).status,403);
 assert.deepEqual(seen.map(x=>x.slice(0,2)),[['approval',admin+'/c38-ref-a/review'],['approval',admin+'/c38-ref-a/approve'],['draft',admin+'/drafts']]);
 assert.ok(seen.every(x=>x[2]==='__Host-xile_session='+'X'.repeat(43)&&x[3]===null));
});
