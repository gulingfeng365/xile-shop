// Optional projection on the existing authenticated channel. The owner keeps
// the inventory, admission, cooldown and receipts. Never replay held controls
// or re-submit commands on a timeout. Only the status request may be retried.
import {label,natural,positive,generation} from './protocol.mjs';
import {requestId} from './receipts.mjs';

const stages=new Set(['received','checking','settled','rejected']);
const common=['type','generation','last','seq','request','op','model'];
export function actionFrame(q){
 if(!q||q.type!=='action'||!label(q.generation)||!natural(q.last)||!positive(q.seq)||
    !requestId(q.request)||!label(q.model)||!common.every(k=>Object.hasOwn(q,k)))return false;
 if(q.op==='fire')return Object.keys(q).length===common.length+2&&Object.hasOwn(q,'dx')&&
   Object.hasOwn(q,'dy')&&Number.isFinite(q.dx)&&Number.isFinite(q.dy);
 return ['reload','equip','stow'].includes(q.op)&&Object.keys(q).length===common.length;
}
export function ownerCommand(q){
 if(!actionFrame(q))throw Error('action shape');
 const {op,model,dx,dy,seq,request}=q;
 return Object.freeze({type:'armory',op,model,...(op==='fire'?{dx,dy}:{}),
  ...(['fire','reload'].includes(op)?{mounted:false}:{}),seq,request});
}
const goodView=v=>positive(v?.version)&&(label(v.model)&&natural(v.rounds)||v.model===null&&v.rounds===0);
const copy=v=>Object.freeze({version:v.version,model:v.model,rounds:v.rounds});
const terminal=p=>p==='settled'||p==='rejected';

// Keep the last reconciled version as the base until all overlapping
// replies have arrived. A later reply can already reflect earlier writes.
// Subtract each distinct prediction just once from that same base. No
// inference about another request's success from sequence or version.
export class ActionInput{
 constructor({channel,initial,delay,now=()=>performance.now(),id=generation,
  report=()=>{},limit=12,timeout=2000}){
  if(!channel||!goodView(initial)||![delay,now,id,report].every(f=>typeof f==='function')||
    !positive(limit)||limit>32||!positive(timeout)||timeout>10000)throw Error('action input');
  Object.assign(this,{channel,delay,now,id,report,limit,timeout});
  this.base=this.latest=copy(initial);
  this.next=-Infinity;this.inFlight=new Map();this.held=null;this.peak=0;
 }
 projection(){
  let rounds=this.base.rounds;
  for(const a of this.inFlight.values()){
   if(a.op==='fire'&&a.model===this.base.model&&a.stage!=='rejected')rounds--;
  }
  return {...this.base,rounds:Math.max(0,rounds)};
 }
 refresh(view){
  if(!goodView(view)||view.version<this.latest.version)return false;
  if(view.version===this.latest.version&&(view.rounds!==this.latest.rounds||view.model!==this.latest.model))return false;
  this.latest=copy(view);
  if(!this.inFlight.size)this.base=this.latest;
  return true;
 }
 problem(reason){
  this.release();this.report({stage:'blocked',reason});return false;
 }
 send({op,model,dx,dy}){
  const ch=this.channel,now=this.now();
  if(ch.state!=='live'||!ch.handle||ch.pending||ch.frozen||!ch.authorized()||ch.self?.vehicle)
   return this.problem('connection');
  if(this.inFlight.size>=this.limit)return this.problem('overload');
  for(const a of this.inFlight.values()){
   if(a.stage==='checking'||a.generation!==ch.handle)return this.problem('checking');
   if(a.op!=='fire'||op!=='fire')return this.problem('dependency');
  }
  let delay;
  if(op==='fire'){
   if(this.base.model!==model)return this.problem('equipment');
   if(this.projection().rounds<=0)return this.problem('empty');
   if(now<this.next)return false;
   delay=this.delay(model);
   if(!positive(delay))return this.problem('model');
  }else this.release();
  const q={type:'action',generation:ch.handle,last:ch.number,seq:ch.sequence+1,request:this.id(),
   op,model,...(op==='fire'?{dx,dy}:{})};
  if(!actionFrame(q)||this.inFlight.has(q.request))return this.problem('invalid');
  ch.sequence=q.seq;
  if(!ch.write(q))return this.problem('connection');
  const a={...q,stage:'sent',sent:now};
  this.inFlight.set(a.request,a);this.peak=Math.max(this.peak,this.inFlight.size);
  if(op==='fire')this.next=now+delay;
  this.report({...a});return q.request;
 }
 hold(aim){
  this.held=aim;return this.pulse();
 }
 pulse(){
  if(!this.held||this.now()<this.next)return false;
  const q=this.held();
  if(!q||q.op!=='fire'){this.release();return false}
  return this.send(q);
 }
 release(){this.held=null}
 // Focus loss calls release(). Transport reset also requires status
 // reconciliation before the same account can issue new commands.
 reset(){
  this.release();
  for(const a of this.inFlight.values())this.check(a);
 }
 check(a){
  if(terminal(a.stage)||a.stage==='checking')return;
  a.stage='checking';this.release();this.report({...a});
 }
 expire(){
  const at=this.now();
  for(const a of this.inFlight.values())if(at-a.sent>=this.timeout)this.check(a);
 }
 // recover=true is reserved for a fresh authenticated owner lookup of the
 // original command. Old socket messages cannot set this argument.
 receive(q,recover=false){
  if(q?.type!=='actionAck'||!stages.has(q.stage)||!requestId(q.request)||!positive(q.seq)||
   !Number.isFinite(q.at)||q.at<0||!this.channel.authorized()||
   !this.channel.handle||q.generation!==this.channel.handle)return false;
  const a=this.inFlight.get(q.request);
  if(!a||q.seq!==a.seq||!recover&&q.generation!==a.generation||terminal(a.stage))return false;
  if(q.stage==='checking'){this.check(a);return true}
  if(q.stage==='received'){
   if(a.stage!=='sent')return false;
  }else if(q.stage==='settled'){
   if(!goodView(q.view)||q.view.version<=this.base.version||
      q.view.version>=this.latest.version&&!this.refresh(q.view)){
    this.check(a);return false;
   }
  }else if(!label(q.reason))return false;
  a.stage=q.stage;
  if([...this.inFlight.values()].every(p=>terminal(p.stage))){
   this.base=this.latest;this.inFlight.clear();
  }
  this.report({...a,at:q.at,reason:q.reason});return true;
 }
}
