// Snapshot selection is deliberately detached from all world actions.
export function replay(dialog,city,history){
 const contents=dialog.querySelector('section');
 contents.replaceChildren();
 function add(tag,text,parent=contents){
  const node=document.createElement(tag);node.textContent=text;parent.append(node);return node
 }
 add('p',city+' · 已记录的城市变化');
 if(!history?.length){
  add('p','暂时没有共享记录。城市回放只展示已发生的变化。');return
 }
 const labels=['营业单位','已入职真人','累计供货批次','在办工程','已完工地块与街段'];
 const time=add('strong',''),stats=add('dl','');
 const values=labels.map(label=>{add('dt',label,stats);return add('dd','',stats)});
 const bar=add('input','');
 bar.type='range';bar.min=0;bar.max=history.length-1;bar.setAttribute('aria-label','已记录的时间点');
 const actions=add('div',''),back=add('button','上一条',actions),next=add('button','下一条',actions);
 const go=i=>{
  const [stamp,...record]=history[i],prior=history[i-1];
  const local=stamp+28800000;
  time.textContent='第 '+(1+Math.floor(local/86400000))+' 日 '+[3600000,60000,1000].map((unit,j)=>String(Math.floor(local/unit)%(j?60:24)).padStart(2,'0')).join(':')+' · '+(i+1)+' / '+history.length;
  for(const [j,v] of record.entries()){
   const diff=prior?v-prior[j+1]:0;
   values[j].textContent=String(v)+(diff?' （'+(diff>0?'+':'')+diff+'）':'')
  }
  bar.value=i;back.disabled=i===0;next.disabled=i===history.length-1
 };
 back.onclick=()=>go(+bar.value-1);next.onclick=()=>go(+bar.value+1);bar.oninput=()=>go(+bar.value);
 go(history.length-1);
 add('small','只统计已登记的详细单位和公共工程，最多保留最近 72 条。查看记录不改变地图、账户或世界时间。')
}
