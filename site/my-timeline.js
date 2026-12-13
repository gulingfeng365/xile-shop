const $=k=>document.getElementById(k),route='/api/world/my-timeline';
const types=new Set(['all','study','stock','jobs','diary','travel']);
const paths={study:'/school',stock:'/store-shift',jobs:'/jobs',diary:'/neighborhood-diary',travel:'/journeys'};
const fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
let seq=0,controller;
function tag(type,s){const e=document.createElement(type);e.textContent=s;return e;}
async function refresh(){
 const i=++seq;controller?.abort();controller=new AbortController();
 const type=types.has($('kind').value)?$('kind').value:'all';
 $('download').removeAttribute('href');$('status').textContent='正在读取足迹…';
 try{
  const r=await fetch(route+'?type='+type,{signal:controller.signal,credentials:'same-origin',cache:'no-store'});
  const body=await r.json();if(!r.ok||!body.ok)throw Error(body.error||'暂时无法核对足迹。');
  if(i!==seq)return;
  $('login').hidden=body.authenticated;$('history').hidden=!body.authenticated;
  $('events').replaceChildren(...body.events.filter(d=>Number.isSafeInteger(d.worldMs)&&Object.hasOwn(paths,d.type)).map(d=>{
   const row=tag('li','');row.className='record';
   const a=tag('a','查这个来源 ↗');a.href=paths[d.type];
   row.append(tag('small',fmt.format(new Date(d.worldMs))+' · '+d.category),tag('strong',d.fact),a);return row;
  }));
  if(body.authenticated&&body.events.length===0)$('events').append(tag('li','还没有这类已完成的活动。'));
  $('download').href=route+'?type='+type+'&format=csv';$('download').hidden=body.events.length===0;
  $('status').textContent='';
 }catch(e){if(i===seq){$('history').hidden=true;$('events').replaceChildren();$('status').textContent=e.message||'暂时无法核对足迹。';}}
}
$('kind').onchange=refresh;
addEventListener('pageshow',e=>{if(e.persisted)refresh();});
refresh();
