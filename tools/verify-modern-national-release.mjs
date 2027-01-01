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
  must(['upload','official-entry'].includes(mode)&&input,'usage: node tools/verify-modern-national-release.mjs upload|official-entry <evidence.json>');
  const data=JSON.parse(readFileSync(input,'utf8'));
  const upload=assertModernUploadEnvelope(data.metadata,data.moduleNames,data.bundle);
  console.log(JSON.stringify(mode==='upload'?upload:assertOfficialModernEntry(upload,data.evidence),null,2));
 }catch(error){console.error(error.message);process.exitCode=1}
}
