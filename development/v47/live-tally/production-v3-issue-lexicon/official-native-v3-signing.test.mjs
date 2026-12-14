import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
const productionFile=new URL('./official-native-v3-signing.mjs',import.meta.url);
const candidate=readFileSync(productionFile,'utf8');
const baseFile=new URL('./reference-live-before.mjs',import.meta.url);
const base=readFileSync(baseFile,'utf8');
const exported=['issueHints','issueModelArgs','policyFor','signNativeV3Issue','v3PrivateIssuePolicyDigest'];
const load=x=>new Function('crypto','MAP_VERSION_V3','SCOPE_V3','directoryRootV3',x.replace(/^import[^\n]+\n/m,'').replace(/^export /gm,'')+'\nreturn {'+exported.join(',')+'};')(webcrypto,'fixture-map/3','fixture-station-scope',async()=> 'f'.repeat(64));
const old=load(base),next=load(candidate);
const hash=x=>x.repeat(64);
const id='c38-ref-12345678-1234-4123-8123-123456789abc', title='不得取消车票，限制动态身份核验中的人脸识别', labels=['赞成','反对'];
function fixture(){
 const date=Date.now(),p={election_id:id,approved_at:date-30000,utc_at_anchor:date-60000,world_at_anchor:0,opens_at_game_ms:4500000,closes_at_game_ms:9000000,plan_digest:hash('1'),npc_manifest:hash('2'),private_seed:hash('3'),request_digest:hash('4'),commitment:hash('5'),npc_registered:27,player_registered:2};
 const v={id,authorityPin:hash('a'),npcManifest:p.npc_manifest,commitment:p.commitment,registry:hash('6'),snapshotRoot:hash('7'),playerRollRoot:hash('8'),frozenWorldMs:1000,clockRevision:2,proposalText:title};
 const pins=['directory','roll-witness'].map((role,i)=>({role,keyId:'role-'+i,custodianId:'custodian-'+i,publicKey:hash(i?'b':'c'),notBeforeUtcMs:0,notAfterUtcMs:date+9999999,revokedAtUtcMs:null}));
 const approved={proposal:v,authorityManifest:{text:'',effects:[]},options:labels,optionIds:['yes','no'],privateSeed:p.private_seed,requestDigest:p.request_digest,expiresAtUtcMs:date+999999,rosters:{politicalNpc:{parts:Array(500).fill(null)}}};
 const approvedRelease={confirmed:true,id,npcAuthorityDigest:v.authorityPin,ownerUid:'fixture-owner',environment:'production',preview:false,planDigest:p.plan_digest,releaseDigest:hash('d')};
 let state={issue:null,receipt:null,batches:0,calls:0,prompt:null};
 const db={
   prepare(sql){return {bind(...args){return {sql,args,async first(){
     if(sql.includes('SELECT a.*'))return p;
     if(sql.includes('SELECT p.*'))return state.issue;
     if(sql.includes('SELECT e.signature'))return state.receipt;
     if(sql.includes('count(*)'))return {n:0};
     throw Error(sql);
   }}}};},
   async batch(tx){state.batches++;const [,plan,npc,auth,digest,choices,seed,policy]=tx[0].args;
    state.issue={plan_digest:plan,npc_manifest:npc,authority_pin:auth,issue_digest:digest,option_ids_json:choices,private_seed:seed,policy_json:policy};
    state.receipt={issue_digest:digest,signature:tx[1].args.at(-1)};return [{success:true},{success:true}];
   }
 };
 return {request:{verifiedOwnerRelease:approvedRelease,id,vetted:approved,issued:true,env:{XILE_ELECTION_DB:db,XILE_C38_STATION_PINS:JSON.stringify(pins),XILE_C38_V3_STATION_ROLE_SCOPE:JSON.stringify(pins),XILE_V3_ISSUE_SEMANTICS:'structured-issue-axes-v1',XILE_V3_ISSUE_AI:{async run(_m,args){state.calls++;state.prompt=JSON.parse(args.messages[1].content);return {options:[{index:0,effects:[{axis:'privacy',change:1}]},{index:1,effects:[]}]};}}}},state};
}
async function attachKey(x){
 const kp=await webcrypto.subtle.generateKey('Ed25519',true,['sign','verify']);x.request.ownerKey=kp.privateKey;
 x.request.pins={owner:{role:'referendum-owner',officialId:'fixture-owner',keyId:'fixture-key',publicKey:Buffer.from(await webcrypto.subtle.exportKey('raw',kp.publicKey)).toString('hex')}};
}
test('only production lexicon line changed; same fallback and validated signed wire',()=>{
 assert.equal(base.split('\n').filter(l=>!l.startsWith('const ISSUE_LEXICON=')).join('\n'),candidate.split('\n').filter(l=>!l.startsWith('const ISSUE_LEXICON=')).join('\n'));
 assert.deepEqual(next.policyFor(title,labels,{text:'',effects:[]}),old.policyFor(title,labels,{text:'',effects:[]}));
 const hints=JSON.parse(next.issueModelArgs(title,labels).messages[1].content);
 assert.equal(hints.title,title);
 assert.deepEqual(hints.options.map(x=>x.label),labels);
 assert.ok(hints.titleHints.some(x=>x[1]==='privacy'));
 assert.ok(hints.titleHints.some(x=>x[1]==='transport'));
 assert.match(next.issueModelArgs(title,labels).messages[0].content,/only as topics/);
});
test('replays a predecessor-signed policy byte-for-byte with no new AI or writes',async()=>{
 const x=fixture();await attachKey(x);
 await old.signNativeV3Issue(x.request);
 const before=JSON.stringify(x.state.issue),sig=x.state.receipt.signature;
 assert.equal(x.state.batches,1);
 await next.signNativeV3Issue(x.request);
 assert.equal(x.state.calls,1);assert.equal(x.state.batches,1);
 assert.equal(JSON.stringify(x.state.issue),before);assert.equal(x.state.receipt.signature,sig);
});
test('prospective round sends only title, options and hints, then signs validated semantics once',async()=>{
 const x=fixture();await attachKey(x);
 await next.signNativeV3Issue(x.request);await next.signNativeV3Issue(x.request);
 const raw=x.state.issue, policy=JSON.parse(raw.policy_json);
 assert.deepEqual(Object.keys(x.state.prompt).sort(),['dimensions','options','title','titleHints']);
 assert.equal(raw.private_seed,x.request.vetted.privateSeed);
 assert.equal(policy.semantic,'xile-issue-semantics/2');
 assert.deepEqual(policy.alternatives,[[{axis:'privacy',change:1}],[]]);
 assert.equal(x.state.calls,1);assert.equal(x.state.batches,1);
 const args={id,planDigest:raw.plan_digest,npcManifest:raw.npc_manifest,authorityPin:raw.authority_pin,optionIds:labels.map((_x,i)=>i===0?'yes':'no'),privateSeed:raw.private_seed,policyJson:raw.policy_json};
 assert.equal(await next.v3PrivateIssuePolicyDigest(args),raw.issue_digest);
 assert.notEqual(await next.v3PrivateIssuePolicyDigest({...args,privateSeed:hash('e')}),raw.issue_digest);
});
