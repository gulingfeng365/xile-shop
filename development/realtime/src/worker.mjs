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
export function areaClass({bounds,current,create=options=>new Region(options),onTick=null,period=1000}){
 return class Area{
  constructor(ctx,env){
   this.ctx=ctx;this.env=env;this.area=null;this.timer=null;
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
    if(this.area){this.area.broadcast();this.sweep()}
    return refuse(204);
   }
   if(request.method!=='GET'||request.url!==internal+'open'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
    return refuse(404);
   let p;
   try{p=JSON.parse(request.headers.get('X-RT-Grant'))}catch{return refuse(403)}
   if(!validGrant(p,bounds,Date.now()))return refuse(403);
   const key=regionKey(p,bounds);
   if(this.env.XLRT_AREAS.idFromName(key).toString()!==this.ctx.id.toString())return refuse(403);
   this.area??=create({bounds,key,current:a=>current(a,this.env),now:()=>performance.now()});
   const pair=new WebSocketPair(),client=pair[0],server=pair[1];
   let c;
   try{c=this.area.connect(p,server)}catch(e){return refuse(e.message==='capacity'?429:403)}
   server.accept();
   const drop=()=>{
    const joined=!c.closed&&c.ready;
    this.area.close(c);
    if(joined)this.area.broadcast();
    if(!this.area.connections.size)this.sweep();
   };
   server.addEventListener('message',ev=>{
    const joined=c.ready;
    try{
     if(!this.area.receive(c,ev.data)||!joined&&c.ready)this.area.broadcast();
    }catch{this.area.close(c,'unavailable');this.area.broadcast()}
   });
   server.addEventListener('close',drop);
   server.addEventListener('error',drop);
   if(this.timer===null)this.timer=setInterval(()=>{
    const n=this.area.members.size;this.sweep();
    if(n!==this.area.members.size)this.area.broadcast();
   },period);
   return new Response(null,{status:101,webSocket:client});
  }
 };
}
