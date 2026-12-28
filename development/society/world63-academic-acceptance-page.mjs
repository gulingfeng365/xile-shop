// Independent, private university acceptance page; no shared city2d entry.
// The caller supplies the existing official low-privilege QA authenticator,
// never a client UID. The original academic service performs every DB/action
// authorization. This page adds no grant, write, bootstrap or formal record.
import {academicServicePath,protectedAcademicService} from './world63-academic-service-gateway.mjs';
export const academicAcceptancePagePath=academicServicePath+'/page';
export const academicAcceptanceScriptPath=academicServicePath+'/panel.js';
export const academicAcceptancePaths=Object.freeze([academicAcceptancePagePath,academicAcceptanceScriptPath]);
const panelSha='de67d23bd19707c50e02feca839597b8fa65b06305b13231ccd4f2370fd91f45';
const baseHeaders=Object.freeze({'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});
const hidden=()=>Response.json({error:'独立职业试点未开放。'},{status:404,headers:baseHeaders});
const page='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>松泽大学与研究院·独立试点</title><main><h1>松泽大学与研究院·独立试点</h1><p>仅专用验收账号；试点人物、课时和联邦币不计入正式游戏。</p><div id="academic-acceptance"></div><noscript>请启用脚本以使用独立课程。</noscript></main><script type="module" src="'+academicAcceptanceScriptPath+'"></script></html>';
const append='\nmountAcademicService(document.getElementById("academic-acceptance"),{admitted:true});\n';
async function sourceMatches(source){
 try{
  if(typeof source!=='string'||source.length>100000)return false;
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))),v=>v.toString(16).padStart(2,'0')).join('');
  return hash===panelSha;
 }catch{return false}
}
export function protectedAcademicAcceptance({enabled=false,authorize,panelSource}={}){
 if(enabled!==true||typeof authorize!=='function')return async()=>hidden();
 let integrity;
 return async(request,env)=>{
  try{
   const url=new URL(request.url);
   if(!academicAcceptancePaths.includes(url.pathname)||url.search||request.method!=='GET'||!await (integrity??=sourceMatches(panelSource)))return hidden();
   const site=request.headers.get('Sec-Fetch-Site');
   if(site&&site!=='same-origin'&&site!=='none')return hidden();
   if(url.pathname===academicAcceptanceScriptPath&&site==='none')return hidden();
   // This is a server-side read-only probe of the original protected gateway.
   // Authenticate the *original* request with the existing official authenticator.
   // Never forward caller headers, scope, clock, or client-selected identity.
   const gateway=protectedAcademicService({enabled:true,authorize:()=>authorize(request,env)});
   const api=new URL(academicServicePath,url.origin);
   const source=await gateway(new Request(api,{method:'GET',headers:{'X-Xile-Map-Mode':'national-63'}}),env);
   if(!source.ok)return hidden();
   const result=await source.json(),v=result?.pilot;
   if(v?.ok!==true||v.formal!==false||v.synthetic!==true||v.clock!=='private-discrete-test-clock')return hidden();
   return new Response(url.pathname===academicAcceptancePagePath?page:panelSource+append,{headers:{...baseHeaders,
    'Content-Type':url.pathname===academicAcceptancePagePath?'text/html; charset=utf-8':'text/javascript; charset=utf-8'}});
  }catch{return hidden()}
 };
}
