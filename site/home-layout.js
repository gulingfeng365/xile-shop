// BEGIN ROOM RULES
const W=8,H=7;
const tiles={oak:'浅橡木',jade:'青瓷砖',terra:'陶土砖',walnut:'胡桃木'};
const stock={
  sofa:['双人沙发',3,1,2],plant:['龟背竹',1,1,4],desk:['写字台',2,1,2],bed:['双人床',2,3,1],
  shelf:['书架',2,1,2],lamp:['落地灯',1,1,3],piano:['钢琴',2,1,1],table:['圆餐桌',2,2,1],
  chair:['木椅',1,1,4],chest:['斗柜',2,1,2]
};
const initial={floor:'oak',items:[['bed',0,0,0],['desk',5,0,0],['plant',7,0,2],['sofa',4,4,2],['shelf',0,6,2],['chair',5,1,2],['lamp',7,4,0],['table',1,4,1],['chair',4,1,1],['plant',7,6,1]]};
const shape=([kind,,,r])=>r%2?[stock[kind][2],stock[kind][1]]:[stock[kind][1],stock[kind][2]];
const isObject=v=>v&&typeof v==='object'&&!Array.isArray(v);
function checkRoom(room){
  if(!isObject(room)||Object.keys(room).length!==2||typeof room.floor!=='string'||!Object.hasOwn(tiles,room.floor)||!Array.isArray(room.items))return '请检查地板和家具。';
  if(room.items.length>16)return '最多可放 16 件家具。';
  const count=new Map(),occupied=new Set();
  for(const item of room.items){
    if(!Array.isArray(item)||item.length!==4)return '家具格式有误。';
    const [k,x,y,r]=item;
    if(typeof k!=='string'||!Object.hasOwn(stock,k)||![x,y,r].every(Number.isSafeInteger)||r<0||r>3)return '请检查家具和朝向。';
    const [w,h]=shape(item);
    count.set(k,1+(count.get(k)||0));
    if(count.get(k)>stock[k][3])return stock[k][0]+'已经放满了。';
    if(x<0||y<0||x+w>W||y+h>H)return '家具超出房间边界。';
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
      if(i===3&&(j===0||j>=5))return '门口和窗前要留空。';
      const id=j*W+i;
      if(occupied.has(id))return '家具重叠了，换个空位吧。';
      occupied.add(id);
    }
  }
  if(occupied.size>30)return '家具最多占 30 格。';
  const reach=new Set([3+W*(H-1)]);
  for(const id of reach){
    for(const k of [id-W,id+W,id-1,id+1]){
      if(k>=0&&k<W*H&&Math.abs(k%W-id%W)<=1&&!occupied.has(k))reach.add(k);
    }
  }
  return reach.size+occupied.size===W*H?'':'请留出通向窗边和所有空格的路。';
}
// END ROOM RULES

