(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const content=el('as-content'),status=el('as-status'),reload=el('as-reload');
  if(!content||!status||!reload)return;
  const labels={yes:'赞成',no:'反对',abstain:'弃权'};
  const stamp=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const time=v=>Number.isFinite(Date.parse(v))?stamp.format(new Date(v)):'未记录';
  function node(tag,text,cls=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  }
  function row(p,authenticated){
    if(!p||p.stage!=='archived'||typeof p.title!=='string'||!p.counts)throw Error();
    const card=node('article','','as-proposal'),title=node('div','','as-proposal-head');
    const labelsByStage={open:'归档时未结案',closed:'已结案',enacted:'曾执行'};
    const label=Object.hasOwn(labelsByStage,p.recordedStage)?labelsByStage[p.recordedStage]:'已归档';
    const outcome=['closed','enacted'].includes(p.recordedStage)&&typeof p.passed==='boolean'?(p.passed?' · 通过':' · 未通过'):'';
    title.append(node('h3',p.title),node('span',label+outcome,'as-badge'));
    card.append(title);
    if(p.description)card.append(node('p','原议案内容：'+p.description));
    card.append(node('p','原定截止：'+time(p.closesAt)+(p.closedAt?'　结案：'+time(p.closedAt):'')+(p.enactedAt?'　执行：'+time(p.enactedAt):'')+(p.until?'　有效至：'+time(p.until):''),'as-note'));
    card.append(node('p','居民票数：'+Object.entries(labels).map(([k,l])=>l+' '+(Number.isSafeInteger(p.counts[k])&&p.counts[k]>=0?p.counts[k]:'未记录')).join('　')));
    if(authenticated)card.append(node('p','我的历史选票：'+(Object.hasOwn(labels,p.myVote)?labels[p.myVote]:'无记录'),'as-note'));
    return card;
  }
  let active;
  function clear(){content.hidden=true;el('as-list').replaceChildren();el('as-policy-items').replaceChildren();}
  async function load(){
    active?.abort();const ctrl=active=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
    clear();reload.disabled=true;status.textContent='正在读取历史议案…';
    try{
      const r=await fetch('/api/assembly',{cache:'no-store',credentials:'same-origin',signal:ctrl.signal,redirect:'error'});
      if(!r.ok)throw Error();const a=await r.json();
      if(active!==ctrl)return;
      if(a?.readOnly!==true||!Array.isArray(a.proposals)||!Array.isArray(a.activePolicies))throw Error();
      el('as-list').replaceChildren(...a.proposals.map(p=>row(p,a.authenticated===true)));
      el('as-policy-items').replaceChildren(...(a.activePolicies.length?a.activePolicies.map(p=>node('li',p.title+' · 有效至 '+time(p.until))):[node('li','暂无。')]));
      status.textContent='共 '+a.proposals.length+' 项历史议案。'+(a.authenticated?'':'登录后可查看自己的历史选票。');content.hidden=false;
    }catch{if(active===ctrl)status.textContent='暂时无法读取历史议案，请稍后刷新。';}
    finally{clearTimeout(timer);if(active===ctrl)reload.disabled=false;}
  }
  reload.hidden=false;reload.addEventListener('click',load);
  window.addEventListener('pagehide',()=>{active?.abort();active=null;clear();});
  window.addEventListener('pageshow',e=>{if(e.persisted)load();});
  load();
})();
