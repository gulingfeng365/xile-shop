import {createHash} from 'node:crypto';
// Client-only care confirmation. Original authenticated society endpoint remains sole owner.
export function createFormalCareRecovery({storage,digest,uuid}){
 const scopeOK=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),requestOK=s=>typeof s==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(s);
 const int=n=>Number.isSafeInteger(n)&&n>=0;
 const valid=c=>scopeOK(c?.scope)&&typeof c.cid==='string'&&c.cid.length>0&&int(c.generation)&&c.generation>0&&int(c.firm);
 const key=c=>'xile:formal-care-recovery:v1:'+c.scope;
 const identity=c=>digest(JSON.stringify([c.scope,c.cid,c.generation]));
 let busy=false,armed=null;
 function read(c){
  if(!valid(c))return {state:'unverified'};
  try{const raw=storage().getItem(key(c));if(raw===null)return {state:'empty'};
   const record=JSON.parse(raw);if(!scopeOK(record?.identity)||!requestOK(record?.request)||!int(record?.firm)||record.rejected!==undefined&&record.rejected!==true)return {state:'invalid'};
   return {state:'pending',record,raw};
  }catch{return {state:'unavailable'}}
 }
 const same=(a,b)=>!!a?.raw&&a.raw===b?.raw;
 function drop(c,row){try{if(same(row,read(c))){storage().removeItem(key(c));return read(c).state==='empty'}}catch{}return false}
 const receipt=(me,record)=>Array.isArray(me?.formalClinicReceipts)&&me.formalClinicReceipts.some(r=>
  r?.schema==='world63-formal-clinic-receipt-v1'&&r.formal===true&&r.requestId===record.request&&r.firmId===record.firm&&r.amount===12&&
  r.currency==='联邦币'&&r.hospitalPresenceVerified===true&&r.careKind==='existing-hospital-care'&&r.settlement==='existing-society-receipt');
 const command=record=>({type:'clinic',firm:record.firm});
 async function begin(c,current){
  if(busy||!current()||read(c).state!=='empty')return null;
  busy=true;try{const h=await identity(c),request=uuid();
   if(!scopeOK(h)||!requestOK(request)||!current()||read(c).state!=='empty')return null;
   const raw=JSON.stringify({identity:h,request,firm:c.firm});storage().setItem(key(c),raw);const row=read(c);
   if(row.raw!==raw)return null;
   if(!current()){drop(c,row);return null}
   armed=null;return {c,row,fresh:true,command:command(row.record),request};
  }catch{return null}finally{busy=false}
 }
 async function confirmRead(c,me,current){
  armed=null;const row=read(c);if(busy||!current()||row.state!=='pending')return 'unknown';
  busy=true;try{if(await identity(c)!==row.record.identity||!current()||!same(row,read(c)))return 'unknown';
   if(receipt(me,row.record))return drop(c,row)?'confirmed':'unknown';
   if(row.record.rejected===true)return drop(c,row)?'rejected':'unknown';
   if(c.firm!==row.record.firm)return 'other-hospital';
   armed={c,row};return 'retry-ready'
  }catch{return 'unknown'}finally{busy=false}
 }
 function ready(c){return !!armed&&valid(c)&&armed.c.scope===c.scope&&armed.c.cid===c.cid&&armed.c.generation===c.generation&&armed.c.firm===c.firm&&
  armed.c.snapshot===c.snapshot&&armed.c.scene===c.scene&&armed.c.traffic===c.traffic&&armed.c.tab===c.tab&&same(armed.row,read(c))}
 function retry(c,current){if(busy||!current()||!ready(c))return null;const row=read(c);armed=null;return {c,row,fresh:false,command:command(row.record),request:row.record.request}}
 function knownRejection(t,result,sameRole){
  const errors=['请先实际到达医院并进入医疗建筑。','当前角色身份尚未核验。','医院未营业。','医院库存不足或角色状态异常。','当前无需护理。'];
  if(!t||!sameRole||!errors.includes(result?.error)||!same(t.row,read(t.c)))return false;
  try{const raw=JSON.stringify({...t.row.record,rejected:true});storage().setItem(key(t.c),raw);return read(t.c).raw===raw}catch{return false}
 }
 function confirmReply(t,result,sameRole){
  if(!t||!sameRole||!result?.me)return false;
  // The actual owner returns only current person's clinic receipts. Existing
  // society receipt exact original-command replay also confirms a rotated
  // personal receipt without another debit; never infer from health changes.
  if(receipt(result.me,t.row.record)||result.replay===true)return drop(t.c,t.row);
  return false;
 }
 return {read,begin,confirmRead,ready,retry,confirmReply,knownRejection,revoke:()=>{armed=null},unsent:t=>t?.fresh&&drop(t.c,t.row)};
}
export const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique formal care anchor');return s.replace(a,()=>b)};
export function composeFormalCareRecovery(host,expected=hostHash){
 // Archival compositions only. A caller-provided hash must not turn an
 // unrelated or current national host into an approved R838/R849 input.
 const r849='d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407';
 if((expected!==hostHash&&expected!==r849)||sha(host)!==expected)throw Error('wrong verified clinic host');
 // Separate clinic-only slot: no change to shared sync, manufacturing, career or clock.
 const anchor=' function clinicCareReadout(f,city){';
 let s=once(host,anchor,` const formalCareRecovery=(${createFormalCareRecovery.toString()})({
  storage:()=>sessionStorage,digest:async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join(''),
  uuid:()=>crypto.randomUUID()
 });
 dialog.addEventListener('close',()=>formalCareRecovery.revoke());
 const careContext=()=>({...volunteerScope(),firm:city*12+4,city,tab,snapshot:data});
 const careSame=(ticket,root,idle=true,allowPaused=false)=>root.isConnected&&world63OwnerPlay&&!world63ReadOnly&&volunteerCurrent(ticket)&&
  ticket.snapshot===data&&ticket.city===city&&ticket.tab===tab&&(allowPaused||!data?.paused)&&
  (!idle||!busy&&!pending&&!visualReturnPending&&!sceneWakePending&&!sceneAsleep);
 const careRoleCurrent=ticket=>world63OwnerPlay&&!sessionRejected&&visualReturnScope===ticket.scope&&
  data?.me?.cid===ticket.cid&&roleGeneration(data)===ticket.generation&&dialog.open&&!document.hidden;
 async function submitFormalCare(ticket,root,retry=false){
  const current=()=>careSame(ticket,root);
  const t=retry?formalCareRecovery.retry(ticket,current):await formalCareRecovery.begin(ticket,current);
  if(!t||!current()){if(t)formalCareRecovery.unsent(t);return}
  const key=JSON.stringify(t.command),body=JSON.stringify({...t.command,request:t.request});
  // Existing sync uses the existing exact pending payload on a matching command.
  // No direct POST, no parallel writer, no new request on retry.
  pending={key,body};
  let result,stillPending=false;
  try{result=await sync(t.command)}catch{result={error:'护理请求未确认。'}}finally{stillPending=pending?.key===key&&pending.body===body;if(stillPending)pending=null}
  if(!stillPending&&result?.error)formalCareRecovery.knownRejection(t,result,careRoleCurrent(ticket));
  const confirmed=formalCareRecovery.confirmReply(t,result,result?.me?.cid===ticket.cid&&roleGeneration(result)===ticket.generation);
  if(careRoleCurrent(ticket)&&ticket.tab===tab){
   if(confirmed)notice.textContent='原护理请求已由正式回执确认。';
   else if(result?.error)notice.textContent='护理请求尚未确认。先核对本人正式回执，不会自动重复扣费。';
   render();
  }
 }
 function formalCareControl(root,label,blocked=false){
  const ticket=careContext(),state=formalCareRecovery.read(ticket).state;
  button(root,label,()=>{if(!blocked)void submitFormalCare(ticket,root)},blocked||!careSame(ticket,root,false)||state!=='empty');
  if(state==='empty')return;
  el(root,'p',state==='pending'?'上一护理请求尚待正式确认，不会自动更换编号或再次提交。':'当前护理请求记录不可用，暂不提交。');
  if(state!=='pending')return;
  button(root,'核对本人原护理回执',async()=>{
   if(!careSame(ticket,root,true,true))return;
   formalCareRecovery.revoke();let result;try{result=await sync()}catch{return}const next=careContext();
   const verified=()=>careRoleCurrent(next)&&!busy&&!pending&&next.snapshot===data&&data===result&&lastVerifiedOverview?.snapshot===result&&
    lastVerifiedOverview?.scope===next.scope&&next.scope===ticket.scope&&next.cid===ticket.cid&&next.generation===ticket.generation&&next.tab===tab&&
    next.city===ticket.city;
   const status=await formalCareRecovery.confirmRead(next,result?.me,verified);
   if(!verified())return;
   notice.textContent=status==='confirmed'?'原护理请求已由本人正式回执确认。':status==='rejected'?'已核对原护理被正式拒绝且未见对应回执。可重新选择新的护理。':status==='other-hospital'?'原请求属于另一医院；未找到对应回执，请回到原医院核对。':status==='retry-ready'?'未找到原护理回执；只能由你再次确认使用原编号。':'原护理请求尚未核实，未重新扣费。';
   render();
  },!careSame(ticket,root,false,true));
  if(formalCareRecovery.ready(ticket))button(root,'仅使用原护理编号重试',()=>submitFormalCare(ticket,root,true),!careSame(ticket,root,false));
 }
`+anchor);
 s=once(s,"   action(row,'医院护理 12','clinic',{firm:city*12+4},!!careStatus?.blocked||((me.energy??70)>60&&!(me.health<100)&&!data.life?.meters?.length));",
 `   const careBlocked=!!careStatus?.blocked||((me.energy??70)>60&&!(me.health<100)&&!data.life?.meters?.length);
   if(world63OwnerPlay)formalCareControl(row,'医院护理 12',careBlocked);
   else action(row,'医院护理 12','clinic',{firm:city*12+4},careBlocked);`);
 s=once(s,"     action(habit,'医院护理 · 12 联邦币 · 各项瘾力 −45','clinic',{firm:city*12+4},!!careStatus?.blocked);",
 `     if(world63OwnerPlay)formalCareControl(habit,'医院护理 · 12 联邦币 · 各项瘾力 −45',!!careStatus?.blocked);
     else action(habit,'医院护理 · 12 联邦币 · 各项瘾力 −45','clinic',{firm:city*12+4},!!careStatus?.blocked);`);
 return {output:s,before:expected,after:sha(s)};
}
