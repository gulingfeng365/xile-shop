const $=k=>document.getElementById(k);
const api='/api/world/npc-polls';
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const opt=(id,text)=>{const o=el('option',text);o.value=id;return o};
const date=d=>new Date(d*86400000).toISOString().slice(0,10);
const ratio=(a,b)=>b?a+' / '+b+'（'+(100*a/b).toFixed(1)+'%）':'无可用分母';
const sources={none:'合成基线',partial:'部分时段',full:'全天结算'};
const keys=['yes','no','unsure','refused'],labels=['赞成','反对','未决定','拒答'],colors=['#1a7563','#d56541','#e4b53f','#8a999f'];
let data=null,busy=false,pending=null,phase=0,controller;
function note(msg,bad=false){$('status').textContent=msg;$('status').className=bad?'bad':''}
function lock(value){
 busy=value;
 document.querySelectorAll('button,input,select').forEach(b=>b.disabled=value);
 if(!busy&&data?.viewer)setup(false);
}
async function load(id='',body=null){
 const ac=controller=new AbortController(),timer=setTimeout(()=>ac.abort(),10000);
 try{
   const r=await fetch(api+(id?'?id='+encodeURIComponent(id):''),{method:body?'POST':'GET',signal:ac.signal,credentials:'same-origin',cache:'no-store',
    headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
   const d=await r.json();
   if(!r.ok||!d.ok){const e=new Error();if(r.status>=400&&r.status<500)e.reason=d.error;throw e}
   return d;
 }finally{clearTimeout(timer)}
}
function count(box,r){
 const t=r.result.total,badges=el('p','','badges');
 for(const label of [date(r.day),sources[r.source],t.sample+' 人'])badges.append(el('span',label));
 const meter=el('div','','meter'),bin=el('div','','bin');
 meter.setAttribute('aria-hidden','true');
 keys.forEach((k,i)=>{
   const bar=el('span');bar.style.width=t[k]*100/t.sample+'%';bar.style.background=colors[i];meter.append(bar);
   const pair=el('div');pair.append(el('strong',t[k]),el('small',labels[i]));bin.append(pair);
 });
 box.append(badges,el('h3',data.questions[r.question]),meter,bin,
    el('p','回复 '+ratio(t.responded,t.sample)+' · 已表态中赞成 '+ratio(t.yes,t.decided),'light'));
}
function drawDetail(check){
 const r=check.report,t=r.result.total,p=$('detail');
 p.hidden=false;p.replaceChildren(el('h2','已按发布时的记录复算'));
 count(p,r);
 p.append(el('p','有活动记录 '+t.withHistory+' 人，其余 '+(t.sample-t.withHistory)+' 人只用合成基线。'),
   el('p','全部样本中赞成 '+ratio(t.yes,t.sample)+'。未决定和拒答都没有计入已表态人数。'));
 const table=el('table'),head=el('tr');
 for(const label of ['分层',...labels])head.append(el('th',label));table.append(head);
 for(const [label,t] of [['居民',r.result.neighbors],['服务',r.result.staff]]){
   const row=el('tr');row.append(el('th',label+' '+t.sample));for(const k of keys)row.append(el('td',t[k]));table.append(row);
 }
 p.append(table,el('p','抽样种子 '+r.result.seed,'light'));
 const frame=el('details');frame.append(el('summary','查看样本与数据快照'));
 for(const member of check.frame){
   const selected=[...r.result.neighbors.ids,...r.result.staff.ids].includes(member.uid);
   frame.append(el('p',member.uid+(selected?' · 入样':' · 未入样')+'｜社交 '+member.social+'、好奇 '+member.curiosity+'、勤勉 '+member.diligence+'；换地点 '+member.moves+' 次，'+(member.late?'有':'无')+'晚间日程。'+(member.acts?'活动 '+member.acts+' 次，其中晚间 '+member.evening+'，值班 '+member.work+'，交流 '+member.met+'，重新安排 '+member.replan+'。':'无活动记录，仅用合成基线。')));
 }
 frame.append(el('p','校验值 '+r.checksum));p.append(frame);
 const link=el('a','这份报告的固定链接','recheck');link.href='/npc-polls?id='+r.id;p.append(link);
 p.focus();p.scrollIntoView({block:'start'});
}
function board(){
 const f=$('filter').value,reports=data.board.filter(r=>!f||f===r.question);
 $('summary').textContent=(reports.length?'共 '+reports.length+' 份。相同日期和题目的样本可能重叠，请勿相加。':'还没有这类报告。')+(data.withheld?' 有 '+data.withheld+' 份核验未通过，暂不展示。':'');
 $('board').replaceChildren();
 for(const r of reports){
   const box=el('div','','card');count(box,r);
   const button=el('button','查看分层并复算');button.type='button';button.onclick=()=>sync(null,r.id);box.append(button);
   $('board').append(box);
 }
}
function setup(reset=true){
 if(!data?.viewer)return;
 if(reset){pending=null;$('consent').checked=false}
 const q=$('question').value,n=Number($('n').value);
 const duplicate=data.mine.find(r=>r.question===q)||data.board.find(r=>r.question===q&&r.n===n&&r.day===data.day&&r.source===data.source);
 $('setup').textContent=duplicate?'已有报告。每位玩家每个游戏日每题只能发起一次，相同方案共用结果。':'同一游戏日每题限发一次。结果发布后不能修改。';
 $('send').disabled=busy||(!duplicate&&!$('consent').checked);
 $('send').textContent=duplicate?'查看已有报告':pending?'重试原调查':'抽样并发布';
 $('consent').disabled=!!duplicate||busy;$('consent').required=!duplicate;
 $('send').dataset.id=duplicate?.id||'';
}
function draw(d){
 const old=$('question').value,filter=$('filter').value;
 const questions=()=>Object.entries(d.questions).map(([q,label])=>opt(q,label));
 $('main').hidden=false;$('launch').hidden=!d.authenticated;$('guest').hidden=d.authenticated;
 $('question').replaceChildren(...questions());$('filter').replaceChildren(opt('','全部话题'),...questions());
 $('basis').textContent=date(d.day)+' · '+sources[d.source]+'。'+({none:'昨日尚无已结算的街坊活动，只用日程和人格。',partial:'只计昨日开班后的活动，其余用合成基线。',full:'使用昨日已结算的活动、日程与人格。'})[d.source];
 if(old)$('question').value=old;$('filter').value=filter;
 if(pending&&(pending.viewer!==d.viewer||pending.day!==d.day||pending.source!==d.source))pending=null;
 $('consent').checked=!!pending;data=d;board();setup(false);
}
function reset(){
 data=null;$('main').hidden=true;$('launch').hidden=true;$('consent').checked=false;
 $('detail').hidden=true;$('detail').replaceChildren();$('board').replaceChildren();
}
async function sync(body=null,id=''){
 if(busy)return;
 const run=++phase;lock(true);note(body?'正在抽样…':'正在核对报告…');
 $('detail').hidden=true;
 try{
  let status='';
  if(body){
   try{const answer=await load('',body);if(run!==phase)return;pending=null;id=answer.report.id;status=answer.replayed?'已核对上次发布。':'调查已发布。'}
   catch(e){if(run!==phase)return;if(!e.reason)throw e;pending=null;status=e.reason}
  }
  const d=await load();if(run!==phase)return;
  draw(d);
  if(id){
   const check=await load(id);if(run!==phase)return;drawDetail(check);
   history.replaceState(null,'','/npc-polls?id='+check.report.id);
  }
  note(status||(pending?'上次提交尚未确认，请核对公示栏。':''));
 }catch(e){
  if(run!==phase)return;
  if(!e.reason)reset();
  note(e.reason||(pending?'发布确认中断，请刷新核对。':'连接中断，请刷新重试。'),true);
 }finally{if(run===phase)lock(false)}
}
$('question').onchange=$('n').onchange=()=>setup();
$('filter').onchange=board;$('consent').onchange=()=>setup(false);
$('launch').onsubmit=e=>{
 e.preventDefault();if(busy||!data?.viewer)return;
 if($('send').dataset.id)return sync(null,$('send').dataset.id);
 if(!$('consent').checked)return;
 const question=$('question').value,n=Number($('n').value);
 if(!pending||pending.question!==question||pending.n!==n)pending={viewer:data.viewer,day:data.day,source:data.source,question,n,publish:true,requestId:crypto.randomUUID()};
 sync(pending);
};
const refresh=()=>sync(null,new URL(location.href).searchParams.get('id')||'');
$('refresh').onclick=refresh;
window.addEventListener('pagehide',()=>{phase++;controller?.abort();pending=null;reset();lock(false)});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
