(() => {
 'use strict';
 const nav=document.querySelector('.xile-nav');if(!nav||typeof fetch!=='function')return;
 fetch('/api/assembly?view=policies',{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.json():null).then(data=>{
  const policies=Array.isArray(data?.activePolicies)?data.activePolicies:[];
  const messages={'essentials-relief':['历史政策有效期内：超市清洁日用九折','/shop#shop'],'archive-bulletin':['历史公告有效期内：文学档案馆开放线索核对','/archive#archive']};
  const active=policies.filter(x=>Object.hasOwn(messages,x?.id));if(!active.length)return;
  const wrap=document.createElement('aside');wrap.className='site-assembly-notice';wrap.setAttribute('aria-label','有效期内的历史政策');
  for(const x of active){const a=document.createElement('a');[a.textContent,a.href]=messages[x.id];wrap.append(a);}
  nav.after(wrap);
 }).catch(()=>{});
})();
