import {pickIncomeProjection,TARGET} from './world63-c38-income-distribution.mjs';
const D='284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9',C='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',M='abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde',A='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280';
const H='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',Vary:'Cookie'};
const bad=(reason,status)=>Response.json({ok:false,reason,model:true,writes:0},{status,headers});
const qValid=p=>p?.manifestId===M&&p.sourceCatalogManifest===C&&p.sourceIdentityRoot===H&&p.allocationHash===A&&p.population===25000000&&p.aliasOnly===true&&p.authorizesAssets===false&&p.authorizesEmployment===false;
// Cache at most one verified archive and one pending decode. A different
// source must pass all checks itself, even while an earlier read is running.
let verifiedArchive=null,pendingArchive=null;
function freezeIncome(value){
 if(value&&typeof value==='object'){
  for(const child of Object.values(value))freezeIncome(child);
  Object.freeze(value);
 }
 return value;
}
async function decodeIncome(source){
 try{
  const src=Uint8Array.from(atob(source),c=>c.charCodeAt(0));
  const stream=new Blob([src]).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw=await new Response(stream).arrayBuffer();
  if(raw.byteLength!==1556514)return null;
  const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('');
  if(h!==D)return null;
  const data=JSON.parse(new TextDecoder().decode(raw));
  return pickIncomeProjection(data)?freezeIncome(data):null;
 }catch{return null}
}
export async function readIncomeAggregate(encoded){
 if(typeof encoded!=='string'||encoded.length>1000000)return null;
 const source=encoded.trim();if(!source)return null;
 if(verifiedArchive?.source===source)return verifiedArchive.data;
 if(pendingArchive?.source===source)return pendingArchive.read;
 const job=pendingArchive={source,read:decodeIncome(source)};
 const data=await job.read;
 if(pendingArchive===job){
  pendingArchive=null;
  if(data)verifiedArchive={source,data};
 }
 return data;
}
// GET-only persisted-world authorization snapshot. The caller already resolved
// a current session through the original authorize function. Do not read the
// display clock or bank state for historical initial-income model reads. No mutation
// owner receives this object; existing action authorization remains unchanged.
async function readCommittedIncomeReadAuthority(env,uid){
 if(typeof uid!=='string'||!uid||!env?.XILE_DB?.prepare)return null;
 try{
  const r=await env.XILE_DB.prepare(`SELECT u.id uid,w.version,json_extract(w.body,'$.now') processedMs
    FROM users u CROSS JOIN society_world w WHERE u.id=? AND w.singleton=1
    AND json_valid(w.body) AND json_extract(w.body,'$.format')=2
    AND json_type(w.body,'$.now')='integer'`).bind(uid).first();
  return r?.uid===uid&&Number.isSafeInteger(r.version)&&r.version>0&&Number.isSafeInteger(r.processedMs)&&r.processedMs>=0
   ?Object.freeze({ok:true,uid,world:Object.freeze({version:r.version,processedMs:r.processedMs})}):null;
 }catch{return null}
}
export async function fetchFormalInitialIncome(request,env,{authorize,readAuthority,readC38Summary,encoded}={}){const u=new URL(request.url);if(u.pathname!=='/api/world/world63/society')return bad('route',404);if(request.method!=='GET')return bad('read-only',405);if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||request.headers.get('X-Xile-Map-Mode')!=='national-63')return bad('formal-scope',403);const qs=u.searchParams;if(qs.get('feed')!=='occupation-initial-income'||[...qs.keys()].some(k=>!['feed','city','district','area'].includes(k))||[...qs.keys()].some(k=>qs.getAll(k).length!==1)||(qs.has('city')&&qs.has('district')))return bad('query',400);
const query={area:qs.get('area')??'all'};if(qs.has('city')){if(!/^(0|[1-9][0-9]?)$/.test(qs.get('city'))||+qs.get('city')>62)return bad('city',400);query.city=+qs.get('city')}if(qs.has('district')){if(!/^[A-Z0-9-]{3,40}$/.test(qs.get('district')))return bad('district',400);query.district=qs.get('district')}
try{const uid=await authorize?.(request,env);if(uid instanceof Response)return uid;if(typeof uid!=='string'||!uid)return bad('authentication',401);const authority=await readCommittedIncomeReadAuthority(env,uid);if(!authority?.ok||authority.uid!==uid||!Number.isSafeInteger(authority.world?.version))return bad('authority',409);if(!qValid(await readC38Summary?.(env)))return bad('historical-source-mismatch',409);const data=await readIncomeAggregate(encoded),view=pickIncomeProjection(data,query);if(!view)return bad('unknown-model-geography',404);return Response.json({ok:true,domain:'world63-c38-initial-income-v1',query,model:true,initialSnapshot:true,snapshotTimeBasis:'historical-initial-model',displayClockRequired:false,authorityWorldVersion:authority.world.version,currency:TARGET.currency,coverage:{population:25000000,households:13227834,source:'historical C38 model + authorized geographical allocation',formalIncome:null,actualEmployment:null,actualUnemployment:null,wealth:null},nationalCalibration:data.calibration,reference:TARGET,aggregate:view,writes:0,productionLedgerChanged:false},{headers})}catch{return bad('read-unavailable',503)}}
