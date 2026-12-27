// Offline, reviewed single-layer #1132 narrow increment; no network, deploy,
// database, role, permission or extra scene feed. The caller independently
// verifies current active main, runtime and shared asset SHA-256s.
const overlay='/city2d-formal-local-scene-overlay.js',render='/city2d-formal-local-scene-render.js';
const city='/city2d.js',page='/open-world.html',density='/city2d-committed-scene-density.js';
const changed=[overlay,city,page],needed=[...changed,render];
const runtime='8991bc275cdbcfaacc96211f7eacf35d0b4dee41b63fbdfe0cc83ab90f34896c';
const beforeOverlay='15e697980cdad215cdbd275067d7d53517bfea077f4d3a37d158eadfce47b513';
const beforeRenderer='d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f';
const afterOverlay='c91cfe28cf9f56d6ab4178d2c1c1a977eebad2aef1a95d0f9881abd379b2707a';
const mark='-g10scene1132-';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const check=(b,m)=>{if(!b)throw Error(m)};
async function unpack(s){
 check(typeof s==='string'&&s.length<=4_000_000&&/^H4sI[A-Za-z0-9+/]+={0,2}$/.test(s),'invalid gzip slot');
 const raw=Uint8Array.from(atob(s),n=>n.charCodeAt(0)),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
 let out='',size=0;
 for await(const chunk of stream){size+=chunk.length;check(size<=8_000_000,'asset exceeds size limit');out+=decoder.decode(chunk,{stream:true})}
 return out+decoder.decode();
}
async function pack(s){
 const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 let raw='';for(let i=0;i<b.length;i+=8192)raw+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(raw);
}
export async function composeScene1132SingleLayer(files,{runtimeSHA,citySHA,pageSHA,client}={}){
 check(runtimeSHA===runtime,'unreviewed scene runtime');
 check(files&&typeof files==='object'&&!Array.isArray(files)&&!Object.hasOwn(files,density),'unexpected density registry');
 check(typeof client==='string'&&await sha(client)===afterOverlay,'unreviewed narrow client');
 const expected={[overlay]:beforeOverlay,[render]:beforeRenderer,[city]:citySHA,[page]:pageSHA},old={};
 for(const p of needed){check(Object.hasOwn(files,p),'missing source '+p);old[p]=await unpack(files[p]);check(await sha(old[p])===expected[p],'unreviewed source '+p)}
 const priorRef="'./city2d-formal-local-scene-overlay.js?v=r602-diagnostic-15e697980cda'";
 check(old[city].split(priorRef).length===2&&old[city].includes('canvas.dataset.formalSceneDiagnostic=')&&!old[city].includes('city2d-committed-scene-density')&&!old[city].includes('formalCommittedLocalSceneCount'),'unexpected single-layer host');
 const ref=priorRef.slice(0,-1)+mark+afterOverlay.slice(0,12)+"'";
 const map=old[city].replace(priorRef,()=>ref),mapSHA=await sha(map);
 const loaders=old[page].match(/src="\/world63-assets\/city2d\.js\?v=[\w.-]+"/g);
 check(loaders?.length===1&&old[page].includes('data-world63-owner-play')&&!loaders[0].includes(mark),'unexpected owner loader');
 const nextLoader=loaders[0].slice(0,-1)+mark+mapSHA.slice(0,12)+'"';
 const shell=old[page].replace(loaders[0],()=>nextLoader);
 check(map.replace(ref,()=>priorRef)===old[city]&&shell.replace(nextLoader,()=>loaders[0])===old[page],'changed bytes outside the specified anchors');
 const next={[overlay]:client,[city]:map,[page]:shell},delta={},original={},before={},after={};
 for(const p of changed){original[p]=files[p];delta[p]=await pack(next[p]);check(await unpack(delta[p])===next[p],'gzip roundtrip failed '+p);before[p]=expected[p];after[p]=await sha(next[p])}
 const rollback=current=>{
  // Preserve additional keys, but a later build must be re-evaluated rather
  // than blindly replacing any one of these three versioned resources.
  for(const p of changed)check(current[p]===delta[p],'newer asset '+p);
  return {...current,...original};
 };
 const result={...files,...delta},back=rollback(result);
 for(const p of Object.keys(files))check(back[p]===files[p],'rollback mismatch '+p);
 return {files:result,rollback,report:{before,after,runtimeSHA,rendererSHA:beforeRenderer,changed:[...changed],
  unchanged:Object.keys(files).length-changed.length,serverChanges:0,extraRequests:0,rollbackVerified:true}};
}
