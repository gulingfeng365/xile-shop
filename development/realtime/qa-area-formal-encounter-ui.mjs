// Opt-in, protected official-world motion interaction control. The ordinary
// map never supplies coordinates or target CIDs to the server. All displayed
// positions come from the authoritative owner receipt; only tested role sees it.
const createObservedClient=(()=>{
// XL-RT-01. Frames contain no actor ID, destination, raw position or client time.
const VERSION=1,PATH='/api/world/world63/realtime',MAX_UP=1024,MAX_DOWN=524288;
const LEASE_MS=12000,HELLO_MS=3000,PING_MS=2500;
const ascii=/^[a-zA-Z0-9_.-]{1,88}$/;
const label=x=>typeof x==='string'&&ascii.test(x);
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>natural(x)&&x>0;
const unit=x=>Number.isFinite(x)&&x>=-1&&x<=1;
const validRoom=r=>typeof r==='string'&&/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/.test(r);
const encoder=new TextEncoder();
function decode(data,max=MAX_UP){
 if(typeof data!=='string'||data.length>max||encoder.encode(data).length>max)throw Error('size');
 let o;
 try{o=JSON.parse(data)}catch{throw Error('format')}
 if(!o||Array.isArray(o)||typeof o!=='object')throw Error('format');
 return o;
}
const exact=(q,fields)=>Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k));
const hello=['type','version','last'],control=['type','generation','last','nonce'];
const common=['type','generation','last','seq'],walk=[...common,'dx','dy','run'],drive=[...common,'throttle','steer','brake'];
function parseFrame(data,extension){
 const q=decode(data);
 if(!natural(q.last))throw Error('format');
 if(q.type==='hello'||q.type==='resume'){
  if(!exact(q,hello)||q.version!==VERSION||q.type==='hello'&&q.last!==0)throw Error('version');
 }else{
  if(!label(q.generation))throw Error('format');
  switch(q.type){
   case 'input':
    if(!positive(q.seq)||!(exact(q,walk)&&unit(q.dx)&&unit(q.dy)&&typeof q.run==='boolean'||
      exact(q,drive)&&unit(q.throttle)&&unit(q.steer)&&typeof q.brake==='boolean'))throw Error('format');
    break;
   case 'resync':case 'ping':case 'pong':
    if(!exact(q,control)||!natural(q.nonce))throw Error('format');
    break;
   default:if(!extension?.(q))throw Error('format');
  }
 }
 return q;
}
// A token bucket per caller and per owning region. Backwards time cannot refill it.
class Budget{
 constructor(now,rate,burst=rate){
  this.at=now;this.rate=rate;this.burst=burst;this.tokens=burst;
 }
 take(now,cost=1){
  if(now>this.at){
   this.tokens=Math.min(this.burst,this.tokens+(now-this.at)*this.rate/1000);
   this.at=now;
  }
  if(this.tokens<cost)return false;
  this.tokens-=cost;return true;
 }
}
const generation=()=>crypto.randomUUID();

