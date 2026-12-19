// Reuses the same isolated Worker runner and compressed slot approach as the
// R136 notebook preflight. Never writes a Worker or a real game record.
import assert from 'node:assert/strict';
import {createHash,randomUUID,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {SourceTextModule,createContext} from 'node:vm';
import {gzipSync,gunzipSync} from 'node:zlib';

const baseline='7075b0c5a277cb1acec32c8ca2f78761deb3cb14b80d4e54270858327ac03e77';
const sha=s=>createHash('sha256').update(s).digest('hex');

function slot(worker,path){
 const escaped=path.split('').map(c=>'.*+?^${}()|[]\\'.includes(c)?'\\'+c:c).join('');
 const hits=[...worker.matchAll(new RegExp('"'+escaped+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];
 assert.equal(hits.length,1,'one embedded asset slot: '+path);
 const m=hits[0],offset=m.index+m[0].lastIndexOf(m[1]);
 return {offset,length:m[1].length,gzip:m[1]}
}
const swap=(worker,where,gzip)=>worker.slice(0,where.offset)+gzip+worker.slice(where.offset+where.length);
const assetBody=where=>gunzipSync(Buffer.from(where.gzip,'base64')).toString('utf8');

export function buildExactShowcaseWorker(original,manifest){
 assert.equal(sha(original),baseline,'use the authorized exact R136 module');
 assert.deepEqual(manifest.assets.map(a=>a.path),['/city2d.js']);
 const [map]=manifest.assets,[hunk]=map.hunks;
 assert.equal(map.hunks.length,1);
 const oldSlot=slot(original,map.path),before=assetBody(oldSlot);
 assert.equal(sha(before),map.beforeSha256);
 assert.equal(Buffer.byteLength(before),map.beforeBytes);
 assert.equal(before.split(hunk.before).length,2);
 const after=before.replace(hunk.before,hunk.after);
 assert.equal(sha(after),map.afterSha256);
 assert.equal(Buffer.byteLength(after),map.afterBytes);
 assert.equal(after.split(hunk.after).length,2);
 assert.equal(after.replace(hunk.after,hunk.before),before);
 assert.equal(sha(before),map.rollbackSha256);
 new SourceTextModule(after,{identifier:'offline-exact-showcase-map'});
 const gzip=gzipSync(Buffer.from(after),{level:9}).toString('base64');
 const candidate=swap(original,oldSlot,gzip),newSlot=slot(candidate,map.path);
 assert.equal(assetBody(newSlot),after);
 const restored=swap(candidate,newSlot,oldSlot.gzip);
 assert.equal(restored,original);
 const untouched=['/open-world.html','/city2d-enterprise.js','/city2d-towers.js','/city2d-art.js'].map(path=>{
  const a=slot(original,path),b=slot(candidate,path);
  assert.equal(b.gzip,a.gzip,path+' compressed bytes must not change');
  return {path,sha256:sha(assetBody(a))}
 });
 assert.equal(untouched.find(a=>a.path===manifest.unchangedSource.path).sha256,manifest.unchangedSource.officialSha256);
 return {candidate,report:{worker:{before:sha(original),after:sha(candidate),rollback:sha(restored),
  beforeBytes:Buffer.byteLength(original),afterBytes:Buffer.byteLength(candidate),
  gzipBeforeBytes:Buffer.from(oldSlot.gzip,'base64').length,gzipAfterBytes:Buffer.from(gzip,'base64').length,
  node:process.versions.node,zlib:process.versions.zlib},untouched}}
}

async function actualWorker(source,name){
 const context=createContext({
  URL,URLSearchParams,Request,Response,Headers,FormData,Blob,TextDecoder,TextEncoder,
  CompressionStream,DecompressionStream,ReadableStream,WritableStream,TransformStream,
  AbortController,AbortSignal,structuredClone,atob,btoa,crypto:webcrypto,performance,
  setTimeout,clearTimeout,queueMicrotask,console:{error(){},warn(){},log(){}},
  fetch:async()=>{throw Error('No outbound fetch in this isolated package preflight.')}
 });
 const module=new SourceTextModule(source,{context,identifier:'offline-exact-showcase-'+name});
 await module.link(name=>{throw Error('Unexpected external import: '+name)});
 await module.evaluate({timeout:4000});
 assert.equal(typeof module.namespace.default?.fetch,'function');
 return module.namespace.default
}

function ordinaryHarness(schema){
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const user=randomUUID(),token=randomUUID();
 db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(user,user);
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(sha(token),user);
 const XILE_DB={prepare(sql){
  const query=db.prepare(sql);
  const read=(...v)=>({first:()=>query.get(...v),all:()=>({results:query.all(...v)}),
   run:()=>{throw Error('Unexpected write in the read-only fixture.')}});
  return {...read(),bind:read};
 },batch:()=>{throw Error('Unexpected D1 batch.')}};
 const sample={worldMs:1700000000000,motionMs:1200,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'};
 return {env:{XILE_DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async()=>Response.json(sample)}},fixtureCookie:'__Host-xile_session='+token,close:()=>db.close()}
}

async function loadTwice(source,name,schema,manifest){
 const runtime=await actualWorker(source,name),h=ordinaryHarness(schema),origin='https://offline-showcase-worker.invalid';
 try{
  async function read(path,{auth=true,html=false,again=false}={}){
   const url=new URL(path,origin);
   assert.equal(url.origin,origin);
   const headers={Accept:html?'text/html':'text/javascript','X-Xile-Map-Mode':'national-63',
    ...(auth?{Cookie:h.fixtureCookie}:{}),...(again?{'Cache-Control':'no-cache'}:{})};
   const background=[],ctx={waitUntil:p=>background.push(p),passThroughOnException(){throw Error('No external fallback.')}};
   const res=await runtime.fetch(new Request(url,{headers}),h.env,ctx);
   await Promise.all(background);
   assert.equal(res.headers.get('cache-control'),'private, no-store',name+' '+url.pathname);
   assert.equal(res.headers.get('vary'),'Cookie');
   return res
  }
  const denied=await read('/open-world',{auth:false,html:true});
  assert.ok([303,401].includes(denied.status));
  async function capture(again){
   const page=await read('/open-world',{html:true,again});assert.equal(page.status,200);
   const html=await page.text();
   const mapURL=html.match(/<script type="module" src="([^"]*\/city2d\.js[^"]*)"/)?.[1];
   assert.ok(mapURL);
   assert.equal(new URL(mapURL,origin).pathname,'/world63-assets/city2d.js');
   const js=await read(mapURL,{again});assert.equal(js.status,200);
   assert.match(js.headers.get('content-type'),/text\/javascript/);
   const map=await js.text();
   const module=/import\s*\{[^}]*\bshowcaseLight\b[^}]*\}\s*from\s*['"]([^'"]*city2d-enterprise\.js[^'"]*)['"]/u.exec(map);
   assert.ok(module);
   const viewURL=new URL(module[1],new URL(mapURL,origin));
   assert.equal(viewURL.pathname,'/world63-assets/city2d-enterprise.js');
   const display=await read(viewURL,{again});assert.equal(display.status,200);
   assert.match(display.headers.get('content-type'),/text\/javascript/);
   const view=await display.text();
   assert.equal(sha(view),manifest.unchangedSource.officialSha256);
   assert.equal(sha(map),manifest.assets[0][name==='candidate'?'afterSha256':'beforeSha256']);
   return {status:[page.status,js.status,display.status],html:sha(html),map:sha(map),view:sha(view),
    mapURL,viewURL:viewURL.pathname+viewURL.search,cache:'private, no-store',vary:'Cookie'}
  }
  const first=await capture(false),second=await capture(true);
  assert.deepEqual(second,first,name+' must return the same intended module on an immediate new request');
  return {denied:denied.status,first,second,reloadRequestCacheControl:'no-cache'}
 }finally{h.close()}
}

export async function verifyExactShowcaseWorker(original,manifest,schema){
 const build=buildExactShowcaseWorker(original,manifest);
 const baselineLoads=await loadTwice(original,'baseline',schema,manifest);
 const candidateLoads=await loadTwice(build.candidate,'candidate',schema,manifest);
 for(const key of ['html','view','mapURL','viewURL','cache','vary'])
  assert.equal(candidateLoads.first[key],baselineLoads.first[key],key+' must stay unchanged');
 assert.notEqual(candidateLoads.first.map,baselineLoads.first.map);
 return {...build.report,baselineLoads,candidateLoads,checked:'actual Worker fetch entry, read-only in-memory session, two page and module requests each; no browser or production'};
}

if(import.meta.main){
 const path=process.argv[2];
 if(!path||process.argv.length!==3)throw Error('Pass one authorized local R136 Worker module; prints metadata and never writes.');
 const manifest=JSON.parse(readFileSync(new URL('./r136-showcase-current-lamp-preflight.json',import.meta.url),'utf8'));
 const schema=readFileSync(new URL('../../database/schema.sql',import.meta.url),'utf8');
 process.stdout.write(JSON.stringify(await verifyExactShowcaseWorker(readFileSync(path,'utf8'),manifest,schema),null,2)+'\n');
}
