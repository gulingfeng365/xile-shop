// Presentation only. Amounts come from the current operator contract or
// a matched settlement. Completion counts alone are never shown as pay.
import {ink,ivory,pine,gold,jade,mist,box,type,line,dot,fade,clamp} from './city2d-rebuild-air-art.js';

const hasRate=n=>Number.isSafeInteger(n)&&n>0&&n<=500;
export const wageText=n=>hasRate(n)?n+' 联邦币 / 4 小时':'未核价';
export function workedText(ms){
  if(!Number.isSafeInteger(ms)||ms<=0)return '';
  const seconds=Math.floor(ms/1000),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;
  if(!seconds)return '不足 1 秒';
  const hm=(hours?hours+'时':'')+(hours||minutes?minutes+'分':'');
  return hm+(seconds%60||!hm?seconds%60+'秒':'');
}
export function attendanceText(last){
  if(!last)return '暂无实班考勤';
  if(!last.passed)return '接替 '+last.missed+' 项 · 未计薪';
  if(last.status==='paid')return '已入账 '+last.amount+' 联邦币';
  if(last.status==='pending')return '待领取 '+last.amount+' 联邦币';
  if(last.status==='accrued')return '不足 1 联邦币 · 已结转';
  return '已完勤 · 待核账';
}
function hours(last){
  const duration=workedText(last.workedMs);
  if(!duration)return '';
  return '工时 '+duration+(last.carry&&last.status!=='accrued'?' · 零头结转':'');
}
export function staffSummary(reply){
  const {current,last}=reply.staff??{},parts=[];
  if(current)parts.push(current.employerName+' · '+reply.crew[current.role].label);
  if(last)parts.push([last.employerName,last.service,attendanceText(last),hours(last)].filter(Boolean).join(' · '));
  return parts.join('。');
}
function drawRecord(c,x,y,w,h,last,crew,small){
  if(!last)return;
  const fs=h<33?10:small?11:13;
  box(c,'#133741',x,y,w,h,7);
  const detail=h>=27,center=detail?y+h*.3:y+h*.5;
  const role=crew[last.role].label;
  const title=!detail&&last.workedMs?'工时 '+workedText(last.workedMs):last.service+' · '+role;
  const tone=last.status==='paid'?jade:!last.passed?'#ffbc91':gold;
  type(c,title,x+11,center,fs,ivory,'left',w*.39);
  type(c,attendanceText(last),x+w-11,center,fs,tone,'right',w*.52);
  if(detail){
    const summary=hours(last)||'通过 '+last.accepted+' / '+last.total;
    type(c,last.employerName,x+11,y+h*.73,fs-1,mist,'left',w*.40,false);
    type(c,summary,x+w-11,y+h*.73,fs-1,mist,'right',w*.52,false);
  }
}
function roleState(row,current){
  if(current?.role===row.role&&current.local)return current.eligible?'当前岗位':'待复核';
  if(!row.trained)return '需实操';
  if(!hasRate(row.wage))return '已实操';
  if(!row.open)return '未招录';
  return row.mayApply?'可应聘':'已通过';
}
function listing(c,w,h,{crew,staff}){
  if(!staff){
    type(c,'等待用人单位核验',w/2,h/2,14,mist,'center',w-20);return;
  }
  const {current,last,roles}=staff;
  const width=Math.min(w-14,735),left=(w-width)/2;
  const small=width<500||h<235,fs=small?12:16;
  const rows=width>=600||h<134?1:2,cols=4/rows;
  const cardH=clamp(h*(rows===1 ? .34 : .25),24,small?79:112);
  const head=clamp((h-rows*cardH)*(last ? .46 : .8),17,small?62:84);
  const foot=last?clamp(h-rows*cardH-head-12,18,small?54:69):0;
  const top=Math.max(3,(h-rows*cardH-head-foot)/2);
  const label=current?current.employerName:staff.employerName??'暂无本地招聘';
  type(c,label,left+5,top+head*.3,fs+1,ivory,'left',current?width*.61:width-12);
  if(current){
    const job=crew[current.role].label;
    type(c,'在职 · '+job,left+width-5,top+head*.3,fs,jade,'right',width*.34);
  }
  if(head>36){
    const next=current&&!current.local?'本地招聘 · '+(staff.employerName??'待核实'):'每 4 游戏小时报价 · 完勤按工时核算';
    type(c,next,left+5,top+head*.72,fs-2,mist,'left',current?width*.62:width-12,false);
    if(current)type(c,wageText(current.wage),left+width-5,top+head*.72,fs-2,gold,'right',width*.34);
  }
  const gap=small?5:8;
  for(const [i,role] of roles.entries()){
    const u=width/cols-gap,v=cardH-gap;
    const x=left+i%cols*width/cols+gap/2,y=top+head+Math.floor(i/cols)*cardH;
    const active=current?.role===role.role&&current.local;
    const available=role.mayApply&&hasRate(role.wage);
    const bg=active?'#8bdbbe':available?'#f8dda2':'#2b5056';
    const fg=active||available?ink:ivory;
    const secondary=active||available?pine:mist;
    box(c,bg,x,y,u,v,7);
    const state=roleState(role,current);
    if(v<30){
      const rate=hasRate(role.wage)?role.wage+'币/4时':'未核价';
      type(c,role.label+' · '+rate,x+u/2,y+v/2,10,fg,'center',u-5);
      continue;
    }
    if(u>100){
      type(c,role.label,x+10,y+v*.32,fs,fg,'left',u*.46);
      type(c,state,x+u-10,y+v*.32,fs-2,secondary,'right',u*.41);
      type(c,wageText(role.wage),x+10,y+v*.72,fs-1,secondary,'left',u-18);
    }else{
      type(c,role.label+' · '+state,x+u/2,y+v*.30,9,fg,'center',u-5);
      type(c,wageText(role.wage),x+u/2,y+v*.70,9,secondary,'center',u-5);
    }
  }
  if(foot)drawRecord(c,left,top+head+rows*cardH,width,foot,last,crew,small);
}
function review(c,w,h,{proposal:q,crew}){
  if(!q)return;
  const leave=q.action==='leave',person=crew[q.role];
  const width=Math.min(w-12,675),x=(w-width)/2;
  const height=Math.min(h-8,315),y=(h-height)/2;
  const small=w<455||h<215,fs=small?13:18;
  const pad=small?10:19;
  if(height<44){
    type(c,q.employerName+' · '+person.label+' · '+wageText(q.wage),w/2,h/2,12,ivory,'center',width-8);return;
  }
  box(c,'#f3f3e4',x,y,width,height,10);
  const title=leave?'原合同':'拟签约';
  type(c,q.employerName,x+pad,y+height*.18,fs,ink,'left',width*.68);
  type(c,title,x+width-pad,y+height*.18,fs-2,leave?'#963e2a':pine,'right',width*.24);
  line(c,'#c1d1bc',1,x+pad,y+height*.34,x+width-pad,y+height*.34);
  const row=y+height*(height>=115 ? .51 : .66);
  type(c,person.label,x+pad,row,fs+3,ink,'left',width*.3);
  type(c,wageText(q.wage),x+width-pad,row,fs+2,pine,'right',width*.54);
  if(height>=115){
    const b=y+height*.8;
    box(c,leave?'#ead5bf':'#d9e6d5',x+pad,b-14,width-2*pad,28,7);
    dot(c,leave?'#993d2a':pine,x+pad+13,b,3);
    const text=leave?'离职后保留原考勤记录':'通过实操 · 完勤按实际工时核算，零头结转';
    type(c,text,x+pad+24,b,small?10:13,ink,'left',width-2*pad-31);
  }
}
export function drawCareer(c,{w,h,p,frame}){
  box(c,fade(c,0,0,w,h,'#20565d','#14383f'),0,0,w,h);
  for(let x=-80;x<w+h;x+=67)line(c,'#89c6ae0c',1,x,0,x-h*.38,h);
  if(p.stage==='jobs')listing(c,w,h,frame);
  else review(c,w,h,frame);
}
