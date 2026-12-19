const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const STATION=/^[A-Za-z0-9_-]{1,64}$/;
const afterClose=new Set(['counting','counted-awaiting-certification','certified']);
const permanent=new Set(['certified','cancelled']);
const messages={scheduled:'投票尚未开始。',open:'正在投票，截止后公布计票。','awaiting-close':'投票已截止，等待核验。',counting:'正在核验各投票站。','counted-awaiting-certification':'计票完成，等待正式确认。',certified:'结果已确认。',cancelled:'本场公投已撤销。'};
const integer=new Intl.NumberFormat('zh-CN');
const ratio=new Intl.NumberFormat('zh-CN',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const elem=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
export function createStationView({load,id,scope='official',doc=document}){
 const status=doc.getElementById('count-status'),list=doc.getElementById('station-list'),meter=doc.getElementById('count-meter');
 if(typeof id!=='string'||!ID.test(id)||typeof load!=='function') {status.textContent='请从公投公告进入计票页。';return ()=>{};}
 let timer,controller,stopped=false,accepted=null,finished=false;
 function paint(x){
  const phase=x.phase;
  if(!afterClose.has(phase)){
   if(accepted&&phase!=='cancelled')throw Error('outdated-phase');
   status.textContent=messages[phase];list.replaceChildren();meter.hidden=true;return;
  }
  const s=x.stations;
  if(!s){status.textContent='投票站数据暂不可用。';list.replaceChildren();meter.hidden=true;return;}
  const {total,completed,results}=s;
  if(!count(total,5000)||total<1||!count(completed,total)||!Array.isArray(results)||results.length>completed)throw Error('invalid-tally');
  const seen=new Set(),nodes=[];
  for(const row of results){
   if(!row||!STATION.test(row.id)||seen.has(row.id)||![row.turnoutBp,row.yesShareBp,row.noShareBp].every(n=>count(n,10000))
     ||row.yesShareBp+row.noShareBp!==10000||!count(row.valid,200000000)||row.valid<10||!count(row.cast,200000000)||row.valid>row.cast)throw Error('invalid-station');
   seen.add(row.id);
   const card=elem('li','');card.append(elem('h3','投票站 '+row.id));
   const values=elem('dl','');
   for(const [key,value] of [['投票率',ratio.format(row.turnoutBp/10000)],['赞成',ratio.format(row.yesShareBp/10000)],['反对',ratio.format(row.noShareBp/10000)],['有效票',integer.format(row.valid)]]){
    const pair=elem('div','');pair.append(elem('dt',key),elem('dd',value));values.append(pair);
   }
   card.append(values);nodes.push(card);
  }
  if(accepted&&(accepted.total!==total||completed<accepted.completed))throw Error('outdated-station-count');
  accepted={total,completed};
  status.textContent=`已完成 ${integer.format(completed)} / ${integer.format(total)} 个投票站。${messages[phase]}`;
  meter.max=total;meter.value=completed;meter.hidden=false;list.replaceChildren(...nodes);
 }
 async function tick(){
  clearTimeout(timer);
  if(stopped||finished||controller||doc.hidden)return;
  const current=new AbortController();controller=current;
  const deadline=setTimeout(()=>current.abort(),10000);
  let delay=10000;
  try{
   const x=await load(current.signal);
   if(stopped||current.signal.aborted)return;
   if(x?.available!==true||x.source!==scope||x.id!==id||!Object.hasOwn(messages,x.phase)
      ||(x.phase==='certified'&&x.certificationVerified!==true))throw Error('invalid-snapshot');
   paint(x);finished=permanent.has(x.phase);
   if(Number.isSafeInteger(x.refreshAfterMs))delay=Math.min(60000,Math.max(scope==='test'?300:5000,x.refreshAfterMs));
  }catch{
   if(!stopped)status.textContent=accepted?`上次核验：已完成 ${integer.format(accepted.completed)} / ${integer.format(accepted.total)} 个投票站。暂时无法更新。`:'暂时无法核验计票进度，稍后重试。';
  }finally{
   clearTimeout(deadline);controller=null;
   if(!stopped&&!finished&&!doc.hidden)timer=setTimeout(tick,delay);
  }
 }
 const visibility=()=>{if(doc.hidden){clearTimeout(timer);controller?.abort();}else tick();};
 doc.addEventListener('visibilitychange',visibility);void tick();
 const stop=()=>{stopped=true;clearTimeout(timer);controller?.abort();doc.removeEventListener('visibilitychange',visibility);};
 window.addEventListener('pagehide',stop,{once:true});
 return stop;
}
const root=document.getElementById('count-view');
if(root && root.dataset.manual!=='true'){
 const params=new URLSearchParams(location.search),id=params.getAll('id').length===1?params.get('id'):'';
 createStationView({id,load:async signal=>{
  const res=await fetch('/api/governance/referendums/'+encodeURIComponent(id)+'/progress',
   {headers:{Accept:'application/json'},cache:'no-store',credentials:'same-origin',redirect:'error',signal});
  if(!res.ok)throw Error('unavailable');return res.json();
 }});
}
