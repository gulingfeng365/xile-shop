// Source and exact packed composition only. No network, Cloudflare mutation,
// data migration, or activation. Caller supplies exact reviewed source texts
// and previously verified R797/#1206 in-memory package.
const wireNames={scene:'pop-formal-local-scene-runtime.mjs',motion:'pop-formal-motion-encounter-runtime.mjs',parking:'vehicle-parking-runtime.mjs',main:'worker.js'};
const wirePins={
 old:{revision:'a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a',main:'c8048762bb51d2e6df1b4b24d6c54a3be9e660f3ab6b407f45cbf0c7591653b8',scene:'5715b38922dab82f2e61c9579ccdab21ec47c655aea6134021692647fea93748',motion:'4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f',parking:'71a80339b8b09545f008c654c85b8f800f2f0aa7f1187fd96ad0000170a665aa'},
 next:{revision:'39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c',main:'7f04f8ec818208ec385e4e872e99f79428d216d73d98604763194ed7d542222e',scene:'0210e8a40712bdd3a3a388cc4d9faf09918ff2300c3ac9d4dedf5100888f8570',motion:'4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f',parking:'f8a1ad134af69cf6386d0668ae637c16f19d9997a446fd9bd1089bb60fa8d060'}
};
const wireSHA=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const wireCode=s=>s.replace(/^import .*?;\n/gm,'').replace(/^export /gm,'').trim();
const wireNonblank=s=>s.trim().split('\n').filter(x=>x.trim()).join('\n');
function patchSharedStaticParkingWorkerSource(source){
 const anchor="      if(Number.isSafeInteger(at.x)&&Number.isSafeInteger(at.y)){const {results}=await query(\x60SELECT p.x,p.y,json_extract(o.detail,'$.style') AS style,json_extract(o.detail,'$.angle') AS angle FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor<>? AND p.room='street' AND p.vehicle=1 AND p.seen>? AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? LIMIT 64\x60,user,Date.now()-5000,at.x-400,at.x+400,at.y-400,at.y+400).all();peers=results;}";
 const add="      if(at.parkingContext?.staticMotionFence){const {parkingContextFence,combineParkingFences}=await import('./world63-parking-foot-proof.mjs');parkingFence=combineParkingFences(parkingFence,parkingContextFence(at.parkingContext))}\n";
 if(source.split(anchor).length!==2||source.includes(add))throw Error('shared worker anchor drift');
 return {source:source.replace(anchor,add+anchor),inverse:next=>{if(next.split(add+anchor).length!==2)throw Error('shared worker changed');return next.replace(add+anchor,anchor)}};
}
async function composeWiredNonMotion(parts,stage,sources){
 const pin=wirePins[stage];if(!pin||!(parts instanceof Map)||parts.size!==36)throw Error('exact 36 module map fixture required');
 for(const [slot,name]of Object.entries(wireNames))if(await wireSHA(parts.get(name))!==(slot==='motion'?'6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3':pin[slot]))throw Error('static wiring parent drift:'+slot);
 const required=['reanchor','adapter','oldMotion','newMotion','oldGateway','newGateway'];
 if(!required.every(k=>typeof sources?.[k]==='string'&&sources[k].length>100))throw Error('reviewed source texts required');
 const next=new Map(parts),changes=[];
 function change(slot,from,to){
  const name=wireNames[slot],s=next.get(name);
  if(!from||s.split(from).length!==2||s.includes(to))throw Error('unique exact wiring anchor:'+slot+':'+from.slice(0,80));
  const patched=s.replace(from,()=>to);if(patched.replace(to,()=>from)!==s)throw Error('wiring inverse failed');
  next.set(name,patched);changes.push({name,from,to});
 }
 const a=wireCode(sources.adapter);
 const marker='const staticMotionReleaseRuntime=createStaticMotionReleaseRuntime(null);';
 if(a.split(marker).length!==2)throw Error('default-off source marker drift');
 const code=wireCode(sources.reanchor)+'\n'+a.replace(marker,'const staticMotionReleaseRuntime=createStaticMotionReleaseRuntime('+JSON.stringify(pin.revision)+');');
 const injection='const __g10StaticMotion=(()=>{const blocker=(...x)=>m4(...x),pedestrianRoadPlace=(...x)=>o4(...x);\n'+code+'\nreturn staticMotionReleaseRuntime;})();\n';
 change('scene','var T={env:{CITY_NATIONAL:"1"}};',injection+'var T={env:{CITY_NATIONAL:"1"}};');
 change('scene','async function j2(t){','async function j2(t,__staticRev=null){');
 change('scene','if(r.length>8e5)return null;if(H1?.raw===r)return H1;let A=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(r)))',
 'if(r.length>8e5)return null;const __cacheKey=__staticRev?__staticRev+"|"+r:r;if(H1?.cacheKey===__cacheKey)return H1;let A=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(__cacheKey)))');
 change('scene','return H1={raw:r,digest:A,topologyRevision:s,map:i}','return H1={raw:r,cacheKey:__cacheKey,staticMapRevision:__staticRev,digest:A,topologyRevision:s,map:i}');
 change('scene','async function w0(t){let[e,o,n,r,A]=JSON.parse(t.raw);return B1','async function w0(t){let[e,o,n,r,A]=JSON.parse(t.raw);if(t.staticMapRevision)return (await __g10StaticMotion.topology({staticMapRevision:t.staticMapRevision,epochId:e,epochAt:o,works:n,development:r,fronts:A}))?.topologyHash??null;return B1');
 change('scene','let s=await j2(A);if(!s)return null;let i=await w0(s),d=await r.prepare(p2).bind(e).first();if(!Y2(d,e,o)||!S1(A,d))return null;let c=await j2(d);if(!c||await w0(c)!==i)return null;let a=Object.freeze({source:"formal-motion-context-v1",',
 'const __release=await __g10StaticMotion.resolve(t,A),__fields=__g10StaticMotion.contextFields(__release);if(!__fields)return null;let s=await j2(A,__fields.staticMapRevision??null);if(!s)return null;let i=await w0(s),d=await r.prepare(p2).bind(e).first();if(!i||!Y2(d,e,o)||!S1(A,d)||__release.phase==="active"&&__release.topologyHash!==i)return null;const __nextRelease=await __g10StaticMotion.resolve(t,d);if(!__g10StaticMotion.equal(__release,__nextRelease))return null;let c=await j2(d,__fields.staticMapRevision??null);if(!c||await w0(c)!==i)return null;let a=Object.freeze({...__fields,');
 change('scene','let d=await j2(s);if(!d||await w0(d)!==e.topologyHash)return[];','const __release=await __g10StaticMotion.resolve(t,s);if(!__g10StaticMotion.matches(__release,e))return[];let d=await j2(s,e.staticMapRevision??null);if(!d||await w0(d)!==e.topologyHash)return[];');
 change('scene','let a=await j2(d);if(!a||await w0(a)!==e.topologyHash)return null;','const __release=await __g10StaticMotion.resolve(t,d);if(!__g10StaticMotion.matches(__release,e))return null;let a=await j2(d,e.staticMapRevision??null);if(!a||await w0(a)!==e.topologyHash)return null;');
 change('scene','readFixedInitialSceneCandidate:V5,blocker:m4,pedestrianRoadPlace:o4,footGait:f5})}','readFixedInitialSceneCandidate:V5,blocker:m4,pedestrianRoadPlace:o4,footGait:f5,staticMotionReleaseRuntime:__g10StaticMotion})}');
 change('scene','const mapped=await j2(row);','const mapped=await j2(row,__g10StaticMotion.compiledStaticMapRevision);');
 change('scene','const nextMap=await j2(next);','const nextMap=await j2(next,__g10StaticMotion.compiledStaticMapRevision);');
 // Preserve all actual server functions; tracked old source matches every
 // nonblank line in the exact packed motion block. Only blank-line formatting
 // may differ. Gateway matches the exact old source byte-for-byte.
 // Existing parking authority consumes the same static scene context; no
 // modification to commercial parking action, price, asset, or rail identity.
 change('parking','function _o(t,e=null){','function __g10StaticParkingContextFence(p){if(!p?.staticMotionFence)return null;if(typeof $2?.staticMotionContextFence!=="function")throw Error("static parking release binding unavailable");return $2.staticMotionContextFence(p)}function __g10StaticParkingCombine(a,b){if(!b)return a??null;if(typeof $2?.combineStaticMotionFences!=="function")throw Error("static parking release binding unavailable");return $2.combineStaticMotionFences(a,b)}function _o(t,e=null){');
 change('parking','throw Error("invalid parking proof fence");return{sql:','throw Error("invalid parking proof fence");let __old={sql:');
 change('parking','...t.position,...e===null?[]:[e]]}}var e2=','...t.position,...e===null?[]:[e]]};return __g10StaticParkingCombine(__old,__g10StaticParkingContextFence(t))}var e2=');
 change('parking','arrivedAt:s.arrivedAt,...h},map:c.map}}export{','arrivedAt:s.arrivedAt,...h,...(c.staticMotionFence?{staticMotionFence:c.staticMotionFence}:{})},map:c.map}}export{__g10StaticParkingContextFence as parkingContextFence,__g10StaticParkingCombine as combineParkingFences,');
 // Existing shared Worker integration candidate (one authority binding and
 // one proof→existing CAS fence addition); never replace its world/ledger.
 change('main','runtime.bindRegisteredDepotChooser(_xileRescueDepotBay);runtime.bindParkingAuthority({',
 'runtime.bindRegisteredDepotChooser(_xileRescueDepotBay);const __g10ParkingStatic=(await import("./pop-formal-local-scene-runtime.mjs")).createFormalLocalSceneRuntime().staticMotionReleaseRuntime;runtime.bindParkingAuthority({staticMotionContextFence:__g10ParkingStatic.contextFence,combineStaticMotionFences:__g10ParkingStatic.combine,');
 change('main','  if(Number.isSafeInteger(S.x)&&Number.isSafeInteger(S.y)){const {results}=await l(\x60SELECT p.x,p.y,json_extract(o.detail,\'$.style\') AS style',
 '  if(S.parkingContext?.staticMotionFence)parkingFence=_xileParkingRuntime.combineParkingFences(parkingFence,_xileParkingRuntime.parkingContextFence(S.parkingContext));\n  if(Number.isSafeInteger(S.x)&&Number.isSafeInteger(S.y)){const {results}=await l(\x60SELECT p.x,p.y,json_extract(o.detail,\'$.style\') AS style');
 const reverse=body=>{const restored=new Map(body);for(const c of [...changes].reverse()){const s=restored.get(c.name);if(s.split(c.to).length!==2)throw Error('newer wiring asset detected');restored.set(c.name,s.replace(c.to,()=>c.from))}return restored};
 const restored=reverse(next);if([...parts].some(([n,s])=>restored.get(n)!==s))throw Error('full inverse failed');
 if([...next].filter(([n,s])=>s!==parts.get(n)).length!==3)throw Error('unexpected module drift');
 const after={};for(const [slot,n]of Object.entries(wireNames))after[slot]=await wireSHA(next.get(n));
 return {next,reverse,proof:{sourceOnly:true,defaultOff:true,stage,staticMapRevision:pin.revision,parent:pin,after,changed:3,inverse:true,untouchedModules:33}};
}
async function reverseOldWiredNonMotion(parts,sources){const stage='old';
 const pin=wirePins[stage];if(!pin||!(parts instanceof Map)||parts.size!==36)throw Error('exact 36 module map fixture required');
 const expected={"scene":"12c5d9181bff64e39b9bb446e7fd65a97a90cae10343b713f80ba4807eadb71e","motion":"6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3","parking":"7bac5b3da17a6b20a2059d08c486877d764e86d6cebace0673872344e8bc75c2","main":"551fed3ddcf2d02f5e72a20b06c13218c52c1b89748b1417dde0e5332b9936cd"};for(const [slot,name]of Object.entries(wireNames))if(await wireSHA(parts.get(name))!==expected[slot])throw Error('R798 source pin drift:'+slot);
 const required=['reanchor','adapter','oldMotion','newMotion','oldGateway','newGateway'];
 if(!required.every(k=>typeof sources?.[k]==='string'&&sources[k].length>100))throw Error('reviewed source texts required');
 const next=new Map(parts),changes=[];
 function change(slot,from,to){changes.push({name:wireNames[slot],from,to})}
 const a=wireCode(sources.adapter);
 const marker='const staticMotionReleaseRuntime=createStaticMotionReleaseRuntime(null);';
 if(a.split(marker).length!==2)throw Error('default-off source marker drift');
 const code=wireCode(sources.reanchor)+'\n'+a.replace(marker,'const staticMotionReleaseRuntime=createStaticMotionReleaseRuntime('+JSON.stringify(pin.revision)+');');
 const injection='const __g10StaticMotion=(()=>{const blocker=(...x)=>m4(...x),pedestrianRoadPlace=(...x)=>o4(...x);\n'+code+'\nreturn staticMotionReleaseRuntime;})();\n';
 change('scene','var T={env:{CITY_NATIONAL:"1"}};',injection+'var T={env:{CITY_NATIONAL:"1"}};');
 change('scene','async function j2(t){','async function j2(t,__staticRev=null){');
 change('scene','if(r.length>8e5)return null;if(H1?.raw===r)return H1;let A=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(r)))',
 'if(r.length>8e5)return null;const __cacheKey=__staticRev?__staticRev+"|"+r:r;if(H1?.cacheKey===__cacheKey)return H1;let A=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(__cacheKey)))');
 change('scene','return H1={raw:r,digest:A,topologyRevision:s,map:i}','return H1={raw:r,cacheKey:__cacheKey,staticMapRevision:__staticRev,digest:A,topologyRevision:s,map:i}');
 change('scene','async function w0(t){let[e,o,n,r,A]=JSON.parse(t.raw);return B1','async function w0(t){let[e,o,n,r,A]=JSON.parse(t.raw);if(t.staticMapRevision)return (await __g10StaticMotion.topology({staticMapRevision:t.staticMapRevision,epochId:e,epochAt:o,works:n,development:r,fronts:A}))?.topologyHash??null;return B1');
 change('scene','let s=await j2(A);if(!s)return null;let i=await w0(s),d=await r.prepare(p2).bind(e).first();if(!Y2(d,e,o)||!S1(A,d))return null;let c=await j2(d);if(!c||await w0(c)!==i)return null;let a=Object.freeze({source:"formal-motion-context-v1",',
 'const __release=await __g10StaticMotion.resolve(t,A),__fields=__g10StaticMotion.contextFields(__release);if(!__fields)return null;let s=await j2(A,__fields.staticMapRevision??null);if(!s)return null;let i=await w0(s),d=await r.prepare(p2).bind(e).first();if(!i||!Y2(d,e,o)||!S1(A,d)||__release.phase==="active"&&__release.topologyHash!==i)return null;const __nextRelease=await __g10StaticMotion.resolve(t,d);if(!__g10StaticMotion.equal(__release,__nextRelease))return null;let c=await j2(d,__fields.staticMapRevision??null);if(!c||await w0(c)!==i)return null;let a=Object.freeze({...__fields,');
 change('scene','let d=await j2(s);if(!d||await w0(d)!==e.topologyHash)return[];','const __release=await __g10StaticMotion.resolve(t,s);if(!__g10StaticMotion.matches(__release,e))return[];let d=await j2(s,e.staticMapRevision??null);if(!d||await w0(d)!==e.topologyHash)return[];');
 change('scene','let a=await j2(d);if(!a||await w0(a)!==e.topologyHash)return null;','const __release=await __g10StaticMotion.resolve(t,d);if(!__g10StaticMotion.matches(__release,e))return null;let a=await j2(d,e.staticMapRevision??null);if(!a||await w0(a)!==e.topologyHash)return null;');
 change('scene','readFixedInitialSceneCandidate:V5,blocker:m4,pedestrianRoadPlace:o4,footGait:f5})}','readFixedInitialSceneCandidate:V5,blocker:m4,pedestrianRoadPlace:o4,footGait:f5,staticMotionReleaseRuntime:__g10StaticMotion})}');
 change('scene','const mapped=await j2(row);','const mapped=await j2(row,__g10StaticMotion.compiledStaticMapRevision);');
 change('scene','const nextMap=await j2(next);','const nextMap=await j2(next,__g10StaticMotion.compiledStaticMapRevision);');
 // Preserve all actual server functions; tracked old source matches every
 // nonblank line in the exact packed motion block. Only blank-line formatting
 // may differ. Gateway matches the exact old source byte-for-byte.
 // Existing parking authority consumes the same static scene context; no
 // modification to commercial parking action, price, asset, or rail identity.
 change('parking','function _o(t,e=null){','function __g10StaticParkingContextFence(p){if(!p?.staticMotionFence)return null;if(typeof $2?.staticMotionContextFence!=="function")throw Error("static parking release binding unavailable");return $2.staticMotionContextFence(p)}function __g10StaticParkingCombine(a,b){if(!b)return a??null;if(typeof $2?.combineStaticMotionFences!=="function")throw Error("static parking release binding unavailable");return $2.combineStaticMotionFences(a,b)}function _o(t,e=null){');
 change('parking','throw Error("invalid parking proof fence");return{sql:','throw Error("invalid parking proof fence");let __old={sql:');
 change('parking','...t.position,...e===null?[]:[e]]}}var e2=','...t.position,...e===null?[]:[e]]};return __g10StaticParkingCombine(__old,__g10StaticParkingContextFence(t))}var e2=');
 change('parking','arrivedAt:s.arrivedAt,...h},map:c.map}}export{','arrivedAt:s.arrivedAt,...h,...(c.staticMotionFence?{staticMotionFence:c.staticMotionFence}:{})},map:c.map}}export{__g10StaticParkingContextFence as parkingContextFence,__g10StaticParkingCombine as combineParkingFences,');
 // Existing shared Worker integration candidate (one authority binding and
 // one proof→existing CAS fence addition); never replace its world/ledger.
 change('main','runtime.bindRegisteredDepotChooser(_xileRescueDepotBay);runtime.bindParkingAuthority({',
 'runtime.bindRegisteredDepotChooser(_xileRescueDepotBay);const __g10ParkingStatic=(await import("./pop-formal-local-scene-runtime.mjs")).createFormalLocalSceneRuntime().staticMotionReleaseRuntime;runtime.bindParkingAuthority({staticMotionContextFence:__g10ParkingStatic.contextFence,combineStaticMotionFences:__g10ParkingStatic.combine,');
 change('main','  if(Number.isSafeInteger(S.x)&&Number.isSafeInteger(S.y)){const {results}=await l(\x60SELECT p.x,p.y,json_extract(o.detail,\'$.style\') AS style',
 '  if(S.parkingContext?.staticMotionFence)parkingFence=_xileParkingRuntime.combineParkingFences(parkingFence,_xileParkingRuntime.parkingContextFence(S.parkingContext));\n  if(Number.isSafeInteger(S.x)&&Number.isSafeInteger(S.y)){const {results}=await l(\x60SELECT p.x,p.y,json_extract(o.detail,\'$.style\') AS style');
 for(const c of [...changes].reverse()){const q=next.get(c.name);if(q.split(c.to).length!==2)throw Error('reverse anchor drift');const n=q.replace(c.to,()=>c.from);if(n.split(c.from).length!==2||n.replace(c.from,()=>c.to)!==q)throw Error('reverse not exact');next.set(c.name,n)}
 for(const [slot,name]of Object.entries(wireNames))if(await wireSHA(next.get(name))!==(slot==='motion'?expected.motion:pin[slot]))throw Error('R797 partial base pin drift:'+slot);
 return next;
}
export async function composeR798ToRoad705AndStaticMotion(parts,sources,roadExpected,receipt,composeRoad705,composeRoad705Fixture){const bare=await reverseOldWiredNonMotion(parts,sources),road=receipt?await composeRoad705(bare,roadExpected,receipt):await composeRoad705Fixture(bare,roadExpected),target=await composeWiredNonMotion(road.next,'next',sources),oldRestored=await composeWiredNonMotion(bare,'old',sources);if([...parts].some(([k,s])=>oldRestored.next.get(k)!==s))throw Error('R798 exact recovery failed');return {next:target.next,road:road.proof,wiring:target.proof,exactR798Recovery:true,existingMotionPreserved:true,partialBareSourceOnly:true}}
async function reverseNextWiredNonMotion(parts,sources){const stage='next';
 const pin=wirePins[stage];if(!pin||!(parts instanceof Map)||parts.size!==36)throw Error('exact 36 module map fixture required');
 const expected={"scene":"6e8dde998c6f850ebb86f324401a71234e520fa7efec6a311c5d6c2253282ae0","motion":"6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3","parking":"a142de72d9e815dacc72e6b504a31a1ff2a5bb74c9feee2efd18f294a6a0b685","main":"8da0697744f2f4bbadeda7fc85cac98c8463c17c21aeae895ee982b1532bac0b"};for(const [slot,name]of Object.entries(wireNames))if(await wireSHA(parts.get(name))!==expected[slot])throw Error('R799 source pin drift:'+slot);
 const required=['reanchor','adapter','oldMotion','newMotion','oldGateway','newGateway'];
 if(!required.every(k=>typeof sources?.[k]==='string'&&sources[k].length>100))throw Error('reviewed source texts required');
 const next=new Map(parts),changes=[];
 function change(slot,from,to){changes.push({name:wireNames[slot],from,to})}
 const a=wireCode(sources.adapter);
 const marker='const staticMotionReleaseRuntime=createStaticMotionReleaseRuntime(null);';
 if(a.split(marker).length!==2)throw Error('default-off source marker drift');
 const code=wireCode(sources.reanchor)+'\n'+a.replace(marker,'const staticMotionReleaseRuntime=createStaticMotionReleaseRuntime('+JSON.stringify(pin.revision)+');');
 const injection='const __g10StaticMotion=(()=>{const blocker=(...x)=>m4(...x),pedestrianRoadPlace=(...x)=>o4(...x);\n'+code+'\nreturn staticMotionReleaseRuntime;})();\n';
 change('scene','var T={env:{CITY_NATIONAL:"1"}};',injection+'var T={env:{CITY_NATIONAL:"1"}};');
 change('scene','async function j2(t){','async function j2(t,__staticRev=null){');
 change('scene','if(r.length>8e5)return null;if(H1?.raw===r)return H1;let A=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(r)))',
 'if(r.length>8e5)return null;const __cacheKey=__staticRev?__staticRev+"|"+r:r;if(H1?.cacheKey===__cacheKey)return H1;let A=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(__cacheKey)))');
 change('scene','return H1={raw:r,digest:A,topologyRevision:s,map:i}','return H1={raw:r,cacheKey:__cacheKey,staticMapRevision:__staticRev,digest:A,topologyRevision:s,map:i}');
 change('scene','async function w0(t){let[e,o,n,r,A]=JSON.parse(t.raw);return B1','async function w0(t){let[e,o,n,r,A]=JSON.parse(t.raw);if(t.staticMapRevision)return (await __g10StaticMotion.topology({staticMapRevision:t.staticMapRevision,epochId:e,epochAt:o,works:n,development:r,fronts:A}))?.topologyHash??null;return B1');
 change('scene','let s=await j2(A);if(!s)return null;let i=await w0(s),d=await r.prepare(p2).bind(e).first();if(!Y2(d,e,o)||!S1(A,d))return null;let c=await j2(d);if(!c||await w0(c)!==i)return null;let a=Object.freeze({source:"formal-motion-context-v1",',
 'const __release=await __g10StaticMotion.resolve(t,A),__fields=__g10StaticMotion.contextFields(__release);if(!__fields)return null;let s=await j2(A,__fields.staticMapRevision??null);if(!s)return null;let i=await w0(s),d=await r.prepare(p2).bind(e).first();if(!i||!Y2(d,e,o)||!S1(A,d)||__release.phase==="active"&&__release.topologyHash!==i)return null;const __nextRelease=await __g10StaticMotion.resolve(t,d);if(!__g10StaticMotion.equal(__release,__nextRelease))return null;let c=await j2(d,__fields.staticMapRevision??null);if(!c||await w0(c)!==i)return null;let a=Object.freeze({...__fields,');
 change('scene','let d=await j2(s);if(!d||await w0(d)!==e.topologyHash)return[];','const __release=await __g10StaticMotion.resolve(t,s);if(!__g10StaticMotion.matches(__release,e))return[];let d=await j2(s,e.staticMapRevision??null);if(!d||await w0(d)!==e.topologyHash)return[];');
 change('scene','let a=await j2(d);if(!a||await w0(a)!==e.topologyHash)return null;','const __release=await __g10StaticMotion.resolve(t,d);if(!__g10StaticMotion.matches(__release,e))return null;let a=await j2(d,e.staticMapRevision??null);if(!a||await w0(a)!==e.topologyHash)return null;');
 change('scene','readFixedInitialSceneCandidate:V5,blocker:m4,pedestrianRoadPlace:o4,footGait:f5})}','readFixedInitialSceneCandidate:V5,blocker:m4,pedestrianRoadPlace:o4,footGait:f5,staticMotionReleaseRuntime:__g10StaticMotion})}');
 change('scene','const mapped=await j2(row);','const mapped=await j2(row,__g10StaticMotion.compiledStaticMapRevision);');
 change('scene','const nextMap=await j2(next);','const nextMap=await j2(next,__g10StaticMotion.compiledStaticMapRevision);');
 // Preserve all actual server functions; tracked old source matches every
 // nonblank line in the exact packed motion block. Only blank-line formatting
 // may differ. Gateway matches the exact old source byte-for-byte.
 // Existing parking authority consumes the same static scene context; no
 // modification to commercial parking action, price, asset, or rail identity.
 change('parking','function _o(t,e=null){','function __g10StaticParkingContextFence(p){if(!p?.staticMotionFence)return null;if(typeof $2?.staticMotionContextFence!=="function")throw Error("static parking release binding unavailable");return $2.staticMotionContextFence(p)}function __g10StaticParkingCombine(a,b){if(!b)return a??null;if(typeof $2?.combineStaticMotionFences!=="function")throw Error("static parking release binding unavailable");return $2.combineStaticMotionFences(a,b)}function _o(t,e=null){');
 change('parking','throw Error("invalid parking proof fence");return{sql:','throw Error("invalid parking proof fence");let __old={sql:');
 change('parking','...t.position,...e===null?[]:[e]]}}var e2=','...t.position,...e===null?[]:[e]]};return __g10StaticParkingCombine(__old,__g10StaticParkingContextFence(t))}var e2=');
 change('parking','arrivedAt:s.arrivedAt,...h},map:c.map}}export{','arrivedAt:s.arrivedAt,...h,...(c.staticMotionFence?{staticMotionFence:c.staticMotionFence}:{})},map:c.map}}export{__g10StaticParkingContextFence as parkingContextFence,__g10StaticParkingCombine as combineParkingFences,');
 // Existing shared Worker integration candidate (one authority binding and
 // one proof→existing CAS fence addition); never replace its world/ledger.
 change('main','runtime.bindRegisteredDepotChooser(_xileRescueDepotBay);runtime.bindParkingAuthority({',
 'runtime.bindRegisteredDepotChooser(_xileRescueDepotBay);const __g10ParkingStatic=(await import("./pop-formal-local-scene-runtime.mjs")).createFormalLocalSceneRuntime().staticMotionReleaseRuntime;runtime.bindParkingAuthority({staticMotionContextFence:__g10ParkingStatic.contextFence,combineStaticMotionFences:__g10ParkingStatic.combine,');
 change('main','  if(Number.isSafeInteger(S.x)&&Number.isSafeInteger(S.y)){const {results}=await l(\x60SELECT p.x,p.y,json_extract(o.detail,\'$.style\') AS style',
 '  if(S.parkingContext?.staticMotionFence)parkingFence=_xileParkingRuntime.combineParkingFences(parkingFence,_xileParkingRuntime.parkingContextFence(S.parkingContext));\n  if(Number.isSafeInteger(S.x)&&Number.isSafeInteger(S.y)){const {results}=await l(\x60SELECT p.x,p.y,json_extract(o.detail,\'$.style\') AS style');
 for(const c of [...changes].reverse()){const q=next.get(c.name);if(q.split(c.to).length!==2)throw Error('reverse anchor drift');const n=q.replace(c.to,()=>c.from);if(n.split(c.from).length!==2||n.replace(c.from,()=>c.to)!==q)throw Error('reverse not exact');next.set(c.name,n)}
 for(const [slot,name]of Object.entries(wireNames))if(await wireSHA(next.get(name))!==(slot==='motion'?expected.motion:pin[slot]))throw Error('road705 partial base pin drift:'+slot);
 return next;
}

