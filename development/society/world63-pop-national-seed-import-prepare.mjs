import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
import {prepareNationalD1Seed,bootstrapPermit,nationalPilot,epoch} from './world63-pop-national-d1.mjs';
import {importNationalSeed} from './world63-pop-national-seed-import.mjs';
const out=process.argv[2];if(!out)throw Error('explicit output directory required');mkdirSync(out,{recursive:true});
const seed=prepareNationalD1Seed(bootstrapPermit),sha=s=>createHash('sha256').update(s).digest('hex'),manifest=JSON.stringify(seed.manifest);
const schema=readFileSync(new URL('./world63-pop-national-d1.sql',import.meta.url),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
schema.push("CREATE TABLE nb_seed_receipt(idx INTEGER PRIMARY KEY CHECK(idx BETWEEN 0 AND 295),city INTEGER NOT NULL,district TEXT NOT NULL,state TEXT NOT NULL,summary TEXT NOT NULL,digest TEXT NOT NULL)");
const items=seed.shards.map((s,idx)=>({idx,city:s.city,district:s.districtId,state:JSON.stringify(s.state),summary:JSON.stringify({population:s.state.career.groups[0].population,counts:s.state.career.groups[0].counts,cohorts:s.state.career.cohorts.length})}));
const rows=items.map(({idx,city,district,state,summary})=>({idx,city,district,population:JSON.parse(summary).population,sha:sha(JSON.stringify([idx,city,district,state,summary]))}));
const payload={pilot:nationalPilot,epoch,manifest,manifestSHA:sha(manifest),schema,rows};writeFileSync(join(out,'manifest.json'),JSON.stringify(payload));
for(let i=0;i<items.length;i+=16)writeFileSync(join(out,'batch-'+String(i/16).padStart(2,'0')+'.gz.b64'),gzipSync(JSON.stringify(items.slice(i,i+16)),{level:9}).toString('base64'));
const remote=async (cfg,b64,payload,mode,run)=>{
 // Exact new database identity; caller passes independently checked exclusions.
 if(!cfg||!/^[-a-z0-9]{4,80}$/.test(cfg.name)||!/^xile-(?:pop-national|national-pop)-pilot(?:-[a-z0-9-]+)?$/.test(cfg.name)||!/^[-a-f0-9]{36}$/.test(cfg.uuid)||!Array.isArray(cfg.excludedIds)||cfg.excludedIds.length<1||cfg.excludedIds.includes(cfg.uuid))throw Error('explicit new independent D1 required');
 const path='/accounts/'+accountId+'/d1/database/'+cfg.uuid;
 const r=await cloudflare.request({method:'GET',path});
 if(!r.success||r.result.uuid!==cfg.uuid||r.result.name!==cfg.name)throw Error('database-identity-mismatch');
 if(b64){const stream=new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));payload.items=await new Response(stream).json()}
 return run({mode,payload,query:async batch=>{
  const r=await cloudflare.request({method:'POST',path:path+'/query',body:{batch:batch.map(q=>({sql:q.sql,params:(q.params??[]).map(String)}))}});
  if(!r.success||!Array.isArray(r.result)||r.result.length!==batch.length||r.result.some(x=>!x.success))throw Error('D1 query batch failed');
  return r.result;
 }});
};
writeFileSync(join(out,'cloudflare-template.js'),remote.toString());
writeFileSync(join(out,'import-function.js'),importNationalSeed.toString());
console.log(JSON.stringify({formal:false,synthetic:true,manifestSHA:payload.manifestSHA,cities:63,districts:296,population:25000000,chunks:Math.ceil(items.length/16),maxBatchCharacters:Math.max(...items.map((_,i)=>i%16===0?gzipSync(JSON.stringify(items.slice(i,i+16))).toString('base64').length:0)),dupes:new Set(rows.map(x=>x.district)).size}));
