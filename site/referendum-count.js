const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const STATION=/^[A-Za-z0-9_-]{1,64}$/;
const afterClose=new Set(['counting','counted-awaiting-certification','certified']);
const messages={scheduled:'投票尚未开始。',open:'正在投票，截止后公布计票。','awaiting-close':'投票已截止，等待核验。',counting:'正在核验各投票站。','counted-awaiting-certification':'计票完成，等待正式确认。',certified:'结果已确认。',cancelled:'本场公投已撤销。'};
const integer=new Intl.NumberFormat('zh-CN');
const ratio=new Intl.NumberFormat('zh-CN',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const elem=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
const voterKeys=['registered','cast','valid','yes','no','invalid','blank','abstain'];
const outcomeNames={'no-valid-ballots':'没有有效票',pass:'通过','does-not-pass':'未通过'};
// The two sources are never weighted. Do not infer the national result from
// the subset of stations that passed the public disclosure threshold.
function publicSummary(x){
 if(!afterClose.has(x.phase))return null;
 const disclosure=x.disclosure,final=x.phase==='certified';
 const box=elem('section','');
 box.id='national-result';
 if(disclosure!==undefined){
  // The C38 server owns the privacy cohort. Never compute totals or infer
  // a hidden vote by subtracting the public subset of station reports.
  if(final?!['full','combined-only','withheld'].includes(disclosure):disclosure!=='station-only')
   throw Error('invalid-disclosure-phase');
  if(disclosure!=='full'&&(x.player!==null||x.politicalNpc!==null))throw Error('unexpected-group-disclosure');
  if(disclosure==='station-only'||disclosure==='withheld'){
   if(x.outcome!==null||x.combined!==null)throw Error('unexpected-national-disclosure');
   box.append(elem('h2',final?'全国结果已认证':x.phase==='counting'?'计票中':'计票完成，等待确认'),
    elem('p',final?'为保护秘密投票，不公开全国票数、表决结论及分组数据。':'目前只公布核验通过且符合保密要求的投票站。'));
   return box;
  }
 }
 const complete=x.phase!=='counting';
 const sides=[x.player,x.politicalNpc];
 const known=(v,limit)=>voterKeys.every(k=>count(v?.[k],limit))&&
  v.yes+v.no===v.valid&&v.valid+v.invalid+v.blank===v.cast&&
  (complete?v.cast+v.abstain===v.registered:v.cast+v.abstain<=v.registered);
 const pending=v=>!complete&&count(v?.registered,100000000)&&voterKeys.slice(1).every(k=>v[k]===null);
 const showGroups=disclosure!=='combined-only';
 if(showGroups&&!sides.every(v=>known(v,100000000)||pending(v)))throw Error('invalid-group-counts');
 const total=x.combined;
 if(complete&&(!known(total,200000000)||(showGroups&&!voterKeys.every(k=>total[k]===sides[0][k]+sides[1][k]))))throw Error('unbalanced-national-count');
 if(final&&x.outcome!==(total.valid===0?'no-valid-ballots':total.yes>total.no?'pass':'does-not-pass'))throw Error('invalid-outcome');
 const outcome=x.phase==='certified'?'全国结果 · '+outcomeNames[x.outcome]:complete?'全国合计 · 等待确认':'已核验票数 · 非最终结果';
 box.append(elem('h2',outcome));
 function line(label,v) {
  if(pending(v))return elem('p',label+'：等待计票');
  const f=n=>integer.format(n),share=n=>v.valid?'（'+ratio.format(n/v.valid)+'）':'';
  const text=label+'：赞成 '+f(v.yes)+share(v.yes)+'，反对 '+f(v.no)+share(v.no)+'，有效 '+f(v.valid)+'，无效 '+f(v.invalid)+'，空白 '+f(v.blank)+'。';
  return elem('p',text);
 }
 if(complete){
  box.append(line('合计',total),elem('p','登记 '+integer.format(total.registered)+' 人，已投 '+integer.format(total.cast)+' 人，投票率 '+(total.registered?ratio.format(total.cast/total.registered):'—')+'。'));
 }
 if(showGroups)box.append(line('玩家',sides[0]),line('NPC',sides[1]));
 else box.append(elem('p','为保护秘密投票，不公开各类选民的分项票数。'));
 return box;
}
export function createStationView({load,id,scope='official',doc=document}){
 const status=doc.getElementById('count-status'),list=doc.getElementById('station-list'),meter=doc.getElementById('count-meter');
 if(typeof id!=='string'||!ID.test(id)||typeof load!=='function') {status.textContent='请从公投公告进入计票页。';return ()=>{};}
 let timer,controller,stopped=false,accepted=null,finished=false;
 let summary=null,sealed=null,followups=0,protectedFeed=false;
 const joint=scope==='official'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id);
 const controls=doc.getElementById('station-controls'),query=doc.getElementById('station-query');
 const prev=doc.getElementById('station-prev'),next=doc.getElementById('station-next'),range=doc.getElementById('station-range');
 const pageSize=24;
 let page=0,rows=[],lastKey=null;
 function drawPage(){
  const term=query?.value?.trim().toUpperCase()||'';
  const matches=term?rows.filter(row=>row.id.toUpperCase().includes(term)):rows;
  page=Math.min(page,Math.max(0,Math.ceil(matches.length/pageSize)-1));
  const start=page*pageSize,shown=controls?matches.slice(start,start+pageSize):matches;
  if(controls){
   controls.hidden=rows.length===0;
   prev.disabled=page===0;
   next.disabled=start+pageSize>=matches.length;
   const label=matches.length?('第 '+(start+1)+'–'+(start+shown.length)+' 站，共 '+integer.format(matches.length)+' 站'):'没有匹配的投票站';
   if(range.textContent!==label)range.textContent=label;
  }
  const key=JSON.stringify(shown.map(r=>[r.id,r.turnoutBp,r.yesShareBp,r.noShareBp,r.valid]));
  if(key===lastKey)return;
  const nodes=[];
  for(const row of shown){
   const card=elem('li','');card.append(elem('h3','投票站 '+row.id));
   const values=elem('dl','');
   for(const [key,value] of [['投票率',ratio.format(row.turnoutBp/10000)],['赞成',ratio.format(row.yesShareBp/10000)],['反对',ratio.format(row.noShareBp/10000)],['有效票',integer.format(row.valid)]]){
    const pair=elem('div','');pair.append(elem('dt',key),elem('dd',value));values.append(pair);
   }
   card.append(values);nodes.push(card);
  }
  list.replaceChildren(...nodes);lastKey=key;
 }
 function resetStations(){
  rows=[];lastKey=null;page=0;list.replaceChildren();meter.hidden=true;
  if(controls){controls.hidden=true;query.value='';range.textContent='';}
 }
 const filter=()=>{page=0;drawPage();};
 const back=()=>{page=Math.max(0,page-1);drawPage();if(prev.disabled)next.focus();};
 const forward=()=>{page++;drawPage();if(next.disabled)prev.focus();};
 query?.addEventListener?.('input',filter);
 prev?.addEventListener?.('click',back);
 next?.addEventListener?.('click',forward);
 function paint(x){
  const phase=x.phase;
  if(!afterClose.has(phase)){
   if(accepted&&phase!=='cancelled')throw Error('outdated-phase');
   status.textContent=messages[phase];resetStations();return;
  }
  const s=x.stations;
  if(!s){
   if(x.disclosure!==undefined){
    status.textContent='投票站进度尚未核实。';resetStations();return;
   }
   status.textContent=accepted?'投票站暂未更新，保留上次进度。':'投票站数据暂不可用。';
   if(!accepted)resetStations();
   return;
  }
  const {total,completed,results}=s;
  if(!count(total,5000)||total<1||!count(completed,total)||!Array.isArray(results)||results.length>completed)throw Error('invalid-tally');
  const seen=new Set();
  for(const row of results){
   if(!row||typeof row.id!=='string'||!STATION.test(row.id)||seen.has(row.id)||![row.turnoutBp,row.yesShareBp,row.noShareBp].every(n=>count(n,10000))
     ||row.yesShareBp+row.noShareBp!==10000||!count(row.valid,200000000)||row.valid<10||!count(row.cast,200000000)||row.valid>row.cast)throw Error('invalid-station');
   seen.add(row.id);
  }
  if(accepted&&(accepted.total!==total||completed<accepted.completed))throw Error('outdated-station-count');
  accepted={total,completed};
  status.textContent=`已完成 ${integer.format(completed)} / ${integer.format(total)} 个投票站。${messages[phase]}`;
  if(x.disclosure!==undefined&&results.length<completed)status.textContent+=' 部分投票站明细不公开。';
  meter.max=total;meter.value=completed;meter.hidden=false;rows=results;drawPage();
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
   if(sealed&&x.phase!=='certified')throw Error('regressed-phase');
   if(protectedFeed&&x.disclosure===undefined)throw Error('missing-disclosure-policy');
   const panel=joint?publicSummary(x):null;
   // A verified, withheld certificate can later supply totals once its
   // complementary station evidence arrives. A public result cannot change.
   if(sealed&&sealed.text!==panel?.textContent&&
      !(sealed.withheld&&['combined-only','full'].includes(x.disclosure)))throw Error('changed-result');
   paint(x);
   // Only a verified status transition may prompt an eligibility refresh.
   if(joint){
    const host=doc.getElementById('count-view');
    if(host && host.dataset.manual!=='true' && host.dataset.officialPhase!==x.phase){
     host.dataset.officialPhase=x.phase;
     host.dispatchEvent(new CustomEvent('xile-official-phase',{detail:{id}}));
    }
   }
   if(panel){
    if(summary)summary.replaceWith(panel);else (controls||list).before(panel);
    summary=panel;
   }else if(summary){summary.remove();summary=null;}
   if(joint&&x.disclosure!==undefined)protectedFeed=true;
   if(x.phase==='certified')sealed={text:panel?.textContent,withheld:x.disclosure==='withheld'};
   finished=x.phase==='cancelled'||(x.phase==='certified'&&x.stations!=null&&accepted?.completed===accepted?.total);
   if(Number.isSafeInteger(x.refreshAfterMs))delay=Math.min(60000,Math.max(scope==='test'?300:5000,x.refreshAfterMs));
  }catch{
   if(!stopped)status.textContent=accepted?`上次核验：已完成 ${integer.format(accepted.completed)} / ${integer.format(accepted.total)} 个投票站。暂时无法更新。`:'暂时无法核验计票进度，稍后重试。';
  }finally{
   clearTimeout(deadline);controller=null;
   // Certification and the independently signed station feed can arrive
   // separately. Back off and bound follow-up reads even if the feed fails.
   if(!stopped&&!finished&&!doc.hidden&&sealed!==null){
    if(followups>=8){finished=true;status.textContent+=' 自动更新已暂停，请刷新查看投票站进度。';}
    else delay=Math.max(delay,Math.min(60000,5000*2**followups++));
   }
   if(!stopped&&!finished&&!doc.hidden)timer=setTimeout(tick,delay);
  }
 }
 const visibility=()=>{if(doc.hidden){clearTimeout(timer);controller?.abort();}else tick();};
 doc.addEventListener('visibilitychange',visibility);void tick();
 const stop=()=>{query?.removeEventListener?.('input',filter);prev?.removeEventListener?.('click',back);next?.removeEventListener?.('click',forward);stopped=true;clearTimeout(timer);controller?.abort();doc.removeEventListener('visibilitychange',visibility);};
 window.addEventListener('pagehide',stop,{once:true});
 return stop;
}
const root=document.getElementById('count-view');
if(root && root.dataset.manual!=='true'){
 const params=new URLSearchParams(location.search),id=params.getAll('id').length===1?params.get('id'):'';
 const start=()=>createStationView({id,load:async signal=>{
  const res=await fetch('/api/governance/referendums/'+encodeURIComponent(id)+'/progress',
   {headers:{Accept:'application/json'},cache:'no-store',credentials:'same-origin',redirect:'error',signal});
  if(res.status!==200||!/^application\/json\b/i.test(res.headers.get('content-type')||''))throw Error('unavailable');return res.json();
 }});
 start();
 window.addEventListener('pageshow',event=>{if(event.persisted)start();});
}

