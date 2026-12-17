// The browser never decides who owns an item. This makes a server GET wait
// for the shared request slot instead of silently dropping an equipment refresh.
export function createOwnerEquipmentRead({ready,read}){
 let pending=null,running=false;
 function pump(){
  if(!pending||running||!ready())return false;
  running=true;const job=pending;
  const finish=result=>{running=false;pending=null;job.resolve(result)};
  let work;
  try{work=read()}catch{finish(null);return true}
  Promise.resolve(work).then(finish,()=>finish(null));
  return true
 }
 function request(){
  if(pending)return pending.promise;
  let resolve;
  const promise=new Promise(r=>{resolve=r});
  pending={promise,resolve};
  pump();
  return promise;
 }
 return {request,pump};
}
