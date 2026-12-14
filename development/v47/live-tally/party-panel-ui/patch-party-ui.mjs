import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const files=Object.fromEntries(['html','js','css'].map(ext=>[ext,new URL('party-panel.'+ext,import.meta.url)]));
export function patchPartyUi(source,{html,js,css}){
 const binding=/const PARTY_HTML=("(?:(?:\\.)|[^"\\])*"),PARTY_SCRIPT=("(?:(?:\\.)|[^"\\])*");/gs;
 const matches=[...source.matchAll(binding)];
 if(matches.length!==1)throw Error('party_ui_declaration_not_unique');
 const old=matches[0];
 if(!JSON.parse(old[1]).includes('id="xile-game-party-registry"')||!JSON.parse(old[2]).includes("review='/assembly-party-review'"))throw Error('unsupported_party_ui_baseline');
 if(JSON.parse(old[1]).includes('data-party-ui="v5"'))throw Error('party_ui_already_patched');
 const staticPrefix=" if(url.pathname===PARTY_JS&&['GET','HEAD'].includes(request.method))";
 if(source.split(staticPrefix).length!==2||source.includes("url.pathname==='/assembly-party-registry.css'"))throw Error('party_ui_route_not_unique');
 const cssRoute=" if(url.pathname==='/assembly-party-registry.css'&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:PARTY_CSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});\n";
 const assets='const PARTY_HTML='+JSON.stringify(html)+',PARTY_SCRIPT='+JSON.stringify(js)+',PARTY_CSS='+JSON.stringify(css)+';';
 const replaced=source.slice(0,old.index)+assets+source.slice(old.index+old[0].length);
 return replaced.replace(staticPrefix,()=>cssRoute+staticPrefix);
}
export function loadPartyUi(){return Object.fromEntries(Object.entries(files).map(([k,v])=>[k,readFileSync(v,'utf8')]));}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv.length!==4)throw Error('Use: node patch-party-ui.mjs current-worker.mjs patched-worker.mjs');
 const [, , a,b]=process.argv;
 if(a===b)throw Error('Choose a separate output path.');
 writeFileSync(b,patchPartyUi(readFileSync(a,'utf8'),loadPartyUi()),{flag:'wx'});
}
