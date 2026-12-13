const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
const {readFileSync,writeFileSync}=require('node:fs');
const assert=require('node:assert/strict'),{resolve}=require('node:path'),{createHash}=require('node:crypto');
const out=process.env.OUT||'results',read=k=>JSON.parse(readFileSync(out+'/'+k+'.json'));
const spec=read('input-spec'),frozen=read('frozen'),map=read('source-ranges'),receipts=read('receipts'),report=read('verified');
const {ranges,...meta}=frozen;
const sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(sha(readFileSync(out+'/source-ranges.json')),report.rangesDigest);assert.equal(sha(readFileSync(out+'/receipts.json')),report.receiptsDigest);
const mods=[['isolate-block.mjs','isolate-block.mjs'],['pop.mjs','../../v40/pop-bench/civ38/pop/index.mjs'],['vote.mjs','../../v40/pop-bench/civ38/vote/model.mjs']].map(([file,source])=>({type:'ESModule',path:resolve(file),contents:readFileSync(source,'utf8')}));
assert.equal(sha(mods[1].contents),spec.profile.source);assert.equal(sha(mods[2].contents),spec.policy.source);
(async()=>{
const {sealBlock}=await import('../civic-frozen/manifest.mjs');
const data=[];
for(const ordinal of [499,0,249,499]){
 const fixture=JSON.stringify({meta,...spec,part:map[ordinal]});
 const at=performance.now();
 const cfg=convertV4MiniflareOptions({cf:false,host:'127.0.0.1',port:0,workers:[{name:'isolated-npc-rerun',
   bindings:{FIXTURE:fixture},compatibilityDate:'2026-12-12',compatibilityFlags:['nodejs_compat'],modulesRoot:__dirname,modules:mods,
   outboundService:()=>new Response('offline',{status:503})}]});
 const mf=new Miniflare(cfg);
 try{
   const url='https://capacity.invalid/replay';
   const r=await mf.dispatchFetch(url,{method:'POST'});
   const raw=await r.text(),t=performance.now();assert.equal(r.status,200,raw.slice(0,500));
   const receipt=sealBlock(frozen,JSON.parse(raw));
   assert.deepEqual(receipt,receipts[ordinal]);
   const item={ordinal,srcIdentities:map[ordinal].sourceLastIndexExclusive-map[ordinal].sourceFirstIndex,political:50000,
     msIncludingBoot:+(t-at).toFixed(3),receiptHash:receipt.digest,fixtureBytes:Buffer.byteLength(fixture),
     matchesNodeAndC:true};
   assert.equal((await mf.dispatchFetch(url,{method:'GET'})).status,404);
   data.push(item);console.log(item);
 }finally{await mf.dispose()}
}
assert.equal(data[0].receiptHash,data.at(-1).receiptHash);
writeFileSync(out+'/workerd.json',JSON.stringify({mode:'isolated independent Miniflare/workerd boots. No D1, no network or production.',fixtureInput:'frozen header + authority rules and seed + one ordinal mapping only. No ballots/expected outputs.',
 workerSourceSHA:sha(mods[0].contents),manifest:frozen.digest,wallTimesIncludeLaunch:true,workerCPU:null,workerRSS:null,runs:data},null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1});
