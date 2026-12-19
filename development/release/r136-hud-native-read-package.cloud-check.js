// R136 exact HUD map + HTML packaging and candidate ordering test, read-only management proof only.
async()=>{
const cfg={"version":"8439e1bd-5569-402d-ba68-7b512e1b800c","deploy":"cbc9f634-6e1f-4020-978d-d850dc330298","workerSHA":"7075b0c5a277cb1acec32c8ca2f78761deb3cb14b80d4e54270858327ac03e77","oldURI":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e","newURI":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-hud-native-proof-c0a63b5","suffix":"-hud-native-proof-c0a63b5","htmlHunk":{"line":5,"before":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e\"","after":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-hud-native-proof-c0a63b5\""},"hunks":[{"line":2980,"before":" const changed=state==='identity-changed'||state==='ready'&&!resumeStreetView();\n if(state!=='ready'||changed){","after":" const changed=state==='identity-changed'||state==='ready'&&!resumeStreetView();\n if(world63OwnerPlay){\n  // World admission can open a legacy map without a native character ID.\n  // Only the ordinary GET's current scope and matching CID prove these bars.\n  const current=state==='ready'&&!changed&&!document.hidden&&society?.pedestrianIntentIdentity?.();\n  updateSceneCondition(current?society.tradeSnapshot()?.me?.sceneCondition:null);\n }\n if(state!=='ready'||changed){"},{"line":3093,"before":"  stride=society?.exert(sprintedThisFrame);\n  updateSceneCondition(society?.tradeSnapshot()?.me?.sceneCondition);","after":"  stride=society?.exert(sprintedThisFrame);\n  if(!world63OwnerPlay)updateSceneCondition(society?.tradeSnapshot()?.me?.sceneCondition);"}],"hashes":{"mapBefore":"8fb290ee808620662b80f0e36b6db9a247764fd4ef13b4d0c10094ecb1059e53","mapAfter":"c81aaf39c54e1085ca174b675b8ef9095ce69fe990e8d22b559aabbc9e3e6bc1","htmlBefore":"d48196b7d2d234edb1e32d5e83974aca8ff21b36cabe0923501a3d129c4946e4"},"deps":[["/city2d-scene-condition.js","c802986735b09d6a1e66fa7a6607466de679447ea1fa28eb228f7a736dad5d0c"],["/city2d-society.js","8853ca4cb115b799ba7a73050a52f5214b83a248e46ff86df2d238bb9affae2b"],["/city2d-visual-return.js","766933624dff316d98b07c453e7fb1b9d362465455b66f66a4b97213e4809c9c"],["/city2d-region.js","b70c7161f056f934fc16b3b18b26771ab9dadf735d12d0d7f4fca23dff9fdefc"],["/city2d-roam.js","a667722a1776357f878d2ce9fba32d0e51e95f937609226560a75d8c878e26ca"],["/city2d-geometry.js","f9abdbcd3ce961b5578e7d82edbd637f3c89fc420de8e2a1fe1ba8de5687b9f5"],["/city2d-grid.js","33ab56401784d634dd089c025e0470c1c39e1089baf083fee839ef426546d0ad"],["/city2d-nation-data.js","f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604"],["/city2d-streets.js","36be6169c2bc3a202ddb5b48df521dba482843d48eef69236ab2af014b6c0f2a"],["/city2d.css","49bcb0a94a2aed7650735b6a1f31ad29882d0f66884d207da42819f14136e8e1"]],"comparison":{"lakeHunks":[{"line":1155,"before":"function swimTraining(){return society?.tradeSnapshot()?.me?.sceneCondition?.swimTrained===true}\nlet shoreAssist=null;","after":"function swimTraining(){return society?.tradeSnapshot()?.me?.sceneCondition?.swimTrained===true}\n// Keep swim pace on its existing game input. The official text, unlike pace,\n// only confirms training for the current verified ordinary read and native CID.\nfunction visibleSwimTraining(){\n return (!world63OwnerPlay||!document.hidden&&!!society?.pedestrianIntentIdentity?.())&&swimTraining()\n}\nlet shoreAssist=null;"},{"line":1173,"before":" const label=footing.kind==='shore'?'湖边浅水':swimTraining()?'湖中深水 · 已具备游泳能力':'湖中深水 · 未确认游泳能力，建议回岸';\n const message=$('world63LakeStatus'),control=$('world63LakeAssist');\n if(message.textContent!==label)message.textContent=label;\n const action=shoreAssist?'取消辅助':'辅助回岸';","after":" const trained=footing.kind==='deep'&&visibleSwimTraining();\n const label=footing.kind==='shore'?'湖边浅水':trained?'湖中深水 · 已具备游泳能力':'湖中深水 · 未确认游泳能力，建议回岸';\n const message=$('world63LakeStatus'),control=$('world63LakeAssist');\n if(message.textContent!==label)message.textContent=label;\n if(world63OwnerPlay&&footing.kind==='deep'&&!trained&&$('status')?.textContent==='湖中深水 · 正在游泳。')\n  tell('湖中深水 · 未确认游泳能力。');\n const action=shoreAssist?'取消辅助':'辅助回岸';"},{"line":1433,"before":"   else tell(swimTraining()?'湖中深水 · 正在游泳。':'湖中深水 · 未确认游泳能力，请靠近岸边。');","after":"   else tell(visibleSwimTraining()?'湖中深水 · 正在游泳。':'湖中深水 · 未确认游泳能力，请靠近岸边。');"}],"lakeMapAfter":"c62039291dc1310b546f6c6df7383ed570115417d70147b98919213ea13f8809","lakeHtmlHunk":{"line":5,"before":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e\"","after":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-lake-training-proof-925ff53\""},"lakeHtmlAfter":"356b8001382048e15caea11634ce4fe741c0f3c25ea0bd16486af97e132c95e1","lakeSuffix":"-lake-training-proof-925ff53","combinedExpected":"3b0549cc50ee0270b467e89a780c86b567233e7c1d10e5c430ccaf5dabed42c7"}};
const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
const d=await cloudflare.request({method:'GET',path:p+'/deployments'});const l=d.result?.deployments?.[0]??d.result?.[0];
if(l?.id!==cfg.deploy||l?.versions?.length!==1||l.versions[0].percentage!==100||l.versions[0].version_id!==cfg.version)throw Error('Live deployment is not the pinned R136 version');
const q=await cloudflare.request({method:'GET',path:p+'/content/v2'});
const raw=typeof q==='string'?q:q instanceof Uint8Array?new TextDecoder().decode(q):q.result;
if(typeof raw!=='string')throw Error('Unexpected contents type');
const boundary=raw.slice(0,raw.indexOf('\r\n'));const start=raw.indexOf('\r\n\r\n')+4;
const stop=raw.lastIndexOf('\r\n'+boundary+'--');
if(!boundary.startsWith('--')||!raw.slice(0,start).includes('filename="worker.mjs"')||start<4||stop<start)throw Error('No exact worker body');
const mod=raw.slice(start,stop);
const sha=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',typeof a==='string'?new TextEncoder().encode(a):a))].map(c=>c.toString(16).padStart(2,'0')).join('');
const bytes=s=>new TextEncoder().encode(s).length;
const originalHash=await sha(mod);
if(originalHash!==cfg.workerSHA)throw Error('Exact Worker extract checksum mismatch '+originalHash+' chars='+mod.length+' bytes='+bytes(mod));
const escapeRx=str=>str.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&');
const literal=(source,path)=>{const matches=[...source.matchAll(new RegExp('("'+escapeRx(path)+'"\\s*:\\s*")([A-Za-z0-9+/=]+)"','g'))];
 if(matches.length!==1)throw Error('Missing unique asset '+path);
 return {head:matches[0][1],base64:matches[0][2],substring:matches[0][0]}};
const includeOnce=(from,a,b)=>{if(from.split(a).length!==2)throw Error('Anchor is not unique '+a.slice(0,45));return from.replace(a,b)};
const unzip=async s=>{const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));const a=await new Response(new Response(b).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return {source:new TextDecoder().decode(a),sha:await sha(a),bytes:a.byteLength,gzSha:await sha(b),gzByteLen:b.byteLength}};
const zip=async s=>{const ar=await new Response(new Response(s,{headers:{'Content-Type':'text/plain; charset=UTF-8'}}).body.pipeThrough(new CompressionStream('gzip'))).arrayBuffer();const b=new Uint8Array(ar);
 let str='';for(let i=0;i<b.length;i+=32768)str+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(str)};
