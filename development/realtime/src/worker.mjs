import {refuse} from './gateway.mjs';
import {Region} from './region.mjs';
import {regionKey,validGrant} from './access.mjs';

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
  async fetch(request){
   if(request.method==='POST'){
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
