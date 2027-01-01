// Optional UI adapter, intentionally not mounted. The map/QA owner passes
// the existing #1081 mountCommunityRequest and exact authenticated test scope.
// No target UID, credentials, coordinates or invented consent in a request.
const endpoint='/api/world/world63/society/g10-community-isolated';
const same=(a,b)=>!!a&&!!b&&a.session===b.session&&a.role===b.role&&a.target===b.target;
export function mountIsolatedSocialPanel(root,{mount,context,fetcher=globalThis.fetch,requestId=()=>crypto.randomUUID()}={}){
 if(typeof mount!=='function'||typeof context!=='function'||typeof fetcher!=='function'||typeof requestId!=='function')throw new TypeError('existing panel and scope required');
 let contact=null,identity=null,scopeEpoch=0,requestEpoch=0,closed=false;
 const scope=()=>{
  if(closed)return null;
  let a;try{a=context()}catch{a=null}
  const next=a&&a.session!=null&&a.role!=null&&a.target!=null?{session:a.session,role:a.role,target:a.target}:null;
  // The same keys can disappear and return. An old result cannot refresh
  // locality for a later context merely because the textual keys match.
  if(!same(identity,next)){
   if(identity||next)scopeEpoch++;
   identity=next;contact=null;
  }
  return next?{...next,peerLabel:a.peerLabel||'专用测试伙伴',nearby:contact?.nearby===true}:null;
 };
 async function exchange(c,command){
  const requestScope=scope();
  if(!same(c,requestScope))return {ok:false,code:'scope-changed'};
  const observedScope=scopeEpoch,turn=++requestEpoch;
  const headers={'X-Xile-Map-Mode':'national-63'};
  if(command)headers['Content-Type']='application/json';
  let r;
  try{
   const res=await fetcher(endpoint,{method:command?'POST':'GET',headers,credentials:'same-origin',cache:'no-store',...(command?{body:JSON.stringify(command)}:{})});
   r=await res.json();
   if(r?.isolatedOnly!==true||r?.ok!==true||!res.ok||typeof r.nearby!=='boolean')r={ok:false,code:r?.code??'state-unavailable'};
  }catch{r={ok:false,code:command?'write-outcome-unconfirmed':'state-unavailable'}}
  const after=scope();
  if(closed||observedScope!==scopeEpoch||turn!==requestEpoch||!same(c,after))return {ok:false,code:'scope-changed'};
  contact=r.ok===true?{session:c.session,role:c.role,target:c.target,nearby:r.nearby}:null;
  return r;
 }
 const panel=mount(root,{context:scope,read:c=>exchange(c,null),send:(c,command)=>exchange(c,command),requestId});
 return Object.freeze({...panel,destroy(){
  if(closed)return;
  closed=true;identity=null;contact=null;scopeEpoch++;requestEpoch++;
  return panel?.destroy?.();
 }});

}
