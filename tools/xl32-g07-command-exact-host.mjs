// Independent protected browser entry; no build of old official main, no production writes.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const routes=['/api/world/world63/pop-safety-command','/api/world/world63/pop-safety-command/ui','/api/world/world63/pop-safety-command/panel.js'];
export function composeSafetyCommandExact(main,expected,panel){
 const anchor='if(i.pathname===v8)return t(r,o);';
 if(sha(main)!==expected||main.split(anchor).length!==2||routes.some(r=>main.includes(r))||main.includes('pop-safety-command-host.mjs'))throw Error('expected verified exact active main and unique unoccupied routes');
 if(sha(panel)!=='1fa01a290a4ff0395821ecebef693781b8a8f20495c454f07ad3cce57696b0c5')throw Error('panel hash drift');
 const patch='if('+JSON.stringify(routes)+'.includes(i.pathname)){const m=await import("./pop-safety-command-host.mjs");return m.fetchSafetyCommand(r,o,A2)}';
 const offset=main.indexOf(anchor),candidate=main.slice(0,offset)+patch+main.slice(offset);
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>独立综合勤务试点</title><style>body{font:16px system-ui;margin:15px;color:#143e38;background:#e9eee5}main{background:#fff;padding:16px;border-radius:12px}button{margin:4px;padding:9px}button:disabled{opacity:.5}</style><main><h1>独立综合勤务试点</h1><p>合成人员及独立记录，不影响正式游戏。</p></main><script type="module" src="'+routes[2]+'"></script></html>';
 const script=panel+'\nmountShiftPanel(document.querySelector("main"),{admitted:true,command:true});';
 const host='import {commandPage,protectedCommand} from "./pop-safety-command-runtime.mjs";\n'+
 'const paths='+JSON.stringify(routes)+', HTML='+JSON.stringify(html)+', SCRIPT='+JSON.stringify(script)+';\n'+
 'const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};\n'+
 'const deny=()=>new Response("Not available",{status:404,headers});\n'+
 'export async function fetchSafetyCommand(req,env,authorize){const u=new URL(req.url);if(u.pathname===paths[0])return protectedCommand({authorize})(req,env);if(req.method!=="GET"||u.search||!paths.slice(1).includes(u.pathname))return deny();let uid;try{uid=await authorize(req,env)}catch{return deny()}const gate=new URL("/open-world?pop-safety-command=1",u);if(!commandPage(gate,env,uid))return deny();return new Response(u.pathname===paths[1]?HTML:SCRIPT,{headers:{...headers,"Content-Type":u.pathname===paths[1]?"text/html;charset=UTF-8":"text/javascript;charset=UTF-8","Content-Security-Policy":"default-src \'none\'; style-src \'unsafe-inline\'; script-src \'self\'; connect-src \'self\'; frame-ancestors \'none\'"}})};';
 if(candidate.slice(0,offset)+candidate.slice(offset+patch.length)!==main)throw Error('insertion not reversible');
 return {candidate,host,manifest:{source:expected,output:sha(candidate),host:sha(host),routes,delta:[offset,0,patch]}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,hash,panel,mainOut,hostOut,manifestOut]=process.argv.slice(2);
 const r=composeSafetyCommandExact(readFileSync(input,'utf8'),hash,readFileSync(panel,'utf8'));
 for(const [p,s] of [[mainOut,r.candidate],[hostOut,r.host],[manifestOut,JSON.stringify(r.manifest,null,2)]])writeFileSync(p,s,{flag:'wx'});
 console.log(JSON.stringify(r.manifest));
}
