// Pure source hook for the release owner. Does not write shared assets.
const householdAssetPath='/city2d-household-pilot.js';
const householdBodyMarker='data-world63-pop-household-pilot="1"';
function hook(){
 const householdRequested=world63OwnerPlay&&document.body?.dataset.world63PopHouseholdPilot==='1'&&
  popPilotQuery.size===1&&popPilotQuery.get('pop-household-pilot')==='1';
 let household=null,deniedHouseholdOwner=null;
 const hiddenHouseholdReads=new WeakSet();
 function householdIdentity(){
  if(!householdRequested||sessionRejected||!dialog.open||document.hidden||sceneAsleep||sceneWakePending||
   !data?.me||data.readOnly!==true||data.preview!==false||hiddenHouseholdReads.has(data)||
   typeof visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(visualReturnScope)||data.visualReturnScope!==visualReturnScope)return null;
  const generation=roleGeneration(data),cid=data.me.cid;
  if(!Number.isSafeInteger(generation)||generation<1||
   (cid==null?generation!==1:typeof cid!=='string'||!cid.trim()))return null;
  return JSON.stringify([visualReturnScope,cid??null,generation]);
 }
 function removeHouseholdPilot(){
  const session=household;
  if(!session)return;
  household=null;
  session.observer?.disconnect();session.stop.abort();
  session.panel?.remove();session.target.remove();
 }
 if(householdRequested){
  const close=()=>{deniedHouseholdOwner=null;removeHouseholdPilot()};
  const hide=()=>{if(data)hiddenHouseholdReads.add(data);removeHouseholdPilot()};
  dialog.addEventListener('beforetoggle',event=>{if(event.newState==='closed')close()});
  dialog.addEventListener('close',()=>{if(!dialog.open)close()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});
  window.addEventListener('pagehide',hide);
 }
 function appendHouseholdPilot(host){
  if(!householdRequested)return;
  const owner=householdIdentity();
  if(household?.owner!==owner)removeHouseholdPilot();
  if(!owner||owner===deniedHouseholdOwner)return;
  const session=household??={owner,target:document.createElement('div'),stop:new AbortController()};
  const {target}=session;
  if(target.parentNode!==host)host.append(target);
  if(session.panel||session.loader)return;
  const live=()=>household===session&&owner===householdIdentity()&&target.isConnected&&dialog.contains(target);
  // A synchronous redraw reparents the target. A tab change detaches it.
  if(!session.observer&&typeof MutationObserver==='function'){
   session.observer=new MutationObserver(()=>{if(household===session&&!live())removeHouseholdPilot()});
   session.observer.observe(dialog,{childList:true,subtree:true});
  }
  // The original client follows successful actions with a GET. Check every
  // dispatch and response, including paths after a delayed POST or dialog close.
  const send=async(url,options)=>{
   if(!live())throw Error('household-inactive');
   const response=await fetch(url,{...options,signal:session.stop.signal});
   if(!live())throw Error('household-inactive');
   if([401,403,404].includes(response.status)){
    deniedHouseholdOwner=owner;
    removeHouseholdPilot();throw Error('household-authorization-ended');
   }
   return response;
  };
  target.textContent='正在加载家庭试点…';
  session.loader=import('./city2d-household-pilot.js?v=xl32-household-v1');
  session.loader.then(m=>{
   if(!live())return;
   target.replaceChildren();
   session.panel=m.mountHouseholdPilot(target,{admitted:true,isActive:live,send});
   if(!session.panel)throw Error('unavailable');
  }).catch(()=>{
   if(!live())return;
   target.textContent='家庭试点暂不可用。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载';
   b.onclick=()=>{if(live())appendHouseholdPilot(target.parentNode)};target.append(b);
  }).finally(()=>{session.loader=null});
 }
}
const householdHook=hook.toString().slice(hook.toString().indexOf('{')+1,hook.toString().lastIndexOf('}'));
function integrateHouseholdHost(source){
 if(source.includes('appendHouseholdPilot'))throw Error('household already installed');
 for(const declaration of ['let sessionRejected=false','visualReturnScope=null,visualReturnPending','const roleGeneration=result=>','sceneWakePending=false,sceneAsleep=false'])
  if(source.split(declaration).length!==2)throw Error('household owner context changed');
 for(const [anchor,insert,before] of [
  [" dialog.addEventListener('close',()=>{occupationOpenKey=null});",householdHook,true],
  ['    appendOccupationMarketPilot(box);','\n    appendHouseholdPilot(box);',false]]){
  if(source.split(anchor).length!==2)throw Error('household host anchor changed');
  source=source.replace(anchor,()=>before?insert+anchor:anchor+insert);
 }
 return source;
}

const householdScope=Object.freeze({pilotId:'trial-household-jinghu',epoch:'synthetic.household.trial.1',mode:'isolated-nonplayer-v1'});

function householdBinding(env){
 const db=env?.POP_HOUSEHOLD_PILOT_DB,uid=env?.WORLD63_POP_HOUSEHOLD_UID;
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||
  env.WORLD63_POP_HOUSEHOLD_ID!==householdScope.pilotId||env.WORLD63_POP_HOUSEHOLD_EPOCH!==householdScope.epoch||
  env.WORLD63_POP_HOUSEHOLD_ACTIVE!==householdScope.mode||typeof uid!=='string'||!uid.trim()||
  !db?.prepare||!db?.batch||!env.XILE_DB?.prepare||Object.keys(env).some(k=>k!=='POP_HOUSEHOLD_PILOT_DB'&&env[k]===db))
  return null;
 return {uid,db};
}
function householdPage(url,env,uid){
 return url?.pathname==='/open-world'&&url.searchParams.size===1&&url.searchParams.get('pop-household-pilot')==='1'&&
  typeof uid==='string'&&householdBinding(env)?.uid===uid;
}


