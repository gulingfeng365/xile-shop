// Pages-side code only. Never include the signature implementation or private key.
import {hash,need} from './official-custody-wire.mjs';
const ORIGIN='https://xn--fjqs1p.shop';
const error=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const json=data=>Response.json(data,{headers:{'cache-control':'private,no-store'}});

const path=/^\/api\/admin\/governance\/referendums\/(c38-ref-[A-Za-z0-9_-]{1,54})\/(review|approve)$/;
function target(req){
 const u=new URL(req.url),m=path.exec(u.pathname);
 need(u.origin===ORIGIN&&m&&!u.search&&!u.hash&&req.method==='POST'&&req.body===null&&
  req.headers.get('Origin')===ORIGIN&&req.headers.get('Sec-Fetch-Site')==='same-origin','origin');
 return {id:m[1],op:m[2]};
}

// Pages wrapper. Forward just the one required cookie and attestation headers.
// Never proxy arbitrary URLs, request bodies, cookies or caller binding choices.
export async function forwardOwnerReviewV2(request,env){
 try{
  target(request);
  const h=new Headers(),parts=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
  need(parts.length===1,'cookie');
  h.set('Cookie',parts[0]);
  for(const k of ['Origin','Sec-Fetch-Site','X-Xile-Civic-Session','X-Xile-Civic-Review']){
   if(request.headers.has(k))h.set(k,request.headers.get(k));
  }
  const r=await env.XILE_OWNER_APPROVAL.fetch(new Request(request.url,{method:'POST',headers:h,redirect:'error'}));
  if(r.status!==200)return error();
  const x=await r.json();
  if(!hash(x.reviewDigest)||x.id!==target(request).id)return error();
  if(target(request).op==='approve')return x.approved===true?json({id:x.id,reviewDigest:x.reviewDigest,approved:true}):error();
  return json({id:x.id,reviewDigest:x.reviewDigest,title:x.title,opensAt:x.opensAt,closesAt:x.closesAt,player:x.player,politicalNpc:x.politicalNpc});
 }catch{return error();}
}
