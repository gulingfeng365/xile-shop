const $=id=>document.getElementById(id),route='/api/world/park-walk',c=$('map'),ctx=c.getContext('2d');
const stops=[[105,324],[105,130],[350,105],[452,278],[105,324]];
const track=[...stops];const lengths=track.slice(1).map((p,i)=>Math.hypot(p[0]-track[i][0],p[1]-track[i][1]));
const ends=[0];for(const x of lengths)ends.push(ends.at(-1)+x);
const board=document.createElement('canvas');board.width=560;board.height=400;const a=board.getContext('2d');
function shapes(){
 a.fillStyle='#a8be7e';a.fillRect(0,0,560,400);
 for(let i=0;i<500;i++){const x=(i*491)%556,y=(i*673)%400;if(i%4===0)a.fillStyle='#cbd791';else a.fillStyle='#97af72';a.fillRect(x,y,3+(i%3),2);}
 a.beginPath();a.ellipse(269,210,147,86,.06,0,Math.PI*2);a.fillStyle='#71aeb0';a.fill();
 a.strokeStyle='#99cbd0';a.lineWidth=3;for(let i=0;i<9;i++){a.beginPath();a.moveTo(168+i*17,205+i%3*20);a.lineTo(196+i*17,207+i%3*20);a.stroke();}
 const stroke=(color,w)=>{a.strokeStyle=color;a.lineJoin='round';a.lineWidth=w;a.beginPath();for(const [i,[x,y]] of track.entries())i?a.lineTo(x,y):a.moveTo(x,y);a.stroke();};
 stroke('#809968',35);stroke('#f4dbac',28);stroke('#dbbd87',2);
 for(const [x,y,k] of [[45,84,0],[171,80,1],[264,72,0],[482,111,1],[518,206,0],[514,320,2],[62,286,0],[222,365,2],[348,357,0],[408,55,1],[48,197,1]]){
  a.fillStyle='#6e523b';a.fillRect(x-3,y-25,6,25);
  const colors=[['#b46e34','#e4a745','#efbf63'],['#487254','#709c64','#aaca7a'],['#8e5630','#b87949','#d2995f']][k];
  for(let j=0;j<3;j++){a.fillStyle=colors[j];a.beginPath();a.ellipse(x-4*j,y-27-6*j,18,13,0,0,Math.PI*2);a.fill();}
 }
 a.fillStyle='#935b39';a.fillRect(317,81,66,48);a.fillStyle='#ce9760';a.fillRect(318,84,64,42);
 for(let i=0;i<6;i++){a.fillStyle='#a4704a';a.fillRect(322+i*10,84,1,43);}
 const n=['入口','银杏坡','湖心桥','风铃亭'];
 a.font='600 14px sans-serif';for(let i=0;i<4;i++){const [x,y]=stops[i];a.fillStyle='#fff4d8';a.beginPath();a.roundRect(x-33,y+14,68,22,6);a.fill();a.fillStyle='#204c3e';a.textAlign='center';a.fillText(n[i],x,y+30);}
}
shapes();
let data=null,dist=0,target=null,dir=0,last=0,working=false,initialized=false,loadedAt=0,pending=new Map();
const fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const say=s=>{$('info').textContent=s;};
function place(){
 const i=Math.max(0,Math.min(lengths.length-1,ends.findIndex((_,j)=>j>0&&dist<=ends[j])-1));
 const [x,y]=stops[i],to=stops[i+1],t=Math.min(1,Math.max(0,(dist-ends[i])/lengths[i]));
 return [x+(to[0]-x)*t,y+(to[1]-y)*t];
}
function refreshPosition(){
 const s=data?.active?.step??null,n=s===null?null:s+1;
 const close=n!==null&&Math.abs(dist-ends[n])<13;
 const location=n!==null?(close?'到达'+data.course[n]:'下一站：'+data.course[n]):'自由步行';
 if($('near').textContent!==location)$('near').textContent=location;
 const now=data?data.worldMs+(performance.now()-loadedAt)*data.rate:0;
 $('mark').disabled=!close||working||now<(data?.active?.readyAt??Infinity);
}
function frame(t){
 const dt=Math.min((t-last||0)/1000,.064);last=t;
 if(target!==null){
  const z=target-dist,go=Math.sign(z);
  if(Math.abs(z)<9){dist=target;target=null;}else dist+=go*Math.min(Math.abs(z),dt*126);
 }else if(dir)dist=Math.min(ends.at(-1),Math.max(0,dist+dir*126*dt));
 ctx.drawImage(board,0,0);const [x,y]=place();
 ctx.fillStyle='#304e36';ctx.beginPath();ctx.ellipse(x,y+7,12,4,.1,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#306f58';ctx.beginPath();ctx.roundRect(x-7,y-18,14,20,4);ctx.fill();ctx.fillStyle='#f6d09a';ctx.beginPath();ctx.arc(x,y-21,6,0,Math.PI*2);ctx.fill();
 refreshPosition();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
async function read(body){
 const other=body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{};
 const r=await fetch(route,{...other,cache:'no-store',credentials:'same-origin'});
 const d=await r.json().catch(()=>null);if(!r.ok||!d?.ok)throw Object.assign(new Error(d?.error||'没有收到确认。'),{status:r.status});
 return d;
}
function apply(o,reset=false){
 data=o;loadedAt=performance.now();$('clock').textContent='街区时间 '+fmt.format(new Date(o.worldMs))+'（UTC+8）';$('login').hidden=o.authenticated;
 $('history').hidden=!o.authenticated;$('start').hidden=!o.authenticated||!!o.active;
 $('quit').hidden=!o.active;
 if(reset||!initialized){initialized=true;dist=o.active?ends[o.active.step]:0;target=null;}
 const list=$('records');list.replaceChildren(...o.finished.map(x=>{
  const v=document.createElement('li');v.textContent=fmt.format(new Date(x.time))+' · 走完一圈，历时 '+Math.round(x.elapsed/60000)+' 游戏分钟';return v;
 }));
 if(!o.finished.length){const e=document.createElement('li');e.textContent='还没完成过一圈。';list.append(e);}
 refreshPosition();
}
async function load(){
 if(working)return;working=true;
 try{apply(await read());say('');}catch(e){say(e.message);}finally{working=false;}
}
async function commit(op){
 if(working||!data?.authenticated)return;
 if(op.action==='stamp'&&(data.active?.step+1!==op.step||Math.abs(dist-ends[op.step])>=13))return;
 working=true;const key=JSON.stringify(op);
 if(!pending.has(key))pending.set(key,crypto.randomUUID());
 try{
  await read({...op,requestId:pending.get(key)});pending.delete(key);apply(await read(),op.action==='start');
  say(op.action==='start'?'沿湖前进，到站后再点打卡。':op.action==='quit'?'已结束本次步行。':op.step===4?'走完一圈，已经记下。':'这一站已记录。');
 }catch(e){if(e.status&&e.status<500&&e.status!==429)pending.delete(key);say(e.message);}
 finally{working=false;}
}
function go(direction){
 const next=direction===1?ends.find(x=>x>dist+12):[...ends].reverse().find(x=>x<dist-12);
 if(next!==undefined)target=next;
}
$('advance').onclick=()=>go(1);$('back').onclick=()=>go(-1);
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLButtonElement)return;if(['ArrowRight','ArrowLeft','d','a'].includes(e.key)){e.preventDefault();dir=['ArrowRight','d'].includes(e.key)?1:-1;target=null;}});
window.addEventListener('keyup',e=>{if(['ArrowRight','ArrowLeft','d','a'].includes(e.key))dir=0;});
window.addEventListener('blur',()=>{dir=0;});
$('start').onclick=()=>commit({action:'start'});
$('mark').onclick=()=>{if(data?.active)commit({action:'stamp',trip:data.active.trip,step:data.active.step+1});};
$('quit').onclick=()=>{if(data?.active)commit({action:'quit',trip:data.active.trip,step:data.active.step+1});};
$('reload').onclick=load;void load();