const householdExperiencePath='/api/world/world63/pop-household-pilot',moduleName='pop-household-pilot-runtime.mjs';
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?new TextEncoder().encode(x):x)),v=>v.toString(16).padStart(2,'0')).join('');
const once=(s,a,b)=>{if(!a||s.split(a).length!==2)throw Error('nonunique anchor '+a.slice(0,75));return s.replace(a,()=>b)};
const assetMap=s=>{const pairs=[...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)],m=new Map(pairs.map(x=>[x[1],x[2]]));if(!m.size||pairs.length!==m.size)throw Error('ambiguous assets');return m};
const unpack=async x=>new TextDecoder().decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const bytes=new Uint8Array(await new Response(new Blob([x]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let raw='';for(let i=0;i<bytes.length;i+=32768)raw+=String.fromCharCode(...bytes.slice(i,i+32768));return btoa(raw)};
const fresh=(s,re)=>{const a=[...s.matchAll(re)];if(a.length!==1)throw Error('cache anchor');return once(s,a[0][0],a[0][0]+'-xl32-household-v2')};
const archivedPanel='521b1b951a7cc3fdd1ec510ace5c27eab5ecb9980681c951fdac2803c45ca51e';
export async function composeR697HouseholdMain(prior,panel,{expectedMain,expectedSociety,expectedPanel=archivedPanel}={}){
 if(expectedPanel!==archivedPanel)throw Error('original household panel required');
 if(await sha(prior)!==expectedMain||await sha(panel)!==expectedPanel||prior.includes('_xlHousehold')||prior.includes(householdExperiencePath))throw Error('exact fresh baseline required');
 const old=assetMap(prior),dialog='/city2d-society.js',city='/city2d.js',html='/open-world.html';const beforeDialog=await unpack(old.get(dialog));if(old.has(householdAssetPath)||await sha(beforeDialog)!==expectedSociety)throw Error('exact society host required');
 const gate='const _xlHousehold=(()=>{const householdScope='+JSON.stringify(householdScope)+';'+householdBinding.toString()+householdPage.toString()+';return {householdBinding,householdPage}})();';
 let body=prior,reverse=[];const replace=(a,b)=>{body=once(body,a,b);reverse.unshift([b,a])},after=(a,b)=>replace(a,a+b);
 replace('function qc(e)',gate+'function qc(e)');
 after('if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);','if(i.pathname==="'+householdExperiencePath+'"){const B=_xlHousehold.householdBinding(o);if(!B)return cp();try{const U=await A2(r,o);if(typeof U!=="string"||U!==B.uid)return cp();const M=await import("./'+moduleName+'");return await M.createProtectedHouseholdPilot({enabled:true,authorize:()=>U})(r,o)}catch{return j0("家庭试点暂不可用。",503)}}');
 after('let w=!1,y=!1,','_xlHouseholdPage=!1,');after('_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);','_xlHouseholdPage=_xlHousehold.householdPage(p,m,D);');after('${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}','${_xlHouseholdPage?" "+G+"'+householdExperiencePath+'":""}');
 replace('if(E&&h&&_xlServiceKind)','if(E&&h&&_xlHouseholdPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,'+JSON.stringify('<body '+householdBodyMarker)+');if(E&&h&&_xlServiceKind)');
 const changed=[[dialog,integrateHouseholdHost(beforeDialog)],[city,fresh(await unpack(old.get(city)),/city2d-society\.js\?v=[A-Za-z0-9_.-]+/g)],[html,fresh(await unpack(old.get(html)),/city2d\.js\?v=[A-Za-z0-9_.-]+/g)]];
 const changedHashes={};for(const [name,v] of changed){const key=JSON.stringify(name)+':',extra=name===dialog?','+JSON.stringify(householdAssetPath)+':'+JSON.stringify(await pack(panel)):'';replace(key+JSON.stringify(old.get(name)),key+JSON.stringify(await pack(v))+extra);changedHashes[name]=await sha(v)}
 const next=assetMap(body),delta=[...old.keys()].filter(k=>next.get(k)!==old.get(k));if(next.size!==old.size+1||delta.length!==3||changed.some(([k])=>!delta.includes(k))||await sha(await unpack(next.get(householdAssetPath)))!==expectedPanel)throw Error('unexpected asset delta');
 const restore=current=>{
  if(current!==body)throw Error('household candidate changed');
  for(const [a,b] of reverse)current=once(current,a,b);
  if(current!==prior)throw Error('not exactly reversible');
  return current;
 };
 restore(body);
 return {body,restore,report:{prior:expectedMain,main:await sha(body),bytes:new TextEncoder().encode(body).length,priorSociety:expectedSociety,unchanged:old.size-3,changed:changedHashes,added:{[householdAssetPath]:expectedPanel},runtime:moduleName,defaultOff:true,exactRollback:true,compression:'CompressionStream gzip'}}}
