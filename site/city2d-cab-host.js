import {mountCab} from './city2d-cab-panel.js';
import {cabLegs} from './city2d-cab-route.js';

// The owner-only pilot is absent unless explicitly enabled by the server.
export function installCab({travel,snapshot,send,now,feet,canLand,land}){
 const dialog=document.createElement('dialog'),body=document.createElement('section');
 const open=document.createElement('button'),close=document.createElement('button');
 open.textContent='银杏路 ⇄ 大学路 · 叫车';close.textContent='返回';
 open.type=close.type='button';
 dialog.append(body,close);
 let dispose,pending=false,dismissed;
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
  const generation=read().generation;
  dialog.showModal();
  dispose=mountCab(body,{load:async()=>read(),now,origin,
   async send(command){
    const {journey}=read();
    if(generation!==read().generation||!Number.isFinite(now()))throw Error('请重新核对角色和交通时间');
    if(command.op==='arrive'&&(!journey||origin()!==journey.index||!canLand(cabLegs[1-journey.index].point)))
     throw Error('请确认仍在原站且下车点畅通');
    pending=true;
    try{
     const result=await send({...command,generation});
     if(!result||result.error)throw Error(result?.error||'请重新核对行程');
     return read();
    }finally{pending=false}
   },
   land(arrival){
    if(generation!==read().generation||generation!==arrival.generation||!canLand(arrival.point))
     throw Error('落点或角色已变更，未移动');
    land(arrival.point);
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
  if(!dialog.isConnected)document.body.append(dialog);
  if(travel.open&&!open.isConnected)travel.prepend(open);
  const q=d.me.cabJourney;
  close.disabled=pending||(q?.state==='riding'&&origin()===q.index&&Number.isFinite(now()));
  if(q?.state==='riding'&&dismissed!==q.id&&!dialog.open&&!pending&&!document.hidden)show();
 }
 new MutationObserver(update).observe(travel,{attributes:true,attributeFilter:['open']});
 setInterval(update,1000);
}
