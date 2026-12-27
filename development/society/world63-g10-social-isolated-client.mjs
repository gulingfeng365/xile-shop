// Optional UI adapter, intentionally not mounted. The map/QA owner passes
// the existing #1081 mountCommunityRequest and exact authenticated test scope.
// No target UID, credentials, coordinates or invented consent in a request.
const endpoint='/api/world/world63/society/g10-community-isolated';
const same=(a,b)=>!!a&&!!b&&a.session===b.session&&a.role===b.role&&a.target===b.target;
export function mountIsolatedSocialPanel(root,{mount,context,fetcher=globalThis.fetch,requestId=()=>crypto.randomUUID()}={}){
 if(typeof mount!=='function'||typeof context!=='function'||typeof fetcher!=='function'||typeof requestId!=='function')throw new TypeError('existing panel and scope required');
 let contact=null;
 const scope=()=>{const a=context();if(!a||a.session==null||a.role==null||a.target==null)return null;
  if(!same(contact,a))contact=null;
  return {session:a.session,role:a.role,target:a.target,peerLabel:a.peerLabel||'专用测试伙伴',nearby:contact?.nearby===true}
 };
 async function exchange(c,command){
  const requestScope=scope();
  if(!same(c,requestScope))return {ok:false,code:'scope-changed'};
  const headers={'X-Xile-Map-Mode':'national-63'};
  if(command)headers['Content-Type']='application/json';
  let r;
  try{
   const res=await fetcher(endpoint,{method:command?'POST':'GET',headers,credentials:'same-origin',cache:'no-store',...(command?{body:JSON.stringify(command)}:{})});
   r=await res.json();
   if(r?.isolatedOnly!==true||r?.ok!==true||!res.ok||typeof r.nearby!=='boolean')r={ok:false,code:r?.code??'state-unavailable'};
  }catch{r={ok:false,code:command?'write-outcome-unconfirmed':'state-unavailable'}}
  if(!same(c,scope()))return {ok:false,code:'scope-changed'};
  contact=r.ok===true?{session:c.session,role:c.role,target:c.target,nearby:r.nearby}:null;
  return r;
 }
 return mount(root,{context:scope,read:c=>exchange(c,null),send:(c,command)=>exchange(c,command),requestId});
}
