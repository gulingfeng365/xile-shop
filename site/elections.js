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
  const percent = (part, total) => total ? (part / total * 100).toFixed(1) + '%' : '—';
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
  function card(e, s, index) {
    const box = el('article', undefined, 'card');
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
    if (e.stage === 'closed') {
      box.append(el('h3','计票结果'));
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
  function render(s) {
    if (!checkSnapshot(s)) throw new Error('invalid snapshot');
    document.dispatchEvent(new CustomEvent('xile-election-session',{detail:{tag:s.configured&&s.authenticated&&s.canPublish===true?s.voterTag:null}}));
    account.textContent = s.authenticated ? '查看账户 →' : '登录账户 →';
    timestamp.textContent = '服务器更新于 ' + moment(s.serverNow) + '（UTC+8）';
    empty.hidden = s.elections.length !== 0;
    list.replaceChildren();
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
    message((s.authenticated ? '已登录' : '访客浏览') + ' · ' + ordered.filter(e=>e.stage==='open').length + ' 场投票中');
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
    list.replaceChildren();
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
      list.replaceChildren();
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
    list.replaceChildren();
    empty.hidden = true;
    timestamp.textContent = '';
    message('正在重新核对投票公告…');
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshList();
  });
  refreshList();
})();
