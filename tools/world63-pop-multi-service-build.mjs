// Offline-only bundler. Imports only enabled sectors, so existing sectors do not wait
// for unrelated PRs. There is no default binding or fake scene owner.
import {build} from 'esbuild';import {fileURLToPath,pathToFileURL} from 'node:url';import {writeFileSync} from 'node:fs';
const cores={
 utility:['utility-maintenance','municipalUtilityPilot'],hospitality:['hospitality-owner','createHospitalityOwner'],research:['research-owner','createResearchOwner'],
 logistics:['logistics-owner','createLogisticsServiceOwner'],
 construction:['construction-floor','maintenancePilot'],admin:['admin-counter','adminCounter'],judicial:['judicial-case','judicialPilot'],finance:['finance-reconcile','financePilot'],
 media:['media-owner','createMediaServiceOwner'],manufacturing:['multi-service-manufacturing','createManufacturingServiceOwner']};
const dir=fileURLToPath(new URL('../development/society/',import.meta.url));
export async function bundle(sectors){
 if(!Array.isArray(sectors)||!sectors.length||new Set(sectors).size!==sectors.length||sectors.some(k=>typeof k!=='string'||!Object.hasOwn(cores,k)))throw Error('exact approved sector list required');
 const imports=sectors.map(n=>'import {'+cores[n][1]+' as '+n+'} from "./world63-pop-'+cores[n][0]+'.mjs";').join('\n');
 const panelImports=sectors.includes('utility')?'\nimport {utilityPanel} from "./world63-pop-utility-panel.mjs";const panels={utility:utilityPanel};':'\nconst panels={};';
 const src=imports+panelImports+'\nimport {multiServiceGateway} from "./world63-pop-multi-service-gateway.mjs";\nconst owners={'+sectors.join(',')+'};export function fetchMultiService(req,env,authorize){return multiServiceGateway({owners,authorize,panels})(req,env)}';
 const b=await build({stdin:{contents:src,resolveDir:dir,sourcefile:'multi-runtime-entry.mjs'},bundle:true,minify:false,format:'esm',platform:'browser',target:'es2022',write:false,define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}});
 return b.outputFiles[0].text;
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const [out,...sectors]=process.argv.slice(2);writeFileSync(out,await bundle(sectors),{flag:'wx'});}
