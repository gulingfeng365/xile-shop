// Read-only Cloudflare check: exact immutable R137 only, never uploads or deploys.
async()=>{
const version="27efe3b1-0af4-4424-87c1-084dc7b28824", E6="/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98", expectedWorker="cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3", cfg=[{"path":"/city2d.js","before":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4","hunks":[{"before":"'./city2d-perspective.js?v=w63owner2-bridge-walk'","after":"'./city2d-perspective.js?v=w63owner2-bridge-walk-r137-eye-flute-9c2d041'","line":632,"mode":"cache"},{"line":2476,"before":"   perspective.frame({x,y,room:place,world,people,props,item:armory.held(),aiming:armory.aiming(),shot:combat.shots.get(alias),hit:ownHit,night,nightMix,t});","after":"   const primaryItem=armory.held();\n   const passiveFlute=world63OwnerPlay&&carried?.tool==='flute'&&!carried.packed&&Number.isSafeInteger(carried.ticket)&&carried.ticket>0&&\n    !document.hidden&&!primaryItem&&!car&&!cab&&!cycleRide&&!bridgeRide&&!passage&&!silverRide&&!coastRide&&!trainRide&&\n    !inDetention()&&!manualLakeFooting()&&!sports.active()&&society?.pedestrianIntentIdentity?.()&&gear?.pose()?.item==='flute';\n   perspective.frame({x,y,room:place,world,people,props,item:primaryItem,aiming:armory.aiming(),shot:combat.shots.get(alias),hit:ownHit,night,nightMix,t,\n    ordinaryHeld:passiveFlute?drawEyeHeldFlute:null});"},{"line":2497,"before":"function heightLabel(profile,top,color){","after":"// Passive borrowed instrument art only. No use, playback or equipment state.\nfunction drawEyeHeldFlute(c,w,h,t){\n const scale=Math.min(w,h)/128;\n c.save();c.translate(w*.71,h*.91);c.scale(scale,scale);\n renderItem(c,{y:0,item:'flute',playing:false},0,t);\n c.restore()\n}\nfunction heightLabel(profile,top,color){"}]},{"path":"/city2d-perspective.js","before":"b07b585966178d0ffc1128df28474f1be1f324d01540f2f4c6c3ed1d4c8f0d95","hunks":[{"line":63,"before":" function frameView({x,y,room,world,people,props,item,aiming,shot,hit,night,nightMix=Number(night),t}){","after":" function frameView({x,y,room,world,people,props,item,aiming,shot,hit,night,nightMix=Number(night),t,ordinaryHeld=null}){"},{"line":255,"before":"  for(const q of queue)q.draw();\n  if(hit&&hit.age<330){","after":"  for(const q of queue)q.draw();\n  if(typeof ordinaryHeld==='function')ordinaryHeld(ctx,w,h,t);\n  if(hit&&hit.age<330){"}]},{"path":"/open-world.html","before":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1","hunks":[{"before":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98\"","after":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98-r137-eye-flute-9c2d041\"","line":5,"mode":"cache"}]}];
const a='/accounts/'+accountId+'/workers';
const [data,traffic]=await Promise.all([
 cloudflare.request({method:'GET',path:a+'/workers/xile-world63-official/versions/'+version,query:{include:'modules'}}),
 cloudflare.request({method:'GET',path:a+'/scripts/xile-world63-official/deployments'})
]);
const r=data.result,mod=r?.modules?.[0];if(r?.id!==version||r.modules?.length!==1||mod.name!=='worker.mjs')throw Error('not exact immutable R137 version');
const en=new TextEncoder(),de=new TextDecoder(),decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const raw=decode(mod.content_base64),base=de.decode(raw),prior=await sha(raw);
if(prior!==expectedWorker||await sha(en.encode(base))!==prior)throw Error('R137 archive hash mismatch');
const assets=s=>Array.from(s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g),x=>[x[1],x[2]]);
const m=(src,p)=>{const q=assets(src).filter(([name])=>name===p);if(q.length!==1)throw Error('asset not unique: '+p);return q[0][1]};
const decomp=async payload=>new Uint8Array(await new Response(new Blob([decode(payload)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const make=async t=>new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const edit=(s,x,y)=>{if(s.split(x).length!==2)throw Error('anchor not unique: '+x.slice(0,110));return s.replace(x,y)};
const cut=(s,x,y)=>{const i=s.indexOf(x),j=s.indexOf(y,i+x.length);if(i<0||j<0)throw Error('missing snippet '+x);return s.slice(i,j);};
let patched=base;const info=[],inv=[],snips={};
for(const item of cfg){
 const old=m(base,item.path),unpacked=await decomp(old),oldHash=await sha(unpacked);
 if(oldHash!==item.before)throw Error('unexpected before asset '+item.path);
 const src=de.decode(unpacked);
 let s=src;for(const q of item.hunks)s=edit(s,q.before,q.after);
 let undo=s;for(const q of [...item.hunks].reverse())undo=edit(undo,q.after,q.before);
 if(undo!==src)throw Error('text inverse failed '+item.path);
 if(item.path==='/open-world.html'){
  const oldStyles=src.match(/href="(\/world63-assets\/city2d\.css[^"]+)"/)?.[1],newStyles=s.match(/href="(\/world63-assets\/city2d\.css[^"]+)"/)?.[1];
  if(oldStyles!==newStyles||!s.includes(E6+"-r137-eye-flute-9c2d041"+'"'))throw Error('HTML styles or E6 tag not preserved');
 }
 if(item.path==='/city2d.js'){
  snips.mapBlock=cut(s,'  if(perspective){\n   const policePeople','  armory.finishFrame(canvas);');
  snips.fn=cut(s,'function drawEyeHeldFlute(','function heightLabel(');
 }
 if(item.path==='/city2d-perspective.js'){
  snips.signature=cut(s,' function frameView({','  if(t-frame<24&&w)return;');
  snips.paint=cut(s,'  for(const q of queue)q.draw();','  if(hit&&hit.age<330){');
 }
 const compressed=await make(s);let bin='';for(const byte of compressed)bin+=String.fromCharCode(byte);
 const encoded=btoa(bin),decoded=await decomp(encoded); if(de.decode(decoded)!==s)throw Error('gzip round trip');
 patched=edit(patched,old,encoded);inv.push({old,encoded});
 info.push({path:item.path,before:oldHash,after:await sha(decoded),unique:item.hunks.length,anchors:item.hunks.map(h=>src.slice(0,src.indexOf(h.before)).split('\n').length)});
}
const before=assets(base),after=assets(patched),changed=before.flatMap(([p,blob],i)=>blob!==after[i]?.[1]?[p]:[]);
if(before.length!==after.length||before.some(([p],i)=>after[i][0]!==p)||changed.length!==3||cfg.some(q=>!changed.includes(q.path)))throw Error('unrelated embedded assets changed');
let back=patched;for(const q of inv.reverse())back=edit(back,q.encoded,q.old);
if(back!==base)throw Error('whole Worker inverse failed');
const kept={}; for(const p of ['/city2d.css','/city2d-pocket.js','/city2d-jobs.js','/city2d-society.js']){
 const o=m(base,p);if(o!==m(patched,p))throw Error('extra input changed');
 const z=await decomp(o);kept[p]=await sha(z);
 if(p==='/city2d-pocket.js'){
  const s=de.decode(z);
  snips.gear=cut(s,'reconcile:q=>{','},dancing:()=>key===');
  snips.itemArt=cut(s,'function segment(c,x,y,a,b,color','function paper(')+cut(s,'export function renderItem(', '\n// Unlike the legacy /life iframe').replace('export function','function');
 }
 if(p==='/city2d-jobs.js'){
  const s=de.decode(z);
  snips.cabinet=cut(s,'export const counters=','export const emotes=').replaceAll('export ','');
 }
}
const d=traffic?.result?.deployments?.[0];
return {version,traffic:{id:d?.id??null,versions:d?.versions??[]},archiveSource:prior,
 candidate:await sha(en.encode(patched)),candidateBytes:en.encode(patched).length,reverted:await sha(en.encode(back)),assets:info,kept,
 unchanged:before.length-changed.length,total:before.length,unchangedBaseE6:E6,mapUrl:E6+"-r137-eye-flute-9c2d041",
 perspectiveUrl:'./city2d-perspective.js?v=w63owner2-bridge-walk'+"-r137-eye-flute-9c2d041",
 snippets:snips,browser:'not run; no login or deployment'};
}
