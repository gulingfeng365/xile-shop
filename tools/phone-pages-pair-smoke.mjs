// #29 public release pairing check. No login, request body, case access or writes.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const origin='https://xn--fjqs1p.shop';
const receipt='/api/world/world63/society?feed=own-call-receipt';
const page='/phone?app=police';
const app='/phone.js?v=official-call-r1';
const helper='/phone-own-call-receipt.js?v=official-call-r1';
const appBlob='0d34a4846d2234ff526fb0d6da19e2fb566243ed';
const helperBlob='b82167bc19c798577db667cc94a804bced57a587';
const limit=256*1024;
const parts=value=>(value??'').toLowerCase().split(',').map(v=>v.trim()).filter(Boolean);
const mime=(headers,pattern)=>pattern.test(headers?.get('content-type')??'');
const jsonType=/^application\/json(?:\s*;|$)/i;
const scriptType=/^(?:application|text)\/(?:javascript|ecmascript)(?:\s*;|$)/i;
const htmlType=/^text\/html(?:\s*;|$)/i;

async function read(request,path,{method='GET',api=false,accept='application/json'}={}){
 try{
  const response=await request(new URL(path,origin),{
   method,redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000),
   headers:{Accept:accept,...(api?{'X-Xile-Map-Mode':'national-63'}:{})}
  });
  const {status,headers}=response;
  if(![200,401,405].includes(status)||!response.body){
   await response.body?.cancel().catch(()=>{});
   return {status,headers};
  }
  const buffers=[];let total=0;
  for await(const chunk of response.body){
   total+=chunk.byteLength;if(total>limit)return {status,headers};
   buffers.push(Buffer.from(chunk))
  }
  return {status,headers,body:Buffer.concat(buffers,total)};
 }catch{return {status:null}}
}
const codec=row=>row.body?.toString('utf8')??'';
const exactError=(row,label)=>{
 if(!mime(row.headers,jsonType)||!row.body)return false;
 try{
  const body=JSON.parse(codec(row));
  return body?.error===label&&Object.keys(body).length===1
 }catch{return false}
};
const privateReply=row=>{
 const control=parts(row.headers?.get('cache-control'));
 return control.includes('private')&&control.includes('no-store')&&parts(row.headers?.get('vary')).includes('cookie')
};
const correctAsset=(r,blob)=>r.status===200&&mime(r.headers,scriptType)&&r.body&&
 createHash('sha1').update('blob '+r.body.length+'\0').update(r.body).digest('hex')===blob;
const candidatePage=(r)=>{
 if(r.status!==200||!mime(r.headers,htmlType))return false;
 const h=codec(r);
 return h.includes('<script type="module" src="'+app+'">')&&h.includes('src="/phone-embed.js?v=1"')&&
   h.includes('id="phone-police-view"')&&h.includes('id="phone-own-call-result"')
};

export async function phonePagesPairSmoke(request=fetch,{apiOnly=false}={}){
 const [anon,options,...staticRows]=await Promise.all([
  read(request,receipt,{api:true}),
  read(request,receipt,{api:true,method:'OPTIONS'}),
  ...(apiOnly?[]:[
   read(request,page,{accept:'text/html'}),
   read(request,app,{accept:'text/javascript'}),
   read(request,helper,{accept:'text/javascript'})
  ])
 ]);
 const readsOnly=parts(options.headers?.get('allow'));
 const anonymousLocked=anon.status===401&&privateReply(anon)&&exactError(anon,'请先登录官网账号。');
 const methodLocked=options.status===405&&readsOnly.length===1&&readsOnly[0]==='get'&&
  privateReply(options)&&exactError(options,'仅允许读取。');
 const api=anonymousLocked&&methodLocked?'ready':options.status===405&&readsOnly.includes('post')?'legacy-router':'unverified';
 const [html,appJS,helperJS]=staticRows;
 const pages=apiOnly?'not-checked':candidatePage(html)&&correctAsset(appJS,appBlob)&&correctAsset(helperJS,helperBlob)?
  'ready':'old-or-mismatched';
 return {ok:api==='ready'&&(apiOnly||pages==='ready'),api,pages,anonymousGET:anon.status,anonymousOPTIONS:options.status,
  allowedMethods:readsOnly.map(v=>v.toUpperCase()),pagesStatuses:staticRows.map(r=>r.status),
  acceptance:'public-read-only-probe'};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const flags=process.argv.slice(2);
 if(flags.some(x=>x!=='--api-only')||flags.length>1){
  console.error('Usage: node tools/phone-pages-pair-smoke.mjs [--api-only]');
  process.exitCode=2;
 }else{
  const result=await phonePagesPairSmoke(fetch,{apiOnly:flags.includes('--api-only')});
  console.log(JSON.stringify(result));
  process.exitCode=result.ok?0:1
 }
}
