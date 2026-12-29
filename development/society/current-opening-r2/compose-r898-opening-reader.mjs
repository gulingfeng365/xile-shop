// Source-only composer. Takes just the exact verified R898 worker main and
// existing stats module; no upload, network, execution or mutation of binding.
const MAIN='3544d0f03cf2b0ac4893cd3374ddc04e44084584cced3dcd25bb2fac9155a4db';
const STATS='84efdbf0cb5ddd99cf8e8f5e665147ede89627d449ae135de6252ee9d2f86abf';
const MANIFEST='14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd';
const moduleName='national-opening-r2-reader.mjs';
const dispatch='if(s&&i.searchParams.getAll("feed").includes("national-statistics")){try{const M=await import("./world63-statistics-runtime.mjs");return await M.fetchNationalStatistics(r,o,{authorize:A2,readClock:m2,readIncome:async env=>{const C=await XileFormalC38(),H=await C.readFormalC38Bridge(env),c38Summary=await H?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);if(c38Summary){const {initialIncomeEncoded:incomeEncoded}=await import("./pop-formal-income-runtime.mjs");return {c38Summary,incomeEncoded}}}})}catch{return Response.json({ok:false,error:"统计局暂不可用。"},{status:503,headers:{"Cache-Control":"private, no-store"}})}}';
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('dispatch not unique');return source.replace(before,()=>after)};
export async function composeR898CurrentOpeningReader({main,statisticsSource,closureHash,remoteSealConfirmed}={}){
 if(remoteSealConfirmed!==true||typeof closureHash!=='string'||!/^[a-f0-9]{64}$/.test(closureHash)||
  typeof main!=='string'||typeof statisticsSource!=='string'||await hash(main)!==MAIN||await hash(statisticsSource)!==STATS||
  !main.includes('(await XileFormalWorldCatchup()).inspect(e)')||main.includes(moduleName))
  throw Error('exact R898 baseline and authorized final remote closure required');
 const seal=JSON.stringify({manifestHash:MANIFEST,closureHash});
 // Preserve the actual original protected GET response. Only an already
 // successful owner economy response can be optionally extended. Leaving
 // the original report unchanged on error is intentional. No extra public
 // selector, no catchup writes, no account/data/clock changes.
 const patched=once(dispatch,'return await M.fetchNationalStatistics','const __xOpeningReport=await M.fetchNationalStatistics');
 const insert=';if(r.method==="GET"&&i.searchParams.getAll("section").length===1&&i.searchParams.get("section")==="economy"&&__xOpeningReport.ok&&o.XILE_CURRENT_LIFE_R2){try{const __xOpeningActor=await A2(r,o);if(typeof __xOpeningActor==="string"&&__xOpeningActor===o.XILE_OWNER_UID){const __xOpeningModel=await import("./'+moduleName+'");const __xOpeningReader=__xOpeningModel.createNationalOpeningOwnerReader({authorize:A2,readProcessedHead:async e=>(await XileFormalWorldCatchup()).inspect(e),confirmedRemoteSeal:Object.freeze('+seal+')},__xOpeningModel.nationalOpeningReadAuthority);const __xOpeningBody=await __xOpeningReport.clone().json();const __xOpeningView=await __xOpeningReader.forStatistics({request:r,env:o,actor:__xOpeningActor,report:__xOpeningBody});if(__xOpeningView){const __xOpeningHeaders=new Headers(__xOpeningReport.headers);__xOpeningHeaders.delete("Content-Length");__xOpeningHeaders.delete("ETag");return Response.json({...__xOpeningBody,anonymousCurrentOpeningModel:__xOpeningView},{status:__xOpeningReport.status,headers:__xOpeningHeaders})}}}catch{}}return __xOpeningReport';
 const replacement=once(patched,')}catch{return Response.json({ok:false,error:"统计局暂不可用。',' )'+insert+'}catch{return Response.json({ok:false,error:"统计局暂不可用。');
 const next=once(main,dispatch,replacement);
 if(once(next,replacement,dispatch)!==main)throw Error('unrelated main bytes changed');
 return {main:next,mainSHA:await hash(next),originalMainSHA:MAIN,originalStatisticsSHA:STATS,
  unchangedStatisticsModule:true,moduleName,addedBindingCandidate:{type:'r2_bucket',name:'XILE_CURRENT_LIFE_R2',bucket_name:'xile-current-life-v1-393539cd'},
  originalBindingsPreserved:true,originalCronPreserved:true,seal:{manifestHash:MANIFEST,closureHash},deployed:false};
}
