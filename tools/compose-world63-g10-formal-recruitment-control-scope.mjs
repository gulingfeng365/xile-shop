import {createHash} from 'node:crypto';
// Formal recruitment controls only. An old/disconnected card must never enqueue
// a job request against a later selected firm or a different current role.
export function createRecruitmentClickGate({sameView,isBusy,send,openMyShift,feedback}){
 return (row,command,{blocked=false,mine=false}={})=>{
  if(blocked||!row?.isConnected||!sameView())return false;
  if(isBusy()){feedback('正在同步岗位，请稍候在当前招聘页重新选择。');return false}
  if(mine){openMyShift();return true}
  if(!command||!Number.isSafeInteger(command.firm)||command.firm<0||!Number.isSafeInteger(command.role)||command.role<0||
    !(command.type==='apply'||command.type==='exam'&&command.op==='begin'))return false;
  return send(command);
 };
}
export const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique recruitment source anchor');return s.replace(a,()=>b)};
export function composeRecruitmentScope(host,expected=hostHash){
 if(sha(host)!==expected)throw Error('wrong verified recruitment host');
 const anchor='    s.jobs.forEach((_,i)=>{';
 let s=once(host,anchor,`    const recruitmentTicket={role:volunteerScope(),snapshot:data,city,sector,firm,tab};
    const recruitmentGate=(${createRecruitmentClickGate.toString()})({
     sameView:()=>world63OwnerPlay&&!world63ReadOnly&&volunteerCurrent(recruitmentTicket.role)&&
      recruitmentTicket.snapshot===data&&recruitmentTicket.city===city&&recruitmentTicket.sector===sector&&
      recruitmentTicket.firm===firm&&recruitmentTicket.tab===tab&&tab===1&&
      !visualReturnPending&&!sceneWakePending&&!sceneAsleep&&!sessionRejected,
     isBusy:()=>busy,send:command=>sync(command),openMyShift:()=>show(3),feedback:text=>{notice.textContent=text}
    });
`+anchor);
 s=once(s,"      action(row,rule.civil?'公务员招考':'岗位考核','exam',{op:'begin',firm,role:i},!!me.exam||!f.hiring||!f.open||!!f.sealed);",
 `      if(world63OwnerPlay){
       const blocked=!!me.exam||!f.hiring||!f.open||!!f.sealed||data.paused;
       const command={type:'exam',op:'begin',firm:recruitmentTicket.firm,role:i};
       button(row,rule.civil?'公务员招考':'岗位考核',()=>recruitmentGate(row,command,{blocked}),blocked);
      }else action(row,rule.civil?'公务员招考':'岗位考核','exam',{op:'begin',firm,role:i},!!me.exam||!f.hiring||!f.open||!!f.sealed);`);
 s=once(s,`     button(row,mine?'我的班次':occupied?'在职':j.requires?'申请任命':'应聘',()=>{
      if(mine)show(3);else sync({type:'apply',firm,role:i})
     },!mine&&(data.paused||!f.open||!f.hiring||!!f.sealed||occupied||!!work||j.requires>(me.xp[firm]||0)+(me.training?.[firm]||0)))`,
 `     const blocked=!mine&&(data.paused||!f.open||!f.hiring||!!f.sealed||occupied||!!work||j.requires>(me.xp[firm]||0)+(me.training?.[firm]||0));
     const command={type:'apply',firm:recruitmentTicket.firm,role:i};
     button(row,mine?'我的班次':occupied?'在职':j.requires?'申请任命':'应聘',()=>{
      if(world63OwnerPlay)return recruitmentGate(row,command,{blocked,mine});
      if(mine)show(3);else sync({type:'apply',firm,role:i})
     },blocked)`);
 return {output:s,before:expected,after:sha(s)};
}
