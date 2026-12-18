// Test the packaged Worker entry point, not just its unbundled route.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';

const baselinePath=process.env.XILE_PHONE_BASELINE_WORKER;
const candidatePath=process.env.XILE_PHONE_CANDIDATE_WORKER;
assert.equal(Boolean(baselinePath),Boolean(candidatePath),'Provide both Worker builds, or neither');
const baseline=baselinePath?(await import(pathToFileURL(baselinePath))).default:null;
const candidate=candidatePath?(await import(pathToFileURL(candidatePath))).default:null;
const verify=(name,run,skip=false)=>test(name,{skip:skip||!candidate},run);
const since=1762512345000,uid='fixture-current',other='fixture-other',newcomer='fixture-guest';
const hashed=value=>createHash('sha256').update(value).digest('hex');
const receipt='/api/world/world63/society?feed=own-call-receipt';
const home='/api/world/world63/home-build';
const source='world63-own-call-receipt';
const origin='https://phone-worker-fixture.invalid';
const cookie=uid=>'synthetic-ticket-'+uid;

function fake(){
 const actors=new Map([uid,other,newcomer].map(k=>[hashed(cookie(k)),k]));
 const state=create(since);
 state.people[uid]={...newBlankPlayer(),cid:'fictional-call-person',generation:1,
  policeCall:{at:since-2000,kind:'property',status:'awaiting-review',location:{room:'street',x:2000,y:3000}}};
 state.people[other]={...newBlankPlayer(),cid:'fictional-other-person',generation:2};
 const reads=[],rejected=[];
 const statement=fn=>({bind(...args){return {first:async()=>fn(...args),all:async()=>({results:fn(...args)})}}});
 const env={
  SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  XILE_OWNER_UID:'not-any-qa-character',
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:since,motionMs:9100,paused:false,rate:1.5,protocol:dualPhaseV1,revision:3})},
  XILE_DB:{
   batch(){rejected.push('batch');assert.fail('read-only request reached database batch')},
   prepare(sql){
    reads.push(sql);
    if(!/^\s*(?:SELECT|WITH)\b/.test(sql)){rejected.push('nonread');assert.fail('expected SELECT')}
    if(sql.includes('FROM sessions s JOIN users'))return statement(digest=>{
     const user_id=actors.get(digest);return user_id?{user_id}:null
    });
    if(sql.includes('u.id AS uid, b.deposit, b.frozen, w.version'))
     return statement(uid=>({uid,deposit:null,frozen:null,version:4,processed_ms:since,law_revision:0}));
    if(sql.includes('FROM society_world UNION ALL SELECT revision'))return {all:async()=>({results:[{version:4,body:JSON.stringify(state)}]})};
    if(sql.includes('WITH player(body) AS'))return statement(id=>state.people[id]?{
     kind:'object',generation_type:'integer',generation:state.people[id].generation
    }:null);
    if(sql.includes('command,world_ms FROM society_receipts'))return {first:async()=>({
     request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:since-1000
    })};
    rejected.push('unexpected read');
    assert.fail('unexpected read for isolated phone')
   }
  }
 };
 return {env,reads,rejected,request(worker,path,actor=null,method='GET',accept='application/json'){
  const headers={Accept:accept,'X-Xile-Map-Mode':'national-63'};
  if(actor)headers.Cookie='__Host-xile_session='+cookie(actor);
  return worker.fetch(new Request(origin+path,{method,headers}),env)
 }};
}

function packedAssets(path){
 const content=readFileSync(path,'utf8');
 const marker='{"/open-world.html":',start=content.indexOf(marker),end=content.indexOf('"}',start)+2;
 assert.ok(start>=0&&end>start,'compiled baseline assets missing');
 try{return JSON.parse(content.slice(start,end))}
 catch{assert.fail('compiled asset object cannot be parsed')}
}

