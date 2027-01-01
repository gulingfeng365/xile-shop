// Standalone World63 panel candidate. The map owner must bind a currently
// authenticated context + authority-backed read/send; no URL or feature is enabled.
const categories=Object.freeze({accompany:'请求同行',deescalate:'提议和平调解'});
const decisions=Object.freeze({accept:'同意',decline:'婉拒',withdraw:'撤回',confirm:'确认结束',stop:'停止互动'});
const states=Object.freeze({pending:'等待答复',active:'已同意，等待双方确认结束',completed:'双方已确认结束',
 declined:'已婉拒',withdrawn:'已撤回',stopped:'已停止',expired:'已过期'});
const done=new Set(['completed','declined','withdrawn','stopped','expired']);
const contactKey=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{8,64}$/.test(x);
const own=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k);
const text=x=>typeof x==='string'&&x.trim()?x.trim().slice(0,50):'附近角色';
const validView=v=>v&&contactKey(v.offer)&&own(categories,v.kind)&&own(states,v.stage)&&
 ['incoming','outgoing'].includes(v.direction)&&typeof v.ownConfirmed==='boolean'&&
 typeof v.counterpartConfirmed==='boolean'&&Array.isArray(v.availableActions)&&v.availableActions.length<=2&&
 new Set(v.availableActions).size===v.availableActions.length&&v.availableActions.every(op=>own(decisions,op))&&
 v.availableActions.every(op=>v.stage==='pending'?(v.direction==='incoming'?['accept','decline'].includes(op):op==='withdraw'):
    v.stage==='active'?(op==='stop'||op==='confirm'&&!v.ownConfirmed):false);
const reasons=Object.freeze({
 'walking-peer-required':'请与该角色在同一场景步行靠近。',
 'scope-changed':'角色或场景已变化，请重新选中对方。',
 'offer-expired':'邀请已过期，请刷新当前状态。',
 'clock-paused':'世界暂停，暂不能操作。',
 'state-changed':'邀请刚刚变化，请先刷新。',
 'write-outcome-unconfirmed':'尚未确认操作是否保存，请先刷新，不要重复提交。',
 'decision-unverified':'当前无法核验这次回复。',
 'identities-unverified':'这个角色尚未核验，暂不能发出请求。'
});
const explain=code=>own(reasons,code)?reasons[code]:'暂不能操作，请刷新后再试。';

export function mountCommunityRequest(root,{context,read,send,requestId}={}){
 if(!root?.ownerDocument||![context,read,send,requestId].every(x=>typeof x==='function'))
  throw new TypeError('context, read, send and requestId are required');
 const doc=root.ownerDocument;
 const make=(tag,label)=>{const node=doc.createElement(tag);node.textContent=label;return node};
 let sequence=0,renderVersion=0,closed=false,active=null,loaded=false,latest=null,busy=null,hint='';
 const get=()=>{
  let c;try{c=context()}catch{return null}
  if(c?.session==null||c.role==null||c.target==null||typeof c.nearby!=='boolean')return null;
  // Never place the authenticated keys on DOM attributes or display text.
  return {session:c.session,role:c.role,target:c.target,nearby:c.nearby,peerLabel:text(c.peerLabel)};
 };
 const same=(a,b)=>!!a&&!!b&&a.session===b.session&&a.role===b.role&&a.target===b.target;
 const guard=(n,scope)=>!closed&&sequence===n&&same(scope,get());
 const button=(label,func,disabled=false)=>{
  const b=make('button',label);b.type='button';b.disabled=disabled;b.addEventListener('click',func);return b;
 };
 const reset=next=>{active=next;loaded=false;latest=null;hint='';busy=null;sequence++};
 function render(){
  if(closed)return;
  const c=get();
  if(!same(c,active))reset(c);
  // A callback belonging to a detached render must never be interpreted as
  // a choice about a newer target or invitation, even on an A→B→A switch.
  const frame=++renderVersion,control=(label,func,disabled)=>button(label,()=>{
   if(!closed&&renderVersion===frame&&same(c,get()))return func();
  },disabled);
  const heading=make('h3',c?'与'+c.peerLabel+'互动':'附近互动');
  const feedback=make('p',hint||(!c?'请先在地图中选中一位真实角色。':
    !loaded?(busy?'读取中…':'先刷新互动状态。'):
    latest?((latest.direction==='incoming'?'收到':'发出')+'「'+categories[latest.kind]+'」 · '+states[latest.stage]):
    '暂无互动邀请。'));
  feedback.setAttribute('aria-live','polite');
  const group=make('div','');
  if(c){
   group.append(control('刷新状态',()=>refresh(),!!busy));
   if(loaded&&(!latest||done.has(latest.stage))){
    for(const [kind,label] of Object.entries(categories))group.append(control(label,()=>action('offer',kind),!!busy||!c.nearby));
   }
   if(loaded&&latest&&!done.has(latest.stage)){
    for(const op of latest.availableActions)
     group.append(control(decisions[op],()=>action(op),!!busy||['accept','confirm'].includes(op)&&!c.nearby));
   }
  }
  root.replaceChildren(heading,feedback,group);
 }
 async function refresh(){
  const c=get();if(!same(c,active))reset(c);
  if(closed||!c||busy)return;
  const turn=++sequence;busy='read';hint='读取中…';render();
  let r;
  try{r=await read(c)}catch{r=null}
  if(!guard(turn,c)){if(!closed)render();return}
  busy=null;
  loaded=r?.ok===true&&(r.view===null||validView(r.view));
  latest=loaded?r.view:null;hint=loaded?'':'暂不能核对互动状态，请重试读取。';
  render();
 }
 async function action(op,kind){
  const c=get();
  if(!same(c,active)){reset(c);render();return}
  if(closed||!c||!loaded||busy)return;
  const offer=op==='offer';
  if(offer&&(!c.nearby||!own(categories,kind)||latest&&!done.has(latest.stage))||
     !offer&&(!latest||!latest.availableActions.includes(op)||['accept','confirm'].includes(op)&&!c.nearby))return;
  let request;try{request=requestId()}catch{return}
  if(!contactKey(request))return;
  const cmd=offer?{op,request,kind}:{op,request,offer:latest.offer};
  const turn=++sequence;busy='write';hint='提交中…';render();
  let r;
  try{r=await send(c,cmd)}catch{r={ok:false,code:'write-outcome-unconfirmed'}}
  if(!guard(turn,c)){if(!closed)render();return}
  busy=null;
  loaded=r?.ok===true&&validView(r.view)&&(offer?r.view.kind===kind:r.view.offer===cmd.offer);
  latest=loaded?r.view:null;
  hint=loaded?'':explain(r?.code==='write-outcome-unconfirmed'||r?.ok===true?'write-outcome-unconfirmed':r?.code);
  // No auto-retry on a late receipt. An explicit read is the only way back.
  render();
 }
 render();
 return Object.freeze({refresh,contextChanged:render,destroy(){closed=true;reset(null);root.replaceChildren()}});
}
