// Read-only pinned Worker source/traffic checks and in-memory exact patch. No release.
async()=>{
const sourceVersion="27efe3b1-0af4-4424-87c1-084dc7b28824", pinnedHash="cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3", patch=[{"path":"/city2d.js","hash":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4","hunks":[{"line":1155,"before":"function swimTraining(){return society?.tradeSnapshot()?.me?.sceneCondition?.swimTrained===true}\nlet shoreAssist=null;","after":"function swimTraining(){return society?.tradeSnapshot()?.me?.sceneCondition?.swimTrained===true}\n// Keep swim pace on its existing game input. The official text, unlike pace,\n// only confirms training for the current verified ordinary read and native CID.\nfunction visibleSwimTraining(){\n return (!world63OwnerPlay||!document.hidden&&!!society?.pedestrianIntentIdentity?.())&&swimTraining()\n}\nlet shoreAssist=null;"},{"line":1173,"before":" const label=footing.kind==='shore'?'湖边浅水':swimTraining()?'湖中深水 · 已具备游泳能力':'湖中深水 · 未确认游泳能力，建议回岸';\n const message=$('world63LakeStatus'),control=$('world63LakeAssist');\n if(message.textContent!==label)message.textContent=label;\n const action=shoreAssist?'取消辅助':'辅助回岸';","after":" const trained=footing.kind==='deep'&&visibleSwimTraining();\n const label=footing.kind==='shore'?'湖边浅水':trained?'湖中深水 · 已具备游泳能力':'湖中深水 · 未确认游泳能力，建议回岸';\n const message=$('world63LakeStatus'),control=$('world63LakeAssist');\n if(message.textContent!==label)message.textContent=label;\n if(world63OwnerPlay&&footing.kind==='deep'&&!trained&&$('status')?.textContent==='湖中深水 · 正在游泳。')\n  tell('湖中深水 · 未确认游泳能力。');\n const action=shoreAssist?'取消辅助':'辅助回岸';"},{"line":1433,"before":"   else tell(swimTraining()?'湖中深水 · 正在游泳。':'湖中深水 · 未确认游泳能力，请靠近岸边。');","after":"   else tell(visibleSwimTraining()?'湖中深水 · 正在游泳。':'湖中深水 · 未确认游泳能力，请靠近岸边。');"}]},{"path":"/open-world.html","hash":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1","hunks":[{"line":5,"before":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98\"","after":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98-r137-lake-training-proof-925ff53\""}]}];
const a='/accounts/'+accountId+'/workers';
const [r,traffic]=await Promise.all([
 cloudflare.request({method:'GET',path:a+'/workers/xile-world63-official/versions/'+sourceVersion,query:{include:'modules'}}),
 cloudflare.request({method:'GET',path:a+'/scripts/xile-world63-official/deployments'})
]);
if(r.result?.id!==sourceVersion||r.result?.modules?.length!==1||r.result.modules[0].name!=='worker.mjs')throw Error('exact immutable module not found');
const from64=s=>Uint8Array.from(atob(s), c=>c.charCodeAt(0)), en=new TextEncoder(),de=new TextDecoder();
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)), b=>b.toString(16).padStart(2,'0')).join('');
const bytes=from64(r.result.modules[0].content_base64),worker=de.decode(bytes);
if(await sha(bytes)!==pinnedHash||await sha(en.encode(worker))!==pinnedHash)throw Error('original archive SHA does not match');
const assets=s=>Array.from(s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g),m=>[m[1],m[2]]);
const get=(s,p)=>{const m=assets(s).filter(([n])=>n===p);if(m.length!==1)throw Error('not exact one member '+p);return m[0][1]};
const open=async p=>new Uint8Array(await new Response(new Blob([from64(p)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const gzip=async s=>new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const swap=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique hunk '+a.slice(0,120));return s.replace(a,b);};
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('missing original snippet '+a);return s.slice(i,j);};
const output=[],inv=[];let candidate=worker;const snippets={};
for(const item of patch){
 const origCompressed=get(worker,item.path),original=await open(origCompressed),s=de.decode(original),old=await sha(original);
 if(old!==item.hash)throw Error('wrong origin asset '+item.path);
 let p=s;for(const h of item.hunks)p=swap(p,h.before,h.after);
 let inverse=p;for(const h of [...item.hunks].reverse())inverse=swap(inverse,h.after,h.before);
 if(inverse!==s)throw Error('inverse diff '+item.path);
 const packed=await gzip(p);let enc='';for(const c of packed)enc+=String.fromCharCode(c);
 enc=btoa(enc);const round=await open(enc);if(de.decode(round)!==p)throw Error('bad archive round trip');
 candidate=swap(candidate,origCompressed,enc);inv.push({origCompressed,enc});
 output.push({asset:item.path,source:old,target:await sha(round),anchors:item.hunks.map(h=>s.slice(0,s.indexOf(h.before)).split('\n').length)});
 if(item.path==='/city2d.js'){
  const a='function manualLakeFooting(){',b='function steer(a,b,manual=false){';
  snippets.oldLake=cut(s,a,b);snippets.newLake=cut(p,a,b);
  snippets.resume=cut(s,'function resumeStreetView(){','// Capture the latest physics position');
  snippets.lock=cut(s,' const state=streetReentryStatus({',' const manual=streetMovementInput');
 }
}
const before=assets(worker),after=assets(candidate),delta=before.flatMap(([p,b],i)=>after[i]&&after[i][1]!==b?[p]:[]);
if(before.length!==after.length||before.some(([p],i)=>after[i][0]!==p)||delta.length!==2||patch.some(p=>!delta.includes(p.path)))throw Error('extra changed assets');
let undone=candidate;for(const {origCompressed,enc} of [...inv].reverse())undone=swap(undone,enc,origCompressed);
if(undone!==worker)throw Error('original gzip literals do not restore original Worker');
const unchanged={};for(const p of ['/city2d.css','/city2d-society.js','/city2d-visual-return.js','/city2d-geometry.js']){
 const x=get(worker,p);if(x!==get(candidate,p))throw Error('out of scope '+p);const b=await open(x);unchanged[p]=await sha(b);
 const s=de.decode(b);
 if(p==='/city2d.css'){
  snippets.blockCss=cut(s,'body[data-world63-map-loading] .world>:not(#world63Loading),','#world63Loading:not([hidden])');
 }
 if(p==='/city2d-society.js'){
  snippets.proof=cut(s,'   if(world63OwnerPlay&&!command){\n    const cid=result?.me?.cid;','   if(world63OwnerPlay&&!command)\n    officialNutritionAllowed=');
  snippets.access=cut(s,'pedestrianIntentIdentity:()=>','sessionRejected:()=>');
  snippets.scopeLine=s.split('\n').find(l=>l.includes('officialFarm=result.officialFarm??null;visualReturnScope=result.visualReturnScope??null'));
 }
 if(p==='/city2d-visual-return.js')snippets.memory=s.slice(0,s.indexOf('/* Same-tab resume of a pedestrian'));
}
const d=traffic.result?.deployments?.[0];
return {version:sourceVersion,archive:pinnedHash,traffic:{deployment:d?.id??null,versions:d?.versions??[]},candidate:await sha(en.encode(candidate)),inverse:await sha(en.encode(undone)),archives:output,untouched:before.length-delta.length,unchanged,snippets};
}
