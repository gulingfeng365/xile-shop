import {decode,VERSION,MAX_DOWN,PATH,PING_MS,HELLO_MS,label,natural,positive} from './protocol.mjs';

function openSocket(){
 const url=new URL(PATH,location.origin);
 if(url.protocol!=='https:')throw Error('insecure');
 url.protocol='wss:';
 return new WebSocket(url);
}
const terminal=new Set(['replaced','access','disabled','version','stale','invalid','input','denied']);
const isUnit=p=>label(p?.alias)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&typeof p.vehicle==='boolean';

// Keep HTTP business confirmations alive. Only switch the renderer when the
// replacement has a complete baseline. All timers belong to this instance.
export class Channel{
 constructor({open=openSocket,now=()=>performance.now(),rand=Math.random,timer=(f,dt)=>setTimeout(f,dt),clear=id=>clearTimeout(id),
  mode='shadow',authorized=()=>false,display=()=>{},onFrame=()=>{},onReset=()=>{},onError=()=>{},
  check=isUnit,onExtension=()=>false,retain=false}={}){
  this.retain=retain;this.previous=null;
  Object.assign(this,{open,now,rand,timer,clear,mode,authorized,display,onFrame,onReset,onError,check,onExtension});
  this.enabled=false;this.state='off';this.views=new Map();this.sequence=0;this.number=0;
  this.socket=null;this.wait=null;this.round=null;this.retry=0;this.seqPing=0;this.past=0;this.received=0;this.advertised=0;
  this.handle=null;this.epoch=null;this.sample=null;this.offset=null;this.pending=false;this.frozen=false;
 }
 start(enabled=false){
  if(enabled!==true||this.enabled||!this.authorized())return false;
  this.enabled=true;this.connect();return true;
 }
 stop(){this.fallback('disabled',false)}
 fallback(reason,retry){
  const old=this.socket;
  this.socket=null;
  if(this.wait!==null)this.clear(this.wait);
  this.wait=null;
  if(old){
   old.onmessage=old.onopen=old.onclose=old.onerror=null;
   try{old.close()}catch{}
  }
  if(this.state==='live')this.display('legacy');
  if(this.state!=='off')this.onReset(reason);
  this.previous=null;this.state='off';this.views.clear();this.handle=this.epoch=null;
  this.number=this.sequence=this.received=0;this.advertised=0;this.round=this.sample=this.offset=null;this.pending=false;this.frozen=false;
  if(!this.enabled||!retry||!this.authorized()){
   this.enabled=false;this.retry=0;this.past=0;return;
  }
  this.state='retry';
  const ms=reason==='transfer'?0:Math.min(30000,300*2**Math.min(7,this.retry++))*(.75+.5*this.rand());
  this.wait=this.timer(()=>this.connect(),ms);
 }
 connect(){
  this.wait=null;
  if(!this.enabled||!this.authorized()){this.stop();return}
  this.state='connecting';
  this.lastResponse=this.lastPing=this.now();
  let socket;
  try{socket=this.open()}catch{this.fallback('network',true);return}
  this.socket=socket;
  const live=fn=>ev=>{if(this.socket===socket)fn(ev)};
  socket.onopen=live(()=>{
   this.state='shadow';
   this.write({type:this.past?'resume':'hello',version:VERSION,last:this.past});
  });
  socket.onclose=live(e=>this.fallback(e.reason||'offline',!terminal.has(e.reason)));
  socket.onerror=live(()=>this.fallback('network',true));
  socket.onmessage=live(e=>{
   if(!this.authorized()){this.fallback('access',false);return}
   try{this.receive(decode(e.data,MAX_DOWN))}
   catch{this.onError('invalid');this.fallback('invalid',false)}
  });
  this.heartbeat();
 }
 heartbeat(){
  if(!this.socket)return;
  const now=this.now();
  if(!this.authorized()){this.fallback('access',false);return}
  if(now-this.lastResponse>(this.handle?3*PING_MS:HELLO_MS)||this.pending&&now-this.repairAt>HELLO_MS){
   this.fallback('timeout',true);return;
  }
  if(this.handle&&now-this.lastPing>=PING_MS){
   this.lastPing=now;
   if(!this.control('ping',++this.seqPing))return;
  }
  this.wait=this.timer(()=>this.heartbeat(),500);
 }
 write(q){
  if(!this.socket)return false;
  if(this.socket.bufferedAmount>65536){
   this.onError('overload');this.fallback('overload',true);return false;
  }
  try{this.socket.send(JSON.stringify(q));if(q.generation)this.advertised=q.last;return true}
  catch{this.fallback('offline',true);return false}
 }
 control(type,nonce=0){
  return this.write({type,generation:this.handle,last:this.number,nonce});
 }
 send(fields){
  if(!this.handle||this.frozen||this.pending||!this.authorized())return false;
  const seq=++this.sequence;
  return this.write({...fields,type:'input',generation:this.handle,last:this.number,seq})?seq:false;
 }
 receive(q){
  const now=this.now();
  if(q.type==='revoke'){
   if(!this.handle||q.generation===this.handle)this.fallback(q.reason,!terminal.has(q.reason));
   return;
  }
  if((q.type==='freeze'||q.type==='thaw')&&q.generation===this.handle&&this.handle&&positive(q.version)){
   this.frozen=q.type==='freeze';this.onExtension(q,now);return;
  }
  if(q.type==='transfer'&&this.handle&&q.generation===this.handle&&positive(q.version)){
   this.onExtension(q,now);
   if(!this.retain||q.resume!==true){this.fallback('transfer',true);return}
   // No client-side change of destination. Keep the transport only. The
   // new area must provide a fresh full before any input can resume.
   if(this.state==='live')this.display('legacy');
   this.onReset('transfer');
   this.previous={generation:this.handle,alias:this.self.alias};
   this.state='shadow';this.views.clear();this.handle=this.epoch=null;
   this.number=this.sequence=this.received=this.advertised=0;
   this.round=this.sample=this.offset=null;this.pending=this.frozen=false;
   this.lastResponse=this.lastPing=now;
   this.write({type:'resume',version:VERSION,last:this.past});return;
  }
  if(this.previous&&q.generation===this.previous.generation)return;
  if(!label(q.generation)||this.handle&&q.generation!==this.handle)return;
  if(!this.handle&&q.type!=='full')throw Error('order');
  if(q.type==='ping'){this.control('pong',q.nonce);return}
  if(q.type==='pong'){
   if(q.nonce!==this.seqPing||!Number.isFinite(q.at))return;
   this.round=now-this.lastPing;
   if(this.sample===null||this.round<=this.sample){
    this.sample=this.round;this.offset=(now+this.lastPing)/2-q.at;
   }
   this.lastResponse=now;return;
  }
  const full=q.type==='full';
  if(!full&&q.type!=='delta'){
   if(!this.onExtension(q,now))throw Error('frame');
   return;
  }
  if(q.version!==VERSION||!label(q.epoch)||!positive(q.number)||!natural(q.base)||!natural(q.ack)||
    q.ack>this.sequence||!Number.isFinite(q.at)||!isUnit(q.self)||!Array.isArray(q.up)||!Array.isArray(q.remove))
   throw Error('frame');
  if(this.epoch&&q.epoch!==this.epoch)throw Error('epoch');
  if(q.number<=this.number)return;
  if(!full&&(this.pending||q.base!==this.number||q.number!==this.number+1)){
   if(!this.pending){
    this.pending=true;this.repairAt=now;this.control('resync');
   }
   return;
  }
  if(full&&(q.base!==0||q.remove.length)||q.ack<this.received||
    this.handle&&(q.self.alias!==this.self.alias||q.at<this.at))throw Error('order');
  const view=full?new Map():this.views,keys=new Set();
  for(const k of q.remove){
   if(!label(k)||!view.delete(k))throw Error('remove');
   keys.add(k);
  }
  for(const item of q.up){
   if(!this.check(item)||item.alias===q.self.alias||keys.has(item.alias))throw Error('duplicate');
   keys.add(item.alias);view.set(item.alias,item);
  }
  if(this.previous&&q.self.alias!==this.previous.alias)throw Error('identity');
  this.previous=null;this.handle=q.generation;this.epoch=q.epoch;this.at=q.at;this.pending=false;
  this.number=this.past=q.number;this.received=q.ack;this.self=q.self;this.views=view;
  this.lastResponse=now;this.retry=0;
  this.offset??=now-q.at;
  this.onFrame(q,view,now);
  // Silent spectators must also acknowledge delivery. No extra message
  // when inputs or keepalives have already carried the same number.
  if(this.number-this.advertised>=12&&!this.control('pong'))return;
  if(this.mode==='display'&&this.state==='shadow'){
   this.state='live';this.display('realtime');
  }
 }
}
