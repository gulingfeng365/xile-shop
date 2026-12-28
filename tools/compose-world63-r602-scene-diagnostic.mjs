// Offline, public browser assets only. Never load an application bundle,
// choose an active deployment, change a server route or enable a second feed.
const city='/city2d.js',page='/open-world.html',overlay='/city2d-formal-local-scene-overlay.js';
const render='/city2d-formal-local-scene-render.js',density='/city2d-committed-scene-density.js';
const changed=[overlay,city,page],needed=[...changed,render];
export const r602SceneSHA='7435b02296f4da74acd531fbbf51521c5a0814d0eb2b55e5c575012fe4bde1ee';
const oldOverlay='9e7a7a8343a3f5025b7c8714c355c73e2c24d4d877b834115996a67679221102';
const oldRender='d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f';
const newOverlay='15e697980cdad215cdbd275067d7d53517bfea077f4d3a37d158eadfce47b513';
const encoder=new TextEncoder();
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))),
 n=>n.toString(16).padStart(2,'0')).join('');
function check(condition,message){if(!condition)throw Error(message)}
function once(text,anchor,replacement){
 check(text.split(anchor).length===2,'missing or ambiguous map anchor');
 return text.replace(anchor,()=>replacement);
}
async function unpack(raw){
 check(typeof raw==='string'&&raw.length<=4_000_000&&/^[a-zA-Z0-9+/]+={0,2}$/.test(raw),'expected gzip asset');
 const bytes=Uint8Array.from(atob(raw),x=>x.charCodeAt(0));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 let text='',size=0;
 for await(const chunk of stream){
  size+=chunk.length;check(size<=8_000_000,'unexpected asset size');
  text+=decoder.decode(chunk,{stream:true});
 }
 return text+decoder.decode();
}
async function pack(text){
 const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw);
}

// The caller pins the already reviewed scene module and the two shared
// assets. Other overlays may have changed those assets since the R634 sample.
export async function composeR602SceneDiagnostics(files,{runtimeSHA,citySHA,pageSHA,client}={}){
 check(runtimeSHA===r602SceneSHA,'unsupported scene runtime');
 check(files&&typeof files==='object'&&!Array.isArray(files)&&!Object.hasOwn(files,density),'unexpected scene registry');
 const expected={[city]:citySHA,[page]:pageSHA,[overlay]:oldOverlay,[render]:oldRender};
 const base={};
 for(const name of needed){
  check(Object.hasOwn(files,name),'missing public asset '+name);
  const value=await unpack(files[name]);
  check(await sha(value)===expected[name],'unverified public asset '+name);
  base[name]=value;
 }
 const originalImport="'./city2d-formal-local-scene-render.js?v=formal-scene-v5'";
 check(typeof client==='string'&&base[overlay].includes(originalImport),'unexpected renderer');
 const nextOverlay=once(client,"'../../site/city2d-formal-local-scene-render.js?v=formal-scene-v5'",originalImport);
 check(await sha(nextOverlay)===newOverlay,'unverified diagnostic source');
 const module='./city2d-formal-local-scene-overlay.js?v=';
 const oldPath=module+'formal-scene-v7',newPath=module+'r602-diagnostic-'+newOverlay.slice(0,12);
 check(base[city].includes('canvas.dataset.formalSceneDiagnostic=')&&
  base[city].includes('readScope:data?.visualReturnScope')&&base[city].includes('formatFormalLocalSceneStatus(')&&
  !base[city].includes('formalCommittedLocalSceneCount'),'unexpected scene host');
 const nextCity=once(base[city],oldPath,newPath);
 const digest=await sha(nextCity);
 const loads=base[page].match(/src="\/world63-assets\/city2d\.js\?v=[\w.-]+"/g);
 check(base[page].includes('data-world63-owner-play')&&loads?.length===1,'unexpected map loader');
 const loader=loads[0],life=loader.match(/-life-([a-f0-9]{12})"$/);
 check(!loader.includes('-r602diag-')&&(!loader.includes('-life-')||life?.[1]===citySHA.slice(0,12)),'stale map loader');
 const nextLoader=life?loader.replace(/-life-[a-f0-9]{12}"$/,'-life-'+digest.slice(0,12)+'"'):
  loader.slice(0,-1)+'-r602diag-'+digest.slice(0,12)+'"';
 const nextPage=once(base[page],loader,nextLoader);
 check(once(nextPage,nextLoader,loader)===base[page]&&once(nextCity,newPath,oldPath)===base[city],'map change outside anchors');
 const values={[overlay]:nextOverlay,[city]:nextCity,[page]:nextPage};
 const before={},after={},original={},delta={};
 for(const k of changed){
  original[k]=files[k];delta[k]=await pack(values[k]);
  check(await unpack(delta[k])===values[k],'compressed readback mismatch');
  before[k]=expected[k];after[k]=await sha(values[k]);
 }
 const rollback=current=>{
  for(const k of changed)check(current[k]===delta[k],'newer asset detected '+k);
  return {...current,...original};
 };
 const candidate={...files,...delta},back=rollback(candidate);
 for(const k of Object.keys(files))check(back[k]===files[k],'rollback mismatch '+k);
 return {files:candidate,rollback,report:{runtimeSHA,rendererSHA:oldRender,before,after,changed:[...changed],
  unchanged:Object.keys(files).length-changed.length,serverChanges:0,extraRequests:0,rollbackVerified:true}};
}
