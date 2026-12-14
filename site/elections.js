(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const list = byId('election-list'), empty = byId('election-empty');
  const status = byId('election-status'), timestamp = byId('election-time');
  const refresh = byId('refresh-elections'), account = byId('account-link');
  const dialog = byId('vote-dialog'), confirm = byId('confirm-vote');
  const stageNames = {upcoming:'即将开始', open:'投票中', closed:'已截止'};
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    year:'numeric', month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',
    hourCycle:'h23',timeZone:'Asia/Shanghai'
  });
  let pending = null;
  let busy = false;
  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function message(text, bad = false) {
    status.textContent = text;
    status.classList.toggle('bad', bad);
  }
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const nonblank = x => typeof x === 'string' && x.trim().length > 0;
  const utc = x => nonblank(x) && x.endsWith('Z') && Number.isFinite(Date.parse(x));
  const moment = x => formatter.format(new Date(x));
  // Exact half-up rounding on nonnegative integers, including .05 ties.
  function percent(part,total){
    if(!total)return '—';
    const d=BigInt(total), tenths=(2000n*BigInt(part)+d)/(2n*d);
    return String(tenths/10n)+'.'+String(tenths%10n)+'%';
  }
  const integer = n => n.toLocaleString('zh-CN');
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
  function voterState(e, s) {
    if (e.hasVoted) return '你的选票已登记。';
    if (e.stage === 'closed') return e.eligible ? '你没有参加本场投票。' : '本场已结束。';
    if (!s.authenticated) return '登录后查看本场投票资格。';
    if (!e.eligible) return '你的账户不在本场选民名册中。';
    return e.stage === 'upcoming' ? '你在本场名册中，开放后可以投票。' : '你有投票资格，请选择一项。';
  }
  // This release is built against the player-only M41 server. If any
  // layer of a public record changes shape, don't guess who's included.
  function legacyRoster(s,e) {
    const exact=(item,keys)=>Object.keys(item).length===keys.length&&keys.every(k=>Object.hasOwn(item,k));
    const {officialReferendums,...playerSnapshot}=s;
    return s.clock==='server-utc'&&
      exact(playerSnapshot,['serverNow','clock','configured','authenticated','voterTag','canPublish','elections'])&&
      exact(e,['id','title','kind','stage','opensAt','closesAt','eligible','hasVoted','registered','cast','options'])&&
      e.options.every(o=>exact(o,['id','label','votes']));
  }
  function card(e, s, index) {
    const legacy=legacyRoster(s,e);
    const box = el('article', undefined, 'card');
    box.dataset.kind=e.kind;
    box.dataset.stage = e.stage;
    box.dataset.voted = String(e.hasVoted);
    box.dataset.electionId = e.id;
    box.dataset.eligible = String(e.eligible);
    const top = el('div', undefined, 'card-head');
    top.append(el('span', e.kind === 'election' ? '选举' : '公投'), el('span', stageNames[e.stage], 'pill'));
    const heading = el('h2', e.title);
    heading.id = 'event-' + index;
    box.setAttribute('aria-labelledby',heading.id);
    const dates = el('p', undefined, 'dates');
    for (const [label, date] of [['开始 ', e.opensAt],['截止 ',e.closesAt]]) {
      const t = el('time', moment(date));
      t.dateTime = date;
      const row = el('span');
      row.append(label,t);
      dates.append(row);
    }
    dates.append(el('span','UTC+8'));
    const stats = el('div', undefined, 'rule');
    stats.append(el('span', '登记 ' + integer(e.registered) + ' 人'), el('span','已投 ' + integer(e.cast) + ' 人'),
      el('b', '投票率 ' + percent(e.cast,e.registered)));
    box.append(top, heading, dates, stats, el('p', voterState(e, s), 'notice'));
    box.append(el('p',legacy?'本场按冻结的玩家名册计票，不含 NPC。':'本场玩家与 NPC 的计票范围尚未核实。','cd-scope'));
    if (e.stage === 'closed') {
      box.append(el('h3','计票结果'));
      if(e.cast){
        const ranked=[...e.options].sort((a,b)=>b.votes-a.votes);
        const first=ranked[0].votes;
        const joint=ranked.filter(o=>o.votes===first).length;
        const text=joint>1?joint+' 项并列最高，各 '+integer(first)+' 票。':
          '最高票：「'+ranked[0].label+'」，比第二名多 '+integer(first-ranked[1].votes)+' 票。';
        box.append(el('p',text,'cd-lead'));
      }
      for (const o of e.options) {
        const result = el('div', undefined, 'result');
        const line = el('div', undefined, 'result-line');
        const share = integer(o.votes) + ' 票 · ' + percent(o.votes, e.cast);
        line.append(el('span',o.label), el('span',share));
        const bar = el('progress');
        bar.max = e.cast || 1;
        bar.value = o.votes;
        bar.setAttribute('aria-hidden','true');
        result.append(line, bar);
        box.append(result);
      }
      box.append(el('p', e.cast ? '占比按本场已投票数计算，四舍五入至一位小数。' : '本场无人投票，无得票比例。', 'note'));
      const detail=el('details',undefined,'cd-note');
      detail.append(el('summary','核对票数与统计口径'),
        el('p','各项合计 '+integer(e.options.reduce((n,o)=>n+o.votes,0))+' 票，与已投人数相符。'),
        el('p',e.registered?'名册中未投 '+integer(e.registered-e.cast)+' 人。':'无人登记，不计算投票率。'),
        el('p',legacy?'NPC 分项、无效票、地区及投票站统计：未提供。':'分项统计尚未核实。'),
        el('p',!legacy?'正式认定尚未核实。':e.kind==='election'?'所属议会、席位分配与当选认定：未提供。':'通过门槛及正式认定：未提供。'));
      box.append(detail);
      return box;
    }
    const canVote = e.stage === 'open' && e.eligible && !e.hasVoted && s.authenticated;
    const options = el('fieldset');
    const legend = el('legend', e.kind === 'election' ? '候选名单' : '公投选项');
    options.append(legend);
    const review = el('button', '核对选票', 'primary');
    review.type = 'button';
    review.dataset.review = '';
    review.disabled = true;
    let choice = null;
    for (const o of e.options) {
      const row = el(canVote ? 'label' : 'div', undefined, 'option');
      if (canVote) {
        const radio = el('input');
        radio.type = 'radio';
        radio.name = 'choice-' + index;
        radio.autocomplete = 'off';
        radio.value = o.id;
        radio.addEventListener('change', () => {
          if (radio.checked) {
            choice = o;
            review.disabled = false;
          }
        });
        row.append(radio);
      }
      row.append(el('span',o.label));
      options.append(row);
    }
    box.append(options);
    if (canVote) {
      review.addEventListener('click', () => {
        if (!choice || busy || pending) return;
        if (!window.crypto?.randomUUID || !dialog.showModal) {
          message('请使用支持安全连接和确认窗口的新版浏览器投票。', true);
          return;
        }
        pending = {electionId:e.id,optionId:choice.id,requestId:crypto.randomUUID(),voterTag:s.voterTag};
        byId('confirm-election').textContent = e.title;
        byId('confirm-choice').textContent = choice.label;
        dialog.showModal();
        byId('cancel-vote').focus();
      });
      box.append(review);
    }
    return box;
  }
  // Filter existing nodes in place. Keep the original ballot proposal and review
  // handlers untouched; no credential, receipt, choice or title goes into the URL.
  const search=byId('cd-search'),kind=byId('cd-kind'),phase=byId('cd-stage');
  const lookup=byId('cd-query'),hits=byId('cd-hits');
  // C38 is a separate, game-time catalog. Never pass these records to the
  // player-only ballot form, or treat an older player's tally as a joint result.
  let officialRequest;
  const labels={scheduled:'即将开始',open:'投票中','awaiting-close':'已截止',
    counting:'计票中','counted-awaiting-certification':'待确认',certified:'已确认',cancelled:'已撤销'};
  function addRevoke(box,id,title,tag) {
    const action=el('button','撤销公投'),notice=el('p','');
    action.type='button';action.setAttribute('aria-label','撤销公投：'+title);
    notice.setAttribute('role','status');
    box.append(el('p',''),action,notice);
    action.addEventListener('click',async()=>{
      if(action.disabled||!box.isConnected||!window.confirm('撤销「'+title+'」？\n场次：'+id+'\n撤销后停止投票，已有记录仍会保留。'))return;
      action.disabled=true;notice.textContent='正在核对撤销状态…';
      try{
        const res=await fetch('/api/admin/governance/referendums/'+encodeURIComponent(id)+'/revoke',{
          method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
          signal:AbortSignal.timeout(10000),headers:{Accept:'application/json','X-Xile-Civic-Session':tag}
        });
        if(res.status===403){notice.textContent='没有撤销权限，请刷新核对账户。';return;}
        if(res.status===409){notice.textContent='结果已经确认，不能撤销。';return;}
        if(res.status===503){notice.textContent='撤销服务暂不可用，请刷新核对。';return;}
        const result=await res.json();
        if(res.status!==200||result?.ok!==true||result.revoked!==true||typeof result.replayed!=='boolean')throw Error('unconfirmed');
        if(!box.isConnected)return;
        box.querySelector('.pill').textContent='已撤销';
        box.dataset.stage='closed';
        box.querySelector('a')?.remove();action.remove();
        notice.textContent='本场公投已撤销，原有记录已保留。';
        applyFilters();
        message('公投「'+title+'」已撤销。');
      }catch{notice.textContent='未能确认撤销结果，请刷新公告核对。';}
    });
  }
  async function officialCard({id,title},signal,ownerTag) {
    try {
      const response=await fetch('/api/governance/referendums/'+encodeURIComponent(id)+'/progress',
        {headers:{Accept:'application/json'},cache:'no-store',credentials:'same-origin',redirect:'error',signal});
      if(response.status!==200 || !/^application\/json\b/i.test(response.headers.get('content-type')||''))return null;
      const data=await response.json();
      if(data?.source!=='official'||data.available!==true||data.id!==id||
        typeof data.phase!=='string'||!Object.hasOwn(labels,data.phase)||
        (data.phase==='certified'&&data.certificationVerified!==true))return null;
      const box=el('article',undefined,'card guide');
      box.dataset.kind='referendum';
      box.dataset.stage=data.phase==='scheduled'?'upcoming':data.phase==='open'?'open':'closed';
      box.dataset.electionId=id;
      const top=el('div',undefined,'card-head');
      top.append(el('span','公投 · 世界时间'),el('span',labels[data.phase],'pill'));
      box.append(top,el('h2',title));
      if(data.phase!=='cancelled'){
        const name=data.phase==='open'?'投票与计票进度':'查看投票站进度';
        const link=el('a',name+' →');
        link.href='/referendum-count?id='+encodeURIComponent(id);
        link.setAttribute('aria-label',name+'：'+title);
        box.append(link);
        if(ownerTag && data.phase!=='certified')addRevoke(box,id,title,ownerTag);
      }
      return box;
    }catch{return null;}
  }
  async function appendOfficial(s) {
    if(!s.configured||!Array.isArray(s.officialReferendums)||!s.officialReferendums.length)return;
    const ids=new Set(s.elections.map(e=>e.id));
    const rows=s.officialReferendums.slice(0,3).filter(row=>{
      if(!row||typeof row.id!=='string'||!/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(row.id)||
        ids.has(row.id)||!nonblank(row.title)||row.title.length>150)return false;
      ids.add(row.id);return true;
    });
    const request=officialRequest=new AbortController();
    const timeout=setTimeout(()=>request.abort(),8000);
    const ownerTag=s.authenticated&&s.canPublish===true&&/^[0-9a-f]{64}$/.test(s.voterTag)?s.voterTag:null;
    const cards=(await Promise.all(rows.map(row=>officialCard(row,request.signal,ownerTag)))).filter(Boolean);
    clearTimeout(timeout);
    if(request!==officialRequest||!cards.length)return;
    list.prepend(...cards);
    empty.hidden=true;search.hidden=false;applyFilters();
  }
  function resetList(){
    officialRequest?.abort();officialRequest=null;
    search.hidden=true; hits.textContent=''; list.replaceChildren();
  }
  function applyFilters(){
    const term=lookup.value.trim().toLocaleLowerCase('zh-CN');
    let shown=0;
    for(const article of list.children){
      const include=(!phase.value||phase.value===article.dataset.stage)&&
        (!kind.value||kind.value===article.dataset.kind)&&
        (!term||article.querySelector('h2').textContent.toLocaleLowerCase('zh-CN').includes(term));
      article.hidden=!include;
      if(include)shown++;
    }
    const total=list.children.length,limited=list.querySelectorAll('article:not(.guide)').length===48;
    hits.textContent=(shown?'显示 '+shown+' / '+total+' 场':'没有匹配公告，请更换条件。')+
      (limited?'　较早记录可能未列出。':'');
  }
  function fromLocation(){
    const params=new URL(location.href).searchParams;
    kind.value=['election','referendum'].includes(params.get('kind'))?params.get('kind'):'';
    phase.value=Object.hasOwn(stageNames,params.get('stage'))?params.get('stage'):'';
    lookup.value='';
    applyFilters();
  }
  function updateFilters(){
    const u=new URL(location.href);
    for(const [key,value] of [['kind',kind.value],['stage',phase.value]]){
      if(value)u.searchParams.set(key,value);else u.searchParams.delete(key);
    }
    try{history.replaceState(history.state,'',u)}catch{}
    applyFilters();
  }
  lookup.addEventListener('input',applyFilters);
  for(const select of [kind,phase])select.addEventListener('change',updateFilters);
  byId('cd-reset').addEventListener('click',()=>{
    kind.value=phase.value=lookup.value='';updateFilters();lookup.focus();
  });
  window.addEventListener('popstate',fromLocation);
  fromLocation();
  function render(s) {
    if (!checkSnapshot(s)) throw new Error('invalid snapshot');
    document.dispatchEvent(new CustomEvent('xile-election-session',{detail:{tag:s.configured&&s.authenticated&&s.canPublish===true?s.voterTag:null}}));
    account.textContent = s.authenticated ? '查看账户 →' : '登录账户 →';
    timestamp.textContent = '服务器更新于 ' + moment(s.serverNow) + '（UTC+8）';
    empty.hidden = s.elections.length !== 0;
    resetList();
    void appendOfficial(s);
    if (!s.elections.length) {
      empty.querySelector('h2').textContent = s.configured ? '暂无选举或公投公告' : '全站投票尚未开放';
      empty.querySelector('p').textContent = s.configured
        ? '登录后可查看投票资格。'
        : '全站投票暂不可用。';
      message(s.authenticated ? '已登录' : '访客浏览');
      return;
    }
    const stages = ['open','upcoming','closed'];
    const ordered = [...s.elections].sort((a,b) => stages.indexOf(a.stage) - stages.indexOf(b.stage)
      || (a.stage === 'closed' ? Date.parse(b.closesAt) - Date.parse(a.closesAt) : Date.parse(a.opensAt) - Date.parse(b.opensAt)));
    ordered.forEach((e, i) => list.append(card(e, s, i)));
    search.hidden=false;applyFilters();
    message((s.authenticated ? '已登录' : '访客浏览') + (s.officialReferendums?.length?' · 玩家名册：':' · ') + ordered.filter(e=>e.stage==='open').length + ' 场投票中');
  }
  async function api(payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const headers = {Accept:'application/json'};
      const init = {method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error',headers,signal:controller.signal};
      if (payload) {
        init.method = 'POST';
        headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(payload);
      }
      const response = await fetch('/api/elections',init);
      const data = await response.json();
      if (!response.ok) {
        const error = new Error('request failed');
        if (response.status >= 400 && response.status < 500 && nonblank(data?.error)) error.notice = data.error;
        throw error;
      }
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }
  async function refreshList(ballot = null) {
    if (busy || pending) return;
    busy = true;
    refresh.disabled = true;
    empty.hidden = true;
    timestamp.textContent = '';
    resetList();
    let accepted = false, rejected = '';
    try {
      if (ballot) {
        message('正在提交，请勿重复操作…');
        try {
          const result = await api(ballot);
          accepted = result?.ok === true && typeof result.replayed === 'boolean';
        } catch (error) {
          rejected = error.notice || '';
        }
      }
      message('正在核对服务器记录…');
      const s = await api();
      render(s);
      if (ballot) {
        const receipt = s.voterTag === ballot.voterTag && s.elections.some(e => e.id === ballot.electionId && e.hasVoted);
        if (accepted) message(receipt ? '投票成功，已核对登记记录。' : '服务器已接受选票。请登录原账户核对登记。');
        else if (rejected) message(rejected, true);
        else if (receipt) message('已查到你的投票记录，无需再次提交。');
        else message('未能确认本次提交。请先刷新公告核对登记状态。', true);
      }
    } catch {
      resetList();
      empty.hidden = true;
      timestamp.textContent = '';
      message(accepted ? '服务器已接受选票，但未能刷新公告。请稍后重试刷新。'
        : ballot ? (rejected || '尚未确认投票结果。') + ' 请刷新公告核对登记状态。'
        : '暂时无法核实投票公告，请稍后刷新。', true);
    } finally {
      busy = false;
      refresh.disabled = false;
      if (ballot) {
        status.tabIndex = -1;
        status.focus();
      }
    }
  }
  function clearDialog() {
    pending = null;
    byId('confirm-election').textContent = '';
    byId('confirm-choice').textContent = '';
    if (dialog.open) dialog.close();
  }
  byId('cancel-vote').addEventListener('click',clearDialog);
  dialog.addEventListener('cancel',clearDialog);
  confirm.addEventListener('click', () => {
    if (busy || !pending || !dialog.open) return;
    const payload = pending;
    clearDialog();
    refreshList(payload);
  });
  refresh.addEventListener('click', () => refreshList());
  window.addEventListener('pagehide', () => {
    clearDialog();
    resetList();
    empty.hidden = true;
    timestamp.textContent = '';
    message('正在重新核对投票公告…');
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshList();
  });
  refreshList();
})();
