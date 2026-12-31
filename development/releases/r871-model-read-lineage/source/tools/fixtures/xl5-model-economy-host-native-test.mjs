import {composeHost} from './xl5-model-economy-host-append.mjs';
import assert from 'node:assert/strict';import {readFileSync,readdirSync,statSync} from 'node:fs';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {join} from 'node:path';
const dir=process.env.NATIONAL_LIFE_BUILD??'/tmp/xile-national-life-build-v3',old=readFileSync(dir+'/national-life-official-owner.mjs','utf8'),sha=x=>createHash('sha256').update(x).digest('hex');assert.equal(sha(old),'b7d04a3e4e3178b557d2ccd942c19de62dbd278cf983c3e11ede0024e60df21b');
const candidate=await composeHost(old);

const transformed=candidate.replace(/import\{WorkerEntrypoint as V1\}from"cloudflare:workers";/,'class V1{constructor(env){this.env=env}}').replace(/import\{runNationalLifeBatch as W1,nationalLifeBatchAuthority as B1,readNationalFamily as j1,nationalFamilyAuthority as G1\}from"\.\/national-life\.mjs";/,'const W1=()=>{throw Error("no model writer")}, B1=Symbol(),j1=()=>{throw Error("no household reader")},G1=Symbol();').replace(/import\{nationalFamilyAuthority as z1\}from"\.\/national-life\.mjs";/,'const z1=G1;').replace(/export\{r1 as NationalLifeHouseholds,d4 as default,f2 as stepOfficialLife\};/,'').replace('export class NationalLifeEconomy','class NationalLifeEconomy');
const api=new Function(transformed+'\nreturn {rpc:xl5OfficialModelFrame,publicFetch:U1,NationalLifeEconomy};')();
for(const [dir,day] of [['/tmp/xile-life-measure',1],['/tmp/xile-life-measure-day2',2]]){
 const f=readdirSync(dir).map(f=>join(dir,f)).filter(f=>statSync(f).size>0&&statSync(f).size<=2048).map(f=>{try{const bytes=readFileSync(f);return{bytes,p:JSON.parse(bytes)}}catch{return null}}).find(x=>x?.p.day===day+1&&x.p.offset===0&&x.p.reportHash);
 assert.ok(f);const p=f.p,epochAt=p.epochAt,epochId=p.epochId,root=p.root,now=p.processedWorldMs,worldVersion=2;
 const rawReport=readFileSync(join(dir,p.reportHash)),rawClosed=readFileSync(join(dir,p.closedHash));assert.equal(sha(rawReport),p.reportHash);assert.equal(sha(rawClosed),p.closedHash);
 const n=new DatabaseSync(':memory:');n.exec("CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,version INTEGER,world_ms INTEGER)");
 n.prepare('INSERT INTO society_world VALUES(1,?,?)').run(worldVersion,JSON.stringify({format:2,now,tick:Math.floor(now/14400000)}));n.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,2,?)").run(epochId,epochAt);
 const db={prepare(sql){let args=[];return{bind(...a){args=a;return this},first:async()=>n.prepare(sql).get(...args)}}};
 const prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/',bytes=new Map([[prefix+'progress',f.bytes],[prefix+'reports/'+day,rawReport],[prefix+'national-life/'+root+'/'+day+'/complete',rawClosed]]);
 let gets=0;const archive={async get(key){gets++;const b=bytes.get(key);if(!b)return null;return {size:b.byteLength,arrayBuffer:()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),customMetadata:{digest:sha(b)}}}};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt),WORLD63_NATIONAL_LIFE_ARCHIVE:archive,WORLD63_NATIONAL_LIFE_INPUTS:{get:async()=>{throw Error('no input read')}},XILE_DB:db,WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:now,motionMs:now,revision:p.clockRevision,paused:false,rate:1.5,protocol:'world63-dual-phase-v1'})}};
 const query={epochId,epochAt,worldVersion,worldMs:now,root};
 const result=await new api.NationalLifeEconomy(env).readEconomy(query);assert.ok(result?.model);assert.equal(gets,3);assert.equal(result.model.rows.length,296);assert.equal(result.model.totals.population,25000000);assert.equal(result.model.totals.earned,day===1?234588816:207018390);assert.equal(result.model.totals.spent,day===1?320352939:261717959);assert.equal(result.model.seal,p.closedHash);
 assert.equal(await api.rpc(env,{...query,worldVersion:1}),null);assert.equal(await api.rpc(env,{...query,epochAt:epochAt+1}),null);assert.equal(gets,3);
 const wrong={...env,WORLD63_NATIONAL_LIFE_VIEW:'disabled'};assert.equal(await api.rpc(wrong,query),null);assert.equal(gets,3);
 const publicResponse=await api.publicFetch(new Request('https://owner.invalid/api/world63/national-life-summary'),env);assert.equal(publicResponse.status,200);const pub=await publicResponse.json();assert.equal(pub.population,25000000);assert.equal(pub.rows,undefined);assert.equal(pub.nationalClose,undefined);
 const denied=await api.publicFetch(new Request('https://owner.invalid/api/world63/national-life-economy'),env);assert.equal(denied.status,404);
 const corrupt=Uint8Array.from(rawClosed);corrupt[corrupt.length-3]^=1;bytes.set(prefix+'national-life/'+root+'/'+day+'/complete',corrupt);assert.equal(await api.rpc(env,query),null);
 assert.equal(n.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 console.log('PASS actual native packed owner day',day,p.closedHash,'296 districts, exact 3 reads, epoch/head/view denied, corrupt closure withheld, public route unchanged, no writes');
}
