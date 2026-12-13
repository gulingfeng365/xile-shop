const $=id=>document.getElementById(id);
const endpoint='/api/world/research-room';
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const tabs=['mine','queue','checks'],day=d=>new Date(d*86400000).toISOString().slice(0,10);
const date=t=>new Date(t+28800000).toISOString().slice(0,16).replace('T',' ');
const delta=s=>100*(s.target-s.compare)/s.n;
const pct=(n,N)=>(100*n/N).toFixed(1)+'%';
const plan={target:'reading',compare:'archive',period:'day',method:'district',n:30,seed:127};
let data=null,tab='mine',busy=false,retry=null,seq=0,abort=null;
function clear(){
 data=null;
 $('work').hidden=$('guest').hidden=true;
 $('board').replaceChildren();$('summary').replaceChildren();$('clock').textContent='街区时间';
}
function lock(on){
 busy=on;$('work').setAttribute('aria-busy',String(on));
 for(const b of document.querySelectorAll('button,select,input')){
   if(on){b.dataset.was=String(b.disabled);b.disabled=true}
   else if(b.hasAttribute('data-was')){b.disabled=b.dataset.was==='true';delete b.dataset.was}
 }
}
function note(msg,bad=false){$('msg').className=bad?'bad':'';$('msg').textContent=msg}
function post(body){
 if(busy||!data?.authenticated)return;
 const key=JSON.stringify(body);if(key!==retry?.key)retry={key,body:{...body,requestId:crypto.randomUUID()}};
 sync(retry.body);
}
function action(text,body,confirmText=''){
 const b=node('button',text,'primary');b.type='button';b.dataset.action=body.action;
 b.onclick=()=>{if(!confirmText||confirm(confirmText))post(body)};return b;
}
function form(){
 const f=node('form'),s=$('summary');
 s.append(node('h2','比较两处场所'),node('p','统计计划到访的人数，不是实际客流。同一人可以两边都去。','sub'),f);
 function select(name,label,dict){
   const l=node('label',label),n=node('select');n.name=name;
   for(const [k,v] of Object.entries(dict)){const o=node('option',v);o.value=k;o.selected=String(plan[name])===k;n.append(o)}
   n.onchange=()=>{plan[name]=name==='n'?+n.value:n.value};l.append(n);f.append(l);
 }
 select('target','调查场所',data.places);select('compare','对照场所',data.places);
 select('period','时间段',{day:'全天',morning:'上午 · 00 至 12 时',afternoon:'下午 · 12 至 18 时',evening:'晚间 · 18 至 24 时'});
 select('method','抽样方式',data.methods);select('n','样本量',Object.fromEntries(data.sizes.map(n=>[n,n+' 人'])));
 const lab=node('label','抽样种子 · 1 至 999999'),seed=node('input');seed.type='number';seed.inputMode='numeric';seed.name='seed';seed.required=true;seed.min=1;seed.max=999999;seed.value=String(plan.seed);seed.oninput=()=>{plan.seed=seed.valueAsNumber};lab.append(seed);
 const ok=node('button','冻结方案并抽样','primary');ok.id='sample';ok.disabled=!data.remaining;
 const warn=node('p','','sub');warn.setAttribute('role','alert');
 f.append(lab,node('p','同一天、同一方案和种子可重现样本。分层按居住区 2:1 分配，均不放回。','sub'),warn,ok);
 f.onsubmit=e=>{e.preventDefault();if(plan.target===plan.compare){warn.textContent='请选两个不同的场所。';return}post({action:'run',...plan})};
 s.append(node('p','今天还能调查 '+data.remaining+' 次。','sub'));
}
function bars(r,x){
 const fig=node('figure');
 for(const k of ['target','compare']){
   const title=data.places[r.plan[k]],bar=node('progress');
   bar.max=x.n;bar.value=x[k];bar.setAttribute('aria-label',title+'计划到访人数');
   fig.append(node('p',title+' · '+x[k]+' / '+x.n+' 人，'+pct(x[k],x.n)),bar);
 }
 return fig;
}
function card(r){
 const z=node('section','','paper'),p=r.plan,{sample:a,population:b}=r.original;
 const display=s=>delta(s).toFixed(1)+' 个百分点';
 const summary=x=>[x.target,x.compare,x.both,x.neither].join(' / ');
 const tag=r.verified?r.matched?'复现一致':'复现有差异':r.published?'等待复现':'仅自己可见';
 z.append(node('span',tag,'tag'),node('h3',data.places[p.target]+' 与 '+data.places[p.compare]),
 node('p',day(r.day)+' · '+data.periods[p.period][0]+' · '+data.methods[p.method]+' · '+p.n+' 人 · 种子 '+p.seed,'sub'),
 bars(r,a),node('p','样本差值 '+display(a)+'。全体 150 人中，分别是 '+b.target+' 人和 '+b.compare+' 人，差值 '+display(b)+'。'),
 node('p','样本差值减去总体差值：'+(delta(a)-delta(b)).toFixed(1)+' 个百分点。','sub'));
 if(r.verified){
   z.append(node('p','样本计数：调查 / 对照 / 两处都去 / 两处都不去','sub'),
   node('p','原始 '+summary(a)+'，重跑 '+summary(r.rerun.sample)+'。'));
 }
 const d=node('details');
 d.append(node('summary','查看冻结数据与算法'),node('p',p.version+' · '+p.protocol+' · Mulberry32 随机数，Fisher–Yates 不放回。居住区分层时先常住区，后对练区。'),
 node('p','样本中对练区 '+a.arena+' 人，常住区 '+(a.n-a.arena)+' 人。NPC 编号：'),
 node('code',r.original.ids.map(v=>String(v).padStart(3,'0')).join(' ')),
 node('p','按 NPC-001 至 150 排列：0 都不去，1 仅调查场所，2 仅对照场所，3 两处都去。'),
 node('code',r.frame),node('p','方案与结果校验值 · SHA-256'),node('code',r.checksum));
 z.append(d);
 if(tab==='mine'&&!r.published){
   if(data.waiting<2)z.append(action('匿名提交复现',{action:'publish',paper:r.paper},'把方案、种子、日期和游戏日程数据交给街坊复现？不显示署名，提交后无法收回。'));
   else z.append(node('p','已有两份调查等待复现。','sub'));
 }
 if(tab==='queue'&&data.checkLeft)z.append(action('按冻结方案重跑',{action:'verify',paper:r.paper}));
 return z;
}
function paint(){
 $('clock').textContent='同步于 '+date(data.worldMs)+' · UTC+8';
 $('work').hidden=!data.authenticated;$('guest').hidden=data.authenticated;
 const s=$('summary'),b=$('board');s.replaceChildren();b.replaceChildren();
 if(!data.authenticated){tab='mine';return}
 for(const id of tabs)$(id).setAttribute('aria-pressed',String(tab===id));
 if(tab==='mine')form();
 else s.append(node('h2','重跑别人的调查'),node('p','使用对方冻结的街区日程、方法和种子，重新抽取样本并核对编号、计数和校验值。'),
 node('p','每项调查由另一位玩家复现一次。结果只反映计算能否重现，不是同行评审。','sub'),node('p','今天还能复现 '+data.checkLeft+' 次。'));
 b.append(node('h2',{mine:'最近的调查',queue:'街坊提交的调查',checks:'我复现的调查'}[tab]),
 node('p',{mine:'保留最近十二份。调查取提交当日的 150 名 NPC 日程，只要计划与时段有交集就计入该场所。',queue:'按提交顺序显示前六份，不含自己的调查。',checks:'按重跑时间显示最近八份。'}[tab],'sub'));
 if(data[tab].length)b.append(...data[tab].map(card));
 else b.append(node('p',{mine:'选两个场所，抽一组街坊看看。',queue:'暂时没有其他玩家提交的调查。',checks:'你还没有重跑过调查。'}[tab]));
}
async function request(body){
 abort=new AbortController();const timer=setTimeout(()=>abort?.abort(),10000);
 try{
   const r=await fetch(endpoint,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},credentials:'same-origin',cache:'no-store',signal:abort.signal,body:body?JSON.stringify(body):undefined});
   const d=await r.json();if(!r.ok||!d.ok){
     const e=new Error();if(r.status>=400&&r.status<500)e.reason=d.error||'请求未完成。';throw e;
   }
   return d;
 }finally{clearTimeout(timer)}
}
async function sync(body){
 if(busy)return;
 const run=++seq;lock(true);let msg='',bad=false;
 note(body?'正在核对…':'');
 try{
   if(body){
     try{
       await request(body);
       msg={run:"调查已保存。",publish:"已匿名提交。",verify:"已按原方案重跑，结果见复现记录。"}[body.action];
       retry=null;
       if(body.action==='verify')tab='checks';
     }catch(e){if(!e.reason)throw e;retry=null;bad=true;msg=e.reason}
   }
   if(run!==seq)return;
   const next=await request();if(run!==seq)return;
   if(!next.authenticated){retry=null;msg=''}
   data=next;paint();note(msg,bad);
   if(body&&!bad)$('board').scrollIntoView();
 }catch{
   if(run!==seq)return;
   clear();note(msg?msg+' 请刷新查看。':body?'还没收到确认，请先刷新查看结果。':'科研台暂时没连上，请刷新。',true);
 }finally{if(run===seq)lock(false)}
}
$('refresh').onclick=()=>sync();
for(const id of tabs)$(id).onclick=()=>{if(!busy&&data){tab=id;note('');paint()}};
window.addEventListener('pagehide',()=>{seq++;abort?.abort();lock(false);clear()});
window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)sync()});
sync();
