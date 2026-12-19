// Whole-R136 Worker preflight for the 59b notebook resource pair. No deployment
// or outbound fetch. The original Worker and its compressed assets are not
// checked into the repository, and the CLI emits only report metadata.
import assert from 'node:assert/strict';
import {createHash,randomUUID,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {SourceTextModule,createContext} from 'node:vm';
import {gzipSync,gunzipSync} from 'node:zlib';

export const baselineWorker='7075b0c5a277cb1acec32c8ca2f78761deb3cb14b80d4e54270858327ac03e77';
const sha=b=>createHash('sha256').update(b).digest('hex');

function packedSlot(worker,path){
 const escaped=path.split('').map(c=>'.*+?^$\u007b\u007d()|[]\\'.includes(c)?'\\'+c:c).join('');
 const hits=[...worker.matchAll(new RegExp('"'+escaped+'"\\s*:\\s*"([a-zA-Z0-9+/=]+)"','g'))];
 assert.equal(hits.length,1,'single compressed slot '+path);
 const h=hits[0],offset=h.index+h[0].lastIndexOf(h[1]);
 return {offset,length:h[1].length,encoded:h[1]}
}
const swap=(worker,slot,encoded)=>worker.slice(0,slot.offset)+encoded+worker.slice(slot.offset+slot.length);
const body=packed=>gunzipSync(Buffer.from(packed,'base64')).toString('utf8');

export function buildExactNotebookWorker(original,manifest){
 assert.equal(sha(original),baselineWorker,'Use the verified R136 index module, not an HTTP envelope or a rebuild.');
 assert.deepEqual(manifest.assets.map(a=>a.path),['/city2d.js','/city2d-society.js']);
 let candidate=original;const originals=new Map(),assets=[];
 for(const item of manifest.assets){
  const old=packedSlot(candidate,item.path),before=body(old.encoded);
  originals.set(item.path,old.encoded);
  assert.equal(sha(before),item.beforeSha256,item.path+' before');
  let after=before;
  for(const e of item.edits){
   assert.equal(after.split(e.before).length,2,item.path+' before anchor');
   after=after.replace(e.before,e.after)
  }
  assert.equal(sha(after),item.afterSha256,item.path+' after');
  let rollback=after;
  for(const e of [...item.edits].reverse()){
   assert.equal(rollback.split(e.after).length,2,item.path+' after anchor');
   rollback=rollback.replace(e.after,e.before)
  }
  assert.ok(rollback===before,item.path+' source rollback');
  new SourceTextModule(after,{identifier:'offline-asset:'+item.path});
  const gz=gzipSync(Buffer.from(after),{level:9});
  const next=gz.toString('base64');
  candidate=swap(candidate,old,next);
  assert.ok(body(packedSlot(candidate,item.path).encoded)===after,'compressed bytes rehydrate precisely');
  assets.push({path:item.path,before:sha(before),after:sha(after),anchors:item.edits.length,
   zippedBeforeBytes:Buffer.from(old.encoded,'base64').length,zippedAfterBytes:gz.length})
 }
 let restored=candidate;
 for(const [p,packed] of [...originals.entries()].reverse())restored=swap(restored,packedSlot(restored,p),packed);
 assert.ok(restored===original,'whole serialized Worker rollback, including original gzip and all other assets');
 return {candidate,report:{before:sha(original),after:sha(candidate),rollback:sha(restored),
  beforeBytes:Buffer.byteLength(original),afterBytes:Buffer.byteLength(candidate),zlib:process.versions.zlib,
  node:process.versions.node,assets}};
}

async function exportedWorker(source,variant){
 const context=createContext({
  URL,URLSearchParams,Request,Response,Headers,FormData,Blob,TextDecoder,TextEncoder,
  CompressionStream,DecompressionStream,ReadableStream,WritableStream,TransformStream,
  AbortController,AbortSignal,structuredClone,atob,btoa,crypto:webcrypto,performance,
  setTimeout,clearTimeout,queueMicrotask,console:{error(){},warn(){},log(){}},
  fetch:async()=>{throw Error('No outbound fetch in this isolated preflight.')}
 });
 const mod=new SourceTextModule(source,{context,identifier:'offline-r136-'+variant+'.mjs'});
 await mod.link(specifier=>{throw Error('Unexpected external import in original self-contained Worker: '+specifier)});
 await mod.evaluate({timeout:4000});
 const worker=mod.namespace.default;
 assert.equal(typeof worker?.fetch,'function','The bundled actual Worker entry must provide fetch.');
 return worker
}

function syntheticReadOnlyAuthority(schema){
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const user=randomUUID(),token=randomUUID();
 db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(user,user);
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(sha(token),user);
 const XILE_DB={prepare(sql){
  const query=db.prepare(sql);
  const readonly=(...args)=>({first:()=>query.get(...args),all:()=>({results:query.all(...args)}),
   run:()=>{throw Error('Worker wrote to a read-only fixture');}});
  return {...readonly(),bind:readonly}
 },batch:()=>{throw Error('Worker attempted a mutation batch');}};
 const worldMs=1700000000000;
 const env={XILE_DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs,motionMs:1200,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}};
 return {env,localCookie:'__Host-xile_session='+token,close:()=>db.close()}
}

