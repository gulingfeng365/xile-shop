import {metre} from './city2d-grid.js';
import {combine,designOf,fitDesign} from './city2d-build-draft.js';
import {catalog,rect} from './city2d-build-model.js';


const css=document.createElement('link');
css.rel='stylesheet';css.href=new URL('./city2d-build.css',import.meta.url);
document.head.append(css);
const copy=structuredClone;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const box=o=>o.kind?rect(o):[o.x,o.y,o.vertical?8:o.length,o.vertical?o.length:8];
const finishes={
 floor:['蜜橡木','胡桃木','奶油砖','青瓷砖'],
 paper:['杏黄','薄荷','桃粉','雾蓝'],
 ceiling:['栗木','象牙','松绿','黛蓝']
};
function cost(base,plan){
 const ids=new Set(base.items.map(o=>o.id)), next=new Set(plan.items.map(o=>o.id));
 return plan.items.reduce((sum,o)=>sum+(ids.has(o.id)?0:catalog[o.kind].price),0)-
  base.items.reduce((sum,o)=>sum+(next.has(o.id)?0:Math.floor(catalog[o.kind].price/2)),0);
}

export function editHome(snapshot,onSave,{validate,rooms,paint,endpoint,title,edgeSnap,unitScale=[1/metre,1/metre]}){
 const {unit,revision,plan:base,owned=[]}=snapshot;
 const wallMetres=o=>o.length*unitScale[Number(o.vertical)];
 const d=document.createElement('dialog');
 d.id='atelier';d.setAttribute('aria-label','住宅装修');
 d.innerHTML=`<div class="row"><strong>${title}</strong><span class="cost"></span></div>
 <div class="stage"><canvas id="buildCanvas" width="840" height="560" aria-label="拖动家具或画隔墙"></canvas></div>
 <aside></aside><div class="row foot"><output aria-live="polite"></output></div>`;
 document.body.append(d);
 const canvas=d.querySelector('canvas'),ctx=canvas.getContext('2d'),rail=d.querySelector('aside');
 const top=d.querySelector('.row'),foot=d.querySelector('.foot'),msg=d.querySelector('output');
 const undo=[],redo=[],modes=new Map();
 let plan=copy(base),selected='',tool='移动',drag,busy=false,step=6,pending,slot='甲';
 let zoom=1,offsetX=0,offsetY=0;
 const objects=()=>[...plan.items,...plan.walls];
 const chosen=()=>objects().find(o=>o.id===selected);
 const note=(text,error=false)=>{msg.textContent=text;msg.classList.toggle('error',error)};
 function btn(parent,label,action){
  const b=document.createElement('button');b.type='button';b.textContent=label;
  b.onclick=()=>{if(!busy&&!drag)action()};parent.append(b);return b
 }
 function section(name){
  const h=document.createElement('h3'),s=document.createElement('div');
  h.textContent=name;s.className='shelf';rail.append(h,s);return s
 }
 function mode(name,hint){
  tool=name;
  for(const [key,b] of modes)b.setAttribute('aria-pressed',String(key===name));
  note(hint||'点选或拖动家具和隔墙')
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
 const key=()=>['xile.build',unit,revision,slot].join('.');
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
  const sum=cost(base,plan);
  d.querySelector('.cost').textContent='隔离账户 ¥'+snapshot.balance+' · '+(sum<0?'回收':'支出')+' ¥'+Math.abs(sum);
  for(const [kind,b] of materials)b.lastChild.textContent=finishes[kind][plan[kind]];
  stock.replaceChildren();
  for(const i of plan.items.filter(i=>i.stored)){
   btn(stock,'放回'+catalog[i.kind].name,()=>{selected=i.id;mode('放回','点地面放回原件')});
   if(owned.includes(i.id)&&base.items.find(o=>o.id===i.id)?.stored)
    btn(stock,'出售 ¥'+Math.floor(catalog[i.kind].price/2),()=>change(()=>plan.items.splice(plan.items.indexOf(i),1),'确认时结算出售'))
  }
  if(!stock.childElementCount)stock.textContent='暂无收纳';
  zones.replaceChildren();
  for(const zone of rooms(plan)){
   const select=document.createElement('select');select.setAttribute('aria-label','房间用途 '+zone.id);
   for(const label of ['','客厅','卧室','书房','儿童房','厨房','餐厅','浴室','储藏室']){
    select.add(new Option((label||'未命名')+' · '+zone.area+'㎡',label))
   }
   select.value=plan.labels[zone.id]||'';
   select.onchange=()=>change(()=>{if(select.value)plan.labels[zone.id]=select.value;else delete plan.labels[zone.id]},'用途已更新');
   zones.append(select)
  }
 }
 function commit(previous,message){
  if(Object.keys(plan.labels).length){
   const live=new Set(rooms(plan).map(r=>r.id));
   for(const id of Object.keys(plan.labels))if(!live.has(id))delete plan.labels[id]
  }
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
 for(const [name,hint] of [['移动','拖动家具或墙体'],['隔墙','沿横向或纵向拖出隔墙，长墙自动留门'],['开门','点墙面设置或移动门洞']]){
  modes.set(name,btn(tools,name,()=>mode(name,hint)))
 }
 btn(tools,'旋转',()=>{
  const o=chosen();if(!o||o.stored)return note('请先选中家具或隔墙');
  change(()=>{if(o.kind)o.r=(o.r+1)%4;else o.vertical=!o.vertical},'已旋转 90°')
 });
 btn(tools,'收纳',()=>{
  const o=chosen();if(!o?.kind)return note('请选中家具');
  change(()=>{if(base.items.some(i=>i.id===o.id))o.stored=true;else plan.items.splice(plan.items.indexOf(o),1)},'已收纳原件或取消新购')
 });
 btn(tools,'拆墙',()=>{
  const o=chosen();if(!o||o.kind)return note('请选中隔墙');
  change(()=>plan.walls.splice(plan.walls.indexOf(o),1),'已拆除隔墙')
 });
 btn(tools,'封门',()=>{
  const o=chosen();if(!o||o.kind)return note('请选中带门的隔墙');
  change(()=>{o.door=null},'已封门')
 });
 btn(tools,'复制',()=>{
  const o=chosen();
  if(!o?.kind||o.stored)return note('选中一件家具后点复制');
  mode('复制','点地面放置同款 · 新购 ¥'+catalog[o.kind].price)
 });
 btn(tools,'缩放 1×',()=>{}).onclick=e=>{
  if(busy||drag)return;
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
 const shop=section('添置 · 确认后扣款');
 for(const [kind,item] of Object.entries(catalog)){
  const b=btn(shop,item.name,()=>mode(kind,'点地面放置'+item.name+' · ¥'+item.price));
  const price=document.createElement('small');price.textContent='¥'+item.price;b.append(price);
  b.setAttribute('aria-label',item.name);modes.set(kind,b)
 }
 const decor=section('饰面 · 隔离试色'),materials=new Map();
 for(const [kind,label] of [['floor','地板'],['paper','墙纸'],['ceiling','天花板']]){
  const b=btn(decor,label,()=>change(()=>{plan[kind]=(plan[kind]+1)%4},'已更新'+label));
  b.append(document.createElement('small'));b.setAttribute('aria-label',label);materials.set(kind,b)
 }
 const zones=section('房间用途'),stock=section('收纳间'),drafts=section('本机草稿');
 const picker=document.createElement('select');picker.setAttribute('aria-label','草稿槽位');
 for(const s of '甲乙丙')picker.add(new Option(s,s));
 picker.onchange=()=>{slot=picker.value};drafts.append(picker);
 btn(drafts,'存草稿',()=>save());btn(drafts,'读草稿',()=>load(false));btn(drafts,'恢复自动保存',()=>load(true));
 const conflictKey='xile.build.conflict.'+unit;
 const designKey=()=>'xile.build.design.'+slot;
 btn(drafts,'合并冲突草稿',()=>{
  try{
   const saved=JSON.parse(localStorage.getItem(conflictKey));
   if(!saved)return note('没有待合并的冲突草稿');
   const merged=combine(saved.base,saved.plan,plan,validate);
   change(()=>{plan=merged},'已合并，请核对布局和金额再确认')
  }catch(e){note(e.message,true)}
 });
 btn(drafts,'存为图纸',()=>{
  try{
   localStorage.setItem(designKey(),JSON.stringify(designOf(plan)));
   note('已存图纸 · '+slot+'，不含家具资产')
  }catch{note('无法写入本机图纸',true)}
 });
 btn(drafts,'套用图纸',()=>{
  try{
   const design=JSON.parse(localStorage.getItem(designKey()));
   if(!design)return note('此槽位没有图纸');
   const next=fitDesign(base,design);
   const error=validate(next);if(error)return note(error,true);
   change(()=>{plan=next},'已匹配原件，多余收纳，请核对待购金额')
  }catch{note('无法套用图纸，已保留当前方案',true)}
 });
 const submit=btn(foot,'确认装修',async()=>{
  const error=validate(plan);if(error)return note(error,true);
  busy=true;rail.inert=canvas.inert=top.inert=submit.disabled=true;
  pending??=crypto.randomUUID();note('正在核对设计和库存…');
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({revision,eventId:pending,plan}),signal:AbortSignal.timeout(12000)});
   const result=await response.json();
   if(!response.ok){
    if(response.status<500&&![408,429].includes(response.status))pending=null;
    if(response.status===409){
     try{
      localStorage.setItem(conflictKey,JSON.stringify({base,plan}));
      note('版本冲突 · 退出同步后可合并冲突草稿',true)
     }catch{note('版本冲突 · 本机存储失败，请先核对改动',true)}
    }else note(result.error||'保存失败',true);
    return
   }
   if(result.unit!==unit||result.shellRevision!==snapshot.shellRevision||!Number.isSafeInteger(result.revision)||result.revision<=revision||validate(result.plan))
    return note('未收到本户有效回执，已保留草稿',true);
   try{
    localStorage.removeItem(conflictKey);
    localStorage.removeItem(key()+'.auto')
   }catch{}
   d.close();onSave(result)
  }catch{note('保存回执中断，可重试同一笔或重新进屋核对',true)}
  finally{busy=false;rail.inert=canvas.inert=top.inert=submit.disabled=false}
 });
 submit.className='primary';
 d.oncancel=e=>{if(busy)e.preventDefault()};
 d.onclose=()=>d.remove();
 d.onkeydown=e=>{
  e.stopPropagation();
  if(!busy&&!drag&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?forward:back).click()}
 };
 const snap=(n,axis=0)=>{
  if(step===1)return Math.round(n);
  const interval=(step/metre)/unitScale[axis];
  return Math.round(Math.round(n/interval)*interval)
 };
 function pixel(e){
  const b=canvas.getBoundingClientRect();
  return [Math.round((e.clientX-b.left)*840/b.width),Math.round((e.clientY-b.top)*560/b.height)]
 }
 function point(e){
  const [x,y]=pixel(e);
  return [Math.round((x-offsetX)/zoom),Math.round((y-offsetY)/zoom)]
 }
 function capture(e){
  try{canvas.setPointerCapture(e.pointerId);return true}
  catch{note('触控已中断，请重新拖动',true);return false}
 }
 canvas.onpointerdown=e=>{
  if(busy||drag||e.button!==0)return;
  const [x,y]=point(e);
  const hit=objects().reverse().find(o=>{
   if(o.stored)return false;
   const [a,b,w,h]=box(o);return x>=a-7&&x<=a+w+7&&y>=b-7&&y<=b+h+7
  });
  if(tool==='开门'){
   if(!hit||hit.kind||hit.length<76)return note('请选择足够长的隔墙');
   selected=hit.id;mode('移动');
   return change(()=>{hit.door=clamp(hit.vertical?y-hit.y:x-hit.x,38,hit.length-38)},'门洞已更新')
  }
  if(tool==='复制'){
   const o=copy(chosen());mode('移动');
   if(!o?.kind)return;
   return change(()=>{
    const [,,w,h]=rect(o);
    o.id=crypto.randomUUID();o.x=snap(x-w/2);o.y=snap(y-h/2,1);
    plan.items.push(o);selected=o.id
   },'已添加同款，确认后扣款')
  }
  if(tool==='放回'||Object.hasOwn(catalog,tool)){
   const o=tool==='放回'?chosen():{kind:tool,id:crypto.randomUUID(),r:0};
   mode('移动');if(!o?.kind)return;
   return change(()=>{
    if(!o.stored)plan.items.push(o);
    o.stored=false;selected=o.id;
    const [,,w,h]=rect(o);o.x=snap(x-w/2);o.y=snap(y-h/2,1)
   },'已放置'+catalog[o.kind].name)
  }
  const previous=copy(plan);
  if(tool==='隔墙'){
   selected=crypto.randomUUID();plan.walls.push({id:selected,x,y,length:8,door:null,vertical:true})
  }else{
   if(!hit&&zoom>1){
    if(!capture(e))return;
    drag={id:e.pointerId,pan:pixel(e),offsetX,offsetY,previous};return
   }
   selected=hit?.id;draw();if(!hit)return;
   note(hit.kind?catalog[hit.kind].name+' · '+hit.r*90+'°':'隔墙 · '+wallMetres(hit).toFixed(2)+' m')
  }
  if(!capture(e)){plan=previous;selected='';draw();return}
  drag={id:e.pointerId,x,y,previous,original:copy(chosen())}
 };
 function move(e){
  if(!drag||drag.id!==e.pointerId)return;
  if(drag.pan){
   const [x,y]=pixel(e);
   offsetX=clamp(drag.offsetX+x-drag.pan[0],840*(1-zoom),0);
   offsetY=clamp(drag.offsetY+y-drag.pan[1],560*(1-zoom),0);
   draw();return
  }
  const [x,y]=point(e),o=chosen(),dx=x-drag.x,dy=y-drag.y;
  if(tool==='隔墙'){
   o.vertical=Math.abs(dy)>Math.abs(dx);
   const edge=(n,min,max)=>edgeSnap?edgeSnap(n,min===30,value=>snap(value,Number(min!==30))):n<=min+8?min:n>=max-8?max:snap(n);
   const a=edge(drag.x,30,810),b=edge(drag.y,90,525),c=edge(x,30,810),f=edge(y,90,525);
   o.x=o.vertical?a:Math.min(a,c);o.y=o.vertical?Math.min(b,f):b;
   o.length=Math.max(8,Math.abs(o.vertical?f-b:c-a));o.door=o.length>=76?Math.floor(o.length/2):null
  }else if(Math.abs(dx)+Math.abs(dy)>2){
   o.x=snap(drag.original.x+dx);o.y=snap(drag.original.y+dy,1)
  }else{o.x=drag.original.x;o.y=drag.original.y}
  draw()
 };
 canvas.onpointermove=move;
 canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  move(e);
  const {previous,pan}=drag;drag=null;if(pan)return;
  if(tool==='隔墙'){
   mode('移动');if(wallMetres(chosen())<1){plan=previous;draw();return note('请拖出至少 1 米的隔墙')}
  }
  commit(previous,'已更新布局')
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return;
  if(drag.pan){offsetX=drag.offsetX;offsetY=drag.offsetY}
  plan=drag.previous;drag=null;selected='';draw()
 };
 mode('移动');update();d.showModal()
}
