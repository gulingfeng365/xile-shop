// Test adapter, reachable only on the authenticated loopback fixture.
// Keep the original HTTP owner off the realtime event loop, as a separate
// service would be. A timeout never means the business operation failed.
import {Worker} from 'node:worker_threads';
import {receiptWatch} from '../../src/receipt-watch.mjs';
import {code} from './scenarios.mjs';
export async function checkout(options){
 const worker=new Worker(new URL('./commerce.mjs',import.meta.url),{workerData:{...options,commerce:true}});
 let counter=0,failed=null,stopped=false,high=0,busy=0;
 const active=new Map();
 worker.on('message',({id,result})=>active.get(id)?.finish(null,result));
 function failure(error){
  if(stopped)return;
  failed=error;
  for(const a of active.values())a.finish(error);
 }
 worker.on('error',failure);
 worker.on('exit',code=>failure(Error('checkout worker exit '+code)));
 function send(id,kind,slot,request,signal){
  if(failed)return Promise.reject(failed);
  if(active.size>=48){busy++;return Promise.resolve({state:'pending'})}
  return new Promise((ok,no)=>{
   function cancel(){finish(Error('checkout read expired'))}
   const timer=setTimeout(cancel,kind==='check'?2000:30000);
   function finish(err,result){
    if(!active.delete(id))return;
    clearTimeout(timer);signal?.removeEventListener('abort',cancel);
    if(err)no(err);else ok(result);
   }
   active.set(id,{finish});high=Math.max(high,active.size);
   if(signal?.aborted){cancel();return}
   signal?.addEventListener('abort',cancel,{once:true});
   if(kind!=='init')worker.postMessage({id,kind,slot,request});
  });
 }
 try{await send(0,'init')}catch(e){stopped=true;await worker.terminate();throw e}
 const extend=receiptWatch({resolve(c,id,signal){
  const p=c.actor;
  if(p.world!=='world63'||p.epoch!=='trial'||p.life!==1||p.alias!==code(p.slot))return {state:'denied'};
  return send(++counter,'check',p.slot,id,signal);
 }});
 return {extend,
  async order(i,id,res){
   try{
    const r=await send(++counter,'order',i,id);
    res.writeHead(r.state==='received'?200:r.state==='pending'?503:409);res.end();
   }catch{res.writeHead(503);res.end()}
  },
  async summary(){
   const q=await send(++counter,'summary');
   return {...q,busy,high,pending:active.size};
  },
  async close(){
   stopped=true;
   for(const a of active.values())a.finish(Error('stopped'));
   if(worker.threadId===-1)return;
   await new Promise(resolve=>{
    const guard=setTimeout(()=>worker.terminate(),1500);
    worker.once('exit',()=>{clearTimeout(guard);resolve()});
    worker.postMessage({kind:'end'});
   });
  }
 };
}