async function coldMainAndModules(source,role,schema,manifest){
 const runtime=await exportedWorker(source,role),g=syntheticReadOnlyAuthority(schema);
 const origin='https://offline-notebook-worker.invalid';
 try{
  async function get(path,askPage=false,own=true){
   const args={Accept:askPage?'text/html':'text/javascript',
     ...(own?{Cookie:g.localCookie}:{}),'X-Xile-Map-Mode':'national-63'};
   const url=new URL(path,origin);
   assert.equal(url.origin,origin,'Only the passive isolated namespace can be read.');
   const background=[],ctx={waitUntil:p=>background.push(p),passThroughOnException(){throw Error('No external request fallback')}};
   const r=await runtime.fetch(new Request(url,{headers:args}),g.env,ctx);
   await Promise.all(background);
   assert.equal(r.headers.get('cache-control'),'private, no-store',role+' '+url.pathname);
   assert.equal(r.headers.get('vary'),'Cookie');
   return r
  }
  const denied=await get('/open-world',true,false);
  assert.ok([303,401].includes(denied.status),'The real page keeps its existing login gate.');
  const page=await get('/open-world',true);assert.equal(page.status,200,role+' cold HTML');
  const html=await page.text();
  const mapURL=html.match(/<script type="module" src="([^"]*\/city2d\.js[^"]*)"/)?.[1];
  assert.ok(mapURL&&new URL(mapURL,origin).pathname==='/world63-assets/city2d.js');
  const mapReply=await get(mapURL);assert.equal(mapReply.status,200);
  assert.match(mapReply.headers.get('content-type'),/text\/javascript/);
  const map=await mapReply.text();
  const child=map.match(/import\s*\{\s*connect\s*\}\s*from\s*['"]([^'"]*city2d-society\.js[^'"]*)['"]/)?.[1];
  const socURL=new URL(child,new URL(mapURL,origin));
  assert.equal(socURL.pathname,'/world63-assets/city2d-society.js');
  const socReply=await get(socURL);assert.equal(socReply.status,200);
  assert.match(socReply.headers.get('content-type'),/text\/javascript/);
  const soc=await socReply.text();
  const current=role==='candidate'?'afterSha256':'beforeSha256';
  assert.deepEqual([sha(map),sha(soc)],manifest.assets.map(x=>x[current]));
  return {denied:denied.status,page:page.status,html:sha(html),map:mapReply.status,society:socReply.status,
   mapURL,societyURL:socURL.pathname+socURL.search,moduleHashes:[sha(map),sha(soc)],cache:'private, no-store',vary:'Cookie'};
 }finally{g.close()}
}

export async function verifyExactNotebookWorker(original,manifest,schema){
 const build=buildExactNotebookWorker(original,manifest);
 const originalCold=await coldMainAndModules(original,'baseline',schema,manifest);
 const candidateCold=await coldMainAndModules(build.candidate,'candidate',schema,manifest);
 assert.equal(candidateCold.html,originalCold.html,'No HTML or cache-key rewrite in this pair.');
 assert.equal(candidateCold.mapURL,originalCold.mapURL);
 assert.equal(candidateCold.societyURL,originalCold.societyURL);
 return {worker:build.report,baselineCold:originalCold,candidateCold,checked:'actual exact Worker modules in fresh isolated VM contexts, no website or browser'};
}

if(import.meta.main){
 const path=process.argv[2];
 if(!path||process.argv.length!==3)throw Error('Pass one authorized local, checksum-matching Worker index module; emits report JSON only.');
 const manifest=JSON.parse(readFileSync(new URL('./r136-notebook-keeps-walk-preflight.json',import.meta.url),'utf8'));
 const original=readFileSync(path,'utf8'),schema=readFileSync(new URL('../../database/schema.sql',import.meta.url),'utf8');
 process.stdout.write(JSON.stringify(await verifyExactNotebookWorker(original,manifest,schema),null,2)+'\n');
}
