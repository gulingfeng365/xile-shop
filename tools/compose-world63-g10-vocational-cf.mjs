// Provider-neutral CF Worker multipart preview. Pure composition only; no upload, deploy, D1 write or route mutation.
// Existing source #1223 owns the panel, gate and old archive hashes. This adapter lets the release owner
// call the same exact transformation on a fresh pinned deployment without hardcoding each new version.
export const routeForQA1=Object.freeze({pattern:'https://qa1.xn--fjqs1p.shop/api/world/world63/pop-campus-vocational',script:'xile-world63-official'});
export const newBindingNames=Object.freeze(['POP_CAMPUS_TEAM_4_DB','WORLD63_POP_CAMPUS_TEAM_ACTIVE','WORLD63_POP_CAMPUS_TEAM_UID']);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
export function prepareVocationalBindings(existing,{newDatabaseId,priorDatabaseIds,currentDatabaseIds,verifiedQa1Uid}={}){
 if(!Array.isArray(existing)||!uuid(newDatabaseId)||!Array.isArray(priorDatabaseIds)||!priorDatabaseIds.length||!priorDatabaseIds.every(uuid)||
  !Array.isArray(currentDatabaseIds)||!currentDatabaseIds.every(uuid)||typeof verifiedQa1Uid!=='string'||!verifiedQa1Uid.trim())throw Error('actual prior/current D1 inventory and verified QA1 UID required');
 const low=x=>x.toLowerCase(),id=low(newDatabaseId),names=existing.map(x=>x?.name);
 if(new Set(names).size!==names.length||names.some(n=>typeof n!=='string')||newBindingNames.some(n=>names.includes(n)))throw Error('duplicate or occupied binding name');
 if(new Set(priorDatabaseIds.map(low)).size!==priorDatabaseIds.length||new Set(currentDatabaseIds.map(low)).size!==currentDatabaseIds.length||
  priorDatabaseIds.map(low).includes(id)||!currentDatabaseIds.map(low).includes(id)||priorDatabaseIds.some(x=>!currentDatabaseIds.map(low).includes(low(x))))throw Error('D1 resource identity not independently established');
 const dbs=existing.filter(x=>x.type==='d1').map(x=>x.database_id??x.id??x.uuid);
 if(dbs.some(x=>!uuid(x)||low(x)===id)||!existing.some(x=>x.name==='XILE_DB'&&x.type==='d1')||
  !existing.some(x=>x.name==='WORLD_CLOCK')||!existing.some(x=>x.name==='SOCIETY'&&x.type==='plain_text'&&x.text==='enabled')||
  !existing.some(x=>x.name==='WORLD63_OWNER_ROLLOUT'&&x.type==='plain_text'&&x.text==='owner-approved-v1'))throw Error('required original binding or D1 separation not established');
 const append=[{type:'d1',name:newBindingNames[0],database_id:newDatabaseId},{type:'plain_text',name:newBindingNames[1],text:'isolated-nonplayer-v1'},{type:'plain_text',name:newBindingNames[2],text:verifiedQa1Uid}];
 const result=[...existing,...append];if(JSON.stringify(result.slice(0,existing.length))!==JSON.stringify(existing))throw Error('existing binding drift');
 // Full metadata is intentionally returned only to the release owner; do not log this array or UID.
 return {bindings:result,receipt:{oldCount:existing.length,newCount:result.length,added:[...newBindingNames],exactOldBindings:true,physicalDbDistinct:true,qa1ScopeProvided:true}};
}
export function planVocationalQa1Route(current){
 if(!Array.isArray(current)||current.some(x=>typeof x?.pattern!=='string'))throw Error('actual zone routes required');
 if(current.some(x=>x.pattern===routeForQA1.pattern))throw Error('target route already exists: do not create or overwrite');
 const qa1=current.filter(x=>x.script===routeForQA1.script),page=qa1.some(x=>x.pattern==='https://qa1.xn--fjqs1p.shop/open-world*'),assets=qa1.some(x=>x.pattern==='https://qa1.xn--fjqs1p.shop/world63-assets/*');
 if(!page||!assets)throw Error('existing QA1 page/assets routes unverified');
 return {add:{...routeForQA1},removed:[],retained:current.length,noWildcard:true,rollback:'delete only newly returned route ID; never alter pre-existing routes'};
}
export async function composeVocationalPackedCF(raw,{expected,gateSource,hostHook,panel,archiveRuntimeBase64}={}){
 const hash=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof t==='string'?new TextEncoder().encode(t):t)),x=>x.toString(16).padStart(2,'0')).join('');
 const runtimeHash='34c6f29e6a5ac47beceebbc99aad24a97cdd47915d2e8b44838fad17ba9e7902',panelHash='9cc6a88d6c11f04853cf4682c379b06134bf58da8dff4beeba4b17afb9b68a22',newModule='pop-campus-vocational-runtime.mjs';
 if(typeof raw!=='string'||!expected||!expected.worker||typeof gateSource!=='string'||typeof hostHook!=='string'||typeof archiveRuntimeBase64!=='string')throw Error('exact Worker parts, current pins and immutable archived runtime required');
 if(await hash(panel)!==panelHash)throw Error('wrong panel');
 const decoder=new TextDecoder(),decompress=async x=>new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const runtimeBytes=await decompress(archiveRuntimeBase64);if(runtimeBytes.length!==1040249||await hash(runtimeBytes)!==runtimeHash)throw Error('archived runtime hash mismatch');
 const runtime=decoder.decode(runtimeBytes);if(await hash(runtime)!==runtimeHash)throw Error('runtime decoding mismatch');
 const boundary=raw.slice(0,raw.indexOf('\r\n'));if(!boundary.startsWith('--'))throw Error('multipart boundary missing');
 const parts=new Map();for(const p of raw.split(boundary).slice(1,-1)){const start=p.indexOf('\r\n\r\n'),name=p.slice(0,start).match(/name="([^"]+)"/)?.[1];if(start<0||!name||parts.has(name))throw Error('ambiguous part');parts.set(name,p.slice(start+4,-2))}
 const original=parts.get('worker.js');if(!original||await hash(original)!==expected.worker||parts.has(newModule)||original.includes('_xlCampusVocational'))throw Error('wrong Worker pin or prior module exists');
 const oldHashes=Object.fromEntries(await Promise.all([...parts].map(async([n,s])=>[n,await hash(s)])));
 let worker=original;const edits=[];
 const once=(s,a,b)=>{if(!a||s.split(a).length!==2)throw Error('anchor drift: '+a.slice(0,96));return s.replace(a,()=>b)};
 const record=(a,b)=>{worker=once(worker,a,b);edits.push([a,b])},append=(a,b)=>record(a,a+b);
 record('function qc(e)','const _xlCampusVocational=(()=>{'+gateSource+'return {campusVocationalPageEnabled,runCampusVocational}})();function qc(e)');
 append('if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);','if(i.pathname==="/api/world/world63/pop-campus-vocational")return _xlCampusVocational.runCampusVocational(r,o,A2,()=>import("./pop-campus-vocational-runtime.mjs"));');
 append('let w=!1,y=!1,','_xlCampusVocationalPage=!1,');
 append('_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);','_xlCampusVocationalPage=_xlCampusVocational.campusVocationalPageEnabled(p,m,D);');
 append('${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}','${_xlCampusVocationalPage?" "+G+"/api/world/world63/pop-campus-vocational":""}');
 const tag='if(E&&h&&_xlServiceKind)';record(tag,'if(E&&h&&_xlCampusVocationalPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,'+JSON.stringify('<body data-world63-pop-campus-vocational="1"')+');'+tag);
 const names={host:'/city2d-society.js',city:'/city2d.js',html:'/open-world.html'},newPath='/city2d-academic-vocational-panel.js',suffix='-g10vocational-v1';
 const inventory=t=>new Map([...t.matchAll(/"(\/[A-Za-z0-9_.\/-]+\.(?:js|mjs|html|css))":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
 const old=inventory(original);if(old.has(newPath))throw Error('new asset already exists');
 const encode=async t=>{const bytes=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let x='';for(let j=0;j<bytes.length;j+=8192)x+=String.fromCharCode(...bytes.slice(j,j+8192));return btoa(x)};
 const bump=(s,re)=>{const m=[...s.matchAll(re)];if(m.length!==1||m[0][0].includes(suffix))throw Error('cache anchor');return once(s,m[0][0],m[0][0]+suffix)};
 const k=(n,v)=>JSON.stringify(n)+':'+JSON.stringify(v),assetHashes={};
 for(const [role,name]of Object.entries(names)){const zip=old.get(name);if(!zip)throw Error('missing asset');const prior=decoder.decode(await decompress(zip));if(await hash(prior)!==expected[role])throw Error('wrong asset pin '+name);
 const next=role==='host'?once(once(prior," dialog.addEventListener('close',()=>{occupationOpenKey=null});",hostHook+" dialog.addEventListener('close',()=>{occupationOpenKey=null});"),'    appendOccupationMarketPilot(box);','    appendOccupationMarketPilot(box);\n    appendCampusVocational(box);'):role==='city'?bump(prior,/city2d-society\.js\?v=[A-Za-z0-9_.-]+/g):bump(prior,/city2d\.js\?v=[A-Za-z0-9_.-]+/g);
 if(role!=='host'&&next.replace(suffix,'')!==prior)throw Error('unrelated city or shell mutation');
 record(k(name,zip),k(name,await encode(next))+(role==='host'?','+k(newPath,await encode(panel)):''));assetHashes[role]=await hash(next)}
 const after=inventory(worker),changed=[...old.keys()].filter(n=>old.get(n)!==after.get(n)),added=[...after.keys()].filter(n=>!old.has(n));
 const inverse=edits.slice().reverse().reduce((s,[a,b])=>once(s,b,a),worker);
 if(inverse!==original||changed.length!==3||Object.values(names).some(n=>!changed.includes(n))||added.length!==1||added[0]!==newPath||edits.length!==9)throw Error('unexpected delta or inverse mismatch');
 parts.set('worker.js',worker);parts.set(newModule,runtime);
 const newHashes=Object.fromEntries(await Promise.all([...parts].map(async([n,s])=>[n,await hash(s)])));
 if(Object.keys(oldHashes).some(n=>n!=='worker.js'&&oldHashes[n]!==newHashes[n])||newHashes[newModule]!==runtimeHash)throw Error('unrelated module mutation');
 const receipt={prior:expected.worker,worker:newHashes['worker.js'],oldModules:Object.keys(oldHashes).length,newModules:parts.size,allOtherModulesExact:true,runtimeHash,panelHash,assetHashes,changed,added,unchanged:old.size-3,cacheOnly:true,inverseExact:true,sourceEdits:9};
 // Payload remains private to the release owner; only receipt is suitable for a public progress note.
 return {parts,receipt,edits};
}
export function buildVocationalReadOnlyPreview({version,expected,gateSource,hostHook,panel,archiveRuntimeBase64}){
 if(!version||!expected?.worker)throw Error('active exact version and pins required');
 const args={expected,gateSource,hostHook,panel,archiveRuntimeBase64};
 return 'async()=>{const path="/accounts/"+accountId+"/workers/scripts/xile-world63-official";const before=await cloudflare.request({method:"GET",path:path+"/deployments"});const live=before.result.deployments[0].versions;if(live.length!==1||live[0].percentage!==100||live[0].version_id!=='+JSON.stringify(version)+')throw Error("active version changed");const raw=await cloudflare.request({method:"GET",path:path+"/content/v2"});const compose='+composeVocationalPackedCF.toString()+';const result=await compose(raw,'+JSON.stringify(args)+');const after=await cloudflare.request({method:"GET",path:path+"/deployments"});if(after.result.deployments[0].versions[0].version_id!==live[0].version_id)throw Error("active version changed during preview");return {version:live[0].version_id,...result.receipt}}';
}
