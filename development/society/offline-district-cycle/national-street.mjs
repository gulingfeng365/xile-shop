// Offline observer. The full daily totals come from the simulation. A strip
// of walkers illustrates the clock without assigning coordinates to people.
function runStreet(){
 const byId=id=>document.getElementById(id);
 const rows=JSON.parse(byId('data').textContent);
 const fmt=new Intl.NumberFormat('zh-CN');
 const metrics={population:'人口',worked:'上班人数',commuteLegs:'通勤单程',bought:'购餐量',unmet:'未满足量'};
 const keys=Object.keys(metrics);
 const index=rows.map(r=>[r.name,r.id,r.districtId,r.cityId].join(' ').toLowerCase());
 const stage=byId('stage'),ctx=stage.getContext('2d'),clock=byId('clock');
 let local=rows[0],timer=null;
 function stats(target,row){
  byId(target).replaceChildren(...keys.map(k=>{
   const box=document.createElement('div'),value=document.createElement('strong');
   value.textContent=fmt.format(row[k]);
   box.append(metrics[k],value);
   return box;
  }));
 }
 function draw(){
  const m=Number(clock.value),pad=n=>String(n).padStart(2,'0');
  byId('time').textContent=pad(Math.floor(m/60))+':'+pad(m%60);
  let atWork=0,walking=0,direction=0,phase=0;
  for(let i=0;i<4;i++){
   const n=local.shifts[i],start=480+60*i,end=start+240;
   if(m>=start&&m<end)atWork+=n;
   if(m>=start-30&&m<start){walking=n;direction=1;phase=(m-start+30)/30}
   if(m>=end&&m<end+30){walking=n;direction=-1;phase=(m-end)/30}
  }
  const shopping=m>=1080&&m<1140;
  if(shopping){direction=1;phase=(m-1080)/60}
  const activity=shopping?local.bought:walking,count=Math.min(48,activity);
  byId('activity').textContent='在岗 '+fmt.format(atWork)+' 人　'+(shopping?'购餐时段 · 全日购餐 '+fmt.format(activity)+' 份':
   walking?(direction===1?'上班途中 ':'下班途中 ')+fmt.format(walking)+' 人':'当前无通勤');
  byId('scale').textContent=count?'图中 '+count+' 个行人图标仅示意'+(shopping?'购餐活动，不代表独立顾客数。':'通勤方向，实际模拟人数见上方。'):'此时段没有对应的街面活动。';
  const night=m<360||m>=1080;
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
  function label(x,y,text){ctx.fillStyle='white';ctx.font='bold 23px sans-serif';ctx.textAlign='center';ctx.fillText(text,x,y)}
  rect(0,0,960,300,night?'#1e3448':'#d0e7e4');
  dot(326,48,23,night?'#fff5cd':'#ffc45c');
  for(let i=0;i<30;i++)rect(i*33,74+i%5*8,30,70,night?'#355268':'#aecfca');
  rect(0,128,960,172,night?'#76848a':'#e8dcc8');
  for(const [x,color,name] of [[32,'#a45237','住宅'],[392,'#287561','食品店'],[752,'#39577a','工作地点']]){
   rect(x,43,176,88,color);rect(x-6,35,188,9,color);label(x+88,75,name);
   rect(x+67,86,42,45,'#203341');
   for(const pos of [16,126])rect(x+pos,87,34,26,night?'#fdd491':'#e9f8f8');
  }
  const dest=shopping?480:840,origin=120;
  rect(origin,154,dest-origin,2,'#aeaa95');
  for(let i=0;i<count;i++){
   const u=(phase+i*.618034)%1;
   const x=origin+(dest-origin)*(direction===1?u:1-u),y=164+i%4*29;
   const d=Math.sin(i+m)*3;
   rect(x-4+d,y+9,3,6,'#152f3e');rect(x+1-d,y+9,3,6,'#152f3e');
   rect(x-6,y-4,12,14,['#b14a29','#185668','#095741','#70415b','#314173'][i%5]);
   dot(x,y-9,5,'#945134');dot(x+direction,y-8,4,'#f8c395');
  }
  rect(0,274,960,26,'#50636a');
  for(let x=10;x<960;x+=52)rect(x,286,28,2,'#eee9d6');
 }
 function select(row){
  local=row;
  byId('place').textContent=row.name;
  byId('detail').textContent=row.id+' · '+row.districtId+' · 地图中心 '+row.center.map(x=>x.toFixed(2)).join(' / ');
  stats('local',row);draw();
 }
 function search(){
  const terms=byId('search').value.trim().toLowerCase().split(/\s+/);
  const hits=rows.filter((_,i)=>terms.every(s=>index[i].includes(s)));
  byId('count').textContent=fmt.format(hits.length)+' 个聚居点';
  const totals=Object.fromEntries(keys.map(k=>[k,0]));
  for(const r of hits)for(const k of keys)totals[k]+=r[k];
  stats('summary',totals);
  const list=byId('list');
  list.replaceChildren(...hits.map((r,i)=>new Option(r.name+' · '+r.id,i)));
  byId('scene').hidden=!hits.length;
  byId('empty').hidden=!!hits.length;
  list.onchange=()=>{if(hits[list.selectedIndex])select(hits[list.selectedIndex])};
  if(hits.length){list.selectedIndex=0;select(hits[0])}
 }
 byId('search').oninput=search;
 clock.oninput=draw;
 byId('play').onclick=()=>{
  if(timer!==null){clearInterval(timer);timer=null}
  else timer=setInterval(()=>{clock.value=(Number(clock.value)+1)%1440;draw()},160);
  byId('play').textContent=timer===null?'播放':'暂停';
 };
 for(const b of document.querySelectorAll('[data-minute]'))b.onclick=()=>{clock.value=b.dataset.minute;draw()};
 search();
}

