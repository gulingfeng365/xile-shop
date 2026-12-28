// Formal manufacturing UI guard. The existing society endpoint remains sole writer.
import {createHash} from 'node:crypto';
export function createFormalManufacturingRecovery({storage,digest,uuid}){
 const validScope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const validID=s=>typeof s==='string'&&/^[a-zA-Z0-9:_-]{1,160}$/.test(s);
 const validRequest=s=>typeof s==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(s);
 const validIndex=v=>Number.isSafeInteger(v)&&v>=0;
 const ops=new Set(['manufacturing-batch','manufacturing-inspect','manufacturing-release','manufacturing-freight-cancel','manufacturing-freight-offer','manufacturing-ship']);
 function command(raw){
  if(!raw||!ops.has(raw.op)||raw.type!==(raw.op==='manufacturing-ship'?'deliver':'duty'))return null;
  const exact=raw.op==='manufacturing-batch'?{type:raw.type,op:raw.op}:raw.op==='manufacturing-ship'?{type:raw.type,firm:raw.firm,op:raw.op,lotId:raw.lotId}:raw.op==='manufacturing-freight-offer'?{type:raw.type,op:raw.op,lotId:raw.lotId,buyerFirm:raw.buyerFirm}:{type:raw.type,op:raw.op,lotId:raw.lotId};
  if('lotId'in exact&&!validID(exact.lotId)&&!validIndex(exact.lotId)||'firm'in exact&&!validIndex(exact.firm)||'buyerFirm'in exact&&!validIndex(exact.buyerFirm))return null;
  return JSON.stringify(raw)===JSON.stringify(exact)?exact:null;
 }
 const validContext=c=>validScope(c?.scope)&&typeof c.cid==='string'&&c.cid.length>0&&validIndex(c.generation)&&c.generation>0&&validIndex(c.firm)&&validIndex(c.role);
 const key=c=>'xile:formal-mfg-recovery:v1:'+c.scope;
 const hash=c=>digest(JSON.stringify([c.scope,c.cid,c.generation,c.firm,c.role]));
 let busy=false,armed=null;
 function read(c){
  if(!validContext(c))return {state:'unverified'};
  try{const raw=storage().getItem(key(c));if(raw===null)return {state:'empty'};
   const r=JSON.parse(raw);if(!validScope(r?.identity)||!validRequest(r?.request)||!command(r?.command))return {state:'invalid'};
   return {state:'pending',record:r,raw};
  }catch{return {state:'unavailable'}}
 }
 const same=(a,b)=>a?.raw&&a.raw===b?.raw;
 function drop(c,r){try{if(same(r,read(c))){storage().removeItem(key(c));return read(c).state==='empty'}}catch{}return false}
 const revoke=()=>{armed=null};
 async function begin(c,raw,current){
  if(busy||!current()||!command(raw)||read(c).state!=='empty')return null;
  busy=true;try{const identity=await hash(c);if(!validScope(identity)||!current()||read(c).state!=='empty')return null;
   const request=uuid();if(!validRequest(request))return null;
   const record={identity,request,command:command(raw)},bytes=JSON.stringify(record);
   storage().setItem(key(c),bytes);const row=read(c);if(row.raw!==bytes)return null;
   if(!current()){drop(c,row);return null}
   armed=null;return {c,row,request,command:record.command,fresh:true}
  }catch{return null}finally{busy=false}
 }
 async function arm(c,current){
  armed=null;if(busy||!current())return false;const row=read(c);if(row.state!=='pending')return false;
  busy=true;try{if(await hash(c)!==row.record.identity||!current()||!same(row,read(c)))return false;
   armed={row,c};return true
  }catch{return false}finally{busy=false}
 }
 function ready(c){return !!armed&&validContext(c)&&armed.c.scope===c.scope&&armed.c.cid===c.cid&&armed.c.generation===c.generation&&armed.c.firm===c.firm&&armed.c.role===c.role&&armed.c.snapshot===c.snapshot&&armed.c.scene===c.scene&&armed.c.traffic===c.traffic&&same(armed.row,read(c))}
 function retry(c,current){if(busy||!current()||!ready(c))return null;const row=read(c);armed=null;return {c,row,request:row.record.request,command:row.record.command,fresh:false}}
 function resolve(t,outcome){if(!t||!['confirmed','rejected'].includes(outcome))return false;armed=null;return drop(t.c,t.row)}
 return {command,read,begin,arm,ready,retry,resolve,revoke,busy:()=>busy,unsent:t=>t?.fresh&&drop(t.c,t.row)};
}
export const hostHash='28d0189ad250874ff5380019e8507d5de7554bda6256db93deec6680a3ffc047';
const sha=s=>createHash('sha256').update(s).digest('hex');
function once(s,a,b){if(s.split(a).length!==2)throw Error('nonunique formal manufacturing anchor');return s.replace(a,()=>b)}
export function composeFormalManufacturing(host,expected=hostHash){
 if(sha(host)!==expected)throw Error('wrong verified host');
 const anchor=' const action=(root,label,type,args={},disabled=false)=>{';
 const support=`
 const manufacturingRecovery=(${createFormalManufacturingRecovery.toString()})({storage:()=>sessionStorage,
  digest:async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join(''),
  uuid:()=>crypto.randomUUID()});
 const manufacturingContext=()=>({...volunteerScope(),firm:data?.me?.firm,role:data?.me?.role,snapshot:data,section:tab});
 const manufacturingCurrent=(ticket,root,idle=true)=>root.isConnected&&volunteerCurrent(ticket)&&!world63ReadOnly&&(!idle||!busy)&&!pending&&!data?.paused&&
   ticket.snapshot===data&&ticket.section===tab&&data?.me?.firm===ticket.firm&&data?.me?.role===ticket.role&&
   data?.firms[ticket.firm]?.sector===7;
 const manufacturingSubmit=async(ticket,root,command,retry=false)=>{
  const current=()=>manufacturingCurrent(ticket,root);
  const t=retry?manufacturingRecovery.retry(ticket,current):await manufacturingRecovery.begin(ticket,command,current);
  if(!t){if(current())notice.textContent='当前角色、工作或请求记录尚未核实，未发送制造操作。';return}
  if(!current()){manufacturingRecovery.unsent(t);return}
  const result=await sync(t.command,t);
  if(result?.error&&dialog.open&&!document.hidden&&!sessionRejected&&data?.me?.cid===ticket.cid&&roleGeneration(data)===ticket.generation&&visualReturnScope===ticket.scope&&ticket.section===tab)render();
 };
 const manufacturingControls=root=>{
  const ticket=manufacturingContext(),state=manufacturingRecovery.read(ticket).state;
  if(state==='empty')return;
  el(root,'p',state==='pending'?'上一正式制造请求尚未确认；未自动重发，也不会换新编号。':'当前制造请求记录不可用，暂不提交新操作。');
  if(state!=='pending')return;
  button(root,'刷新正式记录以核对原请求',async()=>{
   if(!manufacturingCurrent(ticket,root))return;
   manufacturingRecovery.revoke();const result=await sync(),next=manufacturingContext();
   const verified=()=>!busy&&!sessionRejected&&!document.hidden&&dialog.open&&data===result&&
     lastVerifiedOverview?.snapshot===result&&lastVerifiedOverview?.scope===next.scope&&
     volunteerCurrent(next)&&next.snapshot===data&&next.section===tab&&
     next.firm===ticket.firm&&next.role===ticket.role&&next.scope===ticket.scope&&next.cid===ticket.cid&&
     next.generation===ticket.generation&&data?.firms[next.firm]?.sector===7;
   await manufacturingRecovery.arm(next,verified);
   if(verified())render();
  },!manufacturingCurrent(ticket,root,false));
  if(manufacturingRecovery.ready(ticket))button(root,'仅用原请求编号重试',()=>manufacturingSubmit(ticket,root,null,true),!manufacturingCurrent(ticket,root,false));
 };
`;
 let s=once(host,anchor,support+anchor+`
  if(world63OwnerPlay&&manufacturingRecovery.command({type,...args})){
   const ticket=manufacturingContext();
   return button(root,label,()=>manufacturingSubmit(ticket,root,{type,...args}),disabled||!manufacturingCurrent(ticket,root,false)||manufacturingRecovery.read(ticket).state!=='empty');
  }`);
 s=once(s,'    if(!work){action(box,\'接班\',\'start\');action(box,\'离职\',\'quit\')}','    if(world63OwnerPlay&&employer.sector===7)manufacturingControls(box);\n    if(!work){action(box,\'接班\',\'start\');action(box,\'离职\',\'quit\')}');
 s=once(s,' async function sync(command){',' async function sync(command,manufacturingTicket){\n  if(manufacturingTicket&&(busy||pending||JSON.stringify(command)!==JSON.stringify(manufacturingTicket.command)))return {error:\'当前制造请求未提交，请重新核对。\'};');
 s=once(s,'const requestBody=()=>JSON.stringify({...command,request:command.type===\'stride\'?command.request??crypto.randomUUID():crypto.randomUUID()});','const requestBody=()=>JSON.stringify({...command,request:manufacturingTicket?manufacturingTicket.request:command.type===\'stride\'?command.request??crypto.randomUUID():crypto.randomUUID()});');
 s=once(s,'if(command&&!heartbeat&&payload!==pending?.key)pending={key:payload,body:requestBody()};','if(command&&!heartbeat&&(manufacturingTicket||payload!==pending?.key))pending={key:payload,body:requestBody()};');
 s=once(s,'const result=await readSocietyResponse(res,Boolean(command));responseDecoded=true;','const result=await readSocietyResponse(res,Boolean(command));responseDecoded=true;\n   if(manufacturingTicket&&res.ok&&result.me&&result.me.cid===manufacturingTicket.c.cid&&roleGeneration(result)===manufacturingTicket.c.generation)manufacturingRecovery.resolve(manufacturingTicket,\'confirmed\');\n   else if(manufacturingTicket&&res.status===409&&typeof result.error===\'string\'&&[\'实际来源、产量或保留库存发生变化，未完成本次交易\',\'需现有正式操作岗位、实际到岗及保留量余量\',\'需实际到岗的质检员或厂长及已检批次\',\'只有实际到岗且通过独立质检的批次可交货\'].includes(result.error))manufacturingRecovery.resolve(manufacturingTicket,\'rejected\');\n   if(manufacturingTicket&&(!volunteerCurrent(manufacturingTicket.c)||manufacturingTicket.c.snapshot!==data||manufacturingTicket.c.section!==tab))return {error:\'旧制造界面已失效，请在当前角色刷新正式记录。\'};');
 s=once(s,'  }catch(e){\n   if(world63OwnerPlay)showCommunications(false);','  }catch(e){\n   if(manufacturingTicket&&(!volunteerCurrent(manufacturingTicket.c)||manufacturingTicket.c.snapshot!==data||manufacturingTicket.c.section!==tab))return {error:\'旧制造界面已失效，请在当前角色刷新正式记录。\'};\n   if(world63OwnerPlay)showCommunications(false);');
 s=once(s,'   if(!command)visualReturnPending=false;\n   busy=false;','   if(!command)visualReturnPending=false;\n   if(manufacturingTicket&&pending?.body===JSON.stringify({...command,request:manufacturingTicket.request}))pending=null;\n   busy=false;');
 // Revocation is scoped to this local pending control, and never deletes unresolved receipts.
 const reset=' function resetPersonalView(){';
 s=once(s,reset,reset+'\n  manufacturingRecovery.revoke();');
 const close="dialog.addEventListener('close',()=>overviewGrace.clear());";
 s=once(s,close,close+"\n dialog.addEventListener('close',()=>manufacturingRecovery.revoke());");
 return {output:s,before:expected,after:sha(s)};
}
