import {clearCabExit,rememberCabExit,pendingCabExit} from './city2d-cab-resume.js';
import {mountCab} from './city2d-cab-panel.js';
import {cabLegs} from './city2d-cab-route.js';

// The owner-only pilot is absent unless explicitly enabled by the server.
export function installCab({travel,snapshot,send,now,feet,canLand,land,scope,storage=()=>sessionStorage}){
 const dialog=document.createElement('dialog'),body=document.createElement('section');
 const open=document.createElement('button'),close=document.createElement('button');
 open.textContent='银杏路 ⇄ 大学路 · 叫车';close.textContent='返回';
 open.type=close.type='button';
 dialog.append(body,close);
 let dispose,pending=false,dismissed;
 // Storage denial must not strand a rider in the modal. A transient
 // checkpoint can still reconcile the result in the live tab.
 let transient=null;
 const local=()=>({
  setItem(key,value){transient=value;try{storage().setItem(key,value)}catch{}},
  getItem(key){return transient??storage().getItem(key)},
  removeItem(key){transient=null;try{storage().removeItem(key)}catch{}}
 });
 const read=()=>{
  const d=snapshot();
  if(!d?.xl32CabAvailable||!d.me||!d.account)throw Error('接驳服务不可用');
  return {balance:d.account.deposit,journey:d.me.cabJourney,receipt:d.me.cabReceipt,
   arrival:d.me.cabArrival,generation:d.life.generation};
 };
 const origin=()=>{
  const point=feet();
  return point?cabLegs.findIndex(({point:{x,y}})=>Math.hypot(point[0]-x,point[1]-y)<29):-1;
 };
 function show(){
  if(dialog.open)return;
  const generation=read().generation,session=scope();
  dialog.showModal();
  dispose=mountCab(body,{load:async()=>read(),now,origin,
   async send(command){
    const {journey}=read();
    if(!session||session!==scope()||generation!==read().generation||!Number.isFinite(now()))throw Error('请重新核对角色和交通时间');
    if(command.op==='arrive'&&(!journey||origin()!==journey.index||!canLand(cabLegs[1-journey.index].point)))
     throw Error('请确认仍在原站且下车点畅通');
    if(command.op==='arrive'&&!rememberCabExit(local,session,snapshot()?.me,command.id))
     throw Error('无法保存下车凭据，请核对回执或浏览器存储');
    pending=true;
    try{
     const result=await send({...command,generation});
     if(!result||result.error)throw Error(result?.error||'请重新核对行程');
     return read();
    }finally{pending=false}
   },
   land(arrival){
    const point=pendingCabExit(local,scope(),snapshot()?.me,origin(),now());
    if(!point||generation!==read().generation||generation!==arrival.generation||!canLand(point))
     throw Error('落点或角色已变更，未移动');
    land(point);clearCabExit(local);
   }});
 }
 function leave(){
  if(pending)return;
  const q=snapshot()?.me?.cabJourney;
  if(q?.state==='riding'&&origin()===q.index&&Number.isFinite(now()))return;
  dismissed=q?.id;
  dialog.close();
 }
 dialog.oncancel=e=>{e.preventDefault();leave()};
 close.onclick=leave;
 dialog.onclose=()=>dispose?.();
 open.onclick=show;
 function update(){
  const d=snapshot();
  if(!d?.xl32CabAvailable||!d.account){
   open.remove();if(dialog.open&&!pending)dialog.close();return;
  }
  if(!pending&&!document.hidden&&d.me?.cabArrival&&!d.me.cabJourney){
   const point=pendingCabExit(local,scope(),d.me,origin(),now());
   if(point&&canLand(point)){
    land(point);clearCabExit(local);
    if(dialog.open)dialog.close();
   }
  }
  if(!dialog.isConnected)document.body.append(dialog);
  if(travel.open&&!open.isConnected)travel.prepend(open);
  const q=d.me.cabJourney;
  close.disabled=pending||(q?.state==='riding'&&origin()===q.index&&Number.isFinite(now()));
  if(q?.state==='riding'&&dismissed!==q.id&&!dialog.open&&!pending&&!document.hidden)show();
 }
 new MutationObserver(update).observe(travel,{attributes:true,attributeFilter:['open']});
 setInterval(update,1000);
}