// Optional XL-RT-01 proof-only observation side channel. Existing navigation,
// business commands, ordinary HTTP peer frames and renderer remain authoritative.
const observedPath='/api/world/world63/realtime/observed';
const check=p=>p&&label(p.alias)&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&p.vehicle===false&&natural(p.seq)&&['player','npc'].includes(p.kind)&&Object.keys(p).length===6;
function createObservedClient({fetcher=fetch,now=()=>performance.now(),scope,eligible,onShadow=()=>{},onClear=()=>{},timer=(f,n)=>setTimeout(f,n),cancel=id=>clearTimeout(id),interval=300}={}){
 if([fetcher,now,scope,eligible,onShadow,onClear,timer,cancel].some(f=>typeof f!=='function'))throw Error('scope required');
 let running=false,run=0,current=null,active=null,timeout=null,frame=null,views=new Map(),until=0,backoff=0;
 const drop=reason=>{frame=null;views.clear();until=0;onClear(reason)};
 const invalidate=reason=>{run++;active?.abort();active=null;drop(reason)};
 const enter=()=>{const k=scope();if(k!==current){current=k;invalidate('scope')};return eligible()===true&&typeof k==='string'&&k.length>0};
 function schedule(ms){if(timeout!==null)cancel(timeout);if(running)timeout=timer(tick,ms)}
 function stop(reason='disabled'){running=false;if(timeout!==null)cancel(timeout);timeout=null;invalidate(reason)}
 function isCurrent(){if(!enter()||!frame||now()>=until){if(frame)drop('expired');return false}return true}
 function snapshot(){return isCurrent()?{source:'formal-positive-only',complete:false,displayAuthority:false,scope:current,views:[...views.values()],self:frame.self,number:frame.number}:null}
 function merge(q,prior,t0,t1){
  if(q.source!=='formal-positive-only'||q.complete!==false||q.displayAuthority!==false||q.version!==VERSION||!label(q.generation)||!label(q.epoch)||!positive(q.number)||!natural(q.base)||q.ack!==0||!safeTime(q.at)||!safeTime(q.until)||q.until<=q.at||q.until-q.at>500||!check(q.self)||!Array.isArray(q.up)||!Array.isArray(q.remove)||q.up.length>24||q.remove.length>24)return false;
  const full=q.type==='full';
  if(full?(q.base!==0||q.number!==1||q.remove.length):(q.type!=='delta'||!prior||q.generation!==prior.generation||q.epoch!==prior.epoch||q.base!==prior.number||q.number!==prior.number+1||q.at<prior.at||q.self.alias!==prior.self.alias||q.self.seq<prior.self.seq))return false;
  const next=full?new Map():new Map(views),seen=new Set();
  for(const a of q.remove){if(!label(a)||seen.has(a)||!next.delete(a))return false;seen.add(a)}
  for(const u of q.up){const before=next.get(u?.alias);if(!check(u)||seen.has(u.alias)||u.alias===q.self.alias||before&&(u.kind!==before.kind||u.seq<before.seq||(u.seq===before.seq&&(u.x!==before.x||u.y!==before.y))))return false;seen.add(u.alias);next.set(u.alias,u)}
  if(next.size>24)return false;
  const budget=q.until-q.at-(t1-t0);if(budget<=0)return false;
  views=next;frame=q;until=t1+budget;onShadow(snapshot());return true
 }
 function safeTime(v){return Number.isSafeInteger(v)&&v>=0}
 async function tick(){
  timeout=null;
  if(!running)return;
  if(!enter()){drop('access');schedule(interval);return}
  if(active)return;
  const prior=isCurrent()?frame:null,index=run,controller=new AbortController();active=controller;
  const t0=now();
  try{
   const r=await fetcher(observedPath,{method:'POST',credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:VERSION,generation:prior?.generation??null,last:prior?.number??0}),signal:controller.signal});
   if(index!==run||!running||!enter())return;
   if(r.status===403){stop('owner-refused');return}if(r.status===409){drop('owner-changed');backoff=Math.min(4,backoff+1);return}
   if(!r.ok)throw Error('transport');
   const text=await r.text();if(index!==run||!running||!enter())return;
   const t1=now();if(!merge(decode(text,MAX_DOWN),prior,t0,t1)){drop('frame-order');backoff=Math.min(4,backoff+1);return}
   backoff=0;
  }catch{if(index===run){drop('offline');backoff=Math.min(4,backoff+1)}}
  finally{if(active===controller){active=null;schedule(interval*2**backoff)}}
 }
 function start(){if(running)return false;running=true;current=null;schedule(0);return true}
 return {start,stop,tick,snapshot,scopeChanged(){if(running){enter();schedule(0)}}}
}

