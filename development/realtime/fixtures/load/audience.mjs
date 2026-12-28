// Independent observer of the synthetic load plan, not a membership
// source. During a move both sides may be in flight. Count those probes
// separately, and check every client (including silent ones) at convergence.
import {code,location,phaseList,slots,wave} from './scenarios.mjs';

function roster(roles,scenario,phase){
 const scopes=new Map();
 return roles.map((role,i)=>{
  const {zone,room}=location(scenario,i,role,phase);
  const key=room==='street'?'street:'+zone:room;
  if(!scopes.has(key))scopes.set(key,new Set());
  const group=scopes.get(key);group.add(code(i));
  return group;
 });
}
function row(){
 return {checks:0,offline:0,over:0,under:0,missingPartner:0,outOfScope:0,wrongIdentity:0,
  overlaps:0,markedOutside:0,missingMarker:0,markers:0,persons:0,aggregated:0,maxVisible:0,maxGap:0};
}
export function auditAudience(scenario,n){
 const roles=slots(scenario,n);
 if(!['gathering','daily'].includes(scenario))throw Error('mixed audience');
 const home=roster(roles,scenario,'before');
 const event=roster(roles,scenario,'during');
 const phase=Object.fromEntries([...phaseList(scenario),'final'].map(p=>[p,row()]));
 let next=0,transitions=0,rounds=0;
 function sample(clients,elapsed,duration,stage){
  if(!Object.hasOwn(phase,stage)||clients.length!==n)throw Error('audience coverage');
  const final=stage==='final';
  if(!final&&elapsed<next)return;
  next=elapsed+1000;
  const active=stage==='during',present=active?event:home;
  if(scenario==='gathering'&&(active||stage==='dispersion')){
   const start=duration*(active ? .1 : .8);
   const {inbound,outbound}=wave(Math.max(start,elapsed-1000),duration);
   if((active?inbound:outbound)<650){transitions++;return}
  }
  const count=phase[stage];
  rounds++;
  for(let i=0;i<n;i++){
   count.checks++;
   const {ch}=clients[i];
   if(ch.state!=='live'||ch.pending){count.offline++;continue}
   const allowed=present[i],id=code(i),mate=code(i^1);
   if(ch.self?.alias!==id)count.wrongIdentity++;
   if(allowed.has(mate)&&ch.views.get(mate)?.tier!==0)count.missingPartner++;
   let size=1;
   for(const [key,p] of ch.views){
    if(key!==p.alias||key===id)count.overlaps++;
    if(p.tier===3){
     count.aggregated+=p.count;size+=p.count;
     if(p.flag||p.placard)count.markedOutside++;
     continue;
    }
    if(!allowed.has(key))count.outOfScope++;
    // Only authorized marchers in the synthetic procession can carry
    // a group marker. The fixture never infers participation from proximity.
    const marked=active&&roles[i]==='march'&&roles[Number(key.slice(1))]==='march'&&allowed.has(key);
    if(!marked&&(p.flag||p.placard))count.markedOutside++;
    if(marked){
     if(p.flag==='procession'&&p.placard==='assembly')count.markers++;
     else count.missingMarker++;
    }
    count.persons++;size++;
   }
   const gap=size-allowed.size;
   if(gap>0)count.over+=gap;
   if(gap<0)count.under-=gap;
   count.maxVisible=Math.max(count.maxVisible,size);
   count.maxGap=Math.max(count.maxGap,Math.abs(gap));
  }
 }
 return {sample,report(){return {rounds,transitions,phase}}};
}
