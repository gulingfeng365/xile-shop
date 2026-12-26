// Read-only source composer for #667 legacy NPC registry. Never deploys.
// Exact official baseline SHA must be provided by the unified publisher;
// Cloudflare content/v2 can point at staged bytes, so a mismatch fails closed.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const runtimeModule='pop-formal-legacy-runtime.mjs';
export const runtimeSha='c7cddd06ab523da80429735d64ca85be6ac44afec9909976956fe95ca3f1d918';
export const schemaSha='d0f3f9624837b29e424c3fb04c884205560f1f7fffdc16d6d53aec2b233f9ce0';
export const dispatcherAnchor='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
export const dispatcherInsert='if(i.pathname==="/api/world/world63/pop-legacy-register"){try{const M=await import("./pop-formal-legacy-runtime.mjs");return await M.world63LegacyNpcRegistration(r,o,A2)}catch{return j0("正式人口关联暂不可用。",503)}}';
export const readerAnchor='return result?Response.json({formalPopulationRegistry:result},{headers:X1}):d4()';
export const readerInsert='if(result){let legacy=null;try{const M=await import("./pop-formal-legacy-runtime.mjs");legacy=await M.readLegacyNpcRegistryCounts(e.XILE_DB,{epochId:result.epochId,epochAt:result.epochAt,expectedVersion:result.worldVersion},M.legacyNpcRegistryAuthority)}catch{}result={...result,formal:{...result.formal,legacyRegistry:legacy?.sourceRecords===result.formal.npcs.records?legacy:null}}}';
const keyPrefix='-legacyregistry667v1';
const assets=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const un=b=>gunzipSync(Buffer.from(b,'base64')).toString('utf8');
const pack=s=>gzipSync(s,{mtime:0,level:9}).toString('base64');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
const suffix=(s,r)=>{const m=[...s.matchAll(r)];if(m.length!==1)throw Error('cache anchor changed');return once(s,m[0][0],m[0][0]+keyPrefix)};
const uiMarker="  add(doc,node,'small','经济槽位不等于实际到岗；正式身份与生成基础人口不能相加。本人任职：'";
const uiLegacyStart='  const legacy=r.formal.legacyRegistry;';
export function composeFormalLegacyPop(main,runtime,priorSha,referencePanel){
 if(!/^[a-f0-9]{64}$/.test(priorSha)||sha(main)!==priorSha)throw Error('official main SHA mismatch');
 if(sha(runtime)!==runtimeSha||!runtime.includes('world63LegacyNpcRegistration')||!runtime.includes('readLegacyNpcRegistryCounts'))throw Error('legacy runtime not exact');
 if(main.includes(runtimeModule)||main.includes('/api/world/world63/pop-legacy-register')||!main.includes('async function A2(')||!main.includes('XileFormalPop657'))throw Error('unexpected host lifecycle');
 const patch=[];
 function replace(old,next,label){if(main.split(old).length!==2)throw Error('ambiguous '+label);patch.push({offset:main.indexOf(old),length:old.length,old,next,label})}
 replace(dispatcherAnchor,dispatcherInsert+dispatcherAnchor,'exact owner dispatcher');
 replace(readerAnchor,readerInsert+readerAnchor,'formal aggregate coverage');
 const old=assets(main),changed=['/open-world.html','/city2d.js','/city2d-society.js','/city2d-occupation-panel.js','/city2d-formal-population-panel.js'],nextText={};
 if(changed.some(p=>!old.has(p)))throw Error('existing packed UI assets missing');
 const a=referencePanel.indexOf(uiLegacyStart),b=referencePanel.indexOf(uiMarker);
 if(a<0||b<=a||referencePanel.split(uiLegacyStart).length!==2||referencePanel.split(uiMarker).length!==2)throw Error('new UI source mismatch');
 const insert=referencePanel.slice(a,b);
 for(const path of changed){
  const before=un(old.get(path));let after;
  if(path==='/open-world.html')after=suffix(before,/(\/world63-assets\/city2d\.js\?v=[^"]+)(?=")/g);
  if(path==='/city2d.js')after=suffix(before,/(\.\/city2d-society\.js\?v=[^']+)(?=')/g);
  if(path==='/city2d-society.js')after=once(before,'world63-pop-ui-v3','world63-pop-ui-v4');
  if(path==='/city2d-occupation-panel.js')after=once(before,'world63-formal-pop-v1','world63-formal-pop-v2');
  if(path==='/city2d-formal-population-panel.js'){
   if(before.includes(uiLegacyStart))throw Error('legacy UI already present');
   after=once(before,uiMarker,insert+uiMarker);
   if(after!==referencePanel)throw Error('exact existing formal panel differs from tested source; inspect before release');
  }
  nextText[path]=after;
  replace(JSON.stringify(path)+':'+JSON.stringify(old.get(path)),JSON.stringify(path)+':'+JSON.stringify(pack(after)),path);
 }
 patch.sort((a,b)=>b.offset-a.offset);let out=main,previous=main.length;
 for(const d of patch){if(d.offset+d.length>previous||main.slice(d.offset,d.offset+d.length)!==d.old)throw Error('overlap');out=out.slice(0,d.offset)+d.next+out.slice(d.offset+d.length);previous=d.offset}
 const now=assets(out);if(now.size!==old.size)throw Error('asset inventory changed');
 for(const [k,v] of old)if(!changed.includes(k)&&now.get(k)!==v)throw Error('unrelated asset changed: '+k);
 for(const p of changed)if(un(now.get(p))!==nextText[p])throw Error('asset roundtrip');
 const reverse=patch.slice().reverse();let restored=out;
 // Ascending old offsets + cumulative earlier deltas; restore from low to high
 // directly using original offsets since earlier modifications have been undone.
 for(const d of reverse){if(restored.slice(d.offset,d.offset+d.next.length)!==d.next)throw Error('reverse delta mismatch');restored=restored.slice(0,d.offset)+d.old+restored.slice(d.offset+d.next.length)}
 if(restored!==main)throw Error('unrelated main modification');
 return {out,runtime,delta:{source:priorSha,target:sha(out),offsetEncoding:'UTF-16',delta:patch.map(({offset,length,next})=>({offset,length,next}))},
 proof:{priorMain:priorSha,main:sha(out),runtimeModule,runtimeSha,schemaSha,oldAssets:old.size,changedAssets:changed,unchangedAssets:old.size-changed.length,
  sourceBytes:Buffer.byteLength(main),targetBytes:Buffer.byteLength(out),
  assets:Object.fromEntries(changed.map(p=>[p,sha(nextText[p])])),patches:patch.map(d=>({label:d.label,offset:d.offset,length:d.length,oldSha:sha(d.old),newSha:sha(d.next)})),reversible:true}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,out,runtime,panel,expected,deltaPath]=process.argv.slice(2);
 const c=composeFormalLegacyPop(readFileSync(input,'utf8'),readFileSync(runtime,'utf8'),expected,readFileSync(panel,'utf8'));
 writeFileSync(out,c.out);if(deltaPath)writeFileSync(deltaPath,JSON.stringify(c.delta));console.log(JSON.stringify(c.proof,null,2));
}