const $=id=>document.getElementById(id);
const endpoint='/api/world/home-layout';
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const uid=()=>crypto.randomUUID();
const ns='http://www.w3.org/2000/svg';
function art(k){
 const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 svg.setAttribute('aria-hidden','true');use.setAttribute('href','#art-'+k);svg.append(use);return svg;
}
let data=null,room,visitor=null,busy=false,conflict=false,pending,attempt=0,controller;
let undo=[],redo=[],chosen=-1,pick=null,turn=0,focus=0;
const dirty=()=>data&&!same(data.layout,room);
const resetPick=()=>{chosen=-1;pick=null;turn=0};
const status=(text,bad=false)=>{
 $('message').textContent=text;$('message').dataset.bad=String(bad);
};
const time=t=>new Date(t+28800000).toISOString().slice(0,16).replace('T',' ');
function bar(){
 const own=data?.authenticated&&!visitor;
 $('studio').inert=busy||!data;$('studio').setAttribute('aria-busy',String(busy));
 $('sharing').inert=busy;$('sharing').hidden=!own;
 $('save').hidden=!own;$('login').hidden=!data||data.authenticated;
 $('save').disabled=!own||busy||conflict||(!dirty()&&!!data.revision);
 $('reload').disabled=busy;$('reload').textContent=visitor?'回自己房间':conflict?'读取最新版本':'重新读取';
 $('invite').disabled=busy||conflict||!data?.revision||dirty();
 $('visit').disabled=busy||conflict||dirty();
 $('revoke').disabled=busy||conflict||!data?.visitSeconds||dirty();
 $('privacy').textContent=data?.visitSeconds?'持码可参观 · 最长 15 分钟':'仅自己可见';
 $('time').textContent=!data||visitor?'':conflict?'有新版本，暂未覆盖':dirty()?'改动未保存':data.updatedAt?'世界时间 '+time(data.updatedAt)+' 更新':'初始布置';
}
function change(next,notice,selected=-1){
 const issue=checkRoom(next);
 if(issue){status(issue,true);return}
 if(same(next,room))return;
 undo.push(room);if(undo.length>36)undo.shift();redo=[];room=next;
 resetPick();chosen=selected;
 render();status(notice);
}
function place(id){
 if(visitor||busy)return;
 const x=id%W,y=Math.floor(id/W);
 const at=room.items.findIndex(item=>{
   const [w,h]=shape(item);return x>=item[1]&&x<item[1]+w&&y>=item[2]&&y<item[2]+h;
 });
 if(at>=0&&!pick){
   resetPick();chosen=at;render();status('点一个空位移动，或旋转、收起。');return;
 }
 if(chosen<0&&!pick){status('先点房里的家具，或从家具栏选一件。');return}
 const items=room.items.slice(),k=pick||items[chosen][0];
 if(pick)items.push([pick,x,y,turn]);else items[chosen]=[k,x,y,items[chosen][3]];
 change({...room,items},stock[k][0]+'已放好。');
}
function grid(shown){
 const cells=[],board=$('board');
 for(let i=0;i<W*H;i++){
   const x=i%W,y=Math.floor(i/W),reserved=x===3&&(y===0||y>=5);
   const n=el('button',reserved?(y===0?'☀':'↑'):'');
   n.id='cell-'+i;n.classList.toggle('mark',reserved);
   n.dataset.label='第 '+(y+1)+' 行，第 '+(x+1)+' 列';
   n.setAttribute('aria-label',n.dataset.label+(reserved?'，留空':'，空位'));
   n.tabIndex=i===focus?0:-1;n.disabled=!!visitor;
   n.onclick=()=>place(i);
   n.onfocus=()=>{cells[focus].tabIndex=-1;focus=i;n.tabIndex=0};
   n.onkeydown=e=>{
     const next={ArrowRight:x<W-1?i+1:i,ArrowLeft:x?i-1:i,ArrowDown:y<H-1?i+W:i,ArrowUp:y?i-W:i};
     if(Object.hasOwn(next,e.key)){e.preventDefault();cells[next[e.key]].focus()}
     if(e.key==='Escape'){e.preventDefault();$('cancel').click()}
   };
   cells.push(n);
 }
 const keep=board.contains(document.activeElement);
 board.replaceChildren(...cells);board.dataset.floor=shown.floor;
 let area=0;
 for(const [index,item] of shown.items.entries()){
   const [k,x,y,r]=item,[w,h]=shape(item),block=el('div'),svg=art(k);area+=w*h;
   block.className='figure'+(index===chosen&&!visitor?' active':'');
   block.dataset.kind=k;block.dataset.turn=r;
   Object.assign(block.style,{left:(100*x/W)+'%',top:(100*y/H)+'%',width:(100*w/W)+'%',height:(100*h/H)+'%'});
   Object.assign(svg.style,{width:(100*stock[k][1]/w)+'%',height:(100*stock[k][2]/h)+'%',transform:'rotate('+(90*r)+'deg)'});
   block.append(svg);board.append(block);
   for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){
     const n=cells[v*W+u];n.classList.toggle('chosen',index===chosen);
     n.setAttribute('aria-label',n.dataset.label+'，'+stock[k][0]+'，旋转 '+90*r+' 度');
   }
 }
 $('meter').textContent=shown.items.length+'/16 件 · '+area+'/30 格';
 if(keep)cells[focus].focus({preventScroll:true});
}
function render(){
 $('identity').textContent=visitor?'只读参观':!data.authenticated?'访客 · 预览':data.revision?'我的房间 · 第 '+data.revision+' 版':'我的房间';
 $('studio').classList.toggle('visiting',!!visitor);
 $('tools').hidden=$('edit').hidden=!!visitor;grid(visitor||room);
 $('target').textContent=pick?stock[pick][0]+' '+90*turn+'°':chosen>=0?stock[room.items[chosen][0]][0]:'选家具';
 $('remove').disabled=chosen<0;$('cancel').disabled=$('rotate').disabled=!pick&&chosen<0;
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 for(const [k,[name,w,h,max]] of Object.entries(stock)){
   const b=$('add-'+k),left=max-room.items.filter(i=>i[0]===k).length;
   b.disabled=!left;b.setAttribute('aria-pressed',String(pick===k));
   b.setAttribute('aria-label',name+' '+w+'×'+h+' 格，剩余 '+left+' 件');
 }
 for(const k of Object.keys(tiles))$('floor-'+k).setAttribute('aria-pressed',String(room.floor===k));
 bar();
}
for(const [k,[name]] of Object.entries(stock)){
 const b=el('button');b.id='add-'+k;b.append(art(k),el('span',name));
 b.onclick=()=>{resetPick();pick=k;render();status('在房间点选'+name+'的左上角。')};
 $('palette').append(b);
}
for(const [k,name] of Object.entries(tiles)){
 const b=el('button'),swatch=el('i');b.id='floor-'+k;swatch.dataset.floor=k;b.append(swatch,el('span',name));
 b.onclick=()=>change({...room,floor:k},'地面已换成'+name+'。');
 $('floors').append(b);
}
$('rotate').onclick=()=>{
 if(pick){turn=(turn+1)%4;render();return}
 const items=room.items.slice();items[chosen]=items[chosen].slice();items[chosen][3]=(items[chosen][3]+1)%4;
 change({...room,items},'已旋转 90°。',chosen);
};
$('remove').onclick=()=>change({...room,items:room.items.filter((i,j)=>j!==chosen)},'已收起，随时可以放回。');
$('cancel').onclick=()=>{resetPick();render();status('已取消选择。')};
for(const step of ['undo','redo'])$(step).onclick=()=>{
 const [from,to]=step==='undo'?[undo,redo]:[redo,undo];if(!from.length)return;
 to.push(room);room=from.pop();resetPick();render();status(step==='undo'?'已撤销。':'已重做。');
};
function clear(){
 data=room=visitor=pending=null;undo=[];redo=[];conflict=false;resetPick();
 $('issued').hidden=true;$('code').value=$('ticket').value='';$('sharing').open=false;
 $('board').replaceChildren();$('identity').textContent='读取中…';$('target').textContent=$('meter').textContent='';
 bar();
}
async function request(body){
 const ctrl=new AbortController();controller=ctrl;
 const timer=setTimeout(()=>ctrl.abort(),12000);
 try{
  const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',method:body?'POST':'GET',signal:ctrl.signal,
    headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
  const v=await r.json();
  if(!r.ok)throw {status:r.status,wait:Number(r.headers.get('retry-after'))};
  if(!v.ok)throw Error('invalid');
  return v;
 }finally{clearTimeout(timer)}
}
async function sync(action='load'){
 if(busy)return;
 const seq=++attempt;busy=true;bar();
 try{
  if(action==='load'){
   clear();
   const result=await request();if(seq!==attempt)return;
   if(checkRoom(result.layout)||result.authenticated!==!!result.context)throw Error('bad data');
   data=result;room=data.layout;
   status(data.authenticated?'点家具选中，再点空格移动。':'可以先布置看看，登录后才能保存。');
  }else if(action==='visit'){
   const code=$('code').value.trim().toLowerCase();
   const result=await request({action,context:data.context,code});if(seq!==attempt)return;
   if(!result.readonly||checkRoom(result.layout))throw Error('bad data');
   visitor=result.layout;resetPick();$('code').value='';$('ticket').value='';$('issued').hidden=true;
   status('正在参观朋友的布置，不能编辑。');window.scrollTo(0,0);
  }else{
   const key={action,revision:data.revision,context:data.context,...action==='save'?{layout:room}:{}};
   if(!pending||!same(key,pending.key))pending={key,requestId:uid()};
   const result=await request({...key,requestId:pending.requestId});if(seq!==attempt)return;
   if(result.revision!==data.revision+1)throw Error('unexpected');
   pending=null;data={...data,revision:result.revision,updatedAt:result.updatedAt,layout:room,visitSeconds:result.code?900:0};
   $('issued').hidden=!result.code;$('ticket').value=result.code||'';
   status(action==='save'?'布置已保存，只有你能看到。':result.code?'参观码已生成。':'旧参观码已失效。');
  }
  render();
 }catch(e){
   if(seq!==attempt)return;
   if(e.status===401){clear();status('请重新登录后读取房间。',true);return}
   if(e.status===409){conflict=true;$('issued').hidden=true;$('ticket').value='';status('另一台设备已保存或登录发生变化。你的草稿未覆盖新版本。',true);return}
   status(({400:'请检查输入。',404:'参观码无效或过期。',422:'请核对房间布置。',429:'操作较频繁，'+(e.wait||60)+' 秒后再试。'})[e.status]||
      (action==='load'?'未能读取房间，请重试。':'未能确认结果，可重试或重新读取。'),true);
 }finally{if(seq===attempt){busy=false;bar()}}
}
for(const action of ['save','invite','revoke','visit'])$(action).onclick=()=>sync(action);
$('ticket').onclick=()=>$('ticket').select();
$('reload').onclick=()=>{if(!dirty()||confirm('放弃未保存的改动，重新读取房间？'))sync()};
addEventListener('pagehide',()=>{attempt++;controller?.abort();busy=false;clear()});
addEventListener('pageshow',e=>{if(e.persisted)sync()});
sync();
