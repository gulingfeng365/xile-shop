// The actor's temperament is stable. Only the event key changes the draw.
// Outcomes that affect the shared world are selected by the worker.
function draw(id){
 let n=2166136261;
 for(const c of String(id))n=Math.imul(n^c.codePointAt(0),16777619);
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967296
}
const clamp=n=>Math.max(0,Math.min(1,n));
export function profile(p){
 const id=p.id;
 const impulse=p.impulse??draw(id+':impulse');
 const fitness=p.fitness??Math.round(30+draw(id+':fitness')*48);
 return {impulse,fitness,temper:impulse>.65?'急性子':impulse<.32?'沉稳':'随和'}
}
export function reaction(p,{key,role='witness',actor={},trust=0,severity=.5},roll=draw(p.id+'|'+key)){
 const {impulse,fitness}=profile(p);
 const condition=q=>((q.health??100)+(q.energy??70))/200;
 const edge=clamp(.5+(fitness-(actor.fitness??50))/90+condition(p)-condition(actor));
 const irritation=clamp(.48*impulse+.32*edge+.2*severity-.032*trust);
 if(p.child)return role==='social'?'friendly':'retreat';
 if(role==='social')return roll<irritation*severity?'refuse':'friendly';
 if(role==='witness')return roll<irritation?'object':'retreat';
 const challenge=(p.health??100)<35||(p.energy??70)<12?0:irritation*irritation*.75;
 if(roll<challenge)return 'confront';
 if(roll<challenge+(1-challenge)*irritation)return 'scold';
 return 'recover'
}
