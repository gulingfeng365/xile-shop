// Source-only strict composer. No Cloudflare/D1/HTTP operation. Call only
// with the verified exact current OFF main after writer scopes close.
export const committedSceneModule='pop-formal-local-scene-runtime.mjs';
export const expectedOldSceneModuleSHA='7435b02296f4da74acd531fbbf51521c5a0814d0eb2b55e5c575012fe4bde1ee';
export const expectedNewSceneModuleSHA='8cf6ad026cff99a2035e5e2e1a44583d9f8b5bffa1b588aae51d7c7c7248048d';
const oldHashes={
 '/city2d.js':'87cd9f61e454921f0b628b728e390dd870db51a58bf553b6a66bea9fc55346b7',
 '/city2d-formal-local-scene-overlay.js':'9e7a7a8343a3f5025b7c8714c355c73e2c24d4d877b834115996a67679221102',
 '/city2d-formal-local-scene-render.js':'d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f'
};
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),enc=new TextEncoder();
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),n=>n.toString(16).padStart(2,'0')).join('');
const off=n=>'if(true||!o.'+n+'||o.'+n+'==="disabled")';
const routeOld='return await M.readAuthorizedFormalLocalScene(e,t,A,n,await import("./pop-formal-append-scene-runtime.mjs").then(m=>m.createAppendSceneReadRuntime(()=>XileFormalPop600k())).catch(()=>null),y1)';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('exact patch anchor '+a.slice(0,120));return s.replace(a,b)};
const keyRegex=k=>new RegExp('"'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'":"([A-Za-z0-9+/=]+)"','g');
const decode=async raw=>new TextDecoder().decode(await new Response(new Blob([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const encode=async text=>{const z=new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());return btoa(Array.from(z,n=>String.fromCharCode(n)).join(''))};
function cityPatch(s){const replacements=[
 ["city2d-formal-local-scene-overlay.js?v=formal-scene-v7","city2d-formal-local-scene-overlay.js?v=formal-committed-scene-diagnostic-v4"],
 ["processedMs:data?.now,x,y,topology:world.busGroundRevision?.()});","processedMs:data?.now,x,y,viewportWidth:canvas.clientWidth,viewportHeight:canvas.clientHeight,topology:world.busGroundRevision?.()});"],
 ["let formalVisualCount=0,formalAppendVisualCount=0;","let formalVisualCount=0,formalAppendVisualCount=0,formalCommittedVisualCount=0;"],
 ["formalVisualCount++;if(q.admissionRange==='append')formalAppendVisualCount++;","formalVisualCount++;if(q.admissionRange==='append')formalAppendVisualCount++;if(q.committedRoutine)formalCommittedVisualCount++;"],
 ["actors.push({x:q.x,y:q.y,draw:()=>{\n    figure(ctx,q.x,q.y,q.color||'#617e72'","actors.push({x:q.x,y:q.y,draw:()=>{\n    const started=performance.now();figure(ctx,q.x,q.y,q.color||'#617e72'"],
 ["ctx.fillText((q.waiting?'日程推演 · 等候 ':'日程推演 · 步行 ')+q.ordinal,0,-47);ctx.restore()","ctx.fillText((q.committedRoutine?'已提交日程 · ': '日程推演 · ')+(q.waiting?'等候 ':'步行 ')+q.ordinal,0,-47);ctx.restore();formalLocalScene.observeRenderCost(performance.now()-started)"],
 ["canvas.dataset.formalLocalSceneCount=String(formalVisualCount);","canvas.dataset.formalLocalSceneCount=String(formalVisualCount);canvas.dataset.formalCommittedLocalSceneCount=String(formalCommittedVisualCount);"],
 ["formatFormalLocalSceneStatus(formalSceneStatus,formalVisualCount,formalAppendVisualCount)","formatFormalLocalSceneStatus(formalSceneStatus,formalVisualCount,formalAppendVisualCount,formalCommittedVisualCount)"]];
 let out=s;for(const [a,b] of replacements)out=once(out,a,b);
 let reverse=out;for(const [a,b] of [...replacements].reverse())reverse=once(reverse,b,a);if(reverse!==s)throw Error('city asset unrelated changes');return out;
}
export async function composeCommittedLocalSceneDiagnosticMain(source,expectedSHA,{overlay,render,density,enabled=false}={}){
 if(typeof source!=='string'||!H(expectedSHA)||await sha(source)!==expectedSHA)throw Error('exact verified OFF main required');
 for(const n of ['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE','WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE'])if(source.split(off(n)).length!==3)throw Error('active or unsupported writer '+n);
 if(typeof enabled!=='boolean'||typeof overlay!=='string'||typeof render!=='string'||typeof density!=='string'||await sha(overlay)!=='ba61aa08e07bcd25570c148a64e3b5ad8e137ac9482f22c85e87cdeaad2aeba7'||await sha(render)!=='01171a45c4df849bc8036d8e8da095a524ba75cb63d2ea6c4f3e809ae5da9ab5'||await sha(density)!=='bd2e6e613cb237decd3dd2a458a923e4d229ead099785d9e47d0f18a0429a727')throw Error('exact reviewed asset hashes required');
 const requested='n.searchParams.get("layer")==="committed-v1"';
 const extra='{...e,WORLD63_COMMITTED_LOCAL_SCENE:"read-only-v1",WORLD63_COMMITTED_LOCAL_SCENE_DENSITY:"verified-activity-balanced-v1",WORLD63_COMMITTED_LOCAL_SCENE_LAYER:"committed"}',base='{...e,WORLD63_COMMITTED_LOCAL_SCENE_READ_EXTENSIONS:"verified-v1"}';
 const routeNew=enabled?'return await M.readAuthorizedFormalLocalScene('+requested+'?'+extra+':'+base+',t,A,n,await import("./pop-formal-append-scene-runtime.mjs").then(m=>m.createAppendSceneReadRuntime(()=>XileFormalPop600k())).catch(()=>null),y1,'+requested+'?await XileFormalC38().catch(()=>null):null)':routeOld.slice(0,-1)+',null)';
 let out=once(source,routeOld,routeNew),assets=[],reverse=[];
 for(const [name,replacement] of [["/city2d.js",null],["/city2d-formal-local-scene-overlay.js",overlay],["/city2d-formal-local-scene-render.js",render]]){
  const matches=[...out.matchAll(keyRegex(name))];if(matches.length!==1)throw Error('exact existing asset '+name);
  const m=matches[0],before=await decode(m[1]);if(await sha(before)!==oldHashes[name])throw Error('asset base hash differs '+name);
  const after=replacement??cityPatch(before),raw=await encode(after),next=m[0].replace(m[1],raw);out=once(out,m[0],next);reverse.push([next,m[0]]);assets.push({name,old:oldHashes[name],new:await sha(after),bytes:enc.encode(after).length});
 }
 const newName='/city2d-committed-scene-density.js';if([...out.matchAll(keyRegex(newName))].length)throw Error('density asset already exists');
 const anchor=[...out.matchAll(keyRegex('/city2d-formal-local-scene-overlay.js'))][0][0],addition=JSON.stringify(newName)+':'+JSON.stringify(await encode(density))+',';
 out=once(out,anchor,addition+anchor);assets.push({name:newName,old:null,new:await sha(density),bytes:enc.encode(density).length});
 let back=once(out,addition+anchor,anchor);for(const [a,b] of reverse.reverse())back=once(back,a,b);back=once(back,routeNew,routeOld);if(back!==source)throw Error('unrelated main content changed');
 return {main:out,mainSha:await sha(out),oldMainSha:expectedSHA,assets,enabled,expectedOldSceneModuleSHA,expectedNewSceneModuleSHA,addedBindings:0,otherModuleChanges:0,productionWrites:0};
}


// Overlay-only diagnostic correction for the *already composed* R697
// artifact. This is a source transform only; R697 was rolled back in
// production, so primary deployment must recompose the currently active
// exact R696 source through composeCommittedLocalSceneDiagnosticMain.
export async function composeCommittedSceneDiagnosticFrom697(source,expectedSHA,{overlay}={}){
 if(typeof source!=='string'||!H(expectedSHA)||await sha(source)!==expectedSHA)throw Error('exact verified 697-style main required');
 for(const n of ['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE','WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE'])if(source.split(off(n)).length!==3)throw Error('active or unsupported writer '+n);
 if(!source.includes('WORLD63_COMMITTED_LOCAL_SCENE_LAYER:"committed"')||!source.includes('WORLD63_COMMITTED_LOCAL_SCENE_READ_EXTENSIONS:"verified-v1"'))throw Error('split scene exact anchor missing');
 if(await sha(overlay)!=='ba61aa08e07bcd25570c148a64e3b5ad8e137ac9482f22c85e87cdeaad2aeba7')throw Error('exact diagnostic overlay required');
 let out=source;const reverse=[],assets=[];
 for(const [name,expected,after] of [
  ['/city2d-formal-local-scene-overlay.js','5f2395fe6de45e6f0fb6cc5e50e57eff06cf693f8722e96b19db43a6223a096a',()=>overlay],
  ['/city2d.js','3bedd61efffff22bbfd3a91c53f675b76ecef149cc17dd625cfe152934375965',v=>once(v,'formal-committed-scene-layer-v3','formal-committed-scene-diagnostic-v4')]
 ]){
  const matches=[...out.matchAll(keyRegex(name))];if(matches.length!==1)throw Error('exact prior asset '+name);
  const m=matches[0],before=await decode(m[1]);if(await sha(before)!==expected)throw Error('prior asset SHA differs '+name);
  const nextSource=after(before),encoded=await encode(nextSource),next=m[0].replace(m[1],encoded);out=once(out,m[0],next);reverse.push([next,m[0]]);assets.push({name,old:expected,new:await sha(nextSource),bytes:enc.encode(nextSource).length});
 }
 let back=out;for(const [next,prior]of reverse.reverse())back=once(back,next,prior);if(back!==source)throw Error('unrelated 697 source changed');
 return {main:out,mainSha:await sha(out),oldMainSha:expectedSHA,assets,unchangedSceneModuleSHA:expectedNewSceneModuleSHA,addedBindings:0,otherModuleChanges:0,productionWrites:0};
}
