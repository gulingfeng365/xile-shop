const $=k=>document.getElementById(k),api='/api/world/npc-hearing-brief';
const time=x=>new Date(x+28800000).toISOString().slice(5,16).replace('T',' ');
const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
let data,busy=false;
function draw(d){
 data=d;$('clock').textContent='街区时间 '+time(d.worldMs);
 $('work').hidden=!d.current;$('empty').hidden=!!d.current;
 if(!d.current)return;
 const m=d.meetings.find(x=>x.id===d.current);
 $('meeting').replaceChildren(...d.meetings.map(v=>new Option((v.cutoff<=d.worldMs?'已闭会':'进行中')+' · '+v.site+' · '+time(v.opened),v.id)));
 $('meeting').value=m.id;$('topic').textContent=m.policy;
 $('cutoff').textContent='截止 '+time(m.cutoff)+' · 听证 '+m.id;
 $('sites').textContent='走访点：'+m.stops.map(k=>d.places[k]).join('、');
 const seen=new Set(d.notes.map(r=>r.npc));
 const label=p=>seen.has(p.uid)?'已记录':p.present?'在走访点':time(p.starts);
 const order=p=>seen.has(p.uid)?2:p.present?0:1;
 $('npc').replaceChildren(...d.people.slice().sort((a,b)=>order(a)-order(b)||a.starts-b.starts)
  .map(p=>new Option(label(p)+' · '+p.name+' · '+d.places[p.place],p.uid)));
 $('npc').value=d.chosen;
 $('source').textContent=d.reason||time(d.source.at)+' · '+d.activity[d.source.activity]+' · '+d.source.id;
 $('login').hidden=!!d.session;$('submit').hidden=!d.source||!d.session;$('ask').parentElement.hidden=!d.source;
 $('notes').replaceChildren();
 if(!d.notes.length)$('notes').append(make('p','还没有速记。'));
 for(const n of d.notes.slice().sort((a,b)=>b.recorded-a.recorded)){
  const item=document.createElement('article'),link=make('a',n.name+' · '+n.npc+' ↗');
  link.href='/npc-life?uid='+n.npc;
  item.append(link,make('strong','问'+(n.question==='reach'?'覆盖面':'落实办法')+' · '+d.kinds[n.kind]),
    make('p',n.text),make('small','走访 '+time(n.recorded)+' · '+d.places[n.place]),
    make('small','依据 '+time(n.observed)+' '+d.activity[n.activity]+' · '+n.source+' · H'+n.edition));
  $('notes').append(item);
 }
}
async function call(path,body){
 const r=await fetch(api+path,{cache:'no-store',signal:AbortSignal.timeout(12000),...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const x=await r.json();if(!r.ok)throw Error(x.error||'暂时未能核对。');return x;
}
async function load(meeting='',npc='',body){
 if(busy)return;busy=true;
 const lock=x=>document.querySelectorAll('select,button').forEach(e=>e.disabled=x);lock(true);
 $('status').textContent='正在核对…';
 try{
  const query=new URLSearchParams();if(meeting)query.set('meeting',meeting);if(npc)query.set('npc',npc);
  let msg='';
  if(body){try{const result=await call('',body);msg=result.replayed?'已核对原速记。':'已记下这条 NPC 意见。'}catch(e){msg=e.message+' 请核对下方记录。'}}
  const d=await call(query.size?'?'+query:'');draw(d);$('status').textContent=msg;
  if(d.current)history.replaceState(null,'','/npc-hearing-brief?meeting='+d.current);
 }catch{data=null;$('work').hidden=true;$('empty').hidden=true;$('status').textContent='未能核对近期听证。点「看近况」重新读取。'}
 finally{busy=false;lock(false)}
}
$('meeting').onchange=()=>load($('meeting').value);
$('npc').onchange=()=>load(data.current,$('npc').value);
$('refresh').onclick=()=>load(data?.current||'');
$('submit').onclick=()=>{
 if(data?.session&&data.source)load(data.current,'',{meeting:data.current,npc:data.chosen,source:data.source.id,session:data.session,question:$('ask').value});
};
window.addEventListener('pageshow',e=>{if(e.persisted)load()});
load(new URL(location.href).searchParams.get('meeting')||'');
