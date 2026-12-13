'use strict';
(()=>{
const $=id=>document.getElementById(id);
const labels={worker_requests:'Workers 请求次数',worker_cpu_ms:'Workers CPU 毫秒',d1_rows_read:'D1 读行',d1_rows_written:'D1 写行',d1_storage_bytes:'D1 存储字节',do_requests:'DO 请求次数',do_gb_seconds:'DO 时长 GB·秒'};
const status={unknown:'未知',ok:'低于预警',warn:'预警',limit:'限制新增',pause:'建议暂停'};
const format=n=>n==null?'未知':n.toLocaleString('zh-CN');
const stamp=t=>new Date(t).toISOString().slice(0,16).replace('T',' ');
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el};
const route='/api/world/resource-desk';
let model=null,epoch=0,started=0,timer=0,draft=null;
for(const [k,name] of Object.entries(labels)){
  const l=node('label',name),input=node('input');
  input.id=k;input.type='text';input.inputMode='numeric';input.pattern='[0-9]+';input.maxLength=16;input.placeholder='未知';
  l.append(input);$('inputs').append(l);
}
function metrics(){
  clearTimeout(timer);
  const row=model.rows[$('versions').selectedIndex];
  const now=model.at+Math.max(0,performance.now()-started);
  const ttl=row?Math.min(row.until,row.through+model.freshFor)-now:0;
  const state=[];
  if(row){
    state.push(row.stale||ttl<=0?'读数已过期，仅供回看':'手录读数，非自动计量');
    if(row.partial)state.push('部分读数未知');
    if(ttl>0)timer=setTimeout(metrics,Math.ceil(ttl)+1);
  }else state.push('暂无记录。可先录入一项读数，其余留空。');
  $('quality').textContent=state.join(' · ');
  $('period').textContent=row?'UTC　'+stamp(row.since)+' 至 '+stamp(row.until)+'　｜　观测截至 '+stamp(row.through):'';
  $('metrics').replaceChildren();
  for(const [key,title] of Object.entries(labels)){
    const used=row?.usage[key],total=model.envelope[key],level=row?.level[key]||'unknown';
    const el=node('article'),val=node('div',format(used),'value');
    val.append(node('small','参考额度 '+format(total)));
    const gauge=node(used==null?'span':'meter');
    if(used!=null){
      gauge.min=0;gauge.max=total;gauge.low=total*.7-1;gauge.high=total*.9-1;gauge.optimum=0;
      gauge.value=Math.min(used,total);gauge.setAttribute('aria-label',title+'占参考额度');
    }
    const percent=used==null?'':used>=total*10?'≥1000% ':used>0&&used*1000<total?'<0.1% ':Math.floor(1000*used/total)/10+'% ';
    el.append(node('div',title,'metric-name'),val,gauge,node('span',percent+status[level],'level '+level));
    $('metrics').append(el);
  }
}
function show(){
  $('desk').hidden=false;
  $('measured').textContent=stamp(model.at)+' UTC · D1 查询元数据';
  const bytes=model.metering.worldBytes;
  $('size').textContent=bytes==null?'未知':format(bytes)+' B';
  $('reads').textContent=format(model.metering.historyRowsRead);
  $('versions').replaceChildren(...model.rows.map(r=>node('option','#'+r.rev+' · '+stamp(r.recorded)+' UTC')));
  $('versions').disabled=!model.rows.length;
  if(!model.rows.length)$('versions').append(node('option','无记录'));
  metrics();
}
function close(){
  $('editor').hidden=true;$('entry').reset();$('error').textContent='';
}
function busy(value){
  for(const id of ['new','reload','save','cancel'])$(id).disabled=value;
  for(const input of $('entry').querySelectorAll('input'))input.disabled=value;
}
function conceal(){
  // Only draft fields survive a tab switch, and only in this page's closure.
  // Require a fresh owner check and the same parent revision before restoring.
  if(model&&!$('editor').hidden)draft={
    base:model.rows[0]?.rev||0,
    fields:Array.from($('entry').querySelectorAll('input'),input=>[input.id,input.value])
  };
  clear();
}
function clear(){
  ++epoch;clearTimeout(timer);model=null;close();busy(true);$('desk').hidden=true;
  for(const k of ['measured','size','reads','period','msg','quality','metrics','versions'])$(k).replaceChildren();
}
async function load(body){
  const generation=++epoch;
  busy(true);
  const start=performance.now();
  $('msg').textContent=body?'正在保存…':'正在读取…';$('error').textContent='';
  try{
    const res=await fetch(route,{credentials:'same-origin',cache:'no-store',redirect:'error',...(body?{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)
    }:{})});
    const data=await res.json();
    if(generation!==epoch)return;
    if([401,403,404].includes(res.status)){draft=null;clear();$('msg').textContent='无法访问，请返回账户重新登录。';return}
    if(!res.ok){
      (body?$('error'):$('msg')).textContent=data.error||'请稍后重试。';
      if(res.status===409){busy(false);$('save').disabled=true;$('new').disabled=true;++epoch}
      return;
    }
    model=data;started=start;close();show();
    $('msg').textContent=body?'记录 #'+data.saved.revision+(data.saved.replay?' 已存在，未重复保存。':' 已保存。'):'';
    if(draft){
      if(draft.base===(model.rows[0]?.rev||0)){
        for(const [id,value] of draft.fields)$(id).value=value;
        $('editor').hidden=false;
      }else $('msg').textContent='台账已有新版本，请核对最新记录。';
      draft=null;
    }
  }catch{
    if(generation===epoch)(body?$('error'):$('msg')).textContent=body?'未收到回执。保持原值重试，或刷新核对版本。':'未能读取，点刷新重试。';
  }finally{
    if(generation===epoch){busy(false);$('new').disabled=!model}
  }
}
$('versions').onchange=metrics;
$('reload').onclick=()=>{if($('editor').hidden||confirm('放弃未保存的内容并刷新？')){close();load()}};
$('cancel').onclick=()=>{close();$('new').focus()};
$('new').onclick=()=>{
  if($('editor').hidden){
    const prev=model.rows[0];
    if(prev&&prev.until>model.at){
      $('since').value=stamp(prev.since).replace(' ','T');
      $('until').value=stamp(prev.until).replace(' ','T');
    }
    $('editor').hidden=false;
  }
  $('since').focus();
};
$('entry').onsubmit=e=>{
  e.preventDefault();
  if(!model||$('save').disabled)return;
  const point=id=>Date.parse($(id).value+'Z');
  const usage=Object.fromEntries(Object.keys(labels).map(k=>[k,$(k).value===''?null:Number($(k).value)]));
  if(Object.values(usage).every(n=>n==null)||Object.values(usage).some(n=>n!=null&&!Number.isSafeInteger(n))){
    $('error').textContent='至少填写一项有效的非负整数。';return;
  }
  load({base:model.rows[0]?.rev||0,since:point('since'),until:point('until'),through:point('through'),usage});
};
window.addEventListener('pagehide',()=>{draft=null;clear()});
window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden)load()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)conceal();else if(!model)load()});
if(!document.hidden)load();
})();
