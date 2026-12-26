// Offline exact host patch. Runs only against a pinned SHA, never deploys.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
const endpoint='/api/world/world63/pop-manufacturing-pilot';
const anchor='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
const page='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>工业制造试点</title><style>body{font:16px system-ui;margin:0;background:#edf2f6;color:#182435}main{max-width:740px;margin:auto;padding:16px}h1{font-size:24px}h2{font-size:19px}article{padding:14px;margin:12px 0;background:white;border:1px solid #ced8e1;border-radius:10px}p{margin:8px 0;overflow-wrap:anywhere}button{font:inherit;min-height:44px;margin:4px;padding:8px 14px;white-space:normal;max-width:100%;border:1px solid #416381;background:#f8fafc;border-radius:6px;color:#182435}button:disabled{opacity:.5}</style></head><body><main id="mfg-pilot-root"></main><script type="module" src="'+endpoint+'/panel.js"></script></body></html>';
export function patchManufacturingHost(input,panel,{expectedHash}={}){
 if(!expectedHash||sha(input)!==expectedHash||input.includes(endpoint)||input.split(anchor).length!==2||typeof panel!=='string'||!panel.includes('mountManufacturingPanel'))throw Error('exact input mismatch or already patched');
 const hook=anchor+`if(["${endpoint}","${endpoint}/page","${endpoint}/panel.js"].includes(i.pathname)){if(!o?.WORLD63_POP_MFG_UID||o?.WORLD63_POP_MFG_ACTIVE!=="isolated-nonplayer-v1"||!o?.POP_MFG_PILOT_DB?.prepare)return cp();try{const U=await A2(r,o);if(typeof U!=="string"||U!==o.WORLD63_POP_MFG_UID)return cp();const M=await import("./pop-manufacturing-runtime.mjs"),H=M.protectedManufacturing({authorize:A2});if(i.pathname==="${endpoint}")return await H(r,o);if(!["GET","HEAD"].includes(r.method)||i.search)return cp();const url=new URL(r.url);url.pathname="${endpoint}";const headers=new Headers(r.headers);headers.set("X-Xile-Map-Mode","national-63");const probe=await H(new Request(url,{headers}),o);if(!probe.ok||!(await probe.json()).pilot?.ok)return cp();const js=i.pathname.endsWith("/panel.js");return new Response(r.method==="HEAD"?null:js?${JSON.stringify(panel)}:${JSON.stringify(page)},{headers:{"Content-Type":js?"text/javascript; charset=utf-8":"text/html; charset=utf-8","Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}})}catch{return j0("独立工业制造试点暂不可用。",503)}}`;
 const main=input.replace(anchor,()=>hook);if(main.replace(hook,()=>anchor)!==input)throw Error('non-target host delta');
 return {main,delta:[[input.indexOf(anchor),anchor.length,hook]],report:{old:sha(input),main:sha(main),panel:sha(panel),route:endpoint,assetDelta:0,onlyOneHostInsertion:true,oldModuleChanges:0}};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [input,output,panel,expectedHash]=process.argv.slice(2);
 const x=patchManufacturingHost(readFileSync(input,'utf8'),readFileSync(panel,'utf8'),{expectedHash});writeFileSync(output,x.main);writeFileSync(output+'.json',JSON.stringify(x.report));writeFileSync(output+'.delta.json',JSON.stringify(x.delta));console.log(JSON.stringify(x.report));
}