export function streetHtml(rows){
 if(!Array.isArray(rows)||!rows.length)throw new TypeError('missing settlement rows');
 const ids=new Set();
 const data=rows.map(({id,name,districtId,cityId,center,population,worked,bought,unmet,commuteLegs,shifts})=>{
  if(![id,name,districtId,cityId].every(x=>typeof x==='string'&&x.trim())||ids.has(id)||
    !Array.isArray(center)||center.length!==2||!center.every(Number.isFinite)||
    ![population,worked,bought,unmet,commuteLegs].every(n=>Number.isSafeInteger(n)&&n>=0)||worked>population)
   throw new TypeError('invalid or duplicate settlement');
  const groups=shifts??[0,1,2,3].map(i=>Math.floor((worked+3-i)/4));
  if(!Array.isArray(groups)||groups.length!==4||!groups.every(n=>Number.isSafeInteger(n)&&n>=0)||
    groups.reduce((n,v)=>n+v,0)!==worked)throw new TypeError('invalid shift totals');
  ids.add(id);
  return {id,name,districtId,cityId,center,population,worked,bought,unmet,commuteLegs,shifts:groups};
 });
 const payload=JSON.stringify(data).replaceAll('<','\\u003c');
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>全国居民工作日 · 街面模拟</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1050px;padding:24px;background:#f4f3ec;color:#183731;font:16px/1.6 system-ui,sans-serif}
h1,h2{margin:0}p{margin:.4em 0 .9em}small,#detail,#scale{color:#55645e;overflow-wrap:anywhere}
input,select,button{font:inherit;max-width:100%;padding:8px;border:1px solid #99aaa1;border-radius:6px;background:white;color:inherit}
input,select,canvas{display:block;width:100%}button{cursor:pointer;padding:6px 12px}#play{background:#176450;color:white}
.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:8px;margin:12px 0}
.metrics div{padding:8px 12px;background:#fff;border-radius:8px;font-size:14px}strong{display:block;font-size:21px;font-variant-numeric:tabular-nums}
#summary div{background:#184d43;color:#e7f6ec}#time{font-size:24px;font-weight:700;font-variant-numeric:tabular-nums}
nav{display:flex;align-items:center;flex-wrap:wrap;gap:8px}#scene{margin-top:18px}canvas{border-radius:12px}
#clock{accent-color:#176450;padding:0}#activity{font-weight:600}#place{overflow-wrap:anywhere}
@media(max-width:550px){body{padding:12px}.metrics{grid-template-columns:repeat(2,1fr)}button{padding:5px 9px}}
</style><body>
<h1>全国居民工作日</h1><p>离线模拟 · 每日合计来自聚居点模型。街面为匿名示意，不使用真人资料或实际路网。</p>
<label for="search">按聚居点名称、城市编号、区编号或地点编号检索</label>
<input type="search" id="search" placeholder="留空查看全国汇总">
<p>检索范围的全日合计 · <span id="count"></span></p>
<div id="summary" class="metrics"></div>
<select aria-label="选择聚居点" id="list"></select><p id="empty" hidden>没有匹配的地点，请调整检索条件。</p>
<section id="scene"><h2 id="place"></h2><small id="detail"></small>
<div id="local" class="metrics"></div>
<nav><output id="time" for="clock"></output><button id="play">播放</button>
<button data-minute="465">上班</button><button data-minute="735">返程</button><button data-minute="1110">购餐</button></nav>
<input id="clock" type="range" min="0" max="1439" step="1" value="465" aria-label="一天中的分钟">
<p id="activity"></p><canvas id="stage" width="960" height="300" aria-label="住宅、食品店与工作地点之间的街面示意"></canvas>
<p id="scale"></p><small>四组居民分别在 8、9、10、11 时开工。每班工作四小时，往返各半小时。18 至 19 时显示购餐活动。拖动时间轴可逐分钟查看。</small></section>
<script type="application/json" id="data">${payload}</script><script>(${runStreet.toString()})();</script></body></html>`;
}
