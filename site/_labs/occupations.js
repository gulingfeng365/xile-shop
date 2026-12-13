import {cases,categories,sources,newCase,step,documentFor,mapCode,archiveCode,grid} from './occupation-engine.js?v=40a';
import {careerMap} from './occupation-catalog.js?v=40a';
const $=id=>document.getElementById(id);
const key='xile-careers-local-v1';
let index=0,archive=false,history=cases.map(()=>[]),states=cases.map((_,i)=>newCase(i));
function offline(){ $('persistence').textContent='此页暂时无法保存进度。不会改动正式地图、账户、档案或余额。'; }
function save(){
 try{sessionStorage.setItem(key,JSON.stringify({index,archive,history}));
 $('persistence').textContent='仅本标签页保留进度，不改动正式地图、账户、档案或余额。';}catch{offline();}
}
try{
 const prev=JSON.parse(sessionStorage.getItem(key));
 if(prev&&Number.isInteger(prev.index)&&cases[prev.index]&&Array.isArray(prev.history)&&prev.history.length===cases.length&&prev.history.every(log=>Array.isArray(log)&&log.length<=500)){
  const restored=prev.history.map((log,i)=>log.reduce(step,newCase(i)));
  states=restored;history=prev.history;index=prev.index;archive=prev.archive===true;
 }
}catch{offline();}
const op=(type,value)=>'data-op="'+type+'" data-val="'+value+'"';
const btn=(label,type,value='',primary=false)=>'<button '+op(type,value)+(primary?' class="primary"':'')+'>'+label+'</button>';
const choices=(labels,type)=>'<div class="choices">'+labels.map(label=>btn(label,type,label)).join('')+'</div>';
const panel=content=>'<section class="panel">'+content+'</section>';
const live='<div role="status" class="status" id="notice"></div>';
function mapRoom(s,c){
 const board=grid.map(pos=>'<button '+op('plot',pos)+' aria-pressed="'+(s.pin===pos)+'" class="'+(pos===c.old?'old':'')+'">'+pos+(s.pin===pos?'<small>新标注</small>':pos===c.old?'<small>旧址</small>':'')+'</button>').join('');
 const evidence=sources(s).map(row=>'<button '+op('compare',row.key)+' aria-pressed="'+s.selected.includes(row.key)+'"><strong>'+row.pin+'</strong>'+(s.selected.includes(row.key)?'✓ ':'')+row.text+'</button>').join('');
 const left=panel('<p class="tag">城市修图委托　/　'+c.file+'</p><h2>'+c.place+'的新入口在哪？</h2><p>旧址为 '+c.old+'。点选方格标注现址，核对本期资料后交图。</p><div class="board">'+board+'</div>');
 if(s.map)return left+panel('<p class="tag">制图完成</p><h2>'+c.place+' · '+s.map.cell+'</h2><p>依据：'+sources(s).filter(row=>s.map.proof.includes(row.key)).map(r=>r.text).join('、')+'。</p><p>修订图已移交档案室。'+(s.completed.some(d=>d.kind==='revised')?'该图已编目归架。':'')+'</p>'+btn('去档案室 →','room','archive',true)+live);
 return left+panel('<h2>核对资料</h2><p>选用至少两份相互印证的本期资料。遇到分歧时可以复核现场，点已选资料可撤下。</p><div class="sources">'+evidence+'</div>'+(s.field?'':btn('去现场复核','resurvey'))+btn('提交成图检查','verify','',true)+live);
}
function archiveRoom(s,c){
 const finished=new Set(s.completed.map(r=>r.kind));
 const shelf=s.completed.length?'<h3>归架记录</h3><ul>'+s.completed.map(r=>'<li>'+r.entry.key+' · '+r.answer+'</li>').join('')+'</ul>':'';
 if(!s.record)return panel('<p class="tag">馆藏接收　/　'+c.place+'</p><h2>选一份待整理的材料</h2><p>可以独立整理旧影像，也可接收制图室刚完成的修订图。</p>'+(!finished.has('photo')?btn('接收改造前影像','receive','photo'):'')+(!s.map?btn('去制图室修图 →','room','map'):!finished.has('revised')?btn('接收修订图 · '+c.file,'receive','revised',true):'')+(finished.size===2?'<p>本项目已全部办结。切换上方项目可继续。</p>':'')+shelf)+panel('<h2>查档委托</h2><p>地方志编辑想核对'+c.place+'的位置。先核对移交信息，再按授权提供可查阅的材料。</p>'+live);
 const d=documentFor(s);
 const card=panel('<p class="tag">移交单　/　'+d.mark+'</p><h2>'+d.title+'</h2><div class="paper"><p>项目：'+c.place+'</p><p>材料：'+(s.record==='photo'?'现场照片':'入口图纸')+'</p><p>内容：'+d.content+'</p><p>协议：'+d.rights+'</p><b>'+d.origin+'　移交章</b></div>'+shelf);
 let task='';
 if(!s.provenance)task='<h2>核对移交单位</h2>'+choices([c.issuer,'市摄影社','图书馆办公室'],'provenance');
 else if(!s.classification)task='<h2>选择馆藏类别</h2>'+choices(categories,'classify');
 else if(!s.access)task='<h2>登记查阅范围</h2>'+choices(['原图可查阅','仅准提供摘录'],'access');
 else if(s.access==='仅准提供摘录'&&!s.copy)task='<h2>制作文字摘录</h2>'+btn('位置说明及内部交接备注','extract','notes')+btn('只保留位置说明','extract','summary');
 else if(!s.entry)task='<h2>核对目录条目</h2><p>'+[s.provenance,s.classification,s.access].join(' · ')+'</p>'+btn('完成编目','catalogue','',true);
 else if(!s.served)task='<h2>回应地方志编辑</h2><p>编辑需要核查位置，请提供协议允许的材料。</p>'+btn('提供原图','serve','original')+btn('提供文字摘录','serve','summary');
 else task='<h2>查档完成</h2><p>检索号：'+s.served.callNumber+'</p><p>'+s.served.answer+'</p>'+btn('归架并查看待办','shelve','',true);
 return card+panel(task+live);
}
function render(){
 const s=states[index],c=cases[index];
 $('project').value=String(index);
 $('map').setAttribute('aria-pressed',String(!archive));$('archive').setAttribute('aria-pressed',String(archive));
 $('work').innerHTML=archive?archiveRoom(s,c):mapRoom(s,c);
 $('notice').textContent=s.notice||'请选择一项操作。';
 $('log').replaceChildren(...s.log.map(row=>{const li=document.createElement('li');li.textContent=row.message;return li;}));
 const code=archive?archiveCode:mapCode,d=careerMap[code];
 $('source').innerHTML='<h3>'+d.zh+' · '+code+'</h3><ul>'+d.tasks.map(row=>'<li>'+row.id+'　'+row.zh+(row.action?' <span>已关联</span>':'')+'</li>').join('')+'</ul>';
}
function switchRoom(isArchive){
 archive=isArchive;states[index]={...states[index],notice:''};save();render();
}
$('project').replaceChildren(...cases.map((c,i)=>new Option(c.place,String(i))));
$('project').addEventListener('change',e=>{index=Number(e.target.value);save();render();});
$('map').onclick=()=>switchRoom(false);$('archive').onclick=()=>switchRoom(true);
$('work').addEventListener('click',e=>{
 const target=e.target.closest('[data-op]');if(!target)return;
 const type=target.dataset.op,value=target.dataset.val;
 if(type==='room'){switchRoom(value==='archive');$('modes').scrollIntoView({block:'nearest'});return;}
 const prev=states[index],next=step(prev,{type,value});
 if(next.log!==prev.log||next.completed!==prev.completed){
   if(history[index].length>=500){$('notice').textContent='本项目已到标签页记录上限。可切换其他项目。';return;}
   history[index].push({type,value});
 }
 states[index]=next;save();render();
 const replacement=Array.from($('work').querySelectorAll('[data-op]')).find(b=>b.dataset.op===type&&b.dataset.val===value);
 if(replacement)replacement.focus({preventScroll:true});
 else $('work').querySelector('.panel:last-child button')?.focus({preventScroll:true});
});
save();render();