const files=[
 {path:'/city2d.js',hunks:cfg.hunks,before:cfg.hashes.mapBefore,after:cfg.hashes.mapAfter},
 {path:'/open-world.html',hunks:[cfg.htmlHunk],before:cfg.hashes.htmlBefore}
];
const checkpoints={};let candidate=mod;
for(const f of files){
 const pre=literal(mod,f.path),asset=await unzip(pre.base64);
 if(asset.sha!==f.before)throw Error('Baseline checksum mismatch '+f.path);
 const changed=f.hunks.reduce((s,h)=>includeOnce(s,h.before,h.after),asset.source);
 const reversed=[...f.hunks].reverse().reduce((s,h)=>includeOnce(s,h.after,h.before),changed);
 if(reversed!==asset.source)throw Error('Not byte-reversible '+f.path);
 const nextPlain=await sha(changed);
 if(f.after&&nextPlain!==f.after)throw Error('Product source checksum mismatch '+f.path);
 const nextGzip=await zip(changed);
 candidate=includeOnce(candidate,pre.substring,pre.head+nextGzip+'"');
 const embedded=literal(candidate,f.path),installed=await unzip(embedded.base64);
 if(installed.sha!==nextPlain||installed.source!==changed)throw Error('Reloading the wrapped asset changed source '+f.path);
 checkpoints[f.path]={before:asset.sha,after:installed.sha,rollback:await sha(reversed),beforeBytes:asset.bytes,afterBytes:installed.bytes,
  gzipBefore:asset.gzSha,gzipAfter:installed.gzSha,gzipBeforeBytes:asset.gzByteLen,gzipAfterBytes:installed.gzByteLen};
}
const clean=[...files].reverse().reduce((s,f)=>includeOnce(s,literal(candidate,f.path).substring,literal(mod,f.path).substring),candidate);
if(clean!==mod)throw Error('Whole module differs after rollback');
const beforeRawHtml=(await unzip(literal(mod,'/open-world.html').base64)).source;
const afterRawHtml=(await unzip(literal(candidate,'/open-world.html').base64)).source;
const refs=s=>Array.from(s.matchAll(/<script[^>]+src="([^"]*\/city2d\.js\?[^"]+)"/g)).map(x=>x[1]);
if(refs(beforeRawHtml).length!==1||refs(afterRawHtml).length!==1||refs(beforeRawHtml)[0]!==cfg.oldURI||refs(afterRawHtml)[0]!==cfg.newURI)throw Error('HTML cache identity invalid');
if(mod.includes(cfg.suffix)||afterRawHtml.split(cfg.suffix).length!==2)throw Error('New query identifier already used');
const origin='https://isolated.invalid';
const old=new URL(refs(beforeRawHtml)[0],origin),now=new URL(refs(afterRawHtml)[0],origin);
if(old.pathname!==now.pathname||old.search===now.search||old.pathname!=='/world63-assets/city2d.js')throw Error('URL boundary changed');
const unchanged={};
for(const [p,h] of cfg.deps){
 const a=literal(mod,p),b=literal(candidate,p),hz=await unzip(a.base64);
 if(a.base64!==b.base64||hz.sha!==h)throw Error('Unrelated asset differs '+p);
 unchanged[p]=hz.sha;
}
const apply=(source,hunks)=>hunks.reduce((s,h)=>includeOnce(s,h.before,h.after),source);
const undo=(source,hunks)=>[...hunks].reverse().reduce((s,h)=>includeOnce(s,h.after,h.before),source);
const rawMap=(await unzip(literal(mod,'/city2d.js').base64)).source;
const lakeMap=apply(rawMap,cfg.comparison.lakeHunks),hudMap=apply(rawMap,cfg.hunks);
const both1=apply(lakeMap,cfg.hunks),both2=apply(hudMap,cfg.comparison.lakeHunks);
if(await sha(lakeMap)!==cfg.comparison.lakeMapAfter||await sha(hudMap)!==cfg.hashes.mapAfter||
 both1!==both2||await sha(both1)!==cfg.comparison.combinedExpected||
 undo(both1,cfg.hunks)!==lakeMap||undo(both2,cfg.comparison.lakeHunks)!==hudMap)
 throw Error('The disjoint map patch/undo order is not exact');
