import {combine} from './city2d-build-draft.js';
import {catalog,rect} from './city2d-build-model.js';


// Start warming these bytes with the map shell, but don't block the map.
// Load the stylesheet into the CSSOM before exposing an editor dialog.
let stylePending=null;
export function prepareHomeEditorStyle(timeout=1800){
 let css=document.getElementById('world63HomeBuildStyle');
 if(css?.sheet)return Promise.resolve(true);
 if(stylePending)return stylePending;
 const fresh=!css;
 if(fresh){
  css=document.createElement('link');css.id='world63HomeBuildStyle';
  css.rel='stylesheet';css.href=new URL('./city2d-build.css',import.meta.url);
 }
 stylePending=new Promise(resolve=>{
  const finish=ok=>{
   clearTimeout(timer);css.removeEventListener('load',loaded);css.removeEventListener('error',failed);
   if(!ok)css.remove();
   resolve(ok)
  };
  const loaded=()=>finish(true),failed=()=>finish(false);
  const timer=setTimeout(failed,timeout);
  css.addEventListener('load',loaded,{once:true});css.addEventListener('error',failed,{once:true});
  if(fresh)document.head.append(css);
 }).finally(()=>{stylePending=null});
 return stylePending
}
const copy=structuredClone;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const box=rect;
const finishes={
 floor:['蜜橡木','胡桃木','奶油砖','青瓷砖'],
 paper:['杏黄','薄荷','桃粉','雾蓝'],
 ceiling:['栗木','象牙','松绿','黛蓝']
};
// The isolated BUILD pointer editor, deliberately restricted to an existing
// formally leased apartment's inventory and free surfaces.
export function editHome(snapshot,onSave,{validate,paint,endpoint,title,draftPrefix,headers,canUse,readReply,checkScope,purgeDrafts}){
 if(!canUse()||document.getElementById('atelier'))return false;
 const {revision,layoutScope,plan:base}=snapshot;
 const d=document.createElement('dialog');
 d.id='atelier';d.setAttribute('aria-label','住宅装修');
 d.innerHTML=`<div class="row"><strong></strong><span class="cost">调整现有家具和饰面 · 不扣费</span></div>
 <div class="stage"><canvas id="buildCanvas" width="840" height="560" aria-label="拖动现有家具"></canvas></div>
 <aside></aside><div class="row foot"><output aria-live="polite"></output></div>`;
 d.querySelector('strong').textContent=title;
 (document.fullscreenElement||document.body).append(d);
 const canvas=d.querySelector('canvas'),ctx=canvas.getContext('2d'),rail=d.querySelector('aside');
 const top=d.querySelector('.row'),foot=d.querySelector('.foot'),msg=d.querySelector('output');
 const undo=[],redo=[],modes=new Map();
 let plan=copy(base),selected='',tool='移动',drag,busy=false,step=6,pending,slot='甲';
 let zoom=1,offsetX=0,offsetY=0,blocked=false,revoked=false;
 const objects=()=>plan.items.slice();
 const chosen=()=>objects().find(o=>o.id===selected);
 const note=(text,error=false)=>{msg.textContent=text;msg.classList.toggle('error',error)};
 function btn(parent,label,action){
  const b=document.createElement('button');b.type='button';b.textContent=label;
  b.onclick=()=>{if(!busy&&!drag){if(label==='退出')return action();if(revoked||!canUse())return;return action()}};parent.append(b);return b
 }
 function section(name){
  const h=document.createElement('h3'),s=document.createElement('div');
  h.textContent=name;s.className='shelf';rail.append(h,s);return s
 }
 function mode(name,hint){
  tool=name;
  for(const [key,b] of modes)b.setAttribute('aria-pressed',String(key===name));
  note(hint||'点选或拖动现有家具')
 }
 function draw(){
  ctx.save();ctx.setTransform(zoom,0,0,zoom,offsetX,offsetY);
  paint(ctx,plan);
  const o=chosen();
  if(o&&!o.stored){
   const [x,y,w,h]=box(o);
   ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.strokeRect(x-4,y-4,w+8,h+8);
   ctx.strokeStyle='#146756';ctx.lineWidth=3;ctx.setLineDash([6,3]);ctx.strokeRect(x-4,y-4,w+8,h+8);ctx.restore()
  }
  ctx.restore()
 }
 const key=()=>draftPrefix+revision+'.'+slot;
 function save(auto=false){
  try{localStorage.setItem(key()+(auto?'.auto':''),JSON.stringify(plan));if(!auto)note('已存本机草稿 · '+slot)}
  catch{note('本机存储不可用，请在退出前确认装修',true)}
 }
 function load(auto){
  try{
   const draft=JSON.parse(localStorage.getItem(key()+(auto?'.auto':'')));
   if(!draft)return note('当前版本暂无此草稿');
   const error=validate(draft);if(error)return note(error,true);
   change(()=>{plan=draft},'已恢复本机草稿')
  }catch{note('草稿损坏，已保留当前设计',true)}
 }
 function update(){
  draw();back.disabled=!undo.length;forward.disabled=!redo.length;
  for(const [kind,b] of materials)b.lastChild.textContent=finishes[kind][plan[kind]];
  stock.replaceChildren();
  for(const i of plan.items.filter(i=>i.stored)){
   btn(stock,'放回'+catalog[i.kind].name,()=>{selected=i.id;mode('放回','点地面放回原件')});
  }
  if(!stock.childElementCount)stock.textContent='暂无收纳';
 }
 function commit(previous,message){
  const error=validate(plan);
  if(error){plan=previous;draw();return note(error,true)}
  if(JSON.stringify(plan)!==JSON.stringify(previous)){
   undo.push(previous);if(undo.length>80)undo.shift();redo.length=0;pending=null;
   update();note(message);save(true)
  }else draw()
 }
 function change(fn,message){const previous=copy(plan);fn();commit(previous,message)}
 function history(from,to){
  if(!from.length)return;
  to.push(plan);plan=from.pop();pending=null;mode('移动');update();save(true)
 }
 const back=btn(top,'撤销',()=>history(undo,redo)),forward=btn(top,'重做',()=>history(redo,undo));
 btn(top,'退出',()=>d.close());
 const tools=section('布局');
 modes.set('移动',btn(tools,'移动',()=>mode('移动','拖动现有家具')));
 btn(tools,'旋转',()=>{
  const o=chosen();if(!o||o.stored)return note('请先选中家具');
  change(()=>{o.r=(o.r+1)%4},'已旋转 90°')
 });
 btn(tools,'收纳',()=>{
  const o=chosen();if(!o)return note('请选中家具');
  change(()=>{o.stored=true},'已收纳原件')
 });
 btn(tools,'缩放 1×',()=>{}).onclick=e=>{
  if(busy||drag||revoked||!canUse())return;
  zoom=zoom===1?1.5:zoom===1.5?2:1;
  const o=chosen(),[x,y,w,h]=o&&!o.stored?box(o):[420,280,0,0];
  offsetX=clamp(420-(x+w/2)*zoom,840*(1-zoom),0);
  offsetY=clamp(280-(y+h/2)*zoom,560*(1-zoom),0);
  e.currentTarget.textContent='缩放 '+zoom+'×';draw();
  mode('移动',zoom>1?'拖动空白处平移视图':'已恢复全景')
 };
 const grid=document.createElement('select');grid.setAttribute('aria-label','吸附精度');
 for(const [label,n] of [['自由',1],['0.1 m',2.4],['0.25 m',6],['0.5 m',12],['1 m',24]])grid.add(new Option(label,n));
 grid.value=step;grid.onchange=()=>{step=Number(grid.value)};tools.append(grid);
 const decor=section('免费饰面'),materials=new Map();
 for(const [kind,label] of [['floor','地板'],['paper','墙纸'],['ceiling','天花板']]){
  const b=btn(decor,label,()=>change(()=>{plan[kind]=(plan[kind]+1)%4},'已更新'+label));
  b.append(document.createElement('small'));b.setAttribute('aria-label',label);materials.set(kind,b)
 }
 const stock=section('收纳间'),drafts=section('本机草稿');
 const picker=document.createElement('select');picker.setAttribute('aria-label','草稿槽位');
 for(const s of '甲乙丙')picker.add(new Option(s,s));
 picker.onchange=()=>{slot=picker.value};drafts.append(picker);
 btn(drafts,'存草稿',()=>save());btn(drafts,'读草稿',()=>load(false));btn(drafts,'恢复自动保存',()=>load(true));
 const conflictKey=draftPrefix+'conflict';
 btn(drafts,'合并冲突草稿',()=>{
  try{
   const saved=JSON.parse(localStorage.getItem(conflictKey));
   if(!saved)return note('没有待合并的冲突草稿');
   const merged=combine(saved.base,saved.plan,plan,validate);
   change(()=>{plan=merged},'已合并，请核对布局再确认')
  }catch(e){note(e.message,true)}
 });
 function revoke(message){revoked=blocked=true;purgeDrafts();note(message,true)}
 // Leaving the view is not proof of revocation. A late response can confirm
 // the server write without updating this screen or deleting another tab's draft.
 function outside(){blocked=true;if(d.open)d.close()}
 const submit=btn(foot,'确认装修',async()=>{
  if(blocked)return;
  const error=validate(plan);if(error)return note(error,true);
  busy=true;rail.inert=canvas.inert=top.inert=submit.disabled=true;
  pending??=crypto.randomUUID();note('正在核对租约和室内布局…');
  try{
   const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{...headers,'Content-Type':'application/json'},
    body:JSON.stringify({revision,eventId:pending,plan,layoutScope}),signal:AbortSignal.timeout(12000)});
   const result=await response.json();
   if(!response.ok){
    pending=null;
    if([401,403].includes(response.status))return revoke('租约或登录已失效，已清除旧草稿。');
    if(response.status===409){
     blocked=true;
     if(result.code==='layout-scope')return revoke('租约已变更，已清除旧草稿。');
     if(!canUse())return outside();
     let same;
     try{same=await checkScope()}catch(e){
      if(e.status===401||e.status===403||e.status===404)return revoke('租约已失效，已清除旧草稿。')
      if(!canUse())return outside();
      return note('当前租约暂无法核验，请重新进屋查看。未重发本次提交。',true)
     }
     if(!same)return revoke('租约已变更，已清除旧草稿。');
     if(!canUse())return outside();
     try{
      localStorage.setItem(conflictKey,JSON.stringify({base,plan}));
      note('同一租约的版本有冲突 · 退出同步后可合并草稿',true)
     }catch{note('版本冲突 · 本机存储失败，请先核对改动',true)}
    }else note(result.error||'保存失败',true);
    return
   }
   if(typeof result.layoutScope==='string'&&result.layoutScope!==layoutScope)return revoke('租约已变更，已清除旧草稿。');
   if(!canUse())return outside();
   const saved=readReply(result);
   if(!saved){blocked=true;return note('无法核对保存回执 · 退出后请重新读取装修。',true)}
   try{
    localStorage.removeItem(conflictKey);
    localStorage.removeItem(key()+'.auto')
   }catch{}
   d.close();onSave(saved)
  }catch{note('保存回执中断，可重试同一笔或重新进屋核对',true)}
  finally{busy=false;rail.inert=canvas.inert=revoked;top.inert=false;submit.disabled=blocked}
 });
 submit.className='primary';
 d.oncancel=e=>{if(busy)e.preventDefault()};
 d.onclose=()=>d.remove();
 d.onkeydown=e=>{
  e.stopPropagation();
  if(!busy&&!drag&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?forward:back).click()}
 };
 const snap=n=>Math.round(Math.round(n/step)*step);
 function pixel(e){
  const b=canvas.getBoundingClientRect();
  return [Math.round((e.clientX-b.left)*840/b.width),Math.round((e.clientY-b.top)*560/b.height)]
 }
 function point(e){
  const [x,y]=pixel(e);
  return [Math.round((x-offsetX)/zoom),Math.round((y-offsetY)/zoom)]
 }
 canvas.onpointerdown=e=>{
  if(busy||drag||revoked||e.button!==0||!canUse())return;
  const [x,y]=point(e);
  const hit=objects().reverse().find(o=>{
   if(o.stored)return false;
   const [a,b,w,h]=box(o);return x>=a-7&&x<=a+w+7&&y>=b-7&&y<=b+h+7
  });
  if(tool==='放回'){
   const o=chosen();mode('移动');
   if(!o?.stored)return;
   return change(()=>{
    o.stored=false;selected=o.id;
    const [,,w,h]=rect(o);o.x=snap(x-w/2);o.y=snap(y-h/2)
   },'已放回'+catalog[o.kind].name)
  }
  const previous=copy(plan);
  if(!hit&&zoom>1){
   canvas.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,pan:pixel(e),offsetX,offsetY,previous};return
  }
  selected=hit?.id;draw();if(!hit)return;
  note(catalog[hit.kind].name+' · '+hit.r*90+'°');
  canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x,y,previous,original:copy(chosen())}
 };
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(drag.pan){
   const [x,y]=pixel(e);
   offsetX=clamp(drag.offsetX+x-drag.pan[0],840*(1-zoom),0);
   offsetY=clamp(drag.offsetY+y-drag.pan[1],560*(1-zoom),0);
   draw();return
  }
  const [x,y]=point(e),o=chosen(),dx=x-drag.x,dy=y-drag.y;
  if(Math.abs(dx)+Math.abs(dy)>2){
   o.x=snap(drag.original.x+dx);o.y=snap(drag.original.y+dy)
  }
  draw()
 };
 canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {previous,pan}=drag;drag=null;if(pan)return;
  commit(previous,'已更新布局')
 };
 canvas.onlostpointercapture=()=>{if(drag){plan=drag.previous;drag=null;draw()}};
 mode('移动');update();d.showModal();return true
}
