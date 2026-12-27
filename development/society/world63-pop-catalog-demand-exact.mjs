// Dedicated exact Worker routes. Cloudflare's exact patterns do not match query
// strings, so choose a district using a same-origin read-only GET header. The
// already-reviewed national selector remains private and uses exactly its old
// two pilot bindings, session principal and read-only projection implementation.
import {fetchNationalCatalogDemand} from './world63-pop-catalog-demand-gateway.mjs';
export const exactDemandPath='/occupation-national-catalog-demand';
export const exactDemandDistrictHeader='X-Xile-Catalog-District';
const original='/occupation-national-pilot',suffixes=['','/api','/panel.js'];
const vary='Cookie, '+exactDemandDistrictHeader;
export const exactDemandPathMatches=url=>suffixes.some(s=>url?.pathname===exactDemandPath+s);
function hidden(){return new Response(JSON.stringify({ok:false,error:'独立全国职业供需试点未开放。'}),{status:404,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Vary':vary,'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})}
function exactly(body,before,after){
 if(body.split(before).length!==2)throw Error('dedicated catalog-demand panel anchor drift');
 return body.replace(before,after);
}
export async function fetchExactNationalCatalogDemand(req,env,authorize){
 const u=new URL(req.url),suffix=u.pathname.slice(exactDemandPath.length);
 if(!exactDemandPathMatches(u)||u.search||typeof authorize!=='function')return hidden();
 const district=req.headers.get(exactDemandDistrictHeader);
 // Preserve the existing gateway's exact identity-based denial and parameter
 // checks. Duplicate headers are comma-joined by Fetch and fail its district
 // grammar; no user-supplied SQL, auth identity, path or scope can be forwarded.
 const internal=new URL(u);
 internal.pathname=original+suffix;internal.searchParams.set('view','catalog-demand');
 if(district!==null)internal.searchParams.set('district',district);
 // Authorization must examine the real, original HTTP request, not the
 // rewritten internal URL or a second manufactured identity.
 const forwarded=new Request(internal,{method:req.method==='GET'?'GET':'POST',headers:req.headers});
 const r=await fetchNationalCatalogDemand(forwarded,env,(_internal,e)=>authorize(req,e));
 const headers=new Headers(r.headers);headers.set('Vary',vary);headers.set('Cache-Control','private, no-store');
 if(r.status!==200||suffix==='/api')return new Response(r.body,{status:r.status,headers});
 let body=await r.text();
 try{
  if(suffix==='')body=exactly(body,'/occupation-national-pilot/panel.js?view=catalog-demand',exactDemandPath+'/panel.js');
  else if(suffix==='/panel.js'){
   body=exactly(body,"async function get(path){const r=await fetch('/occupation-national-pilot/api?view=catalog-demand'+path,{cache:'no-store'})","async function get(district){const r=await fetch('"+exactDemandPath+"/api',{cache:'no-store',headers:district?{'"+exactDemandDistrictHeader+"':district}:{}})");
   body=exactly(body,"get('&district='+encodeURIComponent(selected))",'get(selected)');
  }else return hidden();
 }catch{return hidden()}
 return new Response(body,{status:200,headers});
}
