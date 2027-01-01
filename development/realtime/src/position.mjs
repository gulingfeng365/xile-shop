import {sameActor} from './access.mjs';
import {positive} from './protocol.mjs';

// Strictest required age of existing consumers, in REAL milliseconds.
// Farm, parking, court, home and police still require their own receipts.
// Reuse removes a redundant client wait, never a service-side condition.
const windows=Object.freeze({
 foot:4000,work:5000,manufacturing:5000,delivery:5000,peer:3000,
 social:3500,armory:3000,assembly:4000,traffic:5000,parking:5000,
 farm:4000,home:4000,rail:4000,health:4000,police:5000
});
const vehicleOnly=new Set(['traffic','parking']);
function matches(a,b){
 return sameActor(a,b)&&a.version===b.version&&a.owner===b.owner&&a.room===b.room&&
  a.vehicle===b.vehicle&&a.x===b.x&&a.y===b.y;
}
export class PositionEvidence{
 constructor({read,verify,current,now=Date.now,timeout=2000}){
  if(![read,verify,current,now].every(f=>typeof f==='function')||!positive(timeout))throw Error('position source');
  Object.assign(this,{read,verify,current,now,timeout});this.rows=new WeakMap();
 }
 clear(c){this.rows.delete(c)}
 // Only accept a reference authenticated by the original owner.
 good(c,proof,purpose,now=this.now()){
  if(c.closed||c.frozen||!Object.hasOwn(windows,purpose)||!proof||
   !this.current(c)||!matches(c.actor,proof)||proof.vehicle!==vehicleOnly.has(purpose)||
   !Number.isFinite(proof.seen)||now<proof.seen||now-proof.seen>=windows[purpose])return false;
  return this.verify(c,proof,purpose)===true;
 }
 remember(c,proof,purpose){
  if(!this.good(c,proof,purpose))return false;
  const state=this.rows.get(c)??{pending:null};
  if(!state.proof||state.proof.seen<=proof.seen)state.proof=proof;
  this.rows.set(c,state);return true;
 }
 async confirm(c,purpose){
  if(!Object.hasOwn(windows,purpose)||c.closed||c.frozen||!this.current(c)||
   c.actor.vehicle!==vehicleOnly.has(purpose))return null;
  let state=this.rows.get(c);
  if(!state){
   state={pending:null,proof:null};this.rows.set(c,state);
  }
  if(this.good(c,state.proof,purpose))return state.proof;
  // Coalesce for this connection only. A stale response cannot fill a
  // replacement connection's cache or be accepted after a floor change.
  if(!state.pending){
   const start={...c.actor};
   state.pending=(async()=>{
    let timer;
    try{
     const proof=await Promise.race([Promise.resolve().then(()=>this.read(c,purpose)),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(null),this.timeout)})]);
     if(this.rows.get(c)===state&&matches(start,c.actor))this.remember(c,proof,purpose);
    }catch{/* unavailable = no authority */}
    finally{clearTimeout(timer);state.pending=null}
   })();
  }
  await state.pending;
  return this.rows.get(c)===state&&this.good(c,state.proof,purpose)?state.proof:null;
 }
}
