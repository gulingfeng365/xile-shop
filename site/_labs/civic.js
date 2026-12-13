(() => {
  'use strict';
  const VERSION = 1, STORAGE = 'xile-civic-v1', ALLOWANCE = 120, NEEDED = 3, MAX = 900;
  const VOTE_LABEL = { yes: '赞成', no: '反对', abstain: '弃权' };
  const proposals = {
    'reading-room': { title: '延长公共阅览室开放', cost: 46, details: '模拟安排阅览室每周两晚延时开放，并记录新增值班。', tradeoff: '优点：下班后也能借阅。代价：额外值班与照明。', votes: ['yes', 'yes', 'no', 'abstain'] },
    'rain-shelters': { title: '更换公交站遮雨棚', cost: 86, details: '模拟修整两处公交站的棚顶及排水，完工后检查积水。', tradeoff: '优点：减少候车淋雨。代价：本轮可用预算将明显减少。', votes: ['yes', 'no', 'yes', 'no'] },
    'wayfinding': { title: '更新街区导向牌', cost: 28, details: '模拟更换磨损的路线指示牌，为市场和档案室标注步行方向。', tradeoff: '优点：公共地点更容易找。代价：需更新旧牌并重新核对方向。', votes: ['yes', 'yes', 'abstain', 'no'] },
  };
  const jobs = {
    archivist: { title: '档案整理员', duty: '核对两张资料卡的日期并登记来源。', receipt: '已记录：两张来源卡通过核对。' },
    librarian: { title: '阅览室管理员', duty: '整理归还的图书并检查预约书架。', receipt: '已记录：归还图书归架，预约架复核完成。' },
    gardener: { title: '公园养护员', duty: '巡查步道花坛并登记缺水区域。', receipt: '已记录：花坛缺水点已列入养护单。' },
    transit: { title: '公交调度助理', duty: '检查早班时刻表与站牌名称是否一致。', receipt: '已记录：早班站名和时刻已复核。' },
    inspector: { title: '集市巡查员', duty: '检查集市的通行线和公共指引。', receipt: '已记录：集市通行线及指引检查完成。' },
    clerk: { title: '社区事务助理', duty: '把本周居民意见按公共岗位分送。', receipt: '已记录：社区意见已按事项分类。' },
  };
  const candidates = {
    'song-qiao': { title: '宋乔', focus: '公共阅览与夜间服务', count: 6 },
    'du-yang': { title: '杜旸', focus: '步行接驳与公交站点', count: 6 },
    'lin-he': { title: '林禾', focus: '市集维护与社区公开记录', count: 5 },
  };

  const own = (map, key) => typeof key === 'string' && Object.hasOwn(map, key);
  function period(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(iso)) throw Error('演练时间无效。');
    const stamp = new Date(iso);
    if (!Number.isFinite(stamp.getTime()) || stamp.toISOString() !== iso) throw Error('演练时间无效。');
    const local = new Date(stamp.getTime() + 8 * 3600 * 1000);
    const day = local.toISOString().slice(0, 10);
    local.setUTCDate(local.getUTCDate() - (local.getUTCDay() + 6) % 7);
    return { day, week: local.toISOString().slice(0, 10) };
  }
  const fresh = () => ({ budget: ALLOWANCE, bills: {}, job: null, days: {}, resident: false, ballots: {}, events: [] });
  const billState = (state, id) => state.bills[id]?.status || 'proposed';
  const statusNames = { proposed:'待审议', reviewed:'已审议，待表决', passed:'已通过', rejected:'已否决', executed:'已执行' };
  function decision(votes) {
    const count = { yes:0, no:0, abstain:0 };
    for (const vote of votes) count[vote]++;
    return count;
  }
  function governmentReason(state, id) {
    if (!own(proposals, id)) return '没有这份议案。';
    const current = billState(state, id);
    if (current === 'executed') return '已执行，不会重复扣预算。';
    if (current !== 'passed') return '尚未通过，不得执行。';
    if (state.budget < proposals[id].cost) return '现有模拟预算不足，暂不能执行。';
    return '';
  }
  function advance(state, action) {
    if (!action || typeof action !== 'object' || state.events.length >= MAX) throw Error('演练记录无效或已达到保存上限。');
    const { type, id, vote, at } = action;
    const { day, week } = period(at);
    const next = { ...state };
    let summary;
    if (type === 'review') {
      if (!own(proposals,id) || billState(state,id) !== 'proposed') throw Error('只能审议尚未开始的议案。');
      next.bills = { ...state.bills, [id]: {status:'reviewed'} };
      summary = '议会开始审议「' + proposals[id].title + '」。';
    } else if (type === 'vote') {
      if (!own(proposals,id) || billState(state,id) !== 'reviewed') throw Error('这份议案须先审议，且不可重投。');
      if (!own(VOTE_LABEL,vote)) throw Error('请选择赞成、反对或弃权。');
      const result = decision([vote,...proposals[id].votes]), status = result.yes >= NEEDED ? 'passed' : 'rejected';
      next.bills = { ...state.bills, [id]: { status, vote, result } };
      summary = '「' + proposals[id].title + '」' + statusNames[status] + '：赞成 ' + result.yes + '、反对 ' + result.no + '、弃权 ' + result.abstain + '。';
    } else if (type === 'execute') {
      const reason = governmentReason(state,id);
      if (reason) throw Error(reason);
      next.budget -= proposals[id].cost;
      next.bills = { ...state.bills, [id]: { ...state.bills[id], status:'executed' } };
      summary = '政府执行「' + proposals[id].title + '」，扣 ' + proposals[id].cost + ' 预算点，余 ' + next.budget + '。';
    } else if (type === 'job') {
      if (!own(jobs,id)) throw Error('请选择有效职业。');
      if (state.job === id) throw Error('已选定这份职业。');
      next.job = id;
      summary = '选定职业：' + jobs[id].title + '。';
    } else if (type === 'duty') {
      if (!own(jobs,state.job) || id !== state.job) throw Error('请先选定当前职业。');
      if (state.days[day]) throw Error('本日已值勤。换职业不增加次数。');
      next.days = { ...state.days, [day]: id };
      summary = jobs[id].title + ' · ' + jobs[id].receipt;
    } else if (type === 'register') {
      if (state.resident) throw Error('已登记本机演练居民。');
      next.resident = true;
      summary = '已登记本机演练居民。';
    } else if (type === 'ballot') {
      if (!state.resident) throw Error('请先登记为本机演练居民。');
      if (state.ballots[week]) throw Error('本周已投票。下一周可重投一次。');
      if (!own(candidates,id)) throw Error('请选择虚构候选人。');
      next.ballots = { ...state.ballots, [week]: id };
      summary = '模拟选举已收本周 1 票（周起始 ' + week + '）。';
    } else throw Error('未知的演练操作。');
    const clean = { type, at };
    if (id !== undefined) clean.id = id;
    if (vote !== undefined) clean.vote = vote;
    return { ...next, events:[...state.events, { ...clean, summary }] };
  }
  const encode = (state) => ({version:VERSION, events:state.events.map(({summary,...action})=>action)});
  function decode(raw) {
    const data = JSON.parse(raw);
    if (!data || data.version !== VERSION || !Array.isArray(data.events) || data.events.length > MAX) throw Error('本机存档版本不兼容。');
    return data.events.reduce(advance,fresh());
  }
  function tally(selected) {
    return Object.entries(candidates).map(([id,person]) => ({id,title:person.title,count:person.count + Number(selected === id)}));
  }
  window.XileCivicCore = { period, fresh, advance, encode, decode, tally, governmentReason };

  const $ = (id) => document.getElementById(id);
  if (!$('civic')) return;
  const el = (tag, words, cls) => {
    const element = document.createElement(tag);
    if (words != null) element.textContent = words;
    if (cls) element.className = cls;
    return element;
  };
  const button = (words, handler, cls='cv-button') => {
    const element = el('button',words,cls);
    element.type = 'button';
    element.addEventListener('click',handler);
    return element;
  };
  const notice = (words,error=false) => {
    $('cv-notice').textContent=words;
    $('cv-notice').dataset.tone=error?'error':'ok';
  };
  const now = () => new Date().toISOString();
  const read = () => {
    const raw = localStorage.getItem(STORAGE);
    return raw ? decode(raw) : fresh();
  };
  let state=fresh(), selected='reading-room', confirmExecution=null, blocked=false, currentKey='';
  function restore() {
    try { state=read();blocked=false;return true; }
    catch { blocked=true;notice('本机市政记录无法读取。为避免覆盖，已暂停写入。',true);return false; }
  }
  function transact(action) {
    const perform = () => {
      if (blocked) throw Error('本机记录不可读，未执行。');
      const authoritative = read();
      const next = advance(authoritative,{...action,at:now()});
      localStorage.setItem(STORAGE,JSON.stringify(encode(next)));
      state=next;
      confirmExecution=null;
      render();
      notice(next.events.at(-1).summary);
    };
    const pending = navigator.locks?.request
      ? navigator.locks.request(STORAGE,perform)
      : Promise.resolve().then(perform);
    pending.catch(error=>{
      if (restore()) render();
      notice(error instanceof Error ? error.message : '本机无法保存，这次操作未提交。',true);
    });
  }
  function radioForm(legend, items, optionName, action, label) {
    const form = el('form'), field = el('fieldset',null,'cv-vote');
    field.appendChild(el('legend',legend));
    for (const [id,title,help] of items) {
      const row=el('label'), input=el('input'), text=el('span',title);
      input.type='radio';input.name=optionName;input.value=id;input.required=true;
      if (help) text.appendChild(el('small',help));
      row.append(input,text);field.appendChild(row);
    }
    const submit=el('button',label,'cv-button');submit.type='submit';
    submit.disabled=blocked;
    form.append(field,submit);
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const picked = new FormData(form).get(optionName);
      if (picked) action(picked);
    });
    return form;
  }
  function renderCouncil() {
    const list=$('cv-proposal-list'), detail=$('cv-proposal-detail');
    const prior=list.querySelector(':focus')?.dataset.bill;
    list.replaceChildren(...Object.entries(proposals).map(([id,p])=>{
      const item=button(p.title,()=>{selected=id;renderCouncil();},'cv-button cv-outline');
      item.dataset.bill=id;item.setAttribute('aria-pressed',String(id===selected));
      return item;
    }));
    if (prior) [...list.children].find(item=>item.dataset.bill===prior)?.focus();
    const p=proposals[selected], bill=state.bills[selected], status=billState(state,selected);
    detail.replaceChildren(el('h3',p.title),el('p',p.details),el('p',statusNames[status] + ' · 拟用 ' + p.cost + ' 预算点','cv-small'));
    if (status==='proposed'||status==='reviewed') {
      detail.appendChild(el('p',p.tradeoff));
    }
    if (status==='proposed') {
      const review=button('开始审议',()=>transact({type:'review',id:selected}));review.disabled=blocked;detail.appendChild(review);
    } else if (status==='reviewed') {
      const id=selected;
      detail.appendChild(radioForm('投出你操作的议员一票',Object.entries(VOTE_LABEL),'council-vote',vote=>transact({type:'vote',id,vote}),'确认议会表决'));
    } else {
      const {yes,no,abstain}=bill.result;
      detail.appendChild(el('p','赞成 '+yes+' · 反对 '+no+' · 弃权 '+abstain+'。你的票：'+VOTE_LABEL[bill.vote]+'。','cv-result'));
      detail.appendChild(el('p','其余四个模拟席：'+p.votes.map(v=>VOTE_LABEL[v]).join('、')+'。','cv-small'));
    }
  }
  function renderGovernment() {
    $('cv-budget').textContent=state.budget;
    $('cv-execution-list').replaceChildren(...Object.entries(proposals).map(([id,p])=>{
      const row=el('div',null,'cv-execution'), context=el('div'), reason=governmentReason(state,id);
      context.append(el('h3',p.title),el('p',statusNames[billState(state,id)]+' · '+p.cost+' 预算点'));
      if (reason) context.appendChild(el('p',reason));
      const armed=confirmExecution===id&&!reason;
      if (armed) context.appendChild(el('p','确认后余额为 '+(state.budget-p.cost)+' 预算点。'));
      row.appendChild(context);
      const right=el('div');
      const apply=button(armed?'确认执行':'预览执行',()=>{
        if (armed) transact({type:'execute',id});
        else { confirmExecution=id;renderGovernment();$('cv-execution-list').querySelector('[data-execution="'+id+'"]')?.focus(); }
      },'cv-button cv-outline');
      apply.dataset.execution=id;apply.disabled=blocked||Boolean(reason);right.appendChild(apply);
      if (armed) right.appendChild(button('取消',()=>{confirmExecution=null;renderGovernment();},'cv-button cv-outline'));
      row.appendChild(right);
      return row;
    }));
  }
  function renderCareer(day) {
    $('cv-today').textContent='演练日期 · '+day+'（UTC+8）';
    const panel=$('cv-duty'), job=state.job, done=state.days[day];
    const select=$('cv-job');select.disabled=blocked;select.value=job||'';
    $('cv-career-form').querySelector('button').disabled=blocked;
    panel.replaceChildren();
    if (!job) { panel.appendChild(el('p','尚未选择职业。'));return; }
    panel.append(el('h3',jobs[job].title),el('p',jobs[job].duty));
    if (done) {
      panel.appendChild(el('p','今日已完成 '+jobs[done].title+' 的值勤。'+jobs[done].receipt,'cv-result'));
    } else {
      const work=button('完成今日值勤',()=>transact({type:'duty',id:job}));work.disabled=blocked;
      panel.appendChild(work);
    }
  }
  function renderElection(week) {
    $('cv-week').textContent='本周起始 · '+week+'（周一，UTC+8）';
    const root=$('cv-election-body'), ballot=state.ballots[week];
    root.replaceChildren();
    if (!state.resident) {
      const register=button('登记为本机演练居民',()=>transact({type:'register'}));register.disabled=blocked;root.appendChild(register);
    } else if (!ballot) {
      root.appendChild(radioForm('三位虚构候选人',Object.entries(candidates).map(([id,p])=>[id,p.title,p.focus]),'election-vote',id=>transact({type:'ballot',id}),'投出本周模拟选票'));
      root.appendChild(el('p','提交后才显示脚本票加上你的一票。','cv-small'));
    } else {
      const counts=tally(ballot), max=Math.max(...counts.map(x=>x.count)), leaders=counts.filter(x=>x.count===max).map(x=>x.title);
      root.appendChild(el('p','本周已投 · '+candidates[ballot].title,'cv-result'));
      const rows=el('ul');
      for (const x of counts) rows.appendChild(el('li',x.title+'：'+x.count+' 票'));
      root.append(rows,el('p',(leaders.length>1?'本周模拟并列：':'本周模拟领先：')+leaders.join('、')+'。','cv-small'));
    }
  }
  function render() {
    const {day,week}=period(now());currentKey=day+'|'+week;
    renderCouncil();renderGovernment();renderCareer(day);renderElection(week);
    const log=$('cv-log');log.replaceChildren();
    for (const action of state.events.slice(-12).reverse()) log.appendChild(el('li',period(action.at).day+' · '+action.summary));
    if (!state.events.length) log.appendChild(el('li','尚无记录。选择一份议案或登记居民开始。'));
  }
  $('cv-job').appendChild(el('option','请选择职业'));
  $('cv-job').firstElementChild.value='';
  for (const [id,job] of Object.entries(jobs)) {
    const option=el('option',job.title);option.value=id;$('cv-job').appendChild(option);
  }
  $('cv-career-form').addEventListener('submit',event=>{
    event.preventDefault();
    const id=$('cv-job').value;
    if (own(jobs,id)) transact({type:'job',id});
    else notice('请选择职业再确认。',true);
  });
  if (restore()) notice('本机演练已就绪。无需登录，不影响联邦币或账户。');
  render();$('cv-content').hidden=false;
  window.addEventListener('storage',event=>{
    if (event.key===STORAGE || event.key===null) {
      confirmExecution=null;
      if (restore()) { render();notice('已读取同浏览器其他页面的市政变动。'); }
    }
  });
  function checkDate() {
    const {day,week}=period(now());
    if (currentKey!==day+'|'+week) { render();notice('演练日期已更新。'); }
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDate();});
  setInterval(checkDate,30000);
})();
