import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const src=fs.readFileSync('source','utf8'), html=fs.readFileSync('html','utf8');
for(const [file,value,hash] of [['source',src,'f6f83b4ba544cb6ff6dc0c765c76dc1b6a7302f02ad3e8185a23da76bda826f7'],['html',html,'4f0ee8e2e6853a0411a82a2445b3ca1d89c9dffdc6c6844479dbf159f4805b7a']]){
 if(createHash('sha256').update(value).digest('hex')!==hash)throw Error('Production baseline mismatch: '+file);
}
const split=src.indexOf('  const find = suffix');
if(split<0)throw Error('Cannot locate known directory boundary');
const modelSrc=src.slice(0,split)+' globalThis.directoryModel={cast,publicUid,routine,ticks};\n})();';
const sandbox={window:{}};vm.runInNewContext(modelSrc,sandbox,{timeout:100});
const {cast,publicUid}=sandbox.directoryModel;
if(cast.length!==150)throw Error('Roster identity count mismatch');
const data=cast.map((p,i)=>({uid:publicUid(i),workplace:p.workplace??null,weekday:p.weekday,weekend:p.weekend}));
fs.writeFileSync('roster.mjs','export const roster='+JSON.stringify(data)+';\n');
const replace=(text,from,to)=>{if(text.split(from).length!==2)throw Error('Invalid unique anchor: '+from.slice(0,90));return text.replace(from,to);};
let js=replace(src,'  function locate(index,time) {',`  let scheduleSnapshot=null, scheduleRows=new Map(), scheduleQuery=false, scheduleStale=false;
  function locate(index,time) {
    const item=scheduleRows.get(publicUid(index));
    if(scheduleSnapshot)return item||{current:null,next:null,tomorrow:false,activity:'offsite'};
    return {current:null,next:null,tomorrow:false,activity:'loading'};
  }
  function baselineLocate(index,time) {`);
js=replace(js,"e.clock.textContent=(date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日 '+hour(minute)+'（UTC+8）';","e.clock.textContent=scheduleSnapshot?(date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日 '+hour(minute)+(scheduleStale?' · 上次同步':scheduleSnapshot.paused?' · ⏸ 已暂停':''):'暂未同步';");
js=replace(js,"e.clock.dateTime=new Date(when).toISOString();","if(scheduleSnapshot)e.clock.dateTime=new Date(when).toISOString();else e.clock.removeAttribute('datetime');");
js=replace(js,"(at?places[at].short+' · 在场':'不在街区')","(at?places[at].short+(locate(i,when).activity==='duty'?' · 值班':' · 在场'):locate(i,when).activity==='rest'?'休息中':scheduleSnapshot?'不在公共场所':'日程待同步')");
js=replace(js,"let message=filter==='all'?", "let message=!scheduleSnapshot?'街区日程暂未同步。':filter==='all'?");
js=replace(js,`    const {current,next,tomorrow}=locate(person,when);
    e['person-activity'].hidden=!current;
    e['person-activity'].textContent=current?'下一站 · '+(tomorrow?'明天 ':'')+hour(next.start)+' '+places[next.place].name:'';`,`    const {next,tomorrow,nextDuty}=locate(person,when);
    const nextVisit=next?'下次可遇见 · '+(tomorrow?'明天 ':'')+hour(next.start)+' '+places[next.place].name:'';
    const duty=nextDuty?'下次值班 · '+(nextDuty.day===0?'今天':nextDuty.day===1?'明天':nextDuty.day+' 天后')+' '+hour(nextDuty.start)+'–'+hour(nextDuty.end)+' '+places[nextDuty.place].name:'';
    e['person-activity'].hidden=!(nextVisit||duty);
    e['person-activity'].textContent=[nextVisit,duty].filter(Boolean).join('；');`);
js=replace(js,'const p=cast[person],{current,next,tomorrow}=locate(person,when),spot=current?.place;', 'const p=cast[person],{current,activity}=locate(person,when),spot=current?.place;');
js=replace(js,`e['person-place'].textContent=spot?(active?'在':'现在去了')+places[spot].name+' · '+p.doing[spot]+'，预计到 '+hour(current.end)+'。'
      :'现在不在街区。'+(tomorrow?'明天':'今天')+'预计 '+hour(next.start)+' 在'+places[next.place].name+'见得到。';`,`e['person-place'].textContent=!scheduleSnapshot?'日程待同步，暂未确认位置。':spot?(activity==='duty'?'在'+places[spot].name+'值班':'在'+places[spot].name)+' · '+p.doing[spot]+'，预计到 '+hour(current.end)+'。':activity==='rest'?'现在是休息时间。':'目前不在公共场所。';`);
js=replace(js,'const now=locate(person,Date.now()).current?.place;','const now=locate(person,when).current?.place;');
const refreshFrom=js.indexOf('  function refresh(force=false) {'),refreshTo=js.indexOf('  for(const key of keys){',refreshFrom);
if(refreshFrom<0||refreshTo<0)throw Error('Invalid refresh section');
js=js.slice(0,refreshFrom)+`  function refresh(){formatClock();roster(renderFilters());conversation();}
  async function syncSchedule(){
    if(scheduleQuery)return;
    scheduleQuery=true;
    try{
      const response=await fetch('/api/world/neighbors-schedule',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(7500)});
      if(!response.ok)throw Error('Schedule service');
      const snap=await response.json();
      if(snap.schema!=='xile-neighbors-schedule/1'||!Number.isSafeInteger(snap.worldMs)||!Array.isArray(snap.residents)||snap.residents.length!==150||
         snap.residents.some((p,i)=>p.uid!==publicUid(i)||[p.current,p.next,p.nextDuty].some(s=>s&&!known(s.place))))throw Error('Schedule data');
      const changed=!scheduleSnapshot||Math.floor(snap.worldMs/60000)!==Math.floor(when/60000)||snap.paused!==scheduleSnapshot.paused||scheduleStale;
      const before=person<0?null:lastPlace(person);
      scheduleRows=new Map(snap.residents.map(p=>[p.uid,p]));
      when=snap.worldMs;scheduleSnapshot=snap;scheduleStale=false;
      if(person>=0&&lastPlace(person)!==before)answer=null;
      if(changed)refresh();
    }catch{if(scheduleSnapshot){scheduleStale=true;formatClock();}else {refresh(); e.clock.textContent='日程服务暂不可用';}}
    finally{scheduleQuery=false;}
  }
`+js.slice(refreshTo);
js=replace(js,'  const timer=window.setInterval(refresh,12000);','  void syncSchedule();\n  const timer=window.setInterval(()=>{if(!document.hidden)void syncSchedule();},30000);');
js=replace(js,"if(!document.hidden)refresh();","if(!document.hidden)void syncSchedule();");
js=replace(js,"if(event.persisted)refresh(true);","if(event.persisted)void syncSchedule();");
const clean=replace(replace(html,'/neighbors.js?v=47','/neighbors-schedule-view.js?v=1'),'按 UTC+8 作息更新；深夜也会休息。','日程跟随游戏世界时间。打开名片可看下次出现时间和 NPC 值班安排。');
fs.writeFileSync('view.js',js);fs.writeFileSync('page.html',clean);
fs.writeFileSync('assets.mjs','export const page='+JSON.stringify(clean)+';\nexport const view='+JSON.stringify(js)+';\n');
