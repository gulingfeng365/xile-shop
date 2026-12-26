// Exact R486 integration aid. No deployment or production DB access.
import {createHash} from 'node:crypto';
export const r486MainHash='a9215692ca453c66a232ccd8bcb606635d1a9e6994e24a30e03ac30ff478c5e5';
export const sha256=s=>createHash('sha256').update(s).digest('hex');
function once(s,from,to){
 if(s.split(from).length!==2)throw Error('patch anchor not unique');
 return s.replace(from,to);
}
export function patchR486OrderCAS(s){
 if(sha256(s)!==r486MainHash)throw Error('wrong R486 artifact; fresh reconciliation required');
 const start=s.indexOf('async function j7('),end=s.indexOf('var dc={async scheduled',start);
 if(start<0||end<=start)throw Error('missing owner');
 let body=s.slice(start,end);
 body=once(body,'for(let c=0;c<5;c++){let f;try{f=await d2(A)}catch(R){throw new Error("state",{cause:R})}let d=await m2(e),{worldMs:u,paused:m,calendar:p}=d;',
 'const _orderCAS=n?.type==="enterprise"&&n.op==="order",_retryStart=performance.now();let _casExtra=false;for(let c=0;c<9&&(c<5||(_orderCAS&&_casExtra&&performance.now()-_retryStart<24000));c++){let f,d;const _read=async()=>{try{return await d2(A)}catch(R){throw new Error("state",{cause:R})}};if(_orderCAS){[f,d]=await Promise.all([_read(),m2(e)]);if(!d.paused&&f.version&&d.worldMs<f.state?.now)d=await m2(e)}else{f=await _read();d=await m2(e)}let {worldMs:u,paused:m,calendar:p}=d;');
 body=once(body,'if(/society_conflict|UNIQUE constraint/.test(j.message))continue;',
 'if(/society_conflict|UNIQUE constraint/.test(j.message)){if(_orderCAS&&String(j.message).includes("society_conflict")){_casExtra=true;if(c<8&&performance.now()-_retryStart<24000)await new Promise(resolve=>setTimeout(resolve,Math.min(160,20*2**Math.min(c,3))+Math.floor(Math.random()*25)))}else{_casExtra=false}continue;}');
 return s.slice(0,start)+body+s.slice(end);
}
// Maintain the readable source equivalent separately from the pinned compiled
// artifact. Integrator applies this to a newly verified source base; exact
// anchors and independent diff prevent changing unrelated team code.
export function patchOrderCASSource(s){
 const start=s.indexOf('export async function processWorld('),end=s.indexOf('export default',start);
 if(start<0||end<=start)throw Error('missing owner');
 let body=s.slice(start,end);
 body=once(body,` for(let attempt=0;attempt<5;attempt++){
  let row;
  try{row=await readState(db)}catch(cause){throw new Error('state',{cause})}
  const clock=await readClock(env),{worldMs:now,paused,calendar}=clock;`,` const orderCAS=command?.type==='enterprise'&&command.op==='order',retryStart=performance.now();
 let casExtra=false;
 for(let attempt=0;attempt<9&&(attempt<5||(orderCAS&&casExtra&&performance.now()-retryStart<24000));attempt++){
  let row,clock;
  const read=async()=>{try{return await readState(db)}catch(cause){throw new Error('state',{cause})}};
  if(orderCAS){[row,clock]=await Promise.all([read(),readClock(env)]);if(!clock.paused&&row.version&&clock.worldMs<row.state?.now)clock=await readClock(env)}
  else {row=await read();clock=await readClock(env)}
  const {worldMs:now,paused,calendar}=clock;`);
 body=once(body,"if(/society_conflict|UNIQUE constraint/.test(e.message))continue;",
 `if(/society_conflict|UNIQUE constraint/.test(e.message)){
     if(orderCAS&&String(e.message).includes('society_conflict')){
      casExtra=true;
      if(attempt<8&&performance.now()-retryStart<24000)await new Promise(resolve=>setTimeout(resolve,Math.min(160,20*2**Math.min(attempt,3))+Math.floor(Math.random()*25)));
     }else casExtra=false;
     continue;
    }`);
 return s.slice(0,start)+body+s.slice(end);
}
