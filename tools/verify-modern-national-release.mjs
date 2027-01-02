// Source/artifact-only release gate. Never deploys or operates the game.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const modernMain='world63-map296-entry.mjs';
const required=[modernMain,'worker.js','world63-map296-runtime.mjs'];
const canonicalOrigin='https://xn--fjqs1p.shop';
const must=(ok,reason)=>{if(!ok)throw Error('Modern national release blocked: '+reason)};
const strings=x=>Array.isArray(x)&&x.every(s=>typeof s==='string'&&s.length>0);

export function assertModernUploadEnvelope(metadata,moduleNames,bundle){
 must(metadata&&metadata.main_module===modernMain,'main_module must be '+modernMain+'; worker.js is legacy fallback only');
 must(strings(moduleNames)&&new Set(moduleNames).size===moduleNames.length&&required.every(n=>moduleNames.includes(n)),
  'exact unique multipart module names and all three owner modules required');
 const revision=bundle?.pin?.revision,prefix=bundle?.browser?.prefix,links=bundle?.browser?.links;
 must(typeof revision==='string'&&/^xl-map-[0-9]{2,}-[a-f0-9]{12,64}$/.test(revision)&&
  prefix==='/world63-assets/national/'+revision+'/'&&strings(links)&&
  new Set(links).size===links.length,'signed browser revision/prefix/links required');
 const scripts=links.filter(x=>x.startsWith(prefix+'city2d.js?')&&x.length>prefix.length+10);
 must(scripts.length===1,'single signed modern game entry script required');
 return Object.freeze({sourceOnly:true,releaseAuthorized:false,officialQa:false,mainModule:modernMain,revision,entryScript:scripts[0]});
}


// The older script versions endpoint omits main_module; always provide the
// sanitized response from the immutable modern Workers version resource.
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
export function assertCloudActiveModernVersion({expectedVersion,deployment,modernVersion}={}){
 must(uuid(expectedVersion)&&uuid(deployment?.id),'exact expected version and actual deployment required');
 const active=deployment.versions;
 must(Array.isArray(active)&&active.length===1&&active[0].version_id===expectedVersion&&active[0].percentage===100,
  'actual single 100% deployment must match expected version');
 must(modernVersion?.id===expectedVersion&&modernVersion.main_module===modernMain,
  'immutable modern version main_module missing, mismatched or legacy');
 return Object.freeze({verifiedVersion:expectedVersion,verifiedMain:modernMain,deployment:deployment.id,
  sourceOnly:true,officialQa:false,releaseAuthorized:false});
}
export function assertCloudSourceProvenance({expectedVersion,deployment,modernVersion,latestVersion,latestVersionAfter,sourceVersion,sourceMethod}={}){
 const proof=assertCloudActiveModernVersion({expectedVersion,deployment,modernVersion});
 must(uuid(latestVersion?.id)&&sourceVersion===expectedVersion,'exact source and latest version IDs required; source must match active baseline');
 must(sourceMethod==='immutable-version-modules'||sourceMethod==='latest-content-v2','recognized exact source retrieval method required');
 if(sourceMethod==='latest-content-v2')must(latestVersion.id===expectedVersion&&latestVersionAfter?.id===expectedVersion,
  'active/latest mismatch: content/v2 must be bracketed by matching latest IDs; prefer immutable active-version modules');
 return Object.freeze({...proof,exactSourceVersion:sourceVersion,sourceMethod,latestVersion:latestVersion.id});
}

// The publisher must collect these facts from the actual authorized official
// response/DOM and active deployment, not manufacture them from this function.
// A successful route check is NOT gameplay acceptance or release authorization.
export function assertOfficialModernEntry(uploadProof,evidence){
 must(uploadProof?.mainModule===modernMain&&uploadProof?.sourceOnly===true&&uploadProof?.officialQa===false,
  'verified upload envelope required');
 let page;try{page=new URL(evidence?.pageUrl)}catch{throw Error('Modern national release blocked: actual official page URL required')}
 must(page.origin===canonicalOrigin&&page.pathname==='/open-world','ordinary primary official page required');
 must(typeof evidence?.expectedVersion==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(evidence.expectedVersion)&&
  evidence.actualVersion===evidence.expectedVersion&&evidence.activePercent===100,'actual active version must match 100% deployment');
 must(evidence.mapHeader===uploadProof.revision&&evidence.bindingRevision===uploadProof.revision,
  'actual X-World63-Map header and nationalMapBinding pin must match signed revision');
 must(strings(evidence.scriptUrls),'actual DOM script URLs required');
 const scripts=evidence.scriptUrls.map(s=>{try{return new URL(s,page).href}catch{return ''}});
 const expected=new URL(uploadProof.entryScript,page).href;
 must(scripts.filter(x=>x===expected).length===1,'actual signed modern script absent');
 must(!scripts.some(x=>{try{const u=new URL(x);return u.origin===canonicalOrigin&&u.pathname==='/world63-assets/city2d.js'}catch{return false}}),
  'legacy map script present; invalidate old-map gameplay evidence');
 return Object.freeze({modernEntryEvidenceAccepted:true,gameplayAccepted:false,releaseAuthorized:false,
  version:evidence.actualVersion,revision:uploadProof.revision,entryScript:expected});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [mode,input]=process.argv.slice(2);
  must(['upload','official-entry','cloud-active','cloud-source'].includes(mode)&&input,'usage: node tools/verify-modern-national-release.mjs upload|official-entry|cloud-active|cloud-source <evidence.json>');
  const data=JSON.parse(readFileSync(input,'utf8'));
  if(mode==='cloud-active'||mode==='cloud-source')console.log(JSON.stringify(mode==='cloud-active'?assertCloudActiveModernVersion(data):assertCloudSourceProvenance(data),null,2));
  else {const upload=assertModernUploadEnvelope(data.metadata,data.moduleNames,data.bundle);
    console.log(JSON.stringify(mode==='upload'?upload:assertOfficialModernEntry(upload,data.evidence),null,2));}
 }catch(error){console.error(error.message);process.exitCode=1}
}
