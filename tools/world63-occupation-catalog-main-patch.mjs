// Patch an exact verified live packed asset set; no mutation/authorization logic.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
const panelPath='/city2d-occupation-panel.js',catalogPath='/city2d-occupation-catalog.js';
const assetPattern=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const packed=s=>gzipSync(s,{level:9}).toString('base64');
const assets=s=>new Map([...s.matchAll(assetPattern)].map(m=>[m[1],m[2]]));
export function patchOccupationCatalog(main,panel,catalog,expectedMain){
 if(sha(main)!==expectedMain)throw Error('active artifact changed');
 const old=assets(main),before=old.get(panelPath);if(!before||old.has(catalogPath))throw Error('asset anchors changed');
 if(sha(gunzipSync(Buffer.from(before,'base64')))!=='30ea74ef2ca5e1398c79a6536aa3fdbc20727fb02350af47a4f5482a87637b54')throw Error('prior occupation panel changed');
 if(!panel.startsWith("import {additionalOccupationCatalog} from './city2d-occupation-catalog.js';")||!catalog.includes('export const additionalOccupationCatalog='))throw Error('directory module missing');
 const anchor=JSON.stringify(panelPath)+':'+JSON.stringify(before);
 if(main.split(anchor).length!==2)throw Error('ambiguous panel entry');
 const replacement=JSON.stringify(panelPath)+':'+JSON.stringify(packed(panel))+','+JSON.stringify(catalogPath)+':'+JSON.stringify(packed(catalog));
 const result=main.replace(anchor,()=>replacement),next=assets(result);
 if(next.size!==old.size+1||[...old].some(([k,v])=>k!==panelPath&&next.get(k)!==v)||result.replace(replacement,anchor)!==main)throw Error('unexpected compiled delta');
 return {result,report:{priorMain:sha(main),main:sha(result),panelSha:sha(panel),catalogSha:sha(catalog),priorAssets:old.size,assets:next.size,unchanged:old.size-1,mutationActionsChanged:0}};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [input,out,panel,catalog,expected]=process.argv.slice(2);
 const {result,report}=patchOccupationCatalog(readFileSync(input,'utf8'),readFileSync(panel,'utf8'),readFileSync(catalog,'utf8'),expected);
 writeFileSync(out,result);console.log(JSON.stringify(report,null,2));
}
