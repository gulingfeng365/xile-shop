// Opt-in handler factory for an owner-mounted route only. No production
// routing or D1 migration is installed by this module.
import {sceneSurface} from './world63-bus-surface.mjs';
import {serverCityFleet} from './world63-bus-fleet.mjs';

const ownKeys=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
 Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const integer=n=>Number.isSafeInteger(n)&&n>0;
const directions=new Set(['east','west','north','south']);
const serviceKey=s=>typeof s==='string'&&/^apricot-city-v2\/[1-8]\/\d{1,2}(?:\/back)?$/.test(s);
const response=(data,status=data.ok?200:409)=>Response.json(data,{
 status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const reject=(code,status)=>response({ok:false,code},status);
async function readBody(req){
 if(!req.body)return null;
 const input=req.body.getReader(),utf8=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,raw='';
 try{
  for(;;){
   const {done,value}=await input.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>512){await input.cancel();return null}
   raw+=utf8.decode(value,{stream:true});
  }
  return raw+utf8.decode();
 }catch{return null}
}
async function readIntent(req){
 try{return JSON.parse(await readBody(req))}catch{return null}
}
export function createWorld63BusService(options){
 const fleet=serverCityFleet(options);
 return fleet?handler(fleet):null;
}
function handler(fleet,paid=false){
 return async(req,env)=>{
  try{
   const url=new URL(req.url);
   if(req.method==='GET')return response(await fleet.status(req,env));
   if(req.method!=='POST')return reject('method-unavailable',405);
   if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')
    return reject('origin-or-content',403);
   const msg=await readIntent(req);
   if(ownKeys(msg,['op'])){
    if(msg.op==='place')return response(await fleet.place(req,env));
    if(msg.op==='advance')return response(await fleet.tick(req,env));
   }
   if(ownKeys(msg,['op','direction','sequence'])&&msg.op==='step'&&directions.has(msg.direction)&&integer(msg.sequence))
    return response(await fleet.step(req,env,{direction:msg.direction,sequence:msg.sequence}));
   if(ownKeys(msg,['op','route','sequence'])&&serviceKey(msg.route)&&integer(msg.sequence)){
    const intent={route:msg.route,sequence:msg.sequence};
    if(msg.op==='wait')return response(await fleet.wait(req,env,intent));
    if(msg.op==='board'&&paid)return reject('ticket-required',409);
    if(msg.op==='board')return response(await fleet.tick(req,env,intent));
   }
   return reject('invalid-intent',400);
  }catch{return reject('service-unavailable',503)}
 };
}

// Construct once per private serial world. The simulation calls onFrame
// after committing a real frame, including while all passengers are offline.
// Reject overlap instead of queuing stale movement or door samples.
export function createWorld63BusOwner(options){
 return createOwner(options,null)
}
// Ticketing is opt-in for the whole instance. A missing factory must never
// silently select the free pilot. Supply createWorld63TicketService here.
export function createWorld63PaidBusOwner(options,makeTickets){
 if(typeof makeTickets!=='function')return null;
 return createOwner(options,makeTickets)
}
function createOwner({world,db,numbers,readSnapshot,verifyAdminDuty,actorScope},makeTickets){
 if(typeof readSnapshot!=='function')return null;
 const fleet=serverCityFleet({world,db,numbers,readSurface:sceneSurface(readSnapshot),actorScope});
 if(!fleet)return null;
 let busy=false;
 const run=async action=>{
  if(busy)return {ok:false,code:'owner-busy'};
  busy=true;
  try{return await action()}finally{busy=false}
 };
 // Body decoding stays outside the lock. No HTTP operation exposes onFrame.
 const methods={};
 for(const name of ['status','place','tick','step','wait']){
  methods[name]=(...args)=>run(()=>fleet[name](...args))
 }
 const owner={handle:handler(methods,!!makeTickets),onFrame:env=>run(()=>fleet.observeArrivals(env)),
  // Private server read; intentionally no HTTP route or client pin.
  passengerLoad:(request,env,route)=>run(()=>fleet.passengerLoad(request,env,route))};
 if(!makeTickets)return Object.freeze(owner);
 const tickets=makeTickets({fleet,db,verifyAdminDuty});
 if(typeof tickets!=='function')return null;
 owner.ticket=async(req,env)=>{
  try{
   if(env?.XILE_DB!==db)return reject('invalid-scene',503);
   if(req.method!=='POST')return reject('method-unavailable',405);
   const url=new URL(req.url);
   if(url.protocol!=='https:'||req.headers.get('origin')!==url.origin||
     req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')
    return reject('origin-or-content',403);
   // Never occupy the world while waiting for the request stream. Keep
   // the original body and headers for the ticket service's own checks.
   const body=await readBody(req);
   if(!body||req.signal?.aborted)return reject('invalid-intent',400);
   const buffered=new Request(req.url,{method:'POST',headers:req.headers,body,signal:req.signal});
   const result=await run(()=>tickets(buffered,env));
   return result instanceof Response?result:reject('owner-busy',409)
  }catch{return reject('ticket-unavailable',503)}
 };
 return Object.freeze(owner)
}
