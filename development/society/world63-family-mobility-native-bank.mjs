// Private, read-only adapter to the existing Pages bank owner. Do not add this
// to the public routing table. The original quote implementation and session
// authentication stay in site/_worker.js; there is no second lender.
import bankOwner from '../../site/_worker.js';
export const familyNativeBankAuthority=Symbol('existing bank owner private quote capability');
const deny=(status=404)=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}});
function readOnlyDatabase(db){
 if(typeof db?.prepare!=='function')return null;
 const wrap=statement=>Object.freeze({
  bind(...args){return wrap(statement.bind(...args));},
  first(...args){return statement.first(...args);},
  all(...args){return statement.all(...args);}
 });
 return Object.freeze({prepare(sql){
  if(typeof sql!=='string'||!/^\s*SELECT\s/i.test(sql)||sql.includes(';'))throw Error('owner bank read only');
  return wrap(db.prepare(sql));
 }});
}
export function openNativeFamilyBank(approvedDatabase,authority){
 if(authority!==familyNativeBankAuthority||!approvedDatabase?.prepare||typeof bankOwner.fetch!=='function')return null;
 const db=readOnlyDatabase(approvedDatabase);
 return Object.freeze({async fetch(request,env,context){
  if(env?.XILE_DB!==approvedDatabase||!(request instanceof Request)||request.method!=='GET'||
    request.redirect!=='manual')return deny();
  const url=new URL(request.url);
  if(url.protocol!=='https:'||url.pathname!=='/api/loan'||url.hash||url.username||url.password)return deny();
  const params=url.searchParams,keys=[...params.keys()];
  if(keys.length!==0&&(keys.length!==2||params.getAll('principal').length!==1||params.getAll('weeks').length!==1||
   !/^\d{1,4}$/.test(params.get('principal'))||!['4','8','12'].includes(params.get('weeks'))))return deny(400);
  const cookie=request.headers.get('cookie')??'';
  if(cookie.length>4096)return deny(400);
  // Recreate only the original fixed GET and its session cookie. Pages fallback
  // must not reach static assets or the network, and the database has no writes.
  const narrowed=new Request(url,{method:'GET',redirect:'manual',headers:{cookie}});
  try{
   const response=await bankOwner.fetch(narrowed,{XILE_DB:db,ASSETS:{fetch:()=>deny()}},
    context??{waitUntil(){},passThroughOnException(){}});
   if(!(response instanceof Response)||response.redirected||response.headers.has('Location')||
    !response.headers.get('Content-Type')?.includes('application/json'))return deny(503);
   return response;
  }catch{return deny(503)}
 }});
}
