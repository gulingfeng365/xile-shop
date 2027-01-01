import {Budget,VERSION,LEASE_MS,HELLO_MS,MAX_DOWN,generation,parseFrame} from './protocol.mjs';
import {validGrant,regionKey,basic,inScope,sameActor} from './access.mjs';

const encoder=new TextEncoder();
const identical=(a,b)=>a&&a.x===b.x&&a.y===b.y&&a.vehicle===b.vehicle&&a.angle===b.angle&&a.brake===b.brake&&a.vx===b.vx&&a.vy===b.vy;
function nearby(c,peers){
 const visible=new Map(),p=c.actor;
 for(const other of peers.values()){
  const q=other.actor;
  if(inScope(p,q)&&Math.abs(q.x-p.x)<=1600&&Math.abs(q.y-p.y)<=1200)visible.set(q.alias,basic(q));
 }
 return visible;
}
// No formal business writes. current() is the synchronous lease/revocation
// view supplied by the owning service, never a per-frame SQL lookup.
export class Region{
 constructor({key,bounds,current,now,wall=Date.now,id=generation,project=nearby,
  same=identical,release=()=>{},membership=null,accept=()=>true,extend=null,maximum=1500,bytesPerSecond=96*1024*1024,lagLimit=32}){
  if(!key||typeof current!=='function'||typeof now!=='function')throw Error('missing owner');
  this.key=key;this.bounds=bounds;this.current=current;this.id=id;this.epoch=id();
  this.clock=now;this.wall=wall;this.time=now();
  this.membership=membership;this.release=release;this.project=project;this.same=same;this.accept=accept;this.extend=extend;
  this.maximum=maximum;this.members=new Map();this.connections=new Set();
  // Monotonic in-memory sweep invalidation, no additional database reads.
  this.projectionRevision=0;
  this.limit=new Budget(this.time,30000,6000);
  this.lagLimit=lagLimit;this.deferred=new Set();
  this.delivery=new Budget(this.time,bytesPerSecond,Math.max(MAX_DOWN,bytesPerSecond/2));
  this.resnap=new Budget(this.time,500,1500);
  this.stats={inputs:0,rejected:0,full:0,delta:0,bytes:0,limited:0,closed:0,coalesced:0,repaired:0,lagPeak:0,delayedPeak:0};
 }
 now(){return this.time=Math.max(this.time,this.clock())}
 valid(p){
  try{return validGrant(p,this.bounds,this.wall())&&regionKey(p,this.bounds)===this.key&&this.current(p)===true}
  catch{return false}
 }
 connect(actor,wire){
  if(!this.valid(actor))throw Error('denied');
  if(this.connections.size>=this.maximum)throw Error('capacity');
  const now=this.now();
  const c={actor:{...actor},wire,generation:this.id(),number:0,processed:0,sequence:0,
   seen:0,delayed:null,views:new Map(),ready:false,closed:false,expires:now+HELLO_MS,
   // Owner simulation may update poses directly; invalidate only this live member.
   invalidateProjection:()=>this.invalidateProjection(c),
   sessionUntil:now+Math.max(0,actor.expires-this.wall()),
   bucket:new Budget(now,32,48),rebuild:new Budget(now,1,2)};
  this.connections.add(c);
  return c;
 }
 invalidateProjection(c){
  if(c.ready&&!c.closed&&this.members.get(c.actor.alias)===c)this.projectionRevision++;
 }
 defer(c,at){
  c.delayed??=at;this.deferred.add(c);this.stats.coalesced++;
  this.stats.delayedPeak=Math.max(this.stats.delayedPeak,this.deferred.size);
  if(at-c.delayed>=3000)this.close(c,'overload');
  return false;
 }
 pump(){
  // Only the need for a fresh view is queued. Resume against the most
  // recent authorized projection. Receipts never enter this coalescer.
  for(const c of this.deferred)this.snapshot(c);
 }
 send(c,q,movement=false){
  if(c.closed)return false;
  const data=JSON.stringify(q),bytes=encoder.encode(data).length;
  if(bytes>MAX_DOWN||c.wire.bufferedAmount>MAX_DOWN*2){this.close(c,'overload');return false}
  if(movement&&!this.delivery.take(this.time,bytes))return this.defer(c,this.time);
  try{c.wire.send(data);this.stats.bytes+=bytes;return true}
  catch{this.close(c,'offline');return false}
 }
 close(c,reason='offline'){
  if(c.closed)return;
  c.closed=true;this.connections.delete(c);
  if(this.members.get(c.actor.alias)===c){
   this.members.delete(c.actor.alias);this.projectionRevision++;this.membership?.(this);
  }
  c.views.clear();c.interest?.reset();this.deferred.delete(c);this.stats.closed++;
  try{this.extend?.close?.(c)}catch{this.stats.rejected++}
  try{this.release(c)}catch{this.stats.rejected++}
  try{
   if(reason!=='offline')c.wire.send(JSON.stringify({type:'revoke',generation:c.generation,reason}));
  }catch{}
  try{c.wire.close(1000,reason)}catch{}
 }
 check(c,now){
  if(!this.connections.has(c)||c.closed)return false;
  if(c.delayed!==null&&now-c.delayed>=3000){this.close(c,'overload');return false}
  if(now>=c.expires||now>=c.sessionUntil||!this.valid(c.actor)||
    c.ready&&this.members.get(c.actor.alias)!==c){
   this.close(c,now>=c.expires?'timeout':'access');return false;
  }
  return true;
 }
 // Refresh only from a trusted grant. Never change floors, session or identity in place.
 confirm(c,p){
  const now=this.now();
  if(!this.check(c,now))return false;
  if(!validGrant(p,this.bounds,this.wall())||!sameActor(c.actor,p)||p.owner!==c.actor.owner){this.close(c,'access');return false}
  if(c.frozen||p.version<=c.actor.version)return false;
  if(!this.valid(p)){this.close(c,'access');return false}
  c.actor={...p};c.invalidateProjection();
  c.sessionUntil=now+Math.max(0,p.expires-this.wall());return true;
 }
 reject(c,reason){
  this.stats.rejected++;this.close(c,reason);return false;
 }
 receive(c,data){
  const now=this.now();
  if(!this.check(c,now))return false;
  if(!c.bucket.take(now)||!this.limit.take(now)){
   this.stats.limited++;return this.reject(c,'rate');
  }
  let q;
  try{q=parseFrame(data,this.extend?.parse)}
  catch(e){return this.reject(c,e.message==='version'?'version':'invalid')}
  if(!c.ready){
   if(q.type!=='hello'&&q.type!=='resume')return this.reject(c,'handshake');
   const previous=this.members.get(c.actor.alias);
   if(previous){
    if(previous.frozen||previous.actor.life>c.actor.life||previous.actor.life===c.actor.life&&
      (previous.actor.owner>c.actor.owner||previous.actor.owner===c.actor.owner&&previous.actor.version>c.actor.version))
     return this.reject(c,'stale');
    this.close(previous,'replaced');
   }
   c.ready=true;c.expires=now+LEASE_MS;
   this.members.set(c.actor.alias,c);this.projectionRevision++;
   if(this.membership){this.membership(this);return true}
   return this.snapshot(c,true);
  }
  if(!c.number||q.generation!==c.generation||q.last>c.number)return this.reject(c,'stale');
  c.seen=Math.max(c.seen,q.last);c.expires=now+LEASE_MS;
  if(c.frozen&&!['ping','pong','resync'].includes(q.type)){
   this.stats.rejected++;
   return this.send(c,{type:'freeze',generation:c.generation,version:c.actor.owner,
    seq:q.seq,actionId:q.actionId,reason:'transfer'});
  }
  if(q.type==='input'){
   if(q.seq<=c.sequence||Object.hasOwn(q,'steer')!==c.actor.vehicle)return this.reject(c,'input');
   if(!this.accept(c,q,now))return c.closed?false:this.reject(c,'denied');
   c.sequence=q.seq;this.stats.inputs++;return true;
  }
  if(q.type==='resync'){
   if(!c.rebuild.take(now)||!this.resnap.take(now))return this.reject(c,'rate');
   return this.snapshot(c,true);
  }
  if(q.type==='ping')return this.send(c,{type:'pong',generation:c.generation,nonce:q.nonce,at:now});
  if(q.type==='pong')return true;
  return this.extend?.receive(c,q,now,this)===true||this.reject(c,'invalid');
 }
 expire(now=this.now()){
  for(const c of this.connections)this.check(c,now);
 }
 snapshot(c,full=false,swept=false,batch=null,prepareBatch=null){
  const at=this.now();
  if(!c.ready||!this.check(c,at))return false;
  const lag=c.number-c.seen;
  this.stats.lagPeak=Math.max(this.stats.lagPeak,lag);
  if(c.wire.bufferedAmount>MAX_DOWN*2){this.close(c,'overload');return false}
  if(!full&&(lag>=this.lagLimit||c.wire.bufferedAmount>MAX_DOWN/2))return this.defer(c,at);
  const repair=c.delayed!==null;
  full=full||repair||c.number===0;
  // Filter expiring peers even between scheduled sweeps.
  if(!swept)this.expire(at);
  let visible;
  try{visible=this.project(c,this.members,at,full,prepareBatch?prepareBatch():batch)}
  catch{this.close(c,'unavailable');return false}
  const self=basic(c.actor),up=[],remove=[];
  for(const [key,item] of visible)if(full||!this.same(c.views.get(key),item))up.push(item);
  if(!full)for(const key of c.views.keys())if(!visible.has(key))remove.push(key);
  if(!full&&!up.length&&!remove.length&&this.same(c.self,self)&&c.ack===c.processed)return true;
  const msg={type:full?'full':'delta',version:VERSION,generation:c.generation,epoch:this.epoch,
   base:full?0:c.number,number:c.number+1,at,ack:c.processed,self,up,remove};
  if(!this.send(c,msg,true))return false;
  if(repair){this.deferred.delete(c);c.delayed=null;this.stats.repaired++}
  c.number++;c.self=self;c.views=visible;c.ack=c.processed;this.stats[msg.type]++;
  return true;
 }
 broadcast(){
  this.expire();
  // Prepare lazily AFTER the observer's current-access check, and rebuild
  // only when a prior synchronous send/release/owner update changed the
  // projection. Unchanged observers keep sharing the same scratch space.
  let revision=-1,batch=null;
  const prepare=()=>{
   if(revision!==this.projectionRevision){
    revision=this.projectionRevision;
    batch=this.project.prepare?.(this.members)??null;
   }
   // An owner callback during preparation may itself invalidate the source.
   return revision===this.projectionRevision?batch:null;
  };
  for(const c of this.members.values())this.snapshot(c,false,true,null,prepare);
 }
 revoke(handle){
  for(const c of this.connections)if(c.actor.handle===handle)this.close(c,'access');
 }
 stop(){for(const c of this.connections)this.close(c,'disabled')}
}
