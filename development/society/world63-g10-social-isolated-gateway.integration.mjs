// Run explicitly with #1081's two exact source files present. The test-only
// fixtures are all fabricated and never use production accounts or bindings.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {hash} from './worker.mjs';
import {createIsolatedSocialGateway,isolatedSocialPath} from './world63-g10-social-isolated-gateway.mjs';
import {mountIsolatedSocialPanel} from './world63-g10-social-isolated-client.mjs';
import * as protocol from './world63-g10-community-request.mjs';
import {mountCommunityRequest} from '../../site/city2d-g10-community-request.js';

const enable='g10-two-synthetic-participants-v1',world=1800000000000,epoch='national-initial-world.formal.v2',epochAt=world-100000,top='c'.repeat(64);
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
function d1(db,readOnly=false){
 let loses=false,writes=0;
 return {binding:{prepare(sql){if(readOnly)assert.match(sql,/^SELECT\s/i,'formal binding is read-only');let args=[];
  return {bind(...a){args=a;return this},first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>{
   assert.equal(readOnly,false);writes++;const r=db.prepare(sql).run(...args);if(loses){loses=false;throw Error('fixture lost acknowledgement')}
   return {success:true,meta:{changes:r.changes}};
  }}
 }},lose:()=>{loses=true},writes:()=>writes};
}
async function fixture(t){
 const formal=new DatabaseSync(':memory:'),social=new DatabaseSync(':memory:');t.after(()=>{social.close();formal.close()});
 for(const file of ['../../database/schema.sql','../../database/migrations/youdan-bank.sql','../../database/migrations/city2d-society.sql'])
  formal.exec(read(file));
 for(const table of [
  'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT)',
  'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id TEXT,epoch_at INTEGER)',
  'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)',
  'CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)'
 ])formal.exec(table);
 formal.exec(read('./world63-formal-motion-encounter-candidate.sql'));
 social.exec(read('./world63-g10-social-isolated-candidate.sql'));
 const insert=(name,...values)=>formal.prepare('INSERT INTO '+name+' VALUES('+values.map(()=>'?').join(',')+')').run(...values);
 insert('society_receipts','',epoch,'initial-national-world',0,1,epochAt);
 insert('society_world',1,1,JSON.stringify({format:2,now:world}));
 const people=['a','b','outsider'].map(k=>({uid:'fixture-uid-'+k,cid:'fixture-cid-'+k,generation:1,synthetic:true,token:'fixture-cookie-'+k}));
 for(const p of people){
  insert('users',p.uid,p.uid,'fixture-salt','fixture-hash',100,new Date().toISOString());
  insert('sessions',await hash(p.token),p.uid,'2099-01-01','2026-01-01');
  insert('society_entities','people',p.uid,1,JSON.stringify({cid:p.cid,generation:1,health:100,bag:{fixture:7},history:['private-fixture-history']}));
  insert('bank_accounts',p.uid,100,'fixture-card-'+p.uid,0,'2026-01-01');
 }
 let real=Date.now(),water=false,verified=true,replaceBeforeCommit=false,verifyCount=0;
 function raw(p,x,y,key,kind='verified-arrival-anchor',seq=-1,x0=x,y0=y,time=real-100){
  insert('world63_formal_motion_receipts',epoch,epochAt,'player',p.uid,p.cid,p.generation,key,seq,kind,1,world,time,top,x0,y0,x,y,'fixture-verified-position', 'f'.repeat(64));
 }
 raw(people[0],100,100,'fixture-anchor-a');raw(people[1],123,100,'fixture-anchor-b');
 const f=d1(formal,true),s=d1(social);
 const env={XILE_DB:f.binding,G10_SOCIAL_ISOLATED_DB:s.binding,WORLD63_G10_SOCIAL_ISOLATED:enable,SOCIETY:'enabled',
  WORLD_CLOCK:{fetch:async()=>{throw Error('clock fixture must not fetch network')}}};
 const currentProof=()=>({verified,source:'verified-physical-isolation-owner',approvalType:enable,syntheticActors:true,approvalId:'fixture-isolated-proof',
  store:s.binding,isolatedDatabaseIdentity:'a'.repeat(64),formalDatabaseIdentity:'b'.repeat(64),epochId:epoch,epochAt,topologyHash:top,
  validUntilRealMs:real+60000,members:people.slice(0,2).map(({token,...p})=>p)});
 let scopePatch={};
 const verifyIsolation=async()=>{
  verifyCount++;
  if(replaceBeforeCommit&&verifyCount===2)formal.prepare("UPDATE society_entities SET body=?,revision=2 WHERE entity_id=?")
    .run(JSON.stringify({cid:'fixture-replacement-cid',generation:2,health:100}),people[1].uid);
  return {...currentProof(),...scopePatch};
 };
 const map={top:0,w:840,h:600,at(x,y){return {key:'fixture-tile',lots:[],boxes:[],stops:{},x:0,y:0,...(water&&x>=108&&x<=111?{lake:true}:{})}}};
 const readMotionContext=async(_env,uid)=>{
  const p=JSON.parse(formal.prepare('SELECT body FROM society_entities WHERE entity_id=?').get(uid)?.body??'null');
  return p?{source:'formal-motion-context-v1',uid,actorCid:p.cid,actorGeneration:p.generation,epochId:epoch,epochAt,
   worldVersion:1,processedMs:world,worldMs:world,nowMs:real,clockRunning:true,topologyHash:top,map,resolveCity:()=>0}:null;
 };
 const gateway=createIsolatedSocialGateway({protocol,verifyIsolation,readMotionContext,now:()=>real});
 const make=(who,command=null,options={})=>new Request('https://fixture.invalid'+isolatedSocialPath+(options.query??''),{
  method:command?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',...(who?{'Cookie':'__Host-xile_session='+who.token}:{}),
   ...(command?{'Origin':options.origin??'https://fixture.invalid','Content-Type':'application/json'}:{}),'Sec-Fetch-Site':'same-origin',...(options.headers??{})},
  ...(command?{body:JSON.stringify(command)}:{})});
 const call=async(who,command=null,options={})=>{
  const res=await gateway(make(who,command,options),options.env??env);
  return {status:res.status,json:await res.json(),headers:res.headers};
 };
 const before=()=>Object.fromEntries(['users','bank_accounts','bank_events','wallet_ledger','society_receipts','society_entities','society_world','world63_formal_motion_heads','world63_formal_motion_receipts']
  .map(table=>[table,formal.prepare('SELECT * FROM '+table+' ORDER BY 1').all()]));
 const count=()=>social.prepare('SELECT count(*) n FROM g10_social_isolated_receipt_v1').get().n;
 return {formal,social,env,people,make,call,gateway,before,count,store:s,advance:dt=>{real+=dt},
  setWater:v=>{water=v},setVerified:v=>{verified=v},setScopePatch:v=>{scopePatch=v},
  replaceDuringNextCommit:()=>{verifyCount=0;replaceBeforeCommit=true}};
}
const cmd=(op,request,extra={})=>({op,request,...extra});
const privateFree=r=>{assert.doesNotMatch(JSON.stringify(r),/fixture-(uid|cid|cookie|anchor|history)|private-fixture|payload|digest|"x"|"y"/);assert.equal(r.isolatedOnly,true)};
test('existing signed cookie authentication and actual formal motion receipts support only explicit independent offers, accept and both confirmations',async t=>{
 const f=await fixture(t),[a,b,c]=f.people,original=f.before();
 assert.equal((await f.call(null)).status,403);assert.equal((await f.call(c)).status,403);assert.equal((await f.call(a,null,{query:'?uid=x'})).status,400);
 const read=await f.call(a);assert.equal(read.status,200);assert.equal(read.json.nearby,true);assert.equal(read.json.view,null);privateFree(read.json);assert.equal(f.count(),0);
 const start=await f.call(a,cmd('offer','fixture-command-01',{kind:'accompany'}));assert.equal(start.status,200,JSON.stringify(start.json));
 assert.equal(start.json.view.stage,'pending');assert.equal(start.json.view.direction,'outgoing');privateFree(start.json);
 const ticket=start.json.view.offer;
 const bView=await f.call(b);assert.equal(bView.json.view.direction,'incoming');assert.equal(bView.json.view.stage,'pending');assert.equal(bView.headers.get('cache-control'),'private, no-store');privateFree(bView.json);
 assert.equal((await f.call(a,cmd('accept','not-your-decision',{offer:ticket}))).status,409);assert.equal(f.count(),1);
 const accept=await f.call(b,cmd('accept','fixture-accept-01',{offer:ticket}));assert.equal(accept.status,200,JSON.stringify(accept.json));assert.equal(accept.json.view.stage,'active');
 const replay=await f.call(b,cmd('accept','fixture-accept-01',{offer:ticket}));assert.equal(replay.json.changed,false);assert.equal(f.count(),2);
 const first=await f.call(a,cmd('confirm','fixture-confirm-a',{offer:ticket}));assert.equal(first.json.view.stage,'active');
 const second=await f.call(b,cmd('confirm','fixture-confirm-b',{offer:ticket}));assert.equal(second.json.view.stage,'completed');assert.equal(f.count(),4);privateFree(second.json);
 const exactOld=await f.call(a,cmd('offer','fixture-command-01',{kind:'accompany'}));assert.equal(exactOld.json.changed,false);assert.equal(exactOld.json.view.stage,'completed');assert.equal(f.count(),4);
 assert.equal((await f.call(a,cmd('offer','fixture-command-01',{kind:'deescalate'}))).status,409);assert.equal(f.count(),4);
 const newCycle=await f.call(a,cmd('offer','fixture-command-new',{kind:'deescalate'}));assert.equal(newCycle.status,200);assert.notEqual(newCycle.json.view.offer,ticket);
 assert.equal((await f.call(a,cmd('offer','fixture-command-01',{kind:'accompany'}))).status,409);assert.equal(f.count(),5);
 assert.deepEqual(f.before(),original);
});
test('missing approval, wrong physical binding, forged decision/position, cross-origin, stale or blocked contact never opens an isolated action',async t=>{
 const f=await fixture(t),[a,b]=f.people,original=f.before();const offer=cmd('offer','fixture-command-02',{kind:'deescalate'});
 assert.equal((await f.call(a,offer,{env:{...f.env,WORLD63_G10_SOCIAL_ISOLATED:undefined}})).status,404);
 assert.equal((await f.call(a,offer,{env:{...f.env,G10_SOCIAL_ISOLATED_DB:f.env.XILE_DB}})).status,404);
 f.setVerified(false);assert.equal((await f.call(a,offer)).status,503);f.setVerified(true);
 f.setScopePatch({isolatedDatabaseIdentity:'b'.repeat(64)});assert.equal((await f.call(a,offer)).status,503);f.setScopePatch({});
 assert.equal((await f.call(a,offer,{origin:'https://foreign.invalid'})).status,403);
 assert.equal((await f.call(a,{...offer,peerUid:b.uid})).status,400);assert.equal((await f.call(a,{...offer,x:123,y:100,decision:{verified:true}})).status,400);
 f.setWater(true);assert.equal((await f.call(a)).json.nearby,false);assert.equal((await f.call(a,offer)).status,409);f.setWater(false);
 f.advance(2200);assert.equal((await f.call(a)).json.nearby,false);assert.equal((await f.call(a,offer)).status,409);
 assert.equal(f.count(),0);assert.deepEqual(f.before(),original);
});
test('withdrawal or refusal after stepping away is still explicit; role replacement in a commit fence and expired invitation are rejected',async t=>{
 const f=await fixture(t),[a,b]=f.people;
 const first=await f.call(a,cmd('offer','fixture-command-03',{kind:'accompany'}));assert.equal(first.status,200,JSON.stringify(first.json));
 const ticket=first.json.view.offer;
 f.advance(2200);assert.equal((await f.call(b)).json.nearby,false);
 assert.equal((await f.call(b,cmd('accept','fixture-far-answer',{offer:ticket}))).status,409);
 const no=await f.call(b,cmd('decline','fixture-decline-1',{offer:ticket}));assert.equal(no.json.view.stage,'declined');assert.equal(f.count(),2);
 const f2=await fixture(t),[x,y]=f2.people,start=await f2.call(x,cmd('offer','fixture-command-04',{kind:'deescalate'}));
 f2.advance(45000);assert.equal((await f2.call(y)).json.view.stage,'expired');
 const expired=await f2.call(y,cmd('decline','fixture-expired-1',{offer:start.json.view.offer}));assert.equal(expired.status,409);assert.equal(f2.count(),1);
 const f3=await fixture(t),[u]=f3.people;f3.replaceDuringNextCommit();
 const race=await f3.call(u,cmd('offer','fixture-command-05',{kind:'accompany'}));assert.equal(race.json.code,'state-changed',JSON.stringify(race.json));assert.equal(f3.count(),0);
});
test('lost isolated commit acknowledgment is reconciled, and simultaneous same-head voluntary action commits at most once',async t=>{
 const f=await fixture(t),[a,b]=f.people,original=f.before();f.store.lose();
 const start=await f.call(a,cmd('offer','fixture-command-06',{kind:'accompany'}));assert.equal(start.status,200,JSON.stringify(start.json));assert.equal(f.count(),1);
 const ticket=start.json.view.offer;
 const actions=await Promise.all([f.call(a,cmd('withdraw','fixture-race-withdraw',{offer:ticket})),f.call(b,cmd('accept','fixture-race-accept',{offer:ticket}))]);
 assert.equal(actions.filter(r=>r.status===200).length,1,JSON.stringify(actions));assert.equal(actions.filter(r=>r.status===409).length,1);assert.equal(f.count(),2);
 assert.deepEqual(f.before(),original);
});
// One ephemeral loopback service in this test process. It is closed with all
// test connections even on failure. No website binding, browser sandbox change
// or external network is involved. The cookie is a fabricated session fixture.
async function serveFixture(t,f){
 let origin;
 const server=createServer(async(req,res)=>{
  try{
   let count=0,chunks=[];
   for await(const b of req){count+=b.length;if(count>2048)throw Error('fixture request too large');chunks.push(b)}
   const headers=new Headers();
   for(let i=0;i<req.rawHeaders.length;i+=2)headers.append(req.rawHeaders[i],req.rawHeaders[i+1]);
   const input=new Request(origin+req.url,{method:req.method,headers,...(count?{body:Buffer.concat(chunks)}:{})});
   const result=await f.gateway(input,f.env);res.statusCode=result.status;
   for(const [k,v] of result.headers)res.setHeader(k,v);
   res.end(Buffer.from(await result.arrayBuffer()));
  }catch{res.statusCode=500;res.end('{}')}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))});
 return origin;
}
// DOM scaffolding only: panel source, actual loopback HTTP transport,
// signed gateway and actual isolated DB are exercised together. No browser QA.
class Element{
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.events={};this.textContent=''}
 append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}setAttribute(){}
 addEventListener(k,fn){this.events[k]=fn}click(){return this.disabled?undefined:this.events.click?.()}
 find(fn){return fn(this)?this:this.children.map(x=>x.find(fn)).find(Boolean)}
 text(){return this.textContent+'|'+this.children.map(x=>x.text()).join('|')}
}
const surface=()=>{const doc={createElement:tag=>new Element(tag,doc)};return new Element('section',doc)};
async function click(root,label){const btn=root.find(x=>x.tag==='button'&&x.textContent===label);assert.ok(btn,label);return btn.click()}
test('actual existing panel and isolated client use real click-driven signed gateway: no automatic response, refresh and bilateral close',async t=>{
 const f=await fixture(t),[a,b]=f.people,original=f.before(),roots=[surface(),surface()],origin=await serveFixture(t,f);let seq=0;const seen=[];
 for(let i=0;i<2;i++){
  const who=i?a:b;
  mountIsolatedSocialPanel(roots[i],{mount:mountCommunityRequest,
   context:()=>({session:'opaque-session-'+i,role:'opaque-role-'+i,target:'opaque-target-'+i,peerLabel:'专用测试伙伴'}),
   requestId:()=> 'fixture-ui-request-'+ ++seq,
   fetcher:async(path,init)=>{assert.equal(path,isolatedSocialPath);seen.push({side:i,method:init.method});
    return fetch(origin+path,{...init,headers:{...init.headers,Cookie:'__Host-xile_session='+who.token,Origin:origin,'Sec-Fetch-Site':'same-origin'}});
   }});
 }
 assert.equal(roots[0].find(x=>x.textContent==='请求同行'),undefined);
 await click(roots[0],'刷新状态');await click(roots[0],'请求同行');
 assert.match(roots[0].text(),/等待答复/);assert.equal(f.count(),1);assert.equal(seen.filter(x=>x.method==='POST'&&x.side===1).length,0);
 await click(roots[1],'刷新状态');assert.match(roots[1].text(),/收到/);await click(roots[1],'同意');
 await click(roots[0],'刷新状态');await click(roots[0],'确认结束');
 await click(roots[1],'刷新状态');await click(roots[1],'确认结束');
 await click(roots[0],'刷新状态');assert.match(roots[0].text(),/双方已确认结束/);assert.match(roots[1].text(),/双方已确认结束/);
 assert.equal(f.count(),4);assert.doesNotMatch(roots.map(x=>x.text()).join('|'),/fixture-|opaque-session|opaque-role|opaque-target|offer-/);
 assert.deepEqual(f.before(),original);
});
