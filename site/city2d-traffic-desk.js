import {directions} from './city2d-junction.js';
import {fleet} from './city2d-fleet.js';

import {cameraImage} from './city2d-road-camera.js';

export function trafficDesk({data,card,button,el,sync}){
 const {me}=data;
 function evidence(r,t){
  if(!t.frame){el(r,'small','旧记录未留存固定机位画面');return}
  const img=el(r,'img');img.src=cameraImage(t.frame);img.alt='路口固定摄像头抓拍';
  img.style.cssText='display:block;width:100%;max-height:42vh;object-fit:contain';
  el(r,'small','路口固定摄像头 · '+t.frame.camera)
 }
 const law=data.law.statutes.find(s=>s.id==='redLight');
 const tickets=me.tickets||[],due=tickets.filter(t=>!t.paid);
 const box=card('交警 · 交通记录',law?.enabled?'信号路口按车辆中心越线时的灯色取证。闯红灯每次罚款 60 联邦币。':'闯红灯条文已停用，保留历史记录。');
 el(box,'p','待缴 '+due.length+' 笔 · '+due.reduce((v,t)=>v+t.fine,0)+' 联邦币');
 if(data.firms[me.firm]?.sector===1&&me.work){
  const post=card('路口勤务','步行到信号灯旁下达指令。先清空路口，再放行，30 秒后恢复自动。人群过街时优先停车。');
  if(me.work?.post?.until>data.now)button(post,'返回街面执勤',()=>document.querySelector('#society').close());
  for(const op of ['东西放行','南北放行','全向停止','恢复自动'])
   button(post,op,()=>sync({type:'traffic',op}))
 }
 if(data.trafficRegister?.length){
  const book=card('辖区货运站 · 司机违章','当班可查阅本市货运站最近 12 张罚单。');
  for(const t of data.trafficRegister){
   el(book,'p','#'+t.id+' · '+t.name+' · '+directions[t.dir]+'闯红灯 · '+(t.paid?'已缴':'待缴')+t.fine+' 联邦币 · '+t.key);
   evidence(book,t)
  }
 }
 if(me.cameraBook?.length){
  const log=card('我的执勤记录','仅展示本人指挥期间路口核实的最近 12 次越线。');
  for(const item of me.cameraBook){
   const model=fleet.find(v=>v[4]===item.style)?.[0]||'机动车';
   el(log,'p','#'+item.id+' · '+model+' '+directions[item.dir]+' · '+item.mode+' · 罚款 '+item.fine+' 联邦币 · '+item.key);
   evidence(log,item)
  }
 }
 for(const t of tickets){
  const model=fleet.find(v=>v[4]===t.style)?.[0]||'机动车';
  const time=new Date(t.at+8*3600000).toISOString().slice(11,19);
  const r=card('闯红灯 · #'+t.id+' · '+(t.paid?'已缴清':'待缴'),model+' · '+directions[t.dir]+' · 红灯 · '+t.mode);
  el(r,'p','世界第 '+(1+Math.floor((t.at+28800000)/86400000))+' 天 '+time+' · 路口 '+t.key+' · 越线位置 ('+t.x+', '+t.y+') · 法典第 '+t.revision+' 版');
  evidence(r,t);
  if(!t.paid)button(r,'缴纳 '+t.fine+' 联邦币',()=>sync({type:'traffic',op:'pay',ticket:t.id}))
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
