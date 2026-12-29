import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {patchOrderedNationalLifeSealReads} from './world63-national-life-ordered-seal-read-patch.mjs';
const fixture=new URL('./fixture/',import.meta.url),source=await fs.readFile(new URL('history/national-life.mjs',fixture),'utf8'),patched=await patchOrderedNationalLifeSealReads(source),orig=await import(new URL('history/national-life.mjs',fixture)),next=await import('data:text/javascript;base64,'+Buffer.from(patched.core).toString('base64'));
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',catalogue=JSON.parse(await fs.readFile(new URL('inputs/catalogue.json',fixture))),prefix='national-life-v1/national-initial-world.formal.v2/1802479753842/'+root+'/',key='national-life/'+root+'/1/',index=new Map(JSON.parse(await fs.readFile(new URL('day1-index.json',fixture)))),hash=b=>createHash('sha256').update(b).digest('hex');
async function run(model,operation,{group=0,bad=null,delay=0}={}){
 const out=new Map(),reads=[],writes=[];let inflight=0,peak=0,readBytes=0;
 const selected=k=>operation==='seal'?k.startsWith(key)&&/^YD-[A-Z0-9-]+$/.test(k.slice(key.length)):k.startsWith(key)&&/^group-\d+$/.test(k.slice(key.length));
 const archive={async get(k){reads.push(k);let p=out.get(k);if(p)return p;if(!selected(k))return null;const m=index.get(prefix+k);if(!m||bad===k)return null;peak=Math.max(peak,++inflight);try{if(delay)await new Promise(r=>setTimeout(r,delay));const b=await fs.readFile(new URL('day1/'+m.etag,fixture));assert.equal(hash(b),m.etag);readBytes+=b.length;return {etag:m.etag,size:b.length,customMetadata:m.customMetadata,arrayBuffer:async()=>Uint8Array.from(b).buffer}}finally{inflight--}},async put(k,v,o){assert.equal(o.onlyIf.etagDoesNotMatch,'*');assert(!out.has(k));const b=Buffer.from(v),digest=hash(b);assert.equal(digest,o.customMetadata.digest);const expected=index.get(prefix+k);assert.equal(digest,expected?.etag,k);writes.push(k);const f={etag:digest,size:b.length,customMetadata:o.customMetadata,arrayBuffer:async()=>Uint8Array.from(b).buffer};out.set(k,f);return f}};
 const instance=await model.createNationalLife({root,catalogue,archive,loadSource:async district=>Uint8Array.from(await fs.readFile(new URL('inputs/districts/'+district+'.json',fixture))),enabled:true,allowProgress:true},model.nationalLifeAuthority);assert(instance);
 let result=null,error=null;const t=performance.now();
 try{result=operation==='seal'?await instance.seal(1,group):await instance.close(1)}catch(e){error=e.message}
 const ms=Math.round(performance.now()-t);assert.equal(inflight,0,'drained outstanding reads');
 return {result,error,reads,writes,hashes:Object.fromEntries([...out].map(([k,v])=>[k,v.etag])),peak,readBytes,ms};
}
function prove(a,b){assert.deepEqual(b.hashes,a.hashes);assert.deepEqual(b.writes,a.writes);assert.deepEqual(b.result,a.result);assert.equal(b.error,a.error)}
for(const operation of ['seal','close']){
 const a=await run(orig,operation,{delay:20}),b=await run(next,operation,{delay:20});prove(a,b);assert.equal(b.reads.length,a.reads.length);assert.equal(b.readBytes,a.readBytes);assert.ok(b.peak>a.peak);assert.equal(b.error,null);console.log(JSON.stringify({operation,actualOriginalCore:true,exactOutput:true,before:{peak:a.peak,reads:a.reads.length,writes:a.writes.length,ms:a.ms,bytes:a.readBytes},after:{peak:b.peak,reads:b.reads.length,writes:b.writes.length,ms:b.ms,bytes:b.readBytes},outputHash:b.result.hash}));
}
const largest=catalogue.rows.reduce((b,r,n)=>catalogue.rows[b].population>=r.population?b:n,0),largeGroup=Math.floor(largest/8);
const largeA=await run(orig,'seal',{group:largeGroup}),largeB=await run(next,'seal',{group:largeGroup});prove(largeA,largeB);assert.equal(largeB.error,null);assert.equal(largeB.readBytes,largeA.readBytes);assert.equal(largeB.reads.length,largeA.reads.length);assert(largeB.peak<=2);console.log(JSON.stringify({largestDistrictGroup:largeGroup,largestPopulation:catalogue.rows[largest].population,exactOutput:true,reads:largeB.reads.length,writes:largeB.writes.length,bytes:largeB.readBytes,peak:largeB.peak,outputHash:largeB.result.hash,nativeProcessMaxRSSKiB:process.resourceUsage().maxRSS}));
for(const [operation,bad] of [['seal',key+catalogue.rows[2].district],['close',key+'group-2']]){
 const a=await run(orig,operation,{bad}),b=await run(next,operation,{bad});prove(a,b);assert(a.error);assert.equal(b.writes.includes(key+'complete'),false);console.log(JSON.stringify({operation,bad:true,error:a.error,sameWrites:a.writes.length,drained:true,orderedRejection:true}));
}
console.log(JSON.stringify({candidateCore:patched.afterSHA,baselineCore:patched.beforeSHA,fixtureOnly:true}));
