import {createHash} from 'node:crypto';
// UI projection only: elapsed remains the persisted server work/assignment elapsed.
// Existing pay eligibility and authoritative shift completion are unchanged.
export function createCareerShiftDisplay(readClock,shiftMs){
 const duration=ms=>{
  if(!Number.isFinite(ms)||ms<0)return null;
  let seconds=Math.ceil(ms/1000),h=Math.floor(seconds/3600);seconds-=h*3600;
  const m=Math.floor(seconds/60);seconds-=m*60;
  return [h?h+' 小时':'',m?m+' 分钟':'',seconds||!h&&!m?seconds+' 秒':''].filter(Boolean).join(' ');
 };
 function timing(snapshot,elapsed,{official=false,accepted=false}={}){
  if(!Number.isSafeInteger(shiftMs)||shiftMs<=0||!Number.isSafeInteger(elapsed)||elapsed<0||typeof snapshot?.paused!=='boolean')return null;
  const remaining=Math.max(0,shiftMs-elapsed);
  if(!remaining)return {remaining,realMs:0,paused:snapshot.paused,rate:null};
  // A missing/mismatched/unaccepted formal clock must never inherit 50x.
  const verified=official?accepted&&readClock(snapshot.trafficClock):{paused:snapshot.paused,rate:snapshot.paused?0:50};
  const clock=verified&&verified.paused===snapshot.paused?verified:null;
  const rate=clock&&!clock.paused&&Number.isFinite(clock.rate)&&clock.rate>0?clock.rate:null;
  return {remaining,realMs:rate?Math.ceil(remaining/rate):null,paused:!!clock?.paused,rate};
 }
 function remainingText(t){
  if(!t)return '工时暂未核实，请同步正式记录。';
  if(!t.remaining)return '剩余 0 秒（游戏工时）';
  const text='截至同步，剩余 '+duration(t.remaining)+'（游戏工时）';
  if(t.paused)return text+' · 世界已暂停';
  if(t.realMs===null)return text+' · 当前倍速待核实';
  return text+' · 若连续在岗约 '+duration(t.realMs)+'（现实时间，'+t.rate+' 倍）';
 }
 function terms(t){
  const pre='每班 '+duration(shiftMs)+'（游戏工时）';
  const suffix='。离线暂停计时。';
  if(t?.paused)return pre+' · 世界已暂停'+suffix;
  if(t?.realMs==null)return pre+' · 当前倍速待核实'+suffix;
  return pre+'，持续在岗约 '+duration(t.realMs)+'（现实时间，'+t.rate+' 倍）'+suffix;
 }
 const pulseDelay=t=>t&&t.remaining>0&&!t.paused&&t.realMs!==null&&t.realMs>0&&t.realMs<=12000?t.realMs+30:null;
 return {timing,remainingText,terms,pulseDelay};
}
export const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
export const clockHash='4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique career shift anchor');return s.replace(a,()=>b)};
export function composeCareerShiftDisplay(host,clock,{expectedHost=hostHash,expectedClock=clockHash}={}){
 if(sha(host)!==expectedHost||sha(clock)!==expectedClock)throw Error('wrong verified career host/clock');
 if(!clock.includes('if(paused?rate!==0:rate!==50&&rate!==1.5)return null;'))throw Error('clock implementation changed');
 const anchor=' const action=(root,label,type,args={},disabled=false)=>{';
 let s=once(host,anchor,` const careerShiftDisplay=(${createCareerShiftDisplay.toString()})(readPublicClock,shiftMs);
 const careerTiming=elapsed=>careerShiftDisplay.timing(data,elapsed,{official:world63OwnerPlay||world63ReadOnly,accepted:enterpriseClockAccepted});
`+anchor);
 s=once(s,"(me.xp[me.firm]||0)+' 班履历 · 每班 4 游戏小时，约 4 分 48 秒。离线暂停计时。'","(me.xp[me.firm]||0)+' 班履历 · '+careerShiftDisplay.terms(careerTiming(0))");
 s=once(s,"'剩余约 '+Math.ceil((shiftMs-work.elapsed)/50000)+' 秒 · '+(work.done?'任务已完成':'待完成任务')","careerShiftDisplay.remainingText(careerTiming(work.elapsed))+' · '+(work.done?'任务已完成':'待完成任务')");
 s=once(s,"(a.done?'协作已完成':'请参与本队行动')+' · 剩余 '+Math.ceil((shiftMs-a.elapsed)/50000)+' 秒'","(a.done?'协作已完成':'请参与本队行动')+' · '+careerShiftDisplay.remainingText(careerTiming(a.elapsed))");
 s=once(s,`   const work=data.me.work||data.me.assignment||(cab.active()&&data.me.tram);
   if(work&&!data.me.incident&&!data.paused&&!data.me.suspended&&work.elapsed<shiftMs){
    const remaining=(shiftMs-work.elapsed)/50;
    if(remaining<=12000)endTimer=setTimeout(()=>{
     if(!document.hidden)sync({type:'pulse'})
    },remaining+30)
   }`,`   const careerWork=data.me.work||data.me.assignment,work=careerWork||(cab.active()&&data.me.tram);
   if(work&&!data.me.incident&&!data.paused&&!data.me.suspended&&work.elapsed<shiftMs){
    // Career uses the same accepted server clock as this received snapshot.
    // The existing tram timer remains untouched; transit has its own owner.
    const remaining=careerWork?careerShiftDisplay.pulseDelay(careerTiming(work.elapsed)):(shiftMs-work.elapsed)/50+30;
    const timedSnapshot=data;
    if(remaining!==null&&remaining<=12030)endTimer=setTimeout(()=>{
     if(!document.hidden&&(!careerWork||data===timedSnapshot&&!data.paused&&!data.me.incident&&!data.me.suspended))sync({type:'pulse'})
    },remaining)
   }`);
 return {output:s,before:expectedHost,after:sha(s)};
}
