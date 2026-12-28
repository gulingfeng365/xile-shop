import {refuse} from './gateway.mjs';
import {Region} from './region.mjs';
import {regionKey,validGrant,sameActor} from './access.mjs';

// Only callable through a private service binding. The outside route never
// forwards headers provided by the browser, cookies, sessions or raw uid.
const internal='https://scope.invalid/';
function bound(env,key){
 return env.XLRT_AREAS.get(env.XLRT_AREAS.idFromName(key));
}
export function openRegion(env,key,grant){
 return bound(env,key).fetch(internal+'open',{headers:{
  Upgrade:'websocket','X-RT-Grant':JSON.stringify(grant)
 }});
}
// Same-region refresh of a trusted owner grant, not a browser position API.
// Do not forward account IDs, cookies, session tokens or arbitrary metadata.
const grantFields=['world','epoch','owner','alias','life','handle','expires','version','x','y','room','active','allowed','vehicle','canRide'];
function grantPayload(p){return Object.fromEntries(grantFields.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]]))}
export function confirmRegion(env,key,grant){
 return bound(env,key).fetch(internal+'confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(grantPayload(grant))});
}
export function revokeRegion(env,key,handle){
 return bound(env,key).fetch(internal+'revoke',{method:'POST',body:handle});
}
export function disableRegion(env,key){
 return bound(env,key).fetch(internal+'disable',{method:'POST'});
}
// create() must consume authorized grants and synchronous revocations. No
// database binding, writable representation of a player, or tick per socket.
// Membership mutations take effect immediately. Only their display waits
// up to one short window, including the initial fulls of a join storm.
// A disconnected/revoked socket is never a target of the delayed sweep.
export function membershipBatch({windowMs=16,schedule=setTimeout,cancel=clearTimeout}={}){
 if(!Number.isInteger(windowMs)||windowMs<1||windowMs>50)throw Error('membership cadence');
 let scheduled=null;
 function clear(){
  if(scheduled!==null){cancel(scheduled);scheduled=null}
 }
 return {clear,change(area){
  if(!area.members.size){clear();return}
  if(scheduled!==null)return;
  scheduled=schedule(()=>{
   scheduled=null;
   if(area.members.size)area.broadcast();
  },windowMs);
 }};
}

export function areaClass({bounds,current,create=options=>new Region(options),onTick=null,period=1000}){
 return class Area{
  constructor(ctx,env){
   this.ctx=ctx;this.env=env;this.area=null;this.timer=null;this.batch=membershipBatch();
  }
  sweep(){
   this.area.expire();
   if(onTick)onTick(this.area);
   if(this.area.deferred.size)this.area.pump();
   if(!this.area.connections.size&&this.timer!==null){
    clearInterval(this.timer);this.timer=null;
   }
  }
  async confirmRequest(request){
   // This method is reachable only through the private Area binding. The
   // original owner must first update its synchronous current() fence.
   // An unbound or unverified service cannot establish that authority here.
   if(request.headers.get('Content-Type')!=='application/json')return refuse(415);
   let p;
   try{const text=await request.text();if(text.length>2048)return refuse(413);p=JSON.parse(text)}catch{return refuse(400)}
   if(!p||Array.isArray(p)||typeof p!=='object'||Object.keys(p).some(k=>!grantFields.includes(k))||!validGrant(p,bounds,Date.now()))return refuse(403);
   const key=regionKey(p,bounds);
   if(this.env.XLRT_AREAS.idFromName(key).toString()!==this.ctx.id.toString())return refuse(403);
   if(!this.area||this.area.key!==key)return refuse(409);
   const c=this.area.members.get(p.alias);
   // Never use a stale or cross-owner refresh to revoke a new connection.
   // Transfer/out-of-region, room changes, and generation replacement must
   // use the existing owner handoff/revoke; only a live same-grant advance.
   if(!c||!c.ready||c.closed||c.frozen||c.actor.room!==p.room||!sameActor(c.actor,p)||c.actor.owner!==p.owner||p.version<=c.actor.version)return refuse(409);
   if(!this.area.check(c,this.area.now()))return refuse(409);
   if(!this.area.valid(p))return refuse(403);
   if(!this.area.confirm(c,p))return refuse(409);
   this.batch.change(this.area);
   return refuse(204);
  }
  async fetch(request){
   if(request.method==='POST'){
    if(request.url===internal+'confirm')return this.confirmRequest(request);
    if(request.url===internal+'disable')this.area?.stop();
    else if(request.url===internal+'revoke')this.area?.revoke(await request.text());
    else return refuse(404);
    if(this.area)this.sweep();
    return refuse(204);
   }
   if(request.method!=='GET'||request.url!==internal+'open'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
    return refuse(404);
   let p;
   try{p=JSON.parse(request.headers.get('X-RT-Grant'))}catch{return refuse(403)}
   if(!validGrant(p,bounds,Date.now()))return refuse(403);
   const key=regionKey(p,bounds);
   if(this.env.XLRT_AREAS.idFromName(key).toString()!==this.ctx.id.toString())return refuse(403);
   this.area??=create({bounds,key,membership:this.batch.change,current:a=>current(a,this.env),now:()=>performance.now()});
   const pair=new WebSocketPair(),client=pair[0],server=pair[1];
   let c;
   try{c=this.area.connect(p,server)}catch(e){return refuse(e.message==='capacity'?429:403)}
   server.accept();
   const drop=()=>{
    this.area.close(c);
    if(!this.area.connections.size)this.sweep();
   };
   server.addEventListener('message',ev=>{
    try{this.area.receive(c,ev.data)}
    catch{this.area.close(c,'unavailable')}
   });
   server.addEventListener('close',drop);
   server.addEventListener('error',drop);
   if(this.timer===null)this.timer=setInterval(()=>this.sweep(),period);
   return new Response(null,{status:101,webSocket:client});
  }
 };
}
