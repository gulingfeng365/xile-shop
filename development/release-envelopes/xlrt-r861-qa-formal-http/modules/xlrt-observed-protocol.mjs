// XL-RT-01. Frames contain no actor ID, destination, raw position or client time.
export const VERSION=1,PATH='/api/world/world63/realtime',MAX_UP=1024,MAX_DOWN=524288;
export const LEASE_MS=12000,HELLO_MS=3000,PING_MS=2500;
const ascii=/^[a-zA-Z0-9_.-]{1,88}$/;
export const label=x=>typeof x==='string'&&ascii.test(x);
export const natural=x=>Number.isSafeInteger(x)&&x>=0;
export const positive=x=>natural(x)&&x>0;
export const unit=x=>Number.isFinite(x)&&x>=-1&&x<=1;
export const validRoom=r=>typeof r==='string'&&/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/.test(r);
const encoder=new TextEncoder();
export function decode(data,max=MAX_UP){
 if(typeof data!=='string'||data.length>max||encoder.encode(data).length>max)throw Error('size');
 let o;
 try{o=JSON.parse(data)}catch{throw Error('format')}
 if(!o||Array.isArray(o)||typeof o!=='object')throw Error('format');
 return o;
}
const exact=(q,fields)=>Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k));
const hello=['type','version','last'],control=['type','generation','last','nonce'];
const common=['type','generation','last','seq'],walk=[...common,'dx','dy','run'],drive=[...common,'throttle','steer','brake'];
export function parseFrame(data,extension){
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
export class Budget{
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
export const generation=()=>crypto.randomUUID();
