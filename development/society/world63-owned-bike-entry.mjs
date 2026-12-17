// Isolated candidate only. The official router does not mount this endpoint.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {hash} from './worker.mjs';
import {beginOwnedBicycle,readOwnedBicycles,returnOwnedBicycle} from './owned-bicycle.mjs';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const out=(data,status=200)=>Response.json(data,{status,headers});
const path='/api/world/world63/society/owned-bicycle';
const allowed={
 mount:new Set(['op','asset','revision']),
 park:new Set(['op','asset','leaseId','revision'])
};
export function world63OwnedBikeEntry({contract=null,motion=null}={}){
 return {async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!==path||url.search||!contract?.approved||typeof motion?.snapshot!=='function')
   return out({error:'自行车提车未开放。'},404);
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return out({error:'地图模式不符。'},403);
  if(!['GET','POST'].includes(request.method))return out({error:'不支持此方法。'},405);
  if(request.method==='POST'&&(request.headers.get('Origin')!==url.origin||
     request.headers.get('Content-Type')!=='application/json'))
   return out({error:'请从官网地图操作。'},403);
  try{
   const uid=await authorizeWorld63(request,env);
   if(typeof uid!=='string')return uid;
   const cookie=request.headers.get('cookie').split(/;\s*/).find(c=>c.startsWith('__Host-xile_session='));
   const sessionScope=await hash(cookie.slice('__Host-xile_session='.length));
   if(request.method==='GET'){
    const actor=await motion.snapshot(uid,sessionScope);
    if(actor?.sessionScope!==sessionScope)return out({error:'当前角色和移动状态尚未核验。'},409);
    const list=await readOwnedBicycles(env.XILE_DB,uid,actor,contract);
    return out(list,list.ok?200:409)
   }
   const reader=request.body?.getReader();
   if(!reader)return out({error:'缺少提车指令。'},400);
   let body='',size=0;const decode=new TextDecoder();
   for(;;){
    const chunk=await reader.read();
    if(chunk.done)break;
    size+=chunk.value.byteLength;
    if(size>512){await reader.cancel();return out({error:'提车指令超过限制。'},413)}
    body+=decode.decode(chunk.value,{stream:true})
   }
   body+=decode.decode();
   let input;
   try{input=JSON.parse(body)}catch{return out({error:'无法识别提车指令。'},400)}
   if(!input||Array.isArray(input)||!Object.hasOwn(allowed,input.op)||
      Object.keys(input).some(k=>!allowed[input.op].has(k)))
    return out({error:'提车指令不符合授权格式。'},400);
   const change=input.op==='mount'?beginOwnedBicycle:returnOwnedBicycle;
   const result=await change(env.XILE_DB,{...input,uid,sessionScope},contract,motion);
   return out(result,result.ok?200:409)
  }catch{return out({error:'暂时无法核实自行车状态。'},503)}
 }}
}
