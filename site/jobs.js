const $=id=>document.getElementById(id),endpoint='/api/world/jobs';
const el=(tag,value='',className='')=>{
  const n=document.createElement(tag);if(value!=='')n.textContent=value;if(className)n.className=className;return n;
};
const link=(text,href,cls='')=>{
  const n=el('a',text,cls);n.href=href;return n;
};
const btn=(text,fn,cls='')=>{
  const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;
};
const select=(title,items,current,onChange,id)=>{
  const label=el('label',title),s=el('select');s.id=id;
  for(const [value,name] of items)s.add(new Option(name,value,false,value===current));
  s.onchange=()=>onChange(s.value);label.append(s);return label;
};
const pad=n=>String(n).padStart(2,'0');
const time=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
const labels={open:'可申请',study:'待补课',left:'已退出',accepted:'已加入'};
const details={
  map:['制图 · 交通线网','街坊想从哪儿出发？按班表挑选出发时段和换乘方案，制作可查阅的图卡。','须先完成银杏路生活课；未结课可先留申请。'],
  archive:['档案 · 目录检索','从待编目的图卡中选一张，核对站点、交通方式与换乘次数，归入合适的专题。','登录即可加入。有街坊交图后可以开工，也可编自己的图。']
};
let state,controller,sequence=0,busy=false,tab='map',limit=6;
let topic='all',end='all',start='6',from='bus',design='',archive='',category='direct';
let pending=new Map();
function notice(text='',bad=false){
  $('status').textContent=text;$('status').dataset.error=String(bad);
}
function lock(flag){
  busy=flag;$('desk').inert=flag;$('desk').setAttribute('aria-busy',String(flag));$('refresh').disabled=flag;
}
function reset(){
  state=null;pending.clear();$('desk').hidden=true;
  for(const id of ['positions','tabs','project','wall','filters'])$(id).replaceChildren();
  $('query').value='';$('date').textContent='';$('count').textContent='';
  topic='all';end='all';limit=6;tab='map';design='';archive='';category='direct';from='bus';start='6';
}
function cardTitle(t){
  return state.stops[t.legs[0].from]+' → '+state.stops[t.legs.at(-1).to];
}
function describe(t){
  return time(t.legs[0].leave)+'  '+cardTitle(t)+' · '+t.legs.map(l=>l.line).join('/');
}
function preview(t){
  const box=el('article','','ticket'),head=el('div','','row'),first=t.legs[0],last=t.legs.at(-1);
  head.append(el('h3',cardTitle(t)),el('span',(last.arrive-first.leave)+' 分钟','badge'));
  box.append(head);const list=el('ol');
  for(const [n,l] of t.legs.entries()){
    const row=el('li'),code=el('b',l.line),detail=el('div',state.stops[l.from]+' → '+state.stops[l.to]);
    code.dataset.mode=l.line[0];
    detail.append(el('span',time(l.leave)+' – '+time(l.arrive)+(n?' · 换乘等候 '+(l.leave-t.legs[n-1].arrive)+' 分钟':''),'when'));
    row.append(code,detail);list.append(row);
  }
  box.append(list);
  return box;
}
function findJobs(){
  const box=$('positions');box.replaceChildren();
  const q=$('query').value.trim();
  for(const job of ['map','archive']){
    const role=state.states[job],info=details[job],title=state.names[job];
    if(q&&![...info,title].join(' ').includes(q))continue;
    const active=role.status==='accepted',late=role.status==='study';
    const filled=state.works.filter(x=>job==='map'||x.topic).length>=state.capacity;
    const row=el('article'),heading=el('div','','row'),badge=el('span',!active&&filled?'本期已满':labels[role.status],'badge');
    badge.dataset.status=role.status;
    heading.append(el('span',info[0],'meta'),badge);
    row.append(heading,el('h3',title),el('p',info[1]));
    if(!active)row.append(el('p',info[2],'muted'));
    if(role.updatedAt)row.append(el('span','状态更新于 '+stamp(role.updatedAt),'stamp'));
    if(job==='map'&&state.authenticated&&!active&&!filled){
      if(!state.courseComplete)row.append(link('去银杏中学上课 ↗','/school'));
      else row.append(el('p','生活课已结课，可以提交。','muted'));
    }
    if(active)row.append(el('p','你已'+(job==='map'?'交图 ':'编目 ')+state.works.filter(w=>job==='map'?w.mine:w.filedByMe).length+' 张。','muted'));
    const controls=el('div','','actions');
    if(!state.authenticated&&!filled)controls.append(link('登录后申请 ↗','/account#desk','button'));
    if(state.authenticated&&!active&&!filled&&(!late||state.courseComplete)){
      const b=btn(late?'重新提交申请':'申请加入',()=>write('apply',job),'primary');b.id='apply-'+job;controls.append(b);
    }
    if(active){
      const b=btn('开始工作',()=>{tab=job;workspace();jump('studioTitle')},'primary');b.id='work-'+job;controls.append(b);
    }
    if(active||late){
      const b=btn(active?'退出岗位':'撤回申请',()=>{
        controls.replaceChildren(btn('确认'+b.textContent,()=>write('leave',job)),btn('取消',findJobs,'flat'));
        controls.querySelector('button').focus();
      },'flat');b.id='leave-'+job;controls.append(b);
    }
    if(controls.childElementCount)row.append(controls);
    box.append(row);
  }
  if(!box.childElementCount)box.append(el('p','没有符合条件的岗位，试试更短的关键词。','muted'));
}
function workshop(){
  const box=$('project');box.replaceChildren();
  const submitted=new Set(state.works.map(w=>w.id));
  const open=state.templates.filter(t=>!submitted.has(t.id));
  if(!open.length){box.append(el('p','本期线路已经全部上墙。'));return}
  if(!open.some(t=>t.start===Number(start)))start=String(open[0].start);
  const group=open.filter(t=>t.start===Number(start));
  const sources=Object.entries(state.stops).filter(([s])=>group.some(t=>t.legs[0].from===s));
  if(!sources.some(([s])=>s===from))from=sources[0][0];
  const options=group.filter(t=>t.legs[0].from===from).sort((a,b)=>a.legs.length-b.legs.length||a.legs.at(-1).arrive-b.legs.at(-1).arrive);
  if(!options.some(t=>t.id===design))design=options[0].id;
  const t=options.find(t=>t.id===design),controls=el('div','','selectors');
  controls.append(
    select('出发时段',[6,12,18].filter(h=>open.some(t=>t.start===h)).map(h=>[String(h),time(h*60)+' 起']),start,v=>{start=v;workshop()},'slot'),
    select('起点',sources,from,v=>{from=v;workshop()},'from'),
    select('目的地与走法',options.map(t=>[t.id,state.stops[t.legs.at(-1).to]+' · '+t.legs.map(l=>l.line).join(' / ')+' · '+time(t.legs.at(-1).arrive)+' 到']),design,v=>{design=v;workshop()},'design')
  );
  const act=el('div','','actions'),button=btn('匿名发布线路卡',()=>write('draw','map',{card:t.id}),'primary');button.id='publish';act.append(button);
  box.append(el('p','用街区班表挑选一条路线，换乘必须留足四分钟以上。已上墙的走法不重复征集。'),
    controls,preview(t),el('p','确认后所有人都能查阅这张图卡，不显示你的名字，也不预留座位。','muted'),act);
}
function curate(){
  const box=$('project');box.replaceChildren();
  const inbox=state.works.filter(w=>!w.topic);
  if(!inbox.length){box.append(el('p','暂无待编图卡。可以等街坊交新图，或申请制图岗自己做一张。'));return}
  if(!inbox.some(w=>w.id===archive))archive=inbox[0].id;
  const w=inbox.find(w=>w.id===archive),form=el('div','','selectors');
  form.append(select('选择待编图卡',inbox.map(x=>[x.id,describe(x.card)]),archive,v=>{archive=v;curate()},'record'));
  const choices=el('div','','selectors');
  choices.append(select('归档专题',Object.entries(state.themes),category,v=>{category=v},'category'));
  const button=btn('确认归档',()=>write('catalogue','archive',{card:w.id,topic:category}),'primary');button.id='catalogue';
  box.append(el('p','一张卡只收进一个专题。单段选直达，多段选换乘；搭乘 F 线也可选水上航线，去花市或邮局则看终点。'),
    form,preview(w.card),choices,el('p','核实以后再提交。你选择的专题将成为全街区的检索入口。','muted'),button);
}
function workspace(){
  const active=Object.keys(details).filter(k=>state.states[k].status==='accepted');
  $('tabs').replaceChildren();$('project').replaceChildren();$('studio').hidden=!active.length;
  if(!active.length)return;
  if(!active.includes(tab))tab=active[0];
  for(const j of active){
    const b=btn(state.names[j],()=>{tab=j;workspace()});
    b.id='tab-'+j;b.setAttribute('aria-pressed',String(tab===j));$('tabs').append(b);
  }
  if(tab==='map')workshop();else curate();
}
function catalogue(){
  const box=$('wall');box.replaceChildren();
  const roles=[['all','全部图卡'],['new','待编目'],...Object.entries(state.themes)];
  if(state.authenticated)roles.push(['mine','我的贡献']);
  const items=state.works.filter(w=>(end==='all'||w.card.legs.at(-1).to===end)&&(
    topic==='all'||(topic==='mine'&&(w.mine||w.filedByMe))||(topic==='new'&&!w.topic)||topic===w.topic));
  $('count').textContent=state.works.length+' 张上墙 · '+state.works.filter(w=>w.topic).length+' 张已编目';
  $('filters').replaceChildren(select('按专题',roles,topic,v=>{topic=v;limit=6;catalogue()},'filter'),
    select('按终点',[['all','全部站点'],...Object.entries(state.stops)],end,v=>{end=v;limit=6;catalogue()},'stop'));
  if(!items.length)box.append(el('p',state.works.length?'该条件下还没有图卡。':'还没有人交图。加入制图岗，把第一条线路留在这里。','muted'));
  for(const w of items.slice(0,limit)){
    const card=preview(w.card);card.dataset.card=w.id;
    const top=el('div','','row');
    top.append(el('span',w.topic?state.themes[w.topic]:'待编目','badge'+(w.topic?'':' pending')),el('span',w.id,'stamp'));
    card.prepend(top);
    card.append(el('p','制图 '+stamp(w.drawnAt)+(w.mine?'（我）':''),'stamp'));
    if(w.filedAt)card.append(el('p','编目 '+stamp(w.filedAt)+(w.filedByMe?'（我）':''),'stamp'));
    box.append(card);
  }
  $('more').hidden=items.length<=limit;
}
function jump(id){$(id).focus({preventScroll:true});$(id).scrollIntoView({block:'nearest'})}
async function request(body){
  const ctrl=new AbortController();controller=ctrl;
  const timer=setTimeout(()=>ctrl.abort(),13000);
  try{
    const r=await fetch(endpoint,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',
      signal:ctrl.signal,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    if(!r.headers.get('content-type')?.includes('application/json'))throw Error('type');
    const data=await r.json();
    if(!r.ok)throw {status:r.status,wait:Number(r.headers.get('retry-after'))};
    if(data.ok!==true)throw Error('result');
    return data;
  }finally{clearTimeout(timer);if(controller===ctrl)controller=null}
}
async function load(message='',error=false){
  const seq=++sequence;controller?.abort();lock(true);
  try{
    const r=await request();if(sequence!==seq)return;
    if(!Array.isArray(r.works)||!Array.isArray(r.templates)||!r.states?.map||!r.states?.archive||
      !Number.isSafeInteger(r.worldMs)||r.authenticated!==Boolean(r.context))throw Error('snapshot');
    if(state?.context!==r.context)reset();
    state=r;$('desk').hidden=false;$('date').textContent=stamp(r.worldMs)+' · 世界时间';
    findJobs();workspace();catalogue();notice(message,error);
  }catch{
    if(sequence!==seq)return;
    reset();notice((message?message+' ':'')+'无法读取招募站。请刷新后重试。',true);
  }finally{if(sequence===seq)lock(false)}
}
async function write(action,job,extra={}){
  if(busy||!state?.authenticated)return;
  if(!crypto.randomUUID){notice('需要 HTTPS 安全连接才能继续。',true);return}
  const body={action,job,revision:state.states[job].revision,context:state.context,...extra};
  const key=JSON.stringify(body);
  if(!pending.has(key))pending.set(key,crypto.randomUUID());
  const seq=++sequence;lock(true);
  try{
    const result=await request({...body,requestId:pending.get(key)});if(sequence!==seq)return;
    if(!result.message)throw Error('receipt');
    pending.delete(key);
    if(action==='apply')tab=job;
    if(action==='draw'||action==='catalogue'){topic='all';end='all';limit=6}
    await load(result.message);if(sequence===seq+1)jump('status');
  }catch(e){
    if(sequence!==seq)return;
    if(e.status===409||e.status===401){pending.clear();await load(e.status===401?'请登录后再申请。':'图卡或登录状态已变化，请核对最新记录。',true);jump('status');return}
    notice(({400:'请刷新后核对线路和岗位。',403:'请从本站提交。',422:'专题与线路不符，请核对站点和换乘次数。',429:'提交太频繁，请在 '+(e.wait||60)+' 秒后再试。'})[e.status]||
      '尚未确认提交结果。请刷新核对，或重试原操作。',true);
    jump('status');
  }finally{if(sequence===seq)lock(false)}
}
$('refresh').onclick=()=>{if(!busy)load()};
$('query').oninput=()=>{if(state)findJobs()};
$('more').onclick=()=>{limit+=6;catalogue()};
addEventListener('pagehide',()=>{sequence++;controller?.abort();reset()});
addEventListener('pageshow',e=>{if(e.persisted)load()});
load();
