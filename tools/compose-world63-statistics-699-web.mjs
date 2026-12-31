// Public, offline Web-standard overlay for #1032 on the closed #699 parent.
// No I/O, release, D1, browser, credential or binding operations. The publisher
// must independently confirm the active version and preserve the full parent.
export const statistics699Parent='0e4fb0b3f1db1e554049cc0380db7992e0983bbf5cb48543edcbc9f9ed168cd1';
export const statistics699Aux='9419b30b003cab7a0b4a54b5900c8b7a1c0a501931fcc7bf6eb1be81c51a50af';
const city699='39642a7d2f313b416b692b6d957d8e8f1ebc687c1daea042f8035daa8b3a169a';
const panelBefore='6801ac7a59c1b18feeec20a150c7af9c0a6e1a344bdc642d77408c381a02b100';
const panelAfter='e2efe140b8d4b12f7f272c880bcfd298c03f830fb8f4c802208b0af47de43510';
export const statisticsModule='world63-statistics-runtime.mjs';
export const dispatcherAnchor='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){';
const dispatch='if(s&&i.searchParams.getAll("feed").includes("national-statistics")){try{const M=await import("./'+statisticsModule+'");return await M.fetchNationalStatistics(r,o,{authorize:A2,readClock:m2,readIncome:async env=>{const C=await XileFormalC38(),H=await C.readFormalC38Bridge(env),c38Summary=await H?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);if(c38Summary){const {initialIncomeEncoded:incomeEncoded}=await import("./pop-formal-income-runtime.mjs");return {c38Summary,incomeEncoded}}}})}catch{return Response.json({ok:false,error:"统计局暂不可用。"},{status:503,headers:{"Cache-Control":"private, no-store"}})}}';
const hooks=[
  ['/open-world.html',/\/world63-assets\/city2d\.js\?v=[A-Za-z0-9._-]+(?=")/g],
  ['/city2d.js',/\.\/city2d-society\.js\?v=[A-Za-z0-9._-]+(?=')/g],
  ['/city2d-society.js',/\.\/city2d-occupation-panel\.js\?v=[A-Za-z0-9._-]+(?=')/g],
  ['/city2d-occupation-panel.js',/\.\/city2d-formal-population-panel\.js\?v=[A-Za-z0-9._-]+(?=')/g],
  ['/city2d-formal-population-panel.js',null]
];

const title=" const title=add(doc,detail,'summary','全国人口与编号查询');title.style.minHeight='2.75rem';\n";
const insert=" const bureau=add(doc,detail,'a','全国统计局 · 入住、在岗与出行 ↗');\n bureau.href='/api/world/world63/society?feed=national-statistics';bureau.target='_blank';bureau.rel='noopener noreferrer';\n bureau.style.cssText='display:inline-flex;align-items:center;min-height:2.75rem;font-weight:600;text-decoration:underline;text-underline-offset:.2em';\n";
const scopes=[
  'WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE',
  'WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE',
  'WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE',
  'WORLD63_POP_INITIAL_SIMULATION_SCOPE',
  'WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE'
];
const encode=text=>new TextEncoder().encode(text);
async function sha(value) {
  const bytes=typeof value==='string' ? encode(value) : value;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function unpack(value) {
  const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await new Response(stream).arrayBuffer());
}
async function pack(value) {
  const stream=new Blob([value]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
}
function once(source,from,to) {
  const start=source.indexOf(from);
  if(!from || start<0 || source.indexOf(from,start+1)!==-1)throw Error('missing or ambiguous overlay anchor');
  return source.slice(0,start)+to+source.slice(start+from.length);
}
function verifyClosed(source) {
  for(const name of scopes) {
    const guard='if(true||!o.'+name+'||o.'+name+'==="disabled")';
    if(source.split(guard).length!==3)throw Error('expected two closed writer guards: '+name);
  }
}
async function overlay(source) {
  verifyClosed(source);
  if(source.includes('national-statistics') || source.includes(statisticsModule))throw Error('statistics already present');
  for(const name of ['async function A2(','async function m2(','XileFormalC38()','./pop-formal-income-runtime.mjs'])
    if(!source.includes(name))throw Error('missing host '+name);
  const changes=[],assets=[],suffix='-stats-'+panelAfter.slice(0,12);
  let main=once(source,dispatcherAnchor,dispatch+dispatcherAnchor);
  for(const [name,pattern] of hooks) {
    const prefix=JSON.stringify(name)+':"';
    const start=main.indexOf(prefix);
    if(start<0||main.indexOf(prefix,start+1)!==-1)throw Error('packed asset missing or ambiguous: '+name);
    const offset=start+prefix.length;
    const old64=main.slice(offset,main.indexOf('"',offset));
    const before=await unpack(old64),prior=await sha(before);
    if(name==='/city2d.js'&&prior!==city699)throw Error('expected public police-desk city2d.js from #699');
    let after;
    if(pattern) {
      const refs=[...before.matchAll(pattern)];
      if(refs.length!==1)throw Error('cache reference drift: '+name);
      const ref=refs[0][0];
      after=once(before,ref,ref+suffix);
    } else {
      if(prior!==panelBefore)throw Error('population panel drift');
      after=once(before,title,title+insert);
      if(await sha(after)!==panelAfter)throw Error('unexpected #1032 population panel');
    }
    const next64=await pack(after);
    if(await unpack(next64)!==after)throw Error('gzip round trip failed: '+name);
    const oldEntry=prefix+old64+'"',newEntry=prefix+next64+'"';
    main=once(main,oldEntry,newEntry);
    changes.push([newEntry,oldEntry]);
    assets.push({name,old:prior,new:await sha(after),oldPacked:await sha(old64),newPacked:await sha(next64)});
  }
  verifyClosed(main);
  let restored=main;
  for(const [after,before] of changes.reverse())restored=once(restored,after,before);
  restored=once(restored,dispatch+dispatcherAnchor,dispatcherAnchor);
  if(restored!==source)throw Error('irreversible main change');
  return {main,assets,restoredSha:await sha(restored)};
}
export async function composeStatistics699(mainText,runtimeTextOrBytes) {
  if(typeof mainText!=='string'||await sha(mainText)!==statistics699Parent)throw Error('requires exact verified #699 main');
  if(!runtimeTextOrBytes||await sha(runtimeTextOrBytes)!==statistics699Aux)throw Error('requires exact #1032 statistics runtime');
  const {main,assets,restoredSha}=await overlay(mainText);
  if(restoredSha!==statistics699Parent)throw Error('parent restoration failed');
  const targetMain=await sha(main);
  return {main,manifest:{baseMain:statistics699Parent,targetMain,restoredSha,
    priorWebBuildPrefixMatches:targetMain.startsWith('3345f457'),
    auxiliaryName:statisticsModule,auxiliarySha:statistics699Aux,auxiliaryBytes:402483,
    changedAssets:assets,closedWriterScopes:scopes.slice(),guardsPerScope:2,addedBindings:0}};
}
