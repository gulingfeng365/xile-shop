// Gateway-side adapter for an ALREADY COMMITTED owner change. The caller
// must resolve the destination privately. A client can only resume on it,
// never specify a target, grant or pose. One socket, one writable region.
import {sameActor} from './access.mjs';
import {parseFrame} from './protocol.mjs';

export class Route{
 constructor(region,grant,wire){
  this.wire=wire;
  this.previous=null;this.discarded=0;
  this.attach(region,grant);
 }
 attach(region,grant){
  const link=this,{wire}=link;
  let c;
  const transport={
   send(data){if(link.c!==c)throw Error('retired');wire.send(data)},
   get bufferedAmount(){return wire.bufferedAmount},
   close(code,reason){if(link.c===c)wire.close(code,reason)}
  };
  c=region.connect(grant,transport);
  this.region=region;this.c=c;
 }
 // Only call after the old owner is fenced and drained. The destination
 // validates identity, lease, scope and the current grant independently.
 move(c,destination,grant){
  const source=this.region;
  if(!c||c!==this.c||c.closed||!c.number||source.members.get(c.actor.alias)!==c||
     !sameActor(c.actor,grant)||grant.owner!==c.actor.owner+1||grant.version<=c.actor.version||
     !destination.valid(grant)||source.valid(c.actor))return false;
  if(!source.send(c,{type:'transfer',generation:c.generation,version:grant.owner,resume:true}))return false;
  this.previous={generation:c.generation,number:c.number};
  this.c=null;source.close(c);
  try{this.attach(destination,grant)}
  catch{this.wire.close(1000,'unavailable')}
  return true;
 }
 receive(data){
  const {region:r,c,previous:p}=this;
  if(!c||c.closed)return false;
  if(p){
   // TCP delivers inputs already in flight before the resume. They can
   // never reach the new owner. No business commands use this fast path.
   let q;
   try{q=parseFrame(data)}catch{return r.reject(c,'invalid')}
   if(q.generation===p.generation&&q.last<=p.number&&
      ['input','ping','pong','resync'].includes(q.type)){
    const at=r.now();
    if(!r.check(c,at))return false;
    if(!c.bucket.take(at)||!r.limit.take(at))return r.reject(c,'rate');
    this.discarded++;return false;
   }
   if(q.type!=='resume'||q.last>p.number)return r.reject(c,'handshake');
   this.previous=null;
  }
  return r.receive(c,data);
 }
 close(){if(this.c)this.region.close(this.c)}
}
