// A short-lived display of this logged-in player's recorded events.
// No polling, local storage, credentials beyond the existing same-site cookie,
// or client-provided player ID.
import {readPublicClock,readWorldCalendar} from './city2d-world-calendar.js';

const endpoint='/api/world/world63/society?feed=personal-journal';
const number=n=>Number.isSafeInteger(n)&&n>=0;
const entries=(v,check)=>Array.isArray(v)&&v.length<=20&&v.every(check);
const smallText=s=>typeof s==='string'&&s.length>0&&s.length<=100;
const legalLabels=new Map([
 ['violation',new Map([['recorded','违法事件已记录'],['rail-smoking','列车禁烟违规已记录']])],
 ['criminal',new Map([['recorded','犯罪类事件已记录，非判决']])],
 ['administrative',new Map([['recorded','行政处置已记录'],['detained','行政拘留'],['completed','行政拘留期满']])],
 ['procedure',new Map([['recorded','刑事程序已记录'],['detained','刑事拘留已记录']])],
 ['judgment',new Map([['recorded','判决环节已有记录'],['decided','法院已宣判'],['upheld','法院复核维持原判'],
  ['adjusted','法院复核调整判决'],['completed','刑期届满']])]
]);
const legalLabel=row=>legalLabels.get(row?.category)?.get(row?.outcome);
const trafficLabels=new Map([['pending','交通罚单 · 待缴'],['paid','交通罚单 · 已缴清'],
 ['recorded','交通罚单已记录，缴款状态待核验']]);
const positiveFine=n=>number(n)&&n>0;
function trafficRows(value){
 if(!Array.isArray(value)||value.length>6)return [];
 return value.flatMap(row=>number(row?.worldMs)&&trafficLabels.has(row.outcome)
  ?[{worldMs:row.worldMs,category:'traffic',outcome:row.outcome,...(positiveFine(row.fine)?{fine:row.fine}:{})}]:[]);
}
export function formatLegalJournalRow(row,trafficClock,calendar){
 const traffic=row?.category==='traffic';
 const baseLabel=traffic?trafficLabels.get(row.outcome):legalLabel(row);
 const label=baseLabel&&traffic&&positiveFine(row.fine)?baseLabel+' · 游戏内 '+row.fine+' 元':baseLabel;
 const clock=readPublicClock(trafficClock);
 if(!label)return '';
 const stamp=clock&&number(row.worldMs)&&row.worldMs<=clock.worldMs?gameStamp(row.worldMs,clock,calendar):'';
 return stamp?stamp+' · '+label:label;
}
function gameStamp(worldMs,clock,calendar,precision=16){
 const date=readWorldCalendar(calendar);
 if(!date)return '';
 const ms=worldMs+(date.displayInstantMs-clock.worldMs)+28800000;
 if(!Number.isSafeInteger(ms)||Math.abs(ms)>8.64e15)return '';
 return new Date(ms).toISOString().slice(0,precision).replace('T',' ');
}
const reviewText=new Map([
 ['open','截至最近同步仍在复核期限内。关闭此页，到羁押区一楼值班台查看本人法院判决，再由你本人选择「申请复核」。'],
 ['reviewed','本案已经办理复核，不能重复申请。原有判决和复核结果可在记录中查看。'],
 ['expired','复核期限已过。此处不能补交申请。'],
 ['paused','正式世界已暂停，暂不能办理复核。'],
 ['blocked','请先处理当前游戏事件，再核对复核状态。']
]);
export function courtReviewGuide(row,trafficClock,calendar,sceneWorldMs){
 const clock=readPublicClock(trafficClock);
 if(!clock||!number(row?.docket)||row.docket===0||row.checkedAt!==clock.worldMs||!number(row.until)||
    !reviewText.has(row.status))return null;
 // Match ownCourtReview's snapshot priority. A completed review takes
 // precedence over both a paused world and a past deadline.
 const unreviewed=row.status!=='reviewed';
 const elapsed=row.until<=row.checkedAt;
 if(unreviewed&&(elapsed?row.status!=='expired':
    row.status==='expired'||(clock.paused?row.status!=='paused':row.status==='paused')))return null;
 const ongoing=unreviewed&&!elapsed;
 // Map time is an interpolation, not a new court status from the server.
 // This also matters for a concurrent event: resolving it does not stop time.
 const estimatedPast=ongoing&&!clock.paused&&Number.isFinite(sceneWorldMs)&&sceneWorldMs>=row.until;
 const cutoff=ongoing?gameStamp(row.until,clock,calendar,19):'';
 const detail=estimatedPast?'按当前地图时钟估算，复核期限已过。请刷新办理状态，以正式世界最新记录为准。':reviewText.get(row.status);
 return {title:'本人法院复核 · 第 '+row.docket+' 号',detail,
  ...(cutoff?{deadline:'游戏内办理截止：'+cutoff+'。'}:{})};
}

function decode(value){
 if(value?.coverage!=='recorded-only'||
    !entries(value.appointmentHistory,x=>smallText(x?.name)&&number(x.at)&&['kept','cancelled'].includes(x.status))||
    !entries(value.employmentHistory,x=>['job.started','work.paid','job.left'].includes(x?.kind)&&
      number(x.worldMs)&&number(x.firm)&&number(x.role)&&(x.amountMinor===undefined||number(x.amountMinor)))||
    !entries(value.lineageHistory,x=>number(x?.worldMs)&&number(x.fromGeneration)&&number(x.generation)&&
      ['new','relative'].includes(x.method))||
    value.legalHistory!==undefined&&(!Array.isArray(value.legalHistory)||value.legalHistory.length>12||
     !value.legalHistory.every(x=>number(x?.worldMs)&&legalLabel(x))))
  throw new Error('Invalid private journal response');
 return {
  visits:value.appointmentHistory.map(({name,status})=>({name,status})),
  jobs:value.employmentHistory.map(({firm,role,kind,amountMinor,settlement})=>({firm,role,kind,amountMinor,settlement})),
  lineage:value.lineageHistory.map(({fromGeneration,generation,method})=>({fromGeneration,generation,method})),
  legal:[...(value.legalHistory??[]).map(({worldMs,category,outcome})=>({worldMs,category,outcome})),
   ...trafficRows(value.trafficHistory)].sort((a,b)=>b.worldMs-a.worldMs)
 };
}

export function createJournalReader(fetcher){
 let state={status:'idle'},current;
 function reset(){
  const old=current;
  current=null;state={status:'idle'};
  old?.abort();
 }
 return {
  state:()=>state,reset,
  async load(onChange=()=>{}){
   if(current)return;
   const request=new AbortController();
   current=request;
   state={status:'busy'};onChange();
   try{
    const res=await fetcher(endpoint,{method:'GET',cache:'no-store',redirect:'error',credentials:'same-origin',
     headers:{'X-Xile-Map-Mode':'national-63'},signal:AbortSignal.any([request.signal,AbortSignal.timeout(4500)])});
    if(!res.ok)throw new Error('Private journal unavailable');
    const data=decode(await res.json());
    if(request!==current)return;
    state={status:'ready',data};
   }catch{
    if(request!==current)return;
    state={status:'error'};
   }
   current=null;onChange();
  }
 };
}