return createObservedClient;
})();
const createQAObservedAreaChannel=(()=>{
// XL-RT-01. Frames contain no actor ID, destination, raw position or client time.
const VERSION=1,PATH='/api/world/world63/realtime',MAX_UP=1024,MAX_DOWN=524288;
const LEASE_MS=12000,HELLO_MS=3000,PING_MS=2500;
const ascii=/^[a-zA-Z0-9_.-]{1,88}$/;
const label=x=>typeof x==='string'&&ascii.test(x);
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>natural(x)&&x>0;
const unit=x=>Number.isFinite(x)&&x>=-1&&x<=1;
const validRoom=r=>typeof r==='string'&&/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/.test(r);
const encoder=new TextEncoder();
function decode(data,max=MAX_UP){
 if(typeof data!=='string'||data.length>max||encoder.encode(data).length>max)throw Error('size');
 let o;
 try{o=JSON.parse(data)}catch{throw Error('format')}
 if(!o||Array.isArray(o)||typeof o!=='object')throw Error('format');
 return o;
}
const exact=(q,fields)=>Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k));
const hello=['type','version','last'],control=['type','generation','last','nonce'];
const common=['type','generation','last','seq'],walk=[...common,'dx','dy','run'],drive=[...common,'throttle','steer','brake'];
function parseFrame(data,extension){
 const q=decode(data);
 if(!natural(q.last))throw Error('format');
 if(q.type==='hello'||q.type==='resume'){
  if(!exact(q,hello)||q.version!==VERSION||q.type==='hello'&&q.last!==0)throw Error('version');
 }else{
  if(!label(q.generation))throw Error('format');
  switch(q.type){
   case 'input':
    if(!positive(q.seq)||!(exact(q,walk)&&unit(q.dx)&&unit(q.dy)&&typeof q.run==='boolean'||
      exact(q,drive)&&unit(q.throttle)&&unit(q.steer)&&typeof q.brake==='boolean'))throw Error('format');
    break;
   case 'resync':case 'ping':case 'pong':
    if(!exact(q,control)||!natural(q.nonce))throw Error('format');
    break;
   default:if(!extension?.(q))throw Error('format');
  }
 }
 return q;
}
// A token bucket per caller and per owning region. Backwards time cannot refill it.
class Budget{
 constructor(now,rate,burst=rate){
  this.at=now;this.rate=rate;this.burst=burst;this.tokens=burst;
 }
 take(now,cost=1){
  if(now>this.at){
   this.tokens=Math.min(this.burst,this.tokens+(now-this.at)*this.rate/1000);
   this.at=now;
  }
  if(this.tokens<cost)return false;
  this.tokens-=cost;return true;
 }
}
const generation=()=>crypto.randomUUID();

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
class Channel{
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

const maxPeers=24,age=500,cadence=250,maxReserve=750;
const N=Number.isSafeInteger;
const peer=p=>p&&Object.keys(p).length===6&&label(p.alias)&&N(p.x)&&N(p.y)&&p.vehicle===false&&natural(p.seq)&&['player','npc'].includes(p.kind);

function createObservedAreaReceiver({allowed,currentGeneration,now=()=>performance.now(),transitBudget=()=>Infinity,onShadow=()=>{},onClear=()=>{}}={}){
 if([allowed,currentGeneration,now,transitBudget,onShadow,onClear].some(f=>typeof f!=='function'))throw Error('private client scope required');
 let scope=null,number=0,at=-1,until=0,self=null,items=new Map(),generation=null,highAt=-1,retired=new Set();
 function clear(reason){if(scope){retired.add(scope);if(retired.size>32)retired.delete(retired.values().next().value)}scope=null;number=0;at=-1;until=0;self=null;items.clear();onClear(reason)}
 function snapshot(){if(!allowed()||!scope||now()>=until){if(scope)clear('expired');return null}return {source:'formal-positive-only',complete:false,displayAuthority:false,number,views:[...items.values()],self}}
 function receive(q){
  if(!['observed','observed-off'].includes(q?.type))return false;
  if(!allowed()||q.generation!==currentGeneration()){clear('scope');return true}
  if(generation!==q.generation){clear('generation');generation=q.generation;highAt=-1;retired.clear()}
  if(q.type==='observed-off'){if(q.scope===scope)clear(q.reason||'expired');return true}
  if(q.source!=='formal-positive-only'||q.complete!==false||q.displayAuthority!==false||q.version!==VERSION||!label(q.scope)||!label(q.epoch)||!N(q.at)||!N(q.sentAt)||!Number.isFinite(q.sentMonotonic)||q.sentMonotonic<0||!N(q.until)||q.sentAt<q.at||q.until<=q.sentAt||q.until-q.at>age||!positive(q.number)||!natural(q.base)||!peer(q.self)||!Array.isArray(q.up)||!Array.isArray(q.remove)||q.up.length>maxPeers||q.remove.length>maxPeers){clear('invalid');return true}
  if(q.full&&(retired.has(q.scope)||q.at<highAt||scope===q.scope&&number>0))return true;
  if(q.full?(q.base!==0||q.number!==1||q.remove.length||q.at<at):(!scope||q.scope!==scope||q.base!==number||q.number!==number+1||q.at<at||q.self.alias!==self.alias||q.self.seq<self.seq)){clear('order');return true}
  const next=q.full?new Map():new Map(items),seen=new Set();for(const a of q.remove){if(!label(a)||seen.has(a)||!next.delete(a)){clear('remove');return true}seen.add(a)}
  for(const p of q.up){const old=next.get(p?.alias);if(!peer(p)||p.alias===q.self.alias||seen.has(p.alias)||old&&(p.seq<old.seq||p.kind!==old.kind||p.seq===old.seq&&(p.x!==old.x||p.y!==old.y))){clear('delta');return true}seen.add(p.alias);next.set(p.alias,p)}
  if(next.size>maxPeers){clear('capacity');return true}
  const budget=q.until-q.sentAt-transitBudget(q);if(!Number.isFinite(budget)||budget<=0){clear('latency');return true}scope=q.scope;number=q.number;at=q.at;highAt=Math.max(highAt,q.at);until=now()+budget;self=q.self;items=next;onShadow(snapshot());return true
 }
 return {receive,snapshot,clear}
}

// Existing #1420 Channel extension. Shadow connection only; movement,
 // collision, interaction and legacy renderer remain owned by the game.
function createObservedShadowChannel({scope,authorized,onShadow=()=>{},onClear=()=>{},channel={}}={}){
 if(typeof scope!=='function'||typeof authorized!=='function')throw Error('role scope required');
 let activeScope=null,receiver,client,openedAt=null;
 const allowed=()=>typeof activeScope==='string'&&activeScope===scope()&&authorized()===true;
 client=new Channel({...channel,mode:'shadow',authorized:allowed,display:()=>{},onFrame(q,view,now){if(q.type==='full'&&openedAt!==null&&client.round===null){client.round=Math.max(0,now-openedAt);client.sample=client.round;}channel.onFrame?.(q,view,now)},onReset(reason){receiver?.clear(reason);channel.onReset?.(reason)},
  onExtension(q,now){return receiver?.receive(q)===true||channel.onExtension?.(q,now)===true}});
 receiver=createObservedAreaReceiver({allowed,currentGeneration:()=>client.handle,now:client.now,
  transitBudget:q=>Number.isFinite(client.round)&&client.round>=0&&Number.isFinite(client.offset)?Math.max(20,client.round*2,client.now()-(q.sentMonotonic+client.offset)+client.round):Infinity,onShadow,onClear});
 return {start(){if(client.enabled)return false;activeScope=scope();openedAt=client.now();return client.start(allowed())},
  stop(){client.stop();activeScope=null;receiver.clear('stopped')},
  observations(){if(!allowed()){if(client.enabled)client.stop();return null}return receiver.snapshot()},
  scopeChanged(){if(!allowed())this.stop()},get state(){return client.state}}
}

return createObservedShadowChannel;
})();
const endpoint='/api/world/world63/society/formal-encounter';
const requestOptions={credentials:'same-origin',mode:'same-origin',redirect:'manual',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}};
const labels={north:'北 ↑',south:'南 ↓',west:'西 ←',east:'东 →'};
const S=x=>typeof x==='string'&&x.length>0,point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
export function installFormalEncounterUI({host,scope,canEnter,paint,request=globalThis.fetch.bind(globalThis)}){
 const doc=host.ownerDocument,absoluteEndpoint=new URL(endpoint,doc.location.origin),el=(tag,t)=>{const e=doc.createElement(tag);if(t)e.textContent=t;return e};
 const entry=el('button','正式登记居民互动');entry.type='button';entry.hidden=true;host.append(entry);
 const dialog=el('dialog');dialog.setAttribute('aria-label','正式登记居民互动');dialog.style.cssText='width:min(94vw,620px);max-height:92dvh;box-sizing:border-box;padding:12px;overflow:auto;';
 const title=el('h2','正式登记居民互动'),note=el('p','本次为已授权正式角色：从明确验收起点开始，由服务器逐步移动。模型居民只能在合法场景中明确落地后真实接近；普通地图浏览不写人口状态。');
 const canvas=el('canvas');canvas.width=480;canvas.height=300;canvas.style.cssText='width:100%;height:auto;display:block;background:#e4ede1';canvas.setAttribute('aria-label','正式服务器确认的角色与NPC当前位置');
 const status=el('output');status.setAttribute('aria-live','polite');const notice=el('output');notice.setAttribute('aria-live','polite');notice.style.cssText='display:block;min-height:1.4em';const postEvidence=el('output');postEvidence.setAttribute('aria-label','最近正式动作响应');postEvidence.setAttribute('aria-live','polite');postEvidence.style.cssText='display:block;min-height:1.4em';const controls=el('div');controls.style.cssText='display:flex;gap:6px;flex-wrap:wrap;align-items:center;';
 const start=el('button','从批准验收起点接管');start.type='button';controls.append(start);
 const directions=Object.keys(labels).map(d=>{const b=el('button',labels[d]);b.type='button';b.style.cssText='min-height:44px;min-width:60px;touch-action:manipulation';controls.append(b);return [d,b]});
 const hold=el('button','确认原地位置');hold.type='button';controls.append(hold);
 const select=el('select');select.style.cssText='max-width:100%;min-height:44px';select.setAttribute('aria-label','附近已登记居民');
 const place=el('button','明确将居民加入场景'),greet=el('button','打招呼'),refresh=el('button','核对当前场景'),retry=el('button','重试未确认的同一动作'),retryAccess=el('button','重新核对正式互动权限与状态'),close=el('button','关闭互动（保留服务器位置）');
 for(const b of [place,greet,refresh,retry,retryAccess,close])b.type='button';
 const observeToggle=el('button','实时在场观察（只读）');observeToggle.type='button';observeToggle.hidden=true;observeToggle.setAttribute('aria-pressed','false');
 const areaToggle=el('button','实时区域连接（试验）');areaToggle.type='button';areaToggle.hidden=true;areaToggle.setAttribute('aria-pressed','false');
 const observeStatus=el('output');observeStatus.setAttribute('aria-label','正式实时在场观察');observeStatus.style.cssText='display:block;min-height:1.3em';
 controls.append(select,place,greet,refresh,retry,retryAccess,observeToggle,areaToggle,close);dialog.append(title,note,canvas,status,observeStatus,notice,postEvidence,controls);doc.body.append(dialog);
 let checked=null,approved=false,authorized=false,probe=null,busy=false,state=null,target=null,held=null,timer=null,pending=null,completedRequest=null,recheckAt=0,transientRetries=0;
 const clearHeld=()=>{held=null;if(timer!==null){clearTimeout(timer);timer=null}};
 let observeRequested=false,observation=null,areaRequested=false,areaConnection=null,areaFailures=0,areaTimer=null;
 const eligibleObservation=()=>(observeRequested||areaRequested)&&approved&&dialog.open&&!doc.hidden&&checked===scope()&&point(state?.position?.position);
 function drawObserved(p,preferred){
  if(!observeRequested&&!areaRequested)return;const snapshot=areaRequested?areaConnection?.observations():observation?.snapshot();if(!eligibleObservation()||!snapshot||snapshot.self.x!==p.position[0]||snapshot.self.y!==p.position[1]||snapshot.self.seq!==p.seq){observeStatus.textContent='等待当前正式脚点的同步证据…';return}
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;let count=0;c.save();c.lineWidth=2;
  for(const peer of snapshot.views){const sx=w/2+(peer.x-p.position[0])*.75,sy=h/2+(peer.y-p.position[1])*.75;if(sx<0||sy<0||sx>w||sy>h)continue;
   count++;if(preferred&&point(preferred.position)&&peer.kind==='npc'&&peer.x===preferred.position[0]&&peer.y===preferred.position[1])continue;
   c.fillStyle=peer.kind==='npc'?'#ad6d26':'#5b43a5';c.strokeStyle='#fff';c.beginPath();c.arc(sx,sy,5,0,Math.PI*2);c.fill();c.stroke();
  }c.restore();observeStatus.textContent=(areaRequested?'区域增量 · ':'')+'当前画面正式在场已核实 '+count+' 人（部分覆盖）';
 }
 function repaintObserved(){const p=state?.position;if(!p||!point(p.position))return;const preferred=target==null?null:(state?.npcs??[]).find(x=>x.ordinal===target);paint(canvas,{x:p.position[0],y:p.position[1],state:'walking',npc:preferred&&point(preferred.position)?{x:preferred.position[0],y:preferred.position[1]}:null});drawObserved(p,preferred)}
 function stopObservation(reason='disabled'){areaRequested=false;if(areaTimer!==null){clearTimeout(areaTimer);areaTimer=null}areaToggle.setAttribute('aria-pressed','false');areaToggle.textContent='实时区域连接（试验）';areaConnection?.stop();observeRequested=false;observeToggle.setAttribute('aria-pressed','false');observeToggle.textContent='实时在场观察（只读）';observation?.stop(reason);observeStatus.textContent='';}
 observation=createObservedClient({fetcher:(url,options)=>request(new URL(url,doc.location.origin).href,{...options,headers:{...options.headers,'X-Xile-Map-Mode':'national-63'}}),scope:()=>checked===scope()&&approved?scope():null,eligible:eligibleObservation,onShadow:()=>repaintObserved(),onClear:reason=>{if(reason==='owner-refused'){observeRequested=false;observeToggle.setAttribute('aria-pressed','false');observeToggle.textContent='实时在场观察（只读）';observeStatus.textContent='当前正式位置未获同步授权';}else observeStatus.textContent='';repaintObserved()}});
 function tickAreaPaint(){areaTimer=null;if(!areaRequested)return;repaintObserved();areaTimer=setTimeout(tickAreaPaint,100)}
 areaConnection=createQAObservedAreaChannel({scope:()=>checked===scope()&&approved?scope():null,authorized:()=>areaRequested&&eligibleObservation()&&areaFailures<3,onShadow:()=>{areaFailures=0;repaintObserved()},onClear:()=>{if(areaRequested)repaintObserved()},channel:{open:()=>{const u=new URL('/api/world/world63/realtime',doc.location.origin);if(u.protocol!=='https:')throw Error('secure origin required');u.protocol='wss:';return new WebSocket(u)},onReset:reason=>{if(!areaRequested)return;if(reason!=='transfer')areaFailures++;queueMicrotask(()=>{if(!areaRequested)return;if(areaFailures>=3||areaConnection.state==='off'){stopObservation(reason);repaintObserved();observeStatus.textContent='区域连接不可用；原有正式交互不受影响，可切换只读 HTTP 观察。'}})}}});
 areaToggle.onclick=()=>{if(areaRequested){stopObservation();repaintObserved();return}if(!approved||!dialog.open||doc.hidden||!point(state?.position?.position))return;stopObservation();areaRequested=true;areaFailures=0;areaToggle.setAttribute('aria-pressed','true');areaToggle.textContent='停止实时区域连接';if(!areaConnection.start()){stopObservation();observeStatus.textContent='区域连接未启动';}else tickAreaPaint();};
 observeToggle.onclick=()=>{if(observeRequested){stopObservation();repaintObserved();return}if(!approved||!dialog.open||doc.hidden||!point(state?.position?.position))return;stopObservation();observeRequested=true;observeToggle.setAttribute('aria-pressed','true');observeToggle.textContent='停止实时在场观察';observation.start();};
 function render(v=state){state=v;const p=v?.position,near=v?.npcs??[],candidates=v?.candidates??[];if(p&&point(p.position)){
  const preferred=target==null?null:near.find(x=>x.ordinal===target);paint(canvas,{x:p.position[0],y:p.position[1],state:'walking',npc:preferred&&point(preferred.position)?{x:preferred.position[0],y:preferred.position[1]}:null});
  drawObserved(p,preferred);canvas.dataset.x=String(p.position[0]);canvas.dataset.y=String(p.position[1]);status.textContent='服务器脚点已确认 · 步进 '+p.seq+(preferred?' · 与居民距离 '+(Math.hypot(p.position[0]-preferred.position[0],p.position[1]-preferred.position[1])/24).toFixed(1)+' 米':'');
 }else{paint(canvas,null);delete canvas.dataset.x;delete canvas.dataset.y;status.textContent='尚未建立服务器验收位置。'}
 observeToggle.hidden=!approved||!p;observeToggle.disabled=!approved||!p||!dialog.open||doc.hidden;areaToggle.hidden=observeToggle.hidden;areaToggle.disabled=observeToggle.disabled;if((observeRequested||areaRequested)&&(!approved||!dialog.open||doc.hidden||scope()!==checked||!p))stopObservation();
 const current=target;select.replaceChildren(el('option','选择附近居民'));select.options[0].value='';
 for(const item of [...near,...candidates]){if(!Number.isSafeInteger(item.ordinal))continue;const option=el('option',(item.formalPresence?'正式在场 · ':'合法场景候选 · ')+item.ordinal);option.value=String(item.ordinal);select.append(option)}
 target=[...near,...candidates].some(x=>x.ordinal===current)?current:null;select.value=target==null?'':String(target);
 retryAccess.hidden=approved||!authorized;retryAccess.disabled=busy||!authorized||!dialog.open||doc.hidden;const available=approved&&dialog.open&&!doc.hidden&&!busy&&!pending;retry.hidden=!pending;retry.disabled=!pending||busy||doc.hidden||!dialog.open;start.disabled=!available||!!p;
 for(const [d,b] of directions)b.disabled=!p||!approved||!dialog.open||doc.hidden||!!pending||busy&&held!==d;hold.disabled=!available||!p;select.disabled=!available||!p;place.disabled=!available||!candidates.some(x=>x.ordinal===target);
 const resident=near.find(x=>x.ordinal===target),stored=v?.pendingEncounter;greet.disabled=!available||(stored?.receiptSaved===true&&stored.ordinal===target)||!resident||!p||Math.hypot(p.position[0]-resident.position[0],p.position[1]-resident.position[1])>72;refresh.disabled=!approved||!dialog.open||doc.hidden||busy;
 }
 // Only a server-confirmed approved UID may see temporarily unavailable
 // interaction controls. Anonymous/other accounts remain hidden. The coarse
 // diagnostic attribute records transport result without identity or response.
 async function load(){
  try{const r=await request(absoluteEndpoint.href,{...requestOptions,method:'GET'});if(r.type==='opaqueredirect'||r.status>=300&&r.status<400)return {status:'redirect-refused',value:null,authorized:false};const v=await r.json().catch(()=>null);
   if(r.status===200&&v?.ok&&v.scope==='approved-test-only-formal-motion')return {status:'ready',value:v,authorized:true};
   if(r.status===503&&v?.error==='current-motion-scope-unavailable')return {status:v.reason==='runtime-unavailable'?'approved-runtime-unavailable':'approved-current-scope-unavailable',value:null,authorized:true};
   return {status:'http-'+r.status,value:null,authorized:false,transient:r.status>=500}
  }catch(e){const name=e?.name??'',message=typeof e?.message==='string'?e.message:'';const kind=name==='AbortError'?'aborted':name==='SecurityError'?'security':/illegal invocation/i.test(message)?'illegal-invocation':/failed to fetch|networkerror|network error|load failed/i.test(message)?'network':name==='TypeError'?'type-error':'other';return {status:'transport-'+kind,value:null,authorized:false,transient:kind==='network'||kind==='aborted'||kind==='other'}}
 }
 function restoreStoredGreeting(value){const g=value?.pendingEncounter;if(!g||g.receiptSaved!==true||!S(g.requestId)||!Number.isSafeInteger(g.ordinal))return;target=g.ordinal;
  if(g.phase==='completed'||g.phase==='completed-prior-state'){if(pending?.op==='greet'&&pending.requestId===g.requestId)pending=null;notice.textContent=g.phase==='completed'?'问候成功 · 正式身份与生活事件已登记。':'问候成功 · 保留已有正式生活状态。';return}
  if(pending&&pending.op!=='greet')return;pending={op:'greet',requestId:g.requestId,ordinal:g.ordinal};retry.textContent='继续恢复已保存的互动';notice.textContent=g.phase==='world-processing-pending'?'真实问候已永久保存；正式世界尚未处理到问候发生时刻。可重新核对或继续同一请求，不会再次问候，也不会强行推进世界时间。':'真实问候已永久保存；正式状态登记待恢复。请继续同一请求，不会重复问候。';}
 function present(result){if(result.value&&completedRequest&&result.value.pendingEncounter?.requestId===completedRequest.requestId&&!['completed','completed-prior-state'].includes(result.value.pendingEncounter.phase))result={...result,value:{...result.value,pendingEncounter:completedRequest}};approved=!!result.value;authorized=result.authorized===true;entry.hidden=!authorized;entry.dataset.formalEncounterProbe=result.status;entry.dataset.formalEncounterReady=approved?'yes':'no';if(!approved){clearHeld();if(authorized)notice.textContent='服务器已确认本账号的专用测试权限，但当前世界、角色或地图状态暂时不可用。请重新核对，尚未执行任何动作。';else if(dialog.open)dialog.close()}if(result.value)restoreStoredGreeting(result.value);render(result.value);}
 async function check(){
  const value=scope();if(!S(value)){checked=null;approved=authorized=false;entry.hidden=true;entry.dataset.formalEncounterProbe='identity-pending';if(dialog.open)dialog.close();return}
  if(probe===value||value===checked&&(transientRetries>=1||!recheckAt||Date.now()<recheckAt))return;
  if(value!==checked){pending=null;completedRequest=null;notice.textContent='';postEvidence.textContent='';transientRetries=0;recheckAt=0;}
  else {transientRetries++;recheckAt=0;}
  probe=value;const result=await load();if(scope()===value){checked=value;present(result);if(result.transient&&transientRetries===0)recheckAt=Date.now()+1500;}probe=null;
 }
 async function refreshState(){const value=scope();if(!S(value)||value!==checked)return false;const result=await load();if(scope()!==value)return false;present(result);return approved;}
 async function post(body,retrying=false,refreshAfter=true){
  if(!approved||!dialog.open||doc.hidden||scope()!==checked||busy||pending&&!retrying)return null;busy=true;postEvidence.textContent='正在等待服务器确认本次动作…';render();
  try{
   const r=await request(absoluteEndpoint.href,{...requestOptions,method:'POST',headers:{...requestOptions.headers,'Content-Type':'application/json'},body:JSON.stringify(body)});if(r.type==='opaqueredirect'||r.status>=300&&r.status<400||r.status===0){pending=body;postEvidence.textContent='未确认服务器响应（拒绝重定向）';notice.textContent='服务器响应发生重定向或未确认；不会跟随跳转，请重试同一动作。';return null}const v=await r.json().catch(()=>null);
   const safeCode=typeof v?.code==='string'&&['encounter-saved-world-processing-pending','encounter-saved-context-changed','encounter-saved-member-pending','encounter-saved-event-pending','encounter-saved-event-fence','encounter-already-recorded','identity-unverified','historical-identity-unverified','request-conflict','hold-required','atomic-encounter-receipt-unverified','atomic-encounter-receipt-unavailable'].includes(v.code)?v.code:null;
   postEvidence.textContent='服务器响应 HTTP '+r.status+(safeCode?' · '+safeCode:'');
   if(body.op==='greet'&&(r.status===200||r.status===202)){
    if(r.status===200&&v?.ok===true&&(v.lifeEventCommitted===true||v.priorLifeStatePreserved===true)){
     pending=null;completedRequest={requestId:body.requestId,ordinal:body.ordinal,receiptSaved:true,phase:v.lifeEventCommitted?'completed':'completed-prior-state',lifeEventCommitted:!!v.lifeEventCommitted};state={...state,pendingEncounter:completedRequest};notice.textContent=v.lifeEventCommitted?'问候成功 · 正式身份与生活事件已登记。':'问候成功 · 保留已有正式生活状态。';
    }else{pending=body;retry.textContent='继续恢复已保存的互动';if(v?.receiptSaved===true){state={...state,pendingEncounter:{requestId:body.requestId,ordinal:body.ordinal,receiptSaved:true,phase:safeCode==='encounter-saved-world-processing-pending'?'world-processing-pending':'registration-pending'}};notice.textContent='真实问候已保存；正式状态登记待恢复，请继续同一请求。';}else{notice.textContent='服务器未确认问候完成；请核对或重试同一动作，不生成新请求。';}}
    render();return v;
   }
   if(r.status===200||r.status===202){pending=r.status===202?body:null;if(refreshAfter)await refreshState();else if(v?.ok&&v.head&&point(v.head.position)){render({...state,position:v.head});}return v}
   if(r.status===401||r.status===403||r.status===404){approved=authorized=false;entry.hidden=true;dialog.close()}
   else {if(r.status>=500)pending=body;else pending=null;notice.textContent=v?.code==='hold-required'?'服务器未补算后台时间；请继续操作，先确认原地位置。':'动作未获确认（'+(v?.code??r.status)+'）。';if(r.status===409&&v?.code!=='hold-required')await refreshState();}
   return v;
  }catch{pending=body;postEvidence.textContent='未确认服务器响应（网络中断）';notice.textContent='网络中断；不能宣称动作已完成。请重试同一动作，不生成新请求。';return null}finally{busy=false;render()}
 }
 const id=()=>crypto.randomUUID();
 async function walk(d){
  const h=state?.position;if(!h)return;
  let v=await post({op:'step',requestId:id(),expectedSeq:h.seq,direction:d},false,false);
  if(v?.code==='hold-required'&&dialog.open&&!doc.hidden){const k=state?.position;await post({op:'step',requestId:id(),expectedSeq:k.seq,direction:'hold'},false,false);}
 }
 async function cycle(d){if(held!==d||!dialog.open||doc.hidden)return;await walk(d);if(held===d&&timer===null&&dialog.open&&!doc.hidden)timer=setTimeout(()=>{timer=null;void cycle(d)},350)}
 for(const [d,b] of directions){
  b.addEventListener('pointerdown',e=>{e.preventDefault();clearHeld();held=d;b.setPointerCapture?.(e.pointerId);void cycle(d)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,clearHeld);
  b.addEventListener('click',e=>{if(e.detail===0)void walk(d)});
 }
 select.onchange=()=>{target=select.value===''?null:Number(select.value);render()};
 start.onclick=()=>void post({op:'start',requestId:id()});hold.onclick=()=>{if(state?.position)void post({op:'step',requestId:id(),expectedSeq:state.position.seq,direction:'hold'})};const confirmedNearbyAction=async op=>{const h=state?.position,ordinal=target;if(!approved||!dialog.open||doc.hidden||!h||!Number.isSafeInteger(ordinal)||pending||busy)return;notice.textContent='服务器将在同一次操作中核对脚点并确认请求。';await post({op,requestId:id(),ordinal})};place.onclick=()=>void confirmedNearbyAction('place-npc');greet.onclick=()=>void confirmedNearbyAction('greet');
 refresh.onclick=()=>void refreshState();retryAccess.onclick=()=>void refreshState();retry.onclick=()=>{if(pending)void post(pending,true)};close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{clearHeld();stopObservation();render()});doc.addEventListener('visibilitychange',()=>{if(doc.hidden){clearHeld();stopObservation('hidden')}render()});
 entry.onclick=()=>{if(!authorized||!canEnter())return;dialog.showModal();void refreshState();render()};
 return {refresh:()=>void check(),active:()=>dialog.open,close:()=>dialog.close(),entry,dialog,inspect:()=>({approved,authorized,position:state?.position??null,candidates:state?.candidates?.length??0,npcs:state?.npcs?.length??0})};
}