if(cfg.htmlHunk.before!==cfg.comparison.lakeHtmlHunk.before||cfg.htmlHunk.after===cfg.comparison.lakeHtmlHunk.after)
 throw Error('Expected two independent variants of exactly one HTML tag');
const lakeOnlyHtml=apply(beforeRawHtml,[cfg.comparison.lakeHtmlHunk]);
if(await sha(lakeOnlyHtml)!==cfg.comparison.lakeHtmlAfter)throw Error('Lake baseline HTML evidence is not exact');
if(lakeOnlyHtml.includes(cfg.htmlHunk.before)||afterRawHtml.includes(cfg.comparison.lakeHtmlHunk.before)||
 afterRawHtml.includes(cfg.comparison.lakeSuffix)||lakeOnlyHtml.includes(cfg.suffix))
 throw Error('Independent HTML pre-images or suffixes not exclusive');
const order={mapProductHunksDisjoint:true,mapForwardAndInverseOrdersIdentical:true,independentLakeMap:await sha(lakeMap),
 independentHudMap:await sha(hudMap),knownCombinedMapForComparisonOnly:await sha(both1),
 htmlSharesOnePreimage:true,htmlSecondStrictPatchMustRejectBothOrders:true,combinedArtifactPacked:false,
 implication:'Independent candidates each derive from this exact R136. After any future approved deployment, the other must re-read my current baseline, rebase the single entry and assign a new proved cache identity. No bundle of the two was built or deployed.'};
const tokensBefore=Array.from(mod.matchAll(/"\/[^"\r\n]+"\s*:\s*"[A-Za-z0-9+/=]{44,}"/g)).length;
const tokensAfter=Array.from(candidate.matchAll(/"\/[^"\r\n]+"\s*:\s*"[A-Za-z0-9+/=]{44,}"/g)).length;
if(tokensBefore!==tokensAfter)throw Error('Bundle asset list changed');
return {version:cfg.version,deployment:cfg.deploy,worker:{before:originalHash,after:await sha(candidate),rollback:await sha(clean),beforeBytes:bytes(mod),afterBytes:bytes(candidate),assetCount:tokensBefore},assets:checkpoints,untouched:unchanged,cache:{old:cfg.oldURI,new:cfg.newURI,path:now.pathname,oldUses:refs(beforeRawHtml).length,newUses:refs(afterRawHtml).length,variantWasUnused:true,changedOnlyHtmlOneAttr:true},backendChanged:false,candidateOrder:order,transport:'Cloudflare hosted V8 Web CompressionStream gzip; no network request other than read-only management metadata + artifact; exact asset re-decompression twice, not browser cache behavior or public-route execution.'};
}
