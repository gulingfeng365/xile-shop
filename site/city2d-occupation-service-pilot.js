// Optional protected common entry. This module never mounts itself or
// requests any ordinary POP endpoint. Reuses existing career/service panels.
import {normalizeOccupationPilot,createOccupationPilotPanel} from './city2d-occupation-pilot.js?v=world63-pop-pilot-v4-academic-payroll';
export const occupationServicePilotEndpoint='/api/world/world63/pop-service-pilot';
const scope='isolated-nonplayer-v1',local=/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/;
const baseActions=Object.freeze(['seek-work','start-commute','advance-commute','wait-for-shift','check-in']);
const serviceActions={clinic:['patient-start','patient-step','care'],cleaning:['cleaning-start','cleaning-walk','cleaning-clean','cleaning-return','cleaning-return-walk','cleaning-dispose']};
const roleLabels={clinic:'医生',cleaning:'保洁员'};
const text=(x,max=120)=>typeof x==='string'&&x.trim()&&x.length<=max;
export function explicitOccupationServicePilot(search,marker){
 try{const q=new URLSearchParams(search);if(!Object.hasOwn(roleLabels,marker)||q.has('pop-pilot')||q.has('pop-service-pilot'))return false;
  const name=marker==='clinic'?'pop-clinic-pilot':'pop-cleaning-pilot',other=marker==='clinic'?'pop-cleaning-pilot':'pop-clinic-pilot';
  return q.getAll(name).length===1&&q.get(name)==='1'&&!q.has(other);
 }catch{return false}
}
export function servicePilotIdentity(raw){
 if(!raw||raw.ok!==true||raw.scope!==scope||raw.formal!==false||raw.synthetic!==true||!Object.hasOwn(roleLabels,raw.kind)||
  !Array.isArray(raw.capabilities)||raw.capabilities.length>18||new Set(raw.capabilities).size!==raw.capabilities.length||
  raw.capabilities.some(x=>!baseActions.includes(x)&&!serviceActions[raw.kind].includes(x)))return null;
 const id=raw.kind==='clinic'?raw.doctorSelection:raw.workerSelection,c=raw.career;
 if(typeof id!=='string'||!local.test(id)||!c||c.localId!==id||!text(c.name)||!text(c.state,80)||c.roleLabel!==roleLabels[raw.kind]||
    raw.kind==='clinic'&&raw.workerSelection!==undefined||raw.kind==='cleaning'&&raw.doctorSelection!==undefined)return null;
 return {kind:raw.kind,id};
}
export function normalizeServiceCareer(raw){
 const who=servicePilotIdentity(raw);if(!who)return null;
 const c=raw.career;
 if(raw.scene?.localId!==undefined&&raw.scene.localId!==who.id)return null;
 const scene=raw.scene===null?null:raw.scene&&{...raw.scene,localId:who.id};
 const caps=raw.capabilities.filter(x=>baseActions.includes(x));
 // No base controls remain when a service phase begins; the downstream
 // panel checks its own exact owner DTO before admitting service actions.
 const actor={ok:true,formal:false,localId:who.id,name:c.name,state:c.state,
  occupation:c.state==='employed-in-pilot'?c.roleLabel:null,jobLabel:c.state==='employed-in-pilot'?c.roleLabel:null,offer:c.offer??null,
  scene,capabilities:caps,actualWagesPaid:null,
  sceneReason:scene?.confirmedOnDuty===true&&raw[who.kind]===null?'已核验工作点签到，服务状态尚未返回。':null};
 return normalizeOccupationPilot({ok:true,scope,formal:false,synthetic:true,actors:[actor],capabilities:caps});
}
function same(a,b){return !!a&&!!b&&a.kind===b.kind&&a.id===b.id}
const denied=()=>new Response(null,{status:404});
export function createOccupationServicePilotPanel({admitted=()=>false,search=()=>location.search,marker=()=>document.body?.dataset?.world63PopServicePilot,send=fetch,uuid=()=>crypto.randomUUID()}={}){
 let context=null,pin=null;
 const alive=c=>context===c&&c.host.isConnected&&admitted()===true&&marker()===c.kind&&explicitOccupationServicePilot(search(),c.kind);
 function clear(){
  const c=context;context=null;if(!c)return;
  c.basic?.clear();c.service?.unmount();c.root?.remove()
 }
 function clearVisible(c){
  c.basic?.clear();c.basic=null;c.service?.unmount();c.service=null;c.root?.remove();c.root=null;
 }
 async function checked(c,path,init={}){
  if(!alive(c)||path!==occupationServicePilotEndpoint)return denied();
  if(init.method==='POST'){
   let p;try{p=JSON.parse(init.body)}catch{return denied()}
   const permitted=c.phase==='service'?serviceActions[pin?.kind]??[]:baseActions;
   if(!pin||Object.keys(p).sort().join(',')!=='action,requestId,selection'||p.selection!==pin.id||!permitted.includes(p.action))return denied();
  }
  const r=await send(occupationServicePilotEndpoint+'/'+c.kind,{...init,redirect:'error'});
  if(!alive(c))return denied();
  if(init.method!=='POST'&&r.status===200){
   let raw;try{raw=await r.clone().json()}catch{return denied()}
   const id=servicePilotIdentity(raw);
   if(!id||id.kind!==c.kind||pin&&!same(pin,id)){clearVisible(c);return denied()}
   pin??=id;
  }
  return r;
 }
 const headers={'X-Xile-Map-Mode':'national-63',Accept:'application/json'},common={headers,credentials:'same-origin',cache:'no-store'};
 async function read(c){
  try{const r=await checked(c,occupationServicePilotEndpoint,common);c.lastStatus=r.status;
   if(r.status!==200)return null;return await r.json()
  }catch{c.lastStatus=0;return null}
 }
 async function serviceModule(kind){
  return kind==='clinic'?import('./city2d-occupation-clinic-pilot.js?v=world63-pop-service-v1'):import('./city2d-occupation-cleaning-pilot.js?v=world63-pop-service-v1');
 }
 async function maybeService(c,raw){
  if(!alive(c)||!pin||raw?.[pin.kind]==null||c.switching||c.service)return false;
  const m=await serviceModule(pin.kind);
  if(!alive(c))return false;
  const accepted=pin.kind==='clinic'?m.normalizeClinicPilot(raw):m.normalizeCleaningPilot(raw);
  if(!accepted)return false;
  c.switching=true;
  // Same already authorized GET is the initial mount data. All subsequent
  // GETs (especially following any POST) are newly fetched from the gateway.
  let initial=raw;
  const sendService=async(path,init={})=>{
   if(!alive(c)||path!==occupationServicePilotEndpoint)return denied();
   if(initial&&init.method!=='POST'){const first=initial;initial=null;return Response.json(first)}
   initial=null;return checked(c,path,init)
  };
  if(!c.root){c.root=c.host.ownerDocument.createElement('div');c.root.dataset.occupationServicePilot='';c.host.append(c.root)}
  c.basic?.clear();c.basic=null;c.root.replaceChildren();c.phase='service';
  c.service=pin.kind==='clinic'?m.createClinicPilotPanel({admitted:()=>alive(c),uuid,client:m.createClinicPilotClient({endpoint:occupationServicePilotEndpoint,send:sendService})}):
    m.createCleaningPilotPanel({admitted:()=>alive(c),uuid,client:m.createCleaningPilotClient({endpoint:occupationServicePilotEndpoint,send:sendService})});
  await c.service.mount(c.root);
  c.switching=false;return true;
 }
 function basicAdapter(c,first){
  let initial=first;
  return Object.freeze({
   async read(){
    const raw=initial??await read(c);initial=null;
    if(!raw)return null;
    if(raw[pin.kind]!=null&&await maybeService(c,raw))return null;
    return normalizeServiceCareer(raw);
   },
   lastRead(){return {status:c.lastStatus,authorized:c.lastStatus===200,issue:null}},
   async perform(action,selection,requestId){
    if(!baseActions.includes(action)||!pin||selection!==pin.id||typeof requestId!=='string'||! /^[a-zA-Z0-9_-]{16,96}$/.test(requestId))throw Error('invalid service career action');
    try{
     const r=await checked(c,occupationServicePilotEndpoint,{...common,method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action,requestId,selection})});
     if(r.status!==200)return {status:r.status};
     const result=await r.json();
     if(result.scope===scope&&result.formal===false&&result.ok===false)return {status:200,reason:'当前阶段未获服务端接受'};
     if(result.scope===scope&&result.formal===false&&result.ok===true&&result.kind===pin.kind&&result.career?.localId===pin.id)return {status:200,accepted:true};
     return {status:200};
    }catch{return {status:0}}
   }
  })
 }
 return Object.freeze({
  async mount(host){
   const kind=marker();
   if(!host?.isConnected||admitted()!==true||!explicitOccupationServicePilot(search(),kind)){clear();return false}
   // Society re-renders its dialog content. Move the already admitted panel
   // instead of discarding in-flight request IDs or a running user step loop.
   if(context?.root&&context.kind===kind){context.host=host;host.append(context.root);return true}
   clear();
   const c={host,kind,root:null,basic:null,service:null,phase:'base',switching:false,lastStatus:0};context=c;
   const first=await read(c);if(!first||!alive(c))return false;
   if(await maybeService(c,first))return true;
   if(!alive(c))return false;
   c.root=host.ownerDocument.createElement('div');c.root.dataset.occupationServicePilot='';host.append(c.root);
   c.basic=createOccupationPilotPanel({client:basicAdapter(c,first),admitted:()=>alive(c)&&c.phase==='base',uuid});
   await c.basic.mount(c.root);return !!c.root?.isConnected;
  },clear
 });
}
