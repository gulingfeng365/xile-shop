// Isolated observation hooks. The baseline still uses the original key,
// inventory, submit, authorizer, transaction and drawing code.
import {decode,encode} from './packed.mjs';
import {time,round} from './instrument.mjs';
export function annotate(files){
 const ui='/city2d-armory-ui.js',city='/city2d.js';
 function tap(source,at,after){
  if(source.split(at).length!==2)throw Error('missing action marker '+at);
  return source.replace(at,()=>at+after);
 }
 let body=decode(files,ui);
 body=tap(body,' function predictShot(item,dx,dy){',`
   window.__xlrtShots?.push({at:performance.timeOrigin+performance.now(),type:'predict',before:item.rounds});`);
 body=tap(body,' function queueCombat(command){',`
   window.__xlrtShots?.push({at:performance.timeOrigin+performance.now(),type:'queue',op:command.op,
     seq:command.seq??null,local:inventory()?.items?.[command.model]?.rounds,raw:rawInventory()?.items?.[command.model]?.rounds});`);
 body=tap(body,' function flight(ctx,shot,stand,side){',`
   if(!String(shot.key).startsWith('local-')&&window.__xlrtShots&&!window.__xlrtShots.some(m=>m.key===shot.key))
    window.__xlrtShots.push({type:'draw',key:shot.key,at:performance.timeOrigin+performance.now()});`);
 files[ui]=encode(body);
 const init=`
window.__xlrtShots=[];
window.__xlrtArmory={
 act:(op,model)=>armory.post(op,{model}).then(x=>x?.error??'ok'),
 state:()=>({held:armory.held()?.model,view:armory.held()?.rounds,badge:document.querySelector('[data-ammo]')?.textContent,
   raw:society.tradeSnapshot()?.me?.armory?.items?.[armory.held()?.model]?.rounds}),
 marks:()=>window.__xlrtShots
};`;
 const map=tap(decode(files,city),'  submit:async command=>{\n  const combat=',`
   (window.__xlrtShots?.push({type:'submit',op:command.op,seq:command.seq??null,at:performance.timeOrigin+performance.now()}),true)&&`);
 files[city]=encode(map+init);
}
export function actionTrace(delay=0){
 const calls=[],requests=new Map();
 let first=true;
 const track=async({index,request,dispatch,phase})=>{
  if(index!==0)return dispatch();
  const arrival=time(),path=new URL(request.url).pathname;
  if(path.endsWith('/presence')){
   const item={op:'presence',phase,arrival};calls.push(item);
   const result=await dispatch();
   item.done=time();return result;
  }
  if(request.method!=='POST')return dispatch();
  const cmd=await request.clone().json();
  if(cmd.type!=='armory')return dispatch();
  if(!requests.has(cmd.request))requests.set(cmd.request,'a'+(requests.size+1));
  const sample={action:requests.get(cmd.request),seq:cmd.seq??null,op:cmd.op,model:cmd.model,phase,arrival};
  calls.push(sample);
  const result=await dispatch();
  sample.persisted=time();sample.status=result.status;
  const data=await result.clone().json();
  sample.rounds=data.me?.armory?.items?.[cmd.model]?.rounds??null;
  sample.error=data.error??null;
  if(cmd.op==='fire'&&first){
   first=false;
   await new Promise(resolve=>setTimeout(resolve,delay));
  }
  sample.done=time();
  return result;
 };
 return {track,calls,relative(start){
  return calls.filter(x=>x.arrival>=start).map(({arrival,persisted,done,...r})=>({...r,receiptMs:round(arrival-start),
   persistedByMs:persisted?round(persisted-start):null,replyReadyMs:done?round(done-start):null}));
 }};
}
