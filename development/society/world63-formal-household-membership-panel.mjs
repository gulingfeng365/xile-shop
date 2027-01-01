// Standalone consent UI. No billing or housing actions. The user explicitly
// clicks each action; unknown result may only retry the SAME request id.
function mount(root,api){
 if(!root)return;
 const doc=root.ownerDocument,stop=Symbol.for('xile.household.membership.stop');
 root[stop]?.();root.replaceChildren();
 const life=new AbortController(),events={signal:life.signal};
 let snapshot=null,pending=null,session=null,running=null;
 const active=token=>token&&token===session&&!token.signal.aborted&&!doc.hidden&&root.isConnected;
 const verified=q=>q?.ok===true&&q.formal===true&&typeof q.scope==='string'&&/^[a-f0-9]{64}$/.test(q.scope)&&
  ['sharedWallet','sharedTitle','sharedOccupancy','automaticTransactions'].every(k=>q.permissions?.[k]===false)&&
  Array.isArray(q.incoming)&&Array.isArray(q.outgoing)&&
  (q.group===null||Array.isArray(q.group?.activeRegisteredMembers));
 const add=(p,tag,text)=>{const e=doc.createElement(tag);if(text!=null)e.textContent=text;p.append(e);return e};
 const status=add(root,'p','准备读取正式角色…');status.setAttribute('role','status');
 const controls=add(root,'section'),reload=add(root,'button','刷新');reload.type='button';
 function clear(text){
  snapshot=pending=null;controls.replaceChildren();status.textContent=text;
 }
 function button(p,label,run,disabled=false){
  const frame=snapshot,b=add(p,'button',label);b.type='button';b.disabled=disabled;
  b.onclick=()=>{if(!disabled&&!running&&active(session)&&snapshot===frame&&b.isConnected)run()};
 }
 async function refresh(){
  if(running||!active(session))return;
  const token=running=session;
  reload.disabled=true;snapshot=null;controls.replaceChildren();status.textContent='正在读取当前登记…';
  try{
   const r=await fetch(api,{signal:token.signal,credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'X-Xile-Map-Mode':'national-63'}});
   if(!active(token))return;
   if(!r.ok){if(r.status<500)pending=null;throw Error('unavailable')}
   const q=await r.json();if(!active(token))return;
   if(!verified(q)){pending=null;throw Error('unavailable')}
   if(pending&&pending.scope!==q.scope)pending=null;
   snapshot=q;paint();status.textContent=pending?'上一操作结果未确认，可用同一请求号重试。':'已读取当前正式角色登记。';
  }catch{
   if(!active(token))return;
   controls.replaceChildren();snapshot=null;status.textContent='无法核对正式登记权限。请登录或稍后刷新。';
  }finally{if(running===token){running=null;reload.disabled=false}}
 }
 async function submit(body){
  if(running||!snapshot||body.scope!==snapshot.scope||!active(session))return;
  const token=running=session;
  pending=body;reload.disabled=true;controls.replaceChildren();status.textContent='正在提交本人同意操作…';
  try{
   const r=await fetch(api,{method:'POST',signal:token.signal,credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify(body)});
   if(!active(token))return;
   // A definite denial can arrive as HTML or an empty body. Never offer to
   // replay that command against a newly authenticated role.
   if(r.status>=500)throw Error('uncertain');
   const q=r.ok?await r.json():null;if(!active(token))return;
   if(!verified(q)||q.scope!==body.scope){clear('登记状态或版本变化，未确认此操作。请刷新。');return}
   pending=null;snapshot=q;paint();status.textContent=q.replayed?'已核实原请求结果。':'本人登记操作已确认。';
  }catch{
   if(!active(token))return;
   if(!pending){clear('未能核实登记，请刷新。');return}
   status.textContent='未能确认此次操作，不会自动重试。可用同一个请求号核对。';paint();
  }finally{if(running===token){running=null;reload.disabled=false}}
 }
 const act=(action,subject,expectedRevision,extra={})=>{
  if(!snapshot||pending)return;
  const q={action,requestId:crypto.randomUUID(),scope:snapshot.scope,...(action==='create'?{}:{subject,expectedRevision}),...extra};void submit(q);
 };
 function paint(){
  controls.replaceChildren();if(!snapshot)return;
  if(pending){button(controls,'核对并重试同一请求',()=>void submit(pending));return;}
  add(controls,'p','家庭登记只确认成员双方自愿关系，不等于同住、产权、工资、债务或钱包共享。');
  const g=snapshot.group;
  if(g){
   add(controls,'h2',g.owner?'我的家庭登记（发起人）':'我已同意加入的家庭');
   if(!g.ownerActive)add(controls,'p','发起人身份已变化；不能接受新邀请，仍可自行离开。');
   for(const m of g.activeRegisteredMembers)add(controls,'p','公开UID '+m.publicUid+(m.self?'（本人）':''));
   if(g.owner&&g.ownerActive){
    const form=add(controls,'div'),label=add(form,'label','对方公开UID：'),input=add(label,'input');input.type='text';input.inputMode='numeric';input.maxLength=12;
    button(form,'发出邀请',()=>{const v=input.value.trim();if(!/^\d{6,12}$/.test(v)){status.textContent='请输入对方已有公开UID。';return;}act('invite',g.id,g.revision,{targetPublicUid:Number(v)})});
    button(controls,'关闭自己的家庭登记（无其他有效成员才可关闭）',()=>act('close',g.id,g.revision),g.activeRegisteredMembers.length!==1);
   }else if(!g.owner)button(controls,'自愿离开当前家庭',()=>act('leave',g.id,g.revision));
  }else button(controls,'建立本人的家庭登记',()=>act('create'));
  add(controls,'h2','待本人确认的邀请');
  if(!snapshot.incoming.length)add(controls,'p','暂无待确认邀请。');
  for(const i of snapshot.incoming){const row=add(controls,'div');add(row,'p','公开UID '+i.inviterPublicUid+' 发来的邀请'+(i.ownerActive?'':'（发起人已失效）'));
   button(row,'同意本人加入',()=>act('accept',i.id,i.revision),!!g||!i.ownerActive);
   button(row,'拒绝邀请',()=>act('decline',i.id,i.revision));
  }
  if(snapshot.outgoing.length){add(controls,'h2','我尚未撤销的邀请');for(const i of snapshot.outgoing){const row=add(controls,'div');add(row,'p','已邀请公开UID '+i.inviteePublicUid);
   button(row,'撤销邀请',()=>act('cancel',i.id,i.revision));}}
 }
 function pause(){
  session?.abort();session=running=null;reload.disabled=true;
  clear('登记已暂停，返回后重新核对。');
 }
 function resume(){
  if(life.signal.aborted||session||doc.hidden||!root.isConnected)return;
  session=new AbortController();void refresh();
 }
 root[stop]=()=>{life.abort();pause()};
 reload.onclick=()=>void refresh();
 doc.addEventListener('visibilitychange',()=>doc.hidden?pause():resume(),events);
 doc.defaultView.addEventListener('pagehide',pause,events);
 doc.defaultView.addEventListener('pageshow',e=>{if(e.persisted)resume()},events);
 if(doc.hidden)pause();else resume();
}
export const membershipPanelJS='('+mount.toString()+')(document.querySelector("#membership-root"),"/api/world/world63/household-membership");';
export const membershipPage='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>正式家庭成员登记</title><style>body{font:16px system-ui;max-width:720px;margin:auto;padding:1rem;color:#193d30;background:#f7f5e9}main{padding:12px;background:white;border-radius:12px}button,input{min-height:44px;font:inherit;margin:4px}p{overflow-wrap:anywhere}a{display:inline-block;padding:12px}</style><h1>正式家庭成员登记</h1><main id="membership-root"></main><a href="/open-world">回到开放世界</a><script src="/api/world/world63/household-membership/panel.js"></script></html>';
