// Optional isolated POP pilot. This module must be reached only from an
// intentionally requested owner view; authorization remains with the gateway.
export const occupationPilotEndpoint='/api/world/world63/pop-pilot';
const iso='isolated-nonplayer-v1';
const localId=/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/;
const validCount=n=>Number.isSafeInteger(n)&&n>=0;
const clean=(s,max=120)=>typeof s==='string'&&s.trim()&&s.trim().length<=max?s.trim():null;
const stateLabel={
 'eligible-offer':'有可申请试点岗位','no-eligible-offer':'暂无可申请岗位',
 'employed-in-pilot':'试点已就业','placed-awaiting-identity-binding':'岗位已暂置，仍待身份绑定',
 'awaiting-identity-binding':'仍待身份绑定','seeking':'试点求职中'
};
export function normalizeOccupationPilot(raw){
 if(!raw||raw.scope!==iso||raw.formal!==false||raw.synthetic!==true||raw.ok!==true||
    !Array.isArray(raw.actors)||raw.actors.length<1||raw.actors.length>4)return null;
 const capabilities=Array.isArray(raw.capabilities)?raw.capabilities:[],seen=new Set(),actors=[];
 for(const a of raw.actors){
  if(!a||a.formal!==false||a.ok!==true||typeof a.localId!=='string'||!localId.test(a.localId)||
     !clean(a.name)||!clean(a.state,80)||seen.has(a.localId))return null;
  seen.add(a.localId);
  const suppliedOffer=a.offer??(a.state==='eligible-offer'&&a.jobLabel?{role:a.jobLabel,wagePerShift:a.wageOffer,currency:a.currency}:null);
  const offer=suppliedOffer&&clean(suppliedOffer.role,80)&&validCount(suppliedOffer.wagePerShift)&&suppliedOffer.currency==='联邦币'
   ?{role:clean(suppliedOffer.role),wagePerShift:suppliedOffer.wagePerShift,currency:suppliedOffer.currency}:null;
  // Only this exact explicitly exported capability can expose a button.
  const seek=capabilities.includes('seek-work')&&a.state==='eligible-offer'&&offer!==null;
  actors.push({id:a.localId,name:clean(a.name),state:clean(a.state,80),seek,
   occupation:clean(a.occupation,80)??null,jobLabel:a.state!=='eligible-offer'?clean(a.jobLabel,80):null,
   reason:clean(a.reason,160),phase:clean(a.phase??raw.phase,80),offer,
   actualWagesPaid:validCount(a.actualWagesPaid)?a.actualWagesPaid:null});
 }
 return {actors,seek:actors.some(a=>a.seek)};
}
export function createOccupationPilotClient(send=fetch){
 const common={credentials:'same-origin',cache:'no-store'};
 const headers={'X-Xile-Map-Mode':'national-63'};
 return {
  async read(){
   try{
    const res=await send(occupationPilotEndpoint,{...common,headers});
    return res.status===200?normalizeOccupationPilot((await res.json())?.pilot):null;
   }catch{return null}
  },
  async seek(selection,requestId){
   if(typeof selection!=='string'||!localId.test(selection)||typeof requestId!=='string'||! /^[a-zA-Z0-9_-]{16,96}$/.test(requestId))throw Error('invalid request');
   try{
    const res=await send(occupationPilotEndpoint,{...common,method:'POST',
     headers:{...headers,'Content-Type':'application/json'},
     body:JSON.stringify({action:'seek-work',requestId,selection})});
    // This is transport status only. Never project a job or money from a POST.
    if(res.status===200){
     try{
      const receipt=(await res.json())?.pilot;
      const reason=receipt?.formal===false&&receipt?.ok===false?clean(receipt.reason,80):null;
      if(reason)return {status:200,reason};
     }catch{}
    }
    return {status:res.status};
   }catch{return {status:0}}
  }
 };
}
function add(doc,parent,tag,text=''){
 const node=doc.createElement(tag);if(text)node.textContent=text;parent.append(node);return node;
}
export function createOccupationPilotPanel({client=createOccupationPilotClient(),admitted=()=>true,uuid=()=>crypto.randomUUID()}={}){
 let current=null,generation=0,readPromise=null,operation=null,busy=false;
 async function fresh(afterWrite=false){
  if(afterWrite&&readPromise)await readPromise;
  readPromise??=client.read().finally(()=>{readPromise=null});
  return readPromise
 }
 function remove(){current?.group?.remove();if(current)current.group=null}
 function render(context,view,notice=''){
  if(context!==current)return;
  if(!context.host.isConnected||!admitted())return remove();
  if(!view)return remove();
  const {host}=context,doc=host.ownerDocument;
  let group=context.group;
  if(!group){
   group=add(doc,host,'details');group.dataset.occupationPilot='';
   group.style.cssText='margin:.55rem 0;min-width:0;overflow-wrap:anywhere';
   const summary=add(doc,group,'summary','隔离职业试点');summary.style.minHeight='2.75rem';
   context.group=group;context.body=add(doc,group,'div');
  }
  const {body}=context;body.replaceChildren();
  add(doc,body,'h4','专用账号 · 独立非玩家模拟');
  add(doc,body,'p','该试点只操作隔离 NPC 与模拟经济记录；不会改变真人玩家存档、实际权限或正式资产。');
  const message=add(doc,body,'p',notice);message.setAttribute('role','status');
  const refresh=add(doc,body,'button','刷新服务器状态');refresh.type='button';refresh.disabled=busy;
  refresh.onclick=async()=>{if(!busy)await update(context)};
  if(operation&&!view.actors.some(a=>a.id===operation.selection&&a.state==='eligible-offer'))operation=null;
  for(const a of view.actors){
   const card=add(doc,body,'div');card.dataset.occupationPilotActor=a.id;
   card.style.cssText='margin:.65rem 0;min-width:0;overflow-wrap:anywhere';
   add(doc,card,'strong',a.name);
   add(doc,card,'p','当前职业：'+(a.occupation??a.jobLabel??'服务器未确认'));
   add(doc,card,'p','服务器状态：'+(stateLabel[a.state]??a.state));
   if(a.reason)add(doc,card,'small',a.reason);
   if(a.phase)add(doc,card,'p','服务器阶段：'+a.phase);
   if(a.offer&&a.state==='eligible-offer'){
    add(doc,card,'p','可申请试点岗位：'+a.offer.role);
    add(doc,card,'small','模拟岗位报价 '+a.offer.wagePerShift+' '+a.offer.currency+'/班；不是正式工资或到账证明。');
   }
   if(a.actualWagesPaid!==null)add(doc,card,'p','试点已实际结算：'+a.actualWagesPaid+' 联邦币（隔离记录，不是玩家余额）');
   if(a.seek){
    const action=add(doc,card,'button',operation?.selection===a.id?'重试同一找工作请求':'找工作（仅隔离试点）');
    action.type='button';action.disabled=busy||!!operation&&operation.selection!==a.id;
    action.onclick=async()=>{
     if(context!==current)return;
     if(busy)return;
     if(!admitted())return remove();
     operation??={selection:a.id,requestId:uuid()};
     if(operation.selection!==a.id)return;
     busy=true;render(context,view,'正在提交试点请求，结果以服务器重新读取为准。');
     try{
      const result=await client.seek(operation.selection,operation.requestId);
      const refreshed=await fresh(true);
      if(result.status>=400&&result.status<500)operation=null;
      busy=false;
      if(context!==current){if(current)await update(current);return}
      if(!refreshed)return remove();
      const detail=result.status===200?(result.reason?'服务端未接受：'+result.reason+'；以下为重新读取的状态。':'已收到回执；以下为重新读取的服务器状态。'):
       result.status===0||result.status>=500?'提交结果未能核实；如还可申请，可重试同一请求。':'该请求未获接受；以下为服务器状态。';
      render(context,refreshed,detail);
     }catch{busy=false;if(context===current)await update(context)}
    };
   }
  }
 }
 async function update(context){
  if(!admitted())return remove();
  const v=await fresh();
  if(context===current&&context.host.isConnected&&admitted())render(context,v);
 }
 return {
  async mount(host){
   if(!admitted())return;
   const context={host,group:null,body:null,epoch:++generation};
   current=context;
   await update(context)
  },
  clear(){
   generation++;remove();current=null;operation=null;
  }
 }
}
