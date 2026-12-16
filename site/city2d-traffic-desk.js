import {directions,overLine,crossing} from './city2d-junction.js';
import {fleet} from './city2d-fleet.js';

// Original map frames stay on the capturing device. No data URL or client
// assessment is accepted by the bank or used to create a citation.
let previous,frames=[];
function photoKey(t){return 'xile-signal-'+t.key+'-'+t.at+'-'+t.id}
export function sampleFrame(canvas,tile,x,y,at){
 if(!tile){previous=null;return}
 const node=crossing(tile),point={x,y,at};
 const hit=previous?.node&&overLine(previous.node,previous.point,point);
 previous={point,node};
 if(hit)remember(canvas,hit)
}
let watched=new Map();
export function fieldCamera(canvas,vehicles,post,at){
 const next=new Map();
 for(const vehicle of vehicles){
  const plate=vehicle.alias||vehicle.driver;
  const last=watched.get(plate);
  const point={x:vehicle.x,y:vehicle.y,at};
  next.set(plate,point);
  if(!last||at-last.at>100000)continue;
  const hit=overLine(post,last,point);
  if(hit){
   remember(canvas,{...hit,plate});
   canvas.dataset.fieldShot=plate
  }
 }
 watched=next
}
function remember(canvas,hit){
 const shot=document.createElement('canvas');
 shot.width=Math.min(800,canvas.width);shot.height=Math.round(shot.width*canvas.height/canvas.width);
 shot.getContext('2d').drawImage(canvas,0,0,shot.width,shot.height);
 frames=[{...hit,shot,when:performance.now()},...frames.slice(0,3)]
}
export function saveFrame(t,observed=false){
 const frame=frames.find(f=>f.key===t.key&&f.dir===t.dir&&
  (observed?f.plate&&f.plate===t.plate&&Math.abs(f.at-t.at)<175000:!f.plate&&performance.now()-f.when<5500));
 if(!frame)return;
 try{
  const list=JSON.parse(sessionStorage.getItem('xile-traffic-photos')||'[]');
  const key=photoKey(t);
  if(list.includes(key))return;
  while(list.length>=12)sessionStorage.removeItem(list.shift());
  sessionStorage.setItem(key,frame.shot.toDataURL('image/jpeg',.86));
  sessionStorage.setItem('xile-traffic-photos',JSON.stringify([...list,key]))
 }catch{/* The server evidence remains available even with storage disabled. */}
}
export function trafficDesk({data,card,button,el,sync}){
 const {me}=data;
 function evidence(r,t,observed=false){
  if(observed)saveFrame(t,true);
  let src;
  try{src=sessionStorage.getItem(photoKey(t))}catch{}
  if(src?.startsWith('data:image/jpeg;base64,')){
   const img=el(r,'img');img.src=src;img.alt='车辆越线时的地图画面';
   img.style.cssText='display:block;width:100%;max-height:42vh;object-fit:contain';
   el(r,'small',(observed?'执勤视角':'现场抓拍')+' · 本标签页保留最近 12 张')
  }else if(!observed)el(r,'small','本机无现场照片，以上为服务器越线记录。')
 }
 const law=data.law.statutes.find(s=>s.id==='redLight');
 const tickets=me.tickets||[],due=tickets.filter(t=>!t.paid);
 const box=card('交警 · 交通记录',law?.enabled?'普通信号路口按车辆中心越线时的灯色取证。闯红灯每次罚款 60 元。':'闯红灯条文已停用，保留历史记录。');
 el(box,'p','待缴 '+due.length+' 笔 · '+due.reduce((v,t)=>v+t.fine,0)+' 元');
 if(data.firms[me.firm]?.sector===1&&me.work){
  const post=card('路口勤务','步行到信号灯旁下达指令。先清空路口，再放行，30 秒后恢复自动。人群过街时优先停车。');
  if(me.work?.post?.until>data.now)button(post,'返回街面执勤',()=>document.querySelector('#society').close());
  for(const op of ['东西放行','南北放行','全向停止','恢复自动'])
   button(post,op,()=>sync({type:'traffic',op}))
 }
 if(data.trafficRegister?.length){
  const book=card('辖区货运站 · 司机违章','当班可查阅本市货运站最近 12 张罚单。');
  for(const t of data.trafficRegister){
   el(book,'p','#'+t.id+' · '+t.name+' · '+directions[t.dir]+'闯红灯 · '+(t.paid?'已缴':'待缴')+t.fine+' 元 · '+t.key);
   evidence(book,t,true)
  }
 }
 if(me.cameraBook?.length){
  const log=card('我的执勤记录','仅展示本人指挥期间路口核实的最近 12 次越线。');
  for(const item of me.cameraBook){
   const model=fleet.find(v=>v[4]===item.style)?.[0]||'机动车';
   el(log,'p','#'+item.id+' · '+model+' '+directions[item.dir]+' · '+item.mode+' · 罚款 '+item.fine+' 元 · '+item.key);
   evidence(log,item,true)
  }
 }
 for(const t of tickets){
  const model=fleet.find(v=>v[4]===t.style)?.[0]||'机动车';
  const time=new Date(t.at+8*3600000).toISOString().slice(11,19);
  const r=card('闯红灯 · #'+t.id+' · '+(t.paid?'已缴清':'待缴'),model+' · '+directions[t.dir]+' · 红灯 · '+t.mode);
  el(r,'p','世界第 '+(1+Math.floor((t.at+28800000)/86400000))+' 天 '+time+' · 路口 '+t.key+' · 越线位置 ('+t.x+', '+t.y+') · 法典第 '+t.revision+' 版');
  evidence(r,t);
  if(!t.paid)button(r,'缴纳 '+t.fine+' 元',()=>sync({type:'traffic',op:'pay',ticket:t.id}))
 }
}


export function streetDesk(container,send){
 const bar=document.createElement('div');
 bar.id='dutySignal';bar.hidden=true;container.append(bar);
 const output=document.createElement('output');bar.append(output);
 for(const [label,op] of [['东西','东西放行'],['南北','南北放行'],['全停','全向停止'],['交回','恢复自动']]){
  const b=document.createElement('button');
  b.textContent=label;b.title=op;b.setAttribute('aria-label',op);
  b.onclick=()=>send(op);bar.append(b)
 }
 return (post,mode,now)=>{
  bar.hidden=!post;
  if(!post)return;
  const text='执勤 · '+mode+' '+Math.ceil((post.until-now)/50000)+'秒';
  if(output.textContent!==text)output.textContent=text
 }
}
