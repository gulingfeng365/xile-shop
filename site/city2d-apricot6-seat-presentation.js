// Presentation sequencing only: asynchronous UI work cannot overwrite a newer
// authorized seat result. No sequence here represents a simulation clock.
const exitStates=new Set(['awaiting-exit','exit-blocked']);
const presentable=new Set(['confirmed','awaiting-exit','exit-blocked','none','rejected']);
const sameRun=(a,b)=>a&&b&&['route','vehicleId','cycle','from','to'].every(k=>a[k]===b[k]);

export function apricot6SeatPresentation({wire,queue=queueMicrotask,present}={}){
 if(typeof wire?.check!=='function'||typeof wire.refreshExit!=='function'||
    typeof queue!=='function'||typeof present!=='function')throw TypeError('Missing seat presentation adapter');
 let requested=0,authoritative=0,confirmed=false,closed=false,painted=null;
 // present is the synchronous UI setter, not a player action. Queue owns
 // latency; the guard is rechecked synchronously at the actual setter.
 async function refresh(){
  if(closed)return 'closed';
  const seq=++requested;
  const reply=await (confirmed?wire.refreshExit():wire.check());
  if(closed||seq<authoritative)return 'superseded';
  if(!presentable.has(reply?.status))return reply?.status??'pending';
  authoritative=seq;
  if(reply.status==='confirmed')confirmed=true;
  return await new Promise((resolve,reject)=>{
   queue(()=>{
    if(closed||seq!==authoritative){resolve('superseded');return}
    try{
     if(exitStates.has(reply.status)){
      const exit={...reply.exit,keepExistingFollow:reply.exit?.keepExistingFollow===true&&!!sameRun(painted,reply.exit)};
      present(Object.freeze({status:reply.status,attachment:null,exit:Object.freeze(exit)}));
     }else{
      present(reply);
      painted=reply.status==='confirmed'?reply.attachment:null;
     }
     resolve(reply.status);
    }catch(error){reject(error)}
   })
  })
 }
 function close(){
  closed=true;
  authoritative=++requested;
  painted=null;
  wire.cancel?.();
 }
 return Object.freeze({refresh,close});
}