async function reverseRoadForOldWired(parts,expected){
 const out=new Map(parts);let main=out.get('worker.js');if(await sha(main)!=='7f04f8ec818208ec385e4e872e99f79428d216d73d98604763194ed7d542222e')throw Error('road parent drift');
 const assets=new Map();for(const m of main.matchAll(pat))assets.set(m[1],{raw:m[0],b64:m[2]});if(assets.size!==expected.assetCount)throw Error('asset count');
 for(const [name,hash]of Object.entries(expected.assets)){const obj=assets.get(name);if(!obj)throw Error('missing asset');let text=await dec(obj.b64);text=text.replaceAll('-'+token,'');
 if(name===anchor){const injected=geometry()+clientMount;if(text.split(clientNew).length!==2||text.split(injected).length!==2)throw Error('client inverse anchor');text=text.replace(clientNew,clientOld).replace(injected,clientMount)}
 if(await sha(text)!==hash)throw Error('raw asset inverse drift:'+name);const b64=await enc(text),slot='"'+name+'":"'+b64+'"';if(main.split(obj.raw).length!==2)throw Error('asset uniqueness');main=main.replace(obj.raw,slot);
 }
 const reconstructedMainSHA=await sha(main);
 for(const [name,hash]of Object.entries(expected.servers)){const pair=patchServer(name,servers[name].old),p=out.get(name);if(p.split(pair.after).length!==2)throw Error('server inverse anchor:'+name);const next=p.replace(pair.after,()=>pair.before);if(await sha(next)!==hash)throw Error('server inverse drift:'+name);out.set(name,next)}
 out.set('worker.js',main);return {out,reconstructedMainSHA,exactMain:reconstructedMainSHA===expected.mainSha};
}
export async function reconstructOldWiredFromR799(parts,sources,expected){
 const roadBare=await reverseNextWiredNonMotion(parts,sources),r=await reverseRoadForOldWired(roadBare,expected);
 if(!r.exactMain)return {exact:false,reconstructedMainSHA:r.reconstructedMainSHA,reason:'gzip bytes differ despite uncompressed asset pins'};
 const old=await composeWiredNonMotion(r.out,'old',sources),forward=await composeR798ToRoad705AndStaticMotion(old.next,sources,expected,null,composeRoad705,composeRoad705Fixture);
 if([...parts].some(([k,v])=>forward.next.get(k)!==v))throw Error('R799 round trip inverse failed');
 return {exact:true,old:old.next,publicScenes:{oldSource:r.out.get(wireNames.scene),newSource:roadBare.get(wireNames.scene)},proof:old.proof,exactTargetRoundTrip:true,unchangedMotion:true};
}
