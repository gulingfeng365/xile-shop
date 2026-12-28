import {directions} from './city2d-junction.js';
import {fleet} from './city2d-fleet.js';

import {cameraImage} from './city2d-road-camera.js?v=w63owner2-r356-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r849-transport-qa-v1';

const worldTime=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const paymentCopy={pending:'待缴',paid:'已缴清',recorded:'缴款状态待核验'};
const dateLimit=8640000000000000,shanghaiOffset=28800000;
const direction=n=>Number.isInteger(n)?directions[n]||'方向待核验':'方向待核验';

function ticketRows(value,now){
 const rows=Array.isArray(value)?value:[];
 const counts=new Map();
 for(const t of rows)if(positive(t?.id))counts.set(t.id,(counts.get(t.id)||0)+1);
 return rows.map(t=>{
  const key=positive(t?.id)?t.id:null;
  const confirmed=key!==null&&counts.get(key)===1&&worldTime(now)&&worldTime(t.at)&&t.at<=now;
  // issue() leaves paid unset; payments set a world timestamp. Legacy or
  // malformed values are neither a payment receipt nor a request to pay.
  const status=!confirmed?'recorded':t.paid===undefined?'pending':
   positive(t.paid)&&t.paid>=t.at&&t.paid<=now?'paid':'recorded';
  return {ticket:t??{},key,confirmed,status,fine:positive(t?.fine)?t.fine:null};
 });
}

export function trafficDesk({data,card,button,el,sync}){
 const {me}=data;
 function evidence(r,t){
  if(!t.frame){el(r,'small','旧记录未留存固定机位画面');return}
  let src;
  try{src=cameraImage(t.frame)}catch{el(r,'small','固定机位画面暂无法读取');return}
  const img=el(r,'img');img.src=src;img.alt='路口固定摄像头抓拍';
  img.style.cssText='display:block;width:100%;max-height:42vh;object-fit:contain';
  el(r,'small','路口固定摄像头 · '+t.frame.camera)
 }
 const law=(Array.isArray(data.law?.statutes)?data.law.statutes:[]).find(s=>s?.id==='redLight');
 const tickets=ticketRows(me.tickets,data.now),due=tickets.filter(t=>t.status==='pending');
 const box=card('交警 · 交通记录',law?.enabled===true?'信号路口按车辆中心越线时的灯色取证。闯红灯每次罚款 60 元。':
  law?.enabled===false?'闯红灯条文已停用，保留历史记录。':'条文状态待核验，历史记录仍可查看。');
 if(me.tickets!==undefined&&!Array.isArray(me.tickets))el(box,'p','罚单列表暂无法核验');
 else{
  const amount=due.reduce((v,t)=>v+(t.fine??0),0),missing=due.filter(t=>t.fine===null).length;
  el(box,'p','待缴 '+due.length+' 笔 · '+(!Number.isSafeInteger(amount)?'合计金额待核验':
   missing?'已核验 '+amount+' 元；'+missing+' 笔金额待核验':amount+' 元'));
  const unknown=tickets.filter(t=>t.status==='recorded').length;
  if(unknown)el(box,'p','另有 '+unknown+' 笔缴款状态待核验，不计入待缴金额。');
 }
 if(data.firms[me.firm]?.sector===1&&me.work){
  const post=card('路口勤务','步行到信号灯旁下达指令。先清空路口，再放行，30 秒后恢复自动。人群过街时优先停车。');
  if(me.work?.post?.until>data.now)button(post,'返回街面执勤',()=>document.querySelector('#society').close());
  for(const op of ['东西放行','南北放行','全向停止','恢复自动'])
   button(post,op,()=>sync({type:'traffic',op}))
 }
 if(data.trafficRegister?.length){
  const book=card('辖区货运站 · 司机违章','当班可查阅本市货运站最近 12 张罚单。');
  for(const {ticket:t,key,confirmed,status,fine} of ticketRows(data.trafficRegister,data.now)){
   el(book,'p',(key===null?'编号待核验':'#'+key)+' · '+t.name+' · '+(confirmed?direction(t.dir)+'闯红灯':'交通记录')+' · '+
    paymentCopy[status]+' · '+(fine===null?'金额待核验':fine+' 元')+' · '+t.key);
   evidence(book,t)
  }
 }
 if(me.cameraBook?.length){
  const log=card('我的执勤记录','仅展示本人指挥期间路口核实的最近 12 次越线。');
  for(const item of me.cameraBook){
   const model=fleet.find(v=>v[4]===item.style)?.[0]||'机动车';
   el(log,'p','#'+item.id+' · '+model+' '+directions[item.dir]+' · '+item.mode+' · 罚款 '+item.fine+' 元 · '+item.key);
   evidence(log,item)
  }
 }
 for(const {ticket:t,key,confirmed,status,fine} of tickets){
  const model=fleet.find(v=>v[4]===t.style)?.[0]||'机动车';
  const date=worldTime(data.now)&&worldTime(t.at)&&t.at<=data.now&&t.at<=dateLimit-shanghaiOffset?t.at+shanghaiOffset:null;
  const stamp=date===null?'记录时间待核验':'世界第 '+(1+Math.floor(date/86400000))+' 天 '+new Date(date).toISOString().slice(11,19);
  const r=card((confirmed?'闯红灯':'交通记录')+' · '+(key===null?'编号待核验':'#'+key)+' · '+paymentCopy[status],
   confirmed?model+' · '+direction(t.dir)+' · 红灯 · '+t.mode:'编号或记录时间需核验。');
  el(r,'p',stamp+' · 路口 '+t.key+' · 越线位置 ('+t.x+', '+t.y+') · 法典第 '+t.revision+' 版');
  evidence(r,t);
  if(status==='pending'&&fine!==null)button(r,'缴纳 '+fine+' 元',()=>sync({type:'traffic',op:'pay',ticket:key}));
  else if(fine===null)el(r,'small','金额待核验。');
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
