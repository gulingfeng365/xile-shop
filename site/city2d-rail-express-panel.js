import {expressOptions,railConnections} from './city2d-rail-express.js';

// Show through options separately from the existing point-to-point buttons.
// Booking is always a second, explicit action at the original physical gate.
export function expressPicker(host,from,choose,ticket,scheduled=false){
 const plans=expressOptions(from,scheduled);
 if(!plans.length)return;
 const form=document.createElement('section'),label=document.createElement('label');
 const select=document.createElement('select'),detail=document.createElement('p'),button=document.createElement('button');
 label.textContent='跨城高铁 · 目的站 ';
 for(const p of plans){
  const option=document.createElement('option');
  option.textContent=p.service+' → '+p.terminal;option.value=p.service+'/'+p.terminal;select.append(option);
 }
 const active=ticket??plans.reduce((a,b)=>a.duration>b.duration?a:b);
 select.value=active.service+'/'+active.terminal;
 const selected=()=>plans[select.selectedIndex];
 detail.setAttribute('aria-live','polite');
 function update(){
  const p=selected(),seconds=p.duration/1000;
  detail.textContent=[from,...p.legs.map(l=>l.to)].join(' → ')+'。全程 '+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒，沿途可下车。';
  button.textContent='选择 '+p.service+' 至 '+p.terminal;
 }
 button.type='button';
 button.onclick=()=>choose(selected());
 select.onchange=update;update();
 label.append(select);form.append(label,detail,button);host.append(form);transferGuide(host,from,scheduled);
}

function transferGuide(host,from,scheduled){
 const indirect=[...railConnections(from).values()].filter(p=>p.rides.length>1);
 if(!indirect.length)return;
 const box=document.createElement('details'),title=document.createElement('summary');
 const select=document.createElement('select'),steps=document.createElement('ol');
 const time=document.createElement('p');
 title.textContent='跨线换乘查询';
 select.setAttribute('aria-label','换乘目的站');
 for(const route of indirect){
  const option=document.createElement('option');
  option.textContent=route.terminal;
  select.append(option);
 }
 function update(){
  steps.replaceChildren();
  const {rides,duration}=indirect[select.selectedIndex];
  for(const [i,ride] of rides.entries()){
   const row=document.createElement('li');
   const code=!scheduled&&ride.legs.length===1?ride.legs[0].line.name:ride.service;
   row.textContent=(i?'在 '+ride.origin+' 重新检票，':'从 '+ride.origin+' 出发，')+'乘 '+code+' 到 '+ride.terminal;
   steps.append(row);
  }
  const seconds=duration/1000;
  time.textContent='车上时间约 '+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒，另计换乘时间。请分段选车。';
 }
 select.onchange=update;box.append(title,select,steps,time);host.append(box);update();
}
