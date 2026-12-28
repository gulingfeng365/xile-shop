// Request only the status of an existing operation. Never resubmit the
// operation, infer success, expose an account id or share a shopper's result.
import {Budget,label,natural,positive} from './protocol.mjs';
import {requestId} from './receipts.mjs';
import {sameActor} from './access.mjs';

export function watchReceipt(channel,request){
 if(!channel.handle||channel.frozen||!requestId(request)||!channel.authorized())return false;
 return channel.write({type:'check',generation:channel.handle,last:channel.number,request});
}

export function readReceipt(q,request){
 if(!requestId(request)||q?.type!=='receipt'||q.request!==request)return null;
 if(q.status==='pending'||q.status==='denied')return {state:q.status};
 if(q.status==='settled'&&positive(q.version)&&natural(q.worldMs))
  return {state:'settled',actionId:request,version:q.version,worldMs:q.worldMs};
 return null;
}

// resolve() must derive the original command and receipt from the business
// owner, authenticated lease and epoch. The sender supplies no action body.
// coalesce only duplicate reads. An unresolved transient lookup can be
// requested again on the current connection, including after a handoff.
export function receiptWatch({resolve,timeout=2000,parallel=4}){
 if(typeof resolve!=='function'||!positive(timeout)||timeout>5000||!positive(parallel)||parallel>8)
  throw Error('receipt adapter');
 const sessions=new WeakMap();
 const parse=q=>q?.type==='check'&&Object.keys(q).length===4&&label(q.generation)&&
   natural(q.last)&&requestId(q.request);
 function receive(c,q,now,region){
  if(!parse(q)||!c.ready||c.closed||c.frozen||!c.number||q.generation!==c.generation)return false;
  let session=sessions.get(c);
  if(!session){
   session={reads:new Map(),budget:new Budget(now,2,6)};
   sessions.set(c,session);
  }
  const {reads,budget}=session,{request,generation}=q;
  if(reads.has(request))return true;
  const reply={type:'receipt',generation,request,status:'pending'};
  if(reads.size>=parallel||!budget.take(now))return region.send(c,reply);
  const actor={...c.actor},ctl=new AbortController();
  reads.set(request,ctl);
  let timer;
  ctl.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
  function finish(result){
   if(reads.get(request)!==ctl)return;
   clearTimeout(timer);reads.delete(request);
   if(c.closed||c.frozen||c.generation!==generation||actor.owner!==c.actor.owner||
     !sameActor(actor,c.actor)||!region.check(c,region.now()))return;
   if(result?.state==='settled'&&result.actionId===request&&positive(result.version)&&natural(result.worldMs)){
    Object.assign(reply,{status:'settled',version:result.version,worldMs:result.worldMs});
   }else if(result?.state==='denied'||result?.state==='conflict')reply.status='denied';
   region.send(c,reply);
  }
  timer=setTimeout(()=>{ctl.abort();finish(null)},timeout);
  try{Promise.resolve(resolve(c,request,ctl.signal)).then(finish,()=>finish(null))}
  catch{finish(null)}
  return true;
 }
 function close(c){
  const session=sessions.get(c);
  if(!session)return;
  for(const ctl of session.reads.values())ctl.abort();
  session.reads.clear();sessions.delete(c);
 }
 return {parse,receive,close};
}
