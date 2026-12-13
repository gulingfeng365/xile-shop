(() => {
  'use strict';
  const target=document.getElementById('cd-status')||document.getElementById('pl-status');
  if(!target)return;
  const button=document.getElementById('cd-refresh');
  const stageNames={upcoming:'即将开始',open:'投票中',closed:'已截止'};
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const nonblank = x => typeof x === 'string' && x.trim().length > 0;
  const utc = x => nonblank(x) && x.endsWith('Z') && Number.isFinite(Date.parse(x));
  function checkSnapshot(s) {
    if (!s || s.clock !== 'server-utc' || !utc(s.serverNow) || typeof s.configured !== 'boolean'
      || typeof s.authenticated !== 'boolean' || !Array.isArray(s.elections)
      || (!s.configured && s.elections.length)
      || (s.authenticated && s.configured && !/^[a-f0-9]{64}$/i.test(s.voterTag))) return false;
    const ids = new Set();
    for (const e of s.elections) {
      if (!e || !nonblank(e.id) || ids.has(e.id) || !nonblank(e.title)
        || !['election','referendum'].includes(e.kind) || !Object.hasOwn(stageNames, e.stage)
        || !utc(e.opensAt) || !utc(e.closesAt) || Date.parse(e.opensAt) >= Date.parse(e.closesAt)
        || typeof e.eligible !== 'boolean' || typeof e.hasVoted !== 'boolean'
        || (!s.authenticated && e.eligible) || (e.hasVoted && !e.eligible)
        || !count(e.registered) || !count(e.cast) || e.cast > e.registered
        || (e.hasVoted && !e.cast) || (e.eligible && !e.registered)
        || (e.stage === 'upcoming' && e.cast) || !Array.isArray(e.options) || e.options.length < 2) return false;
      const snapshotTime = Date.parse(s.serverNow);
      const stage = snapshotTime < Date.parse(e.opensAt) ? 'upcoming' : snapshotTime < Date.parse(e.closesAt) ? 'open' : 'closed';
      if (e.stage !== stage) return false;
      ids.add(e.id);
      const optionIds = new Set();
      let sum = 0;
      for (const o of e.options) {
        if (!o || !nonblank(o.id) || optionIds.has(o.id) || !nonblank(o.label)) return false;
        optionIds.add(o.id);
        if (e.stage === 'closed') {
          if (!count(o.votes)) return false;
          sum += o.votes;
        } else if (o.votes !== null) return false;
      }
      if (e.stage === 'closed' && sum !== e.cast) return false;
    }
    return true;
  }

  let guard;
  async function summary(){
    guard?.abort();
    const controller=guard=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    if(button)button.disabled=true;
    target.textContent='正在核对公告…';
    try{
      // Public counts only. Never send or display an account's voting credentials here.
      const response=await fetch('/api/elections',{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
      if(!response.ok)throw Error();
      const x=await response.json();
      if(!checkSnapshot(x))throw Error();
      if(controller!==guard)return;
      if(!x.configured){target.textContent='全站投票尚未开放。';return}
      if(!x.elections.length){target.textContent='暂无选举或公投公告。';return}
      const totals={upcoming:0,open:0,closed:0};
      for(const e of x.elections)totals[e.stage]++;
      target.textContent='本页公告：投票中 '+totals.open+' 场，待开始 '+totals.upcoming+' 场，已截止 '+totals.closed+' 场。'+
        (x.elections.length===48?'仅统计当前返回的 48 场。':'');
    }catch{
      if(controller===guard)target.textContent='暂时无法核实选务公告，请稍后刷新。';
    }finally{
      clearTimeout(timer);
      if(controller===guard&&button)button.disabled=false;
    }
  }
  if(button){button.hidden=false;button.addEventListener('click',summary)}
  window.addEventListener('pageshow',e=>{if(e.persisted)summary()});
  summary();
})();