verify('compiled candidate carries the identical compressed map assets',()=>{
 const b=packedAssets(baselinePath),n=packedAssets(candidatePath);
 assert.equal(Object.keys(b).length,134);
 assert.deepEqual(n,b);
});
verify('exact Worker handler returns the standalone-only anonymous 401 and OPTIONS 405 signature',async()=>{
 const f=fake(),anon=await f.request(candidate,receipt),refuse=await f.request(candidate,receipt,null,'OPTIONS');
 assert.equal(anon.status,401);assert.deepEqual(await anon.json(),{error:'请先登录官网账号。'});
 assert.equal(refuse.status,405);assert.equal(refuse.headers.get('allow'),'GET');
 assert.deepEqual(await refuse.json(),{error:'仅允许读取。'});
 for(const result of [anon,refuse]){
  assert.equal(result.headers.get('cache-control'),'private, no-store');
  assert.equal(result.headers.get('vary'),'Cookie')
 }
 const legacy=await f.request(baseline,receipt,null,'OPTIONS');
 assert.equal(legacy.status,405);assert.equal(legacy.headers.get('allow'),'GET, POST');
 assert.equal(f.reads.length,0);assert.deepEqual(f.rejected,[]);
});
verify('the two GET views authenticate the same fictional role; no coordinates or case context leave the gate',async()=>{
 const f=fake();
 const res=await f.request(candidate,receipt,uid);
 assert.equal(res.status,200);
 const own=await res.json();
 assert.deepEqual(Object.keys(own).sort(),['access','actorScope','call','paused','source','status']);
 assert.equal(own.access,'read-only');assert.equal(own.source,source);assert.equal(own.status,'ready');
 assert.deepEqual(own.call,{at:since-2000,reason:'财物纠纷',status:'awaiting-review',locationAttached:true});
 const scope=async id=>(await f.request(candidate,receipt+'&view=scope',id)).json();
 assert.match(own.actorScope,/^[a-f0-9]{64}$/);
 assert.deepEqual(await scope(uid),{source,access:'read-only',status:'scope',actorScope:own.actorScope});
 assert.notEqual((await scope(other)).actorScope,own.actorScope);
 assert.equal((await (await f.request(candidate,receipt,other)).json()).call,null);
 assert.equal((await (await f.request(candidate,receipt,newcomer)).json()).status,'new-player');
 assert.equal(f.reads.some(sql=>sql.includes('society_presence')),false);
 assert.deepEqual(f.rejected,[]);
});
verify('previously released map CSP, aliases and apartment access remain unchanged',async()=>{
 const f=fake(),csp='content-security-policy';
 for(const [path,actor,accept] of [['/open-world',uid,'text/html'],['/map',null,'text/html'],[home,null,'application/json']]){
  const a=await f.request(baseline,path,actor,'GET',accept),b=await f.request(candidate,path,actor,'GET',accept);
  assert.equal(a.status,b.status);assert.equal(b.headers.get(csp),a.headers.get(csp));
  assert.equal(b.headers.get('location'),a.headers.get('location'));
  if(path==='/open-world'){assert.equal(b.status,200);assert.match(b.headers.get(csp),/\.invalid\/api\/world\/world63\/home-build(?:\s|;)/)}
  assert.equal(hashed(await a.text()),hashed(await b.text()));
 }
 assert.deepEqual(f.rejected,[]);
});
verify('standalone route strictly accepts its two intended read views',async()=>{
 const f=fake();
 for(const query of ['feed=own-call-receipt&feed=police','feed=police&feed=own-call-receipt',
                      'feed=own-call-receipt&view=queue','feed=own-call-receipt&view=scope&view=scope']){
  const r=await f.request(candidate,receipt.split('?')[0]+'?'+query);
  assert.equal(r.status,400);
 }
 assert.equal(f.reads.length,0);assert.deepEqual(f.rejected,[]);
});

const pagesQA=process.env.XILE_PHONE_PAGES_QA_TREE;
verify('paired smoke distinguishes the baseline from the new Worker against exact new Pages files',async()=>{
 if(!pagesQA)return;
 const f=fake();
 const from=path=>new URL(path,pathToFileURL(pagesQA.endsWith('/')?pagesQA:pagesQA+'/'));
 const {phonePagesPairSmoke}=await import(from('tools/phone-pages-pair-smoke.mjs'));
 const files=Object.fromEntries([['/phone','site/phone.html'],['/phone.js','site/phone.js'],
  ['/phone-own-call-receipt.js','site/phone-own-call-receipt.js']].map(([url,file])=>[url,readFileSync(from(file))]));
 const local=worker=>async(url,options)=>{
  assert.equal(options.credentials,'omit');
  if(url.pathname.startsWith('/api/'))return worker.fetch(new Request(url,options),f.env);
  assert.ok(files[url.pathname]);
  return new Response(files[url.pathname],{headers:{'Content-Type':url.pathname==='/phone'?'text/html':'text/javascript'}})
 };
 const legacy=await phonePagesPairSmoke(local(baseline));
 assert.equal(legacy.ok,false);assert.equal(legacy.api,'legacy-router');assert.equal(legacy.pages,'ready');
 const next=await phonePagesPairSmoke(local(candidate));
 assert.equal(next.ok,true);assert.equal(next.api,'ready');assert.equal(next.pages,'ready');
 assert.equal(f.reads.length,0);assert.deepEqual(f.rejected,[]);
},!pagesQA);
