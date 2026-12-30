/* 原耽银行：款项与规则只由服务端确定。 */
(() => {
  'use strict';
  const find = name => document.getElementById('loan-' + name);
  const names = [
    'status','guest','reload','resume','dashboard','wallet','deposit','limit','origination',
    'origination-note','quote-form','quote-fields','principal','weeks','preview','quote-error',
    'quote','quote-title','quote-data','borrow','active','active-state','active-data','due-help',
    'payment-form','payment-fields','amount','payment-help','payment-error','repay','payoff',
    'history','history-empty','refresh','dialog','confirm-title','confirm-body','dialog-status','cancel','confirm'
  ];
  const el = Object.fromEntries(names.map(name => [name, find(name)]));
  if (names.some(name => !el[name])) return;

  const endpoint = '/api/loan';
  const currency = new Intl.NumberFormat('zh-CN');
  const pct = new Intl.NumberFormat('zh-CN', {style:'percent', maximumFractionDigits:2});
  const dates = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const terms = [4,8,12], minPrincipal = 20;
  const kindLabels = Object.freeze({borrow:'借款入账',repay:'分期还款',payoff:'提前结清'});
  let model = null, quote = null, pending = null, returnFocus = null;
  let reading = false, quoting = false, sending = false, verified = false, generation = 0;
  let activeRead = null, readEpoch = 0, ownerKey = null, lastOwner = null, asleep = false, wakeNeeded = false, authRejected = false;
  const parked = new Map();
  const readTimeoutMs = 120000, sessionEndpoint = '/api/session';

  const coin = value => currency.format(value) + ' 联邦币';
  const isCoin = value => Number.isSafeInteger(value) && value >= 0;
  const parseCoin = value => {
    const raw = String(value).trim();
    if (!/^[1-9][0-9]{0,15}$/.test(raw)) return null;
    const n = Number(raw);
    return isCoin(n) && n > 0 ? n : null;
  };
  const isRatio = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
  const isTerm = n => Number.isSafeInteger(n) && terms.includes(n);
  const dateOf = value => {
    if (value === null || value === undefined || !['string','number'].includes(typeof value)) return null;
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d : null;
  };
  const date = value => {const d = dateOf(value); return d ? dates.format(d) : '—';};
  const active = a => a && [a.principal,a.installment,a.totalDue,a.paid,a.outstanding,a.dueNow].every(isCoin) &&
    (typeof a.overdue === 'boolean' || isCoin(a.overdue) || a.overdue == null) &&
    isTerm(a.termWeeks) && isRatio(a.apr) && typeof a.status === 'string';
  const snapshot = v => v && [v.wallet,v.deposit,v.maxPrincipal].every(isCoin) && Array.isArray(v.history) &&
    (v.active === null || active(v.active));
  const validQuote = (v,p,w) => v && v.principal === p && v.termWeeks === w && isRatio(v.apr) &&
    [v.principal,v.installment,v.totalDue,v.interest,v.maxPrincipal].every(isCoin) && !!dateOf(v.firstDueAt);
  function dedupeId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
  }
  function make(tag, text) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    return item;
  }
  function facts(target, rows) {
    const frag = document.createDocumentFragment();
    for (const [label,value] of rows) {
      const cell = make('div');
      cell.append(make('dt',label),make('dd',value));
      frag.append(cell);
    }
    target.replaceChildren(frag);
  }
  function message(text,tone) {
    el.status.textContent = text;
    if (tone) el.status.dataset.tone = tone;
    else delete el.status.dataset.tone;
  }
  function inline(name, text) {
    el[name].textContent = text;
    el[name].hidden = !text;
    const input = name === 'quote-error' ? el.principal : name === 'payment-error' ? el.amount : null;
    if (input) {
      if (text) input.setAttribute('aria-invalid','true');
      else input.removeAttribute('aria-invalid');
    }
  }
  function invalidateQuote() {
    generation += 1;
    quote = null;
    el.quote.hidden = true;
  }
  // An unresolved operation stays private to its previously observed owner.
  // It is never resent automatically, and an unsent confirmation is discarded.
  function detachPending() {
    if (pending?.owner && (pending.uncertain || sending)) {
      pending.uncertain = true;
      parked.set(pending.owner,pending);
    }
    pending = null;
    hideDialog(false);
  }
  function settlePending(current) {
    if (pending === current) pending = null;
    if (parked.get(current.owner) === current) parked.delete(current.owner);
  }
  function clearPrivateView(clearInputs = false) {
    detachPending();model = null;ownerKey = null;verified = false;invalidateQuote();
    el.dashboard.hidden = true;el.reload.hidden = false;
    // Do not leave a previous account's private values in hidden markup.
    for(const k of ['wallet','deposit','limit']) el[k].textContent = '—';
    for(const k of ['active-data','quote-data','history']) el[k].replaceChildren();
    for(const k of ['active-state','due-help','payment-help','confirm-title','confirm-body']) el[k].textContent = '';
    el['history-empty'].hidden = false;el.amount.placeholder = '输入正整数';
    inline('quote-error','');inline('payment-error','');inline('dialog-status','');
    if (clearInputs) {el.principal.value = '';el.amount.value = '';}
  }
  function acceptOwner(owner) {
    if (lastOwner && lastOwner !== owner) {el.principal.value = '';el.amount.value = '';}
    ownerKey = lastOwner = owner;
    pending = parked.get(owner) || null;parked.delete(owner);
  }
  function signedOut() {
    authRejected = true;
    clearPrivateView(true);
    el.guest.hidden = false;
    message('登录后可查看站内额度、分期与记录。');
    controls();
  }
  const overdue = a => a.overdue === true || (isCoin(a.overdue) && a.overdue > 0) || a.status === 'overdue';
  function controls() {
    const working = reading || quoting || sending;
    const lock = working || !verified || !!pending;
    el.dashboard.setAttribute('aria-busy',working ? 'true' : 'false');
    el['quote-fields'].disabled = lock || !model || !!model.active || model.maxPrincipal < minPrincipal;
    el['payment-fields'].disabled = lock || !model?.active || model.wallet === 0;
    el.borrow.disabled = lock || !quote || !!model?.active;
    el.payoff.disabled = lock || !model?.active || model.active.outstanding > model.wallet;
    el.reload.disabled = working;
    el.refresh.disabled = working;
    el.confirm.disabled = sending || !verified || !pending || pending.owner !== ownerKey || asleep || document.hidden;
    el.cancel.disabled = sending;
    el.resume.hidden = !verified || !pending?.uncertain || pending.owner !== ownerKey || el.dialog.open;
    el.resume.disabled = working || !verified;
  }

  function renderHistory(rows) {
    const frag = document.createDocumentFragment();
    let count = 0;
    for (const row of rows.slice(0,50)) {
      if (!row || !Object.hasOwn(kindLabels,row.kind) || !isCoin(row.amount)) continue;
      const item = make('li');
      item.append(make('strong',kindLabels[row.kind]),make('span',coin(row.amount)));
      const when = dateOf(row.createdAt);
      if (when) {
        const time = make('time',dates.format(when));
        time.dateTime = when.toISOString();
        item.append(time);
      }
      frag.append(item);
      count += 1;
    }
    el.history.replaceChildren(frag);
    el['history-empty'].hidden = count !== 0;
  }

  function render(v) {
    model = v;
    verified = true;
    el.dashboard.hidden = false;
    el.guest.hidden = true;
    el.reload.hidden = true;
    el.wallet.textContent = coin(v.wallet);
    el.deposit.textContent = coin(v.deposit);
    el.limit.textContent = coin(v.maxPrincipal);
    const a = v.active;
    el.active.hidden = !a;
    el.origination.hidden = !!a;
    el['origination-note'].textContent = v.maxPrincipal < minPrincipal
      ? '当前额度未达最低借款额 20 联邦币。试算不会放款。'
      : '最低借款额 20 联邦币。年利率固定 12%，按计划剩余本金计息。';
    if (a) {
      invalidateQuote();
      const late = overdue(a);
      el['active-state'].textContent = late ? '存在未按期还款' : '还款中';
      el['active-state'].dataset.state = late ? 'overdue' : 'active';
      facts(el['active-data'],[
        ['借款本金',coin(a.principal)],['年利率',pct.format(a.apr)],['期限',a.termWeeks + ' 周'],
        ['放款日期',date(a.startAt)],['每期金额',coin(a.installment)],['总应还',coin(a.totalDue)],
        ['累计已还',coin(a.paid)],['当前结清金额',coin(a.outstanding)],['到期未还',coin(a.dueNow)],
        ['最早未付期到期日',date(a.nextDueAt)]
      ]);
      el['due-help'].textContent = late ? '已有未按期偿还的联邦币，本版本不另收逾期费。' : '所示金额和到期日以账户记录为准。不会自动扣款。';
      const max = Math.min(a.outstanding,v.wallet);
      el['payment-help'].textContent = max ? '从钱包扣款，本次最多可还 ' + coin(max) + '。' : '钱包没有足够的联邦币可还款；银行存款不会自动转入。';
      el.amount.placeholder = a.dueNow && max ? '如 ' + Math.min(a.dueNow,max) : '输入正整数';
    }
    renderHistory(v.history);
    controls();
  }

  async function request(query = '', body) {
    const options = {method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{'accept':'application/json'}};
    if (body) {
      options.headers['content-type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const response = await fetch(endpoint + query, options);
    let data;
    try { data = await response.json(); } catch (_) { data = null; }
    return {response,data};
  }
  // A hard budget covers headers, body and both existing session checks.
  // No caller may use this for a write or for automatic loan repayment.
  function readError(name,message) { return Object.assign(new Error(message),{name}); }
  function beginRead() {
    const controller = new AbortController();
    let timer,terminal = null,finished = false,rejectDeadline;
    const expired = new Promise((_,reject) => {rejectDeadline = reject;});expired.catch(()=>{});
    function stop(name,message) {
      if (finished || terminal) return;
      terminal = readError(name,message);clearTimeout(timer);controller.abort();rejectDeadline(terminal);
    }
    timer = setTimeout(()=>stop('LoanReadTimeout','读取超时，请重新读取账户。'),readTimeoutMs);
    return {epoch:++readEpoch,signal:controller.signal,
      wait(task){if(terminal)return Promise.reject(terminal);return Promise.race([Promise.resolve().then(()=>{if(terminal)throw terminal;return task();}),expired]);},
      cancel:()=>stop('LoanReadSuperseded','旧读取已失效。'),finish(){finished = true;clearTimeout(timer);}};
  }
  function requireCurrentRead(read) {
    if (activeRead !== read || read.epoch !== readEpoch || asleep || document.hidden)
      throw readError('LoanReadSuperseded','旧读取已失效。');
  }
  async function readGet(read,url) {
    const response = await read.wait(()=>fetch(url,{method:'GET',credentials:'same-origin',cache:'no-store',headers:{'accept':'application/json'},signal:read.signal}));
    requireCurrentRead(read);
    if (response.status === 401 || response.status === 403) {
      read.cancel();throw readError('LoanReadAuth','账户授权已失效，请重新登录后读取。');
    }
    let data;
    try {data = await read.wait(()=>response.json());}
    catch(err) {if(err.name?.startsWith('LoanRead')||err.name==='AbortError')throw err;throw readError('LoanReadResponse','暂时无法读取有效记录，请重新读取账户。');}
    requireCurrentRead(read);return {response,data};
  }
  async function sessionOwner(read) {
    const {response,data} = await readGet(read,sessionEndpoint);
    if (response.ok && data?.user === null) throw readError('LoanReadAuth','请先登录游戏账户。');
    if (!response.ok) throw readError('LoanReadIdentity','当前账户暂未核实，请重试。');
    const id = data?.user?.id;
    if (typeof id === 'string' && id) return 's:'+id;
    if (Number.isSafeInteger(id) && id > 0) return 'n:'+id;
    throw readError('LoanReadIdentity','当前账户暂未核实，请重试。');
  }
  async function checkedRead(read,query='',expectedOwner=null) {
    // Existing same-origin session reads discard an observed account
    // change, not a new or atomic server-side authorization contract.
    const before = await sessionOwner(read);
    if (expectedOwner && before !== expectedOwner) throw readError('LoanReadChanged','账户已变化，旧记录未显示，请重新读取。');
    const result = await readGet(read,endpoint+query);
    const after = await sessionOwner(read);requireCurrentRead(read);
    if (before !== after) throw readError('LoanReadChanged','账户已变化，旧记录未显示，请重新读取。');
    return {...result,owner:before};
  }
  function resumeRead() {
    if (wakeNeeded && !activeRead && !reading && !quoting && !sending && !asleep && !document.hidden && !authRejected) {
      wakeNeeded = false;void load();
    }
  }
  function handleReadFailure(err,read,quoteRead=false) {
    if (activeRead !== read || read.epoch !== readEpoch) return;
    if (err.name === 'LoanReadAuth') {signedOut();return;}
    clearPrivateView(err.name === 'LoanReadChanged');
    const text = err instanceof TypeError ? '网络暂时不可用，请重新读取账户。' : err.message;
    if (quoteRead) inline('quote-error',text);
    message(text || '暂时无法读取借款账户，请重试。','error');
  }
  function suspendReadView() {
    asleep = true;readEpoch += 1;activeRead?.cancel();wakeNeeded = true;
    clearPrivateView();message('等待重新核实当前账户…');controls();
  }
  function wakeReadView() {
    asleep = false;
    if (document.hidden || authRejected || activeRead) {controls();return;}
    wakeNeeded = true;resumeRead();
  }
  function errorText(data, fallback) {
    return typeof data?.error === 'string' && data.error.trim() ? data.error.slice(0,500) : fallback;
  }
  async function load(statusAfter) {
    if (asleep || document.hidden) {wakeNeeded = true;return;}
    if (reading || quoting || sending || activeRead) return;
    wakeNeeded = false;authRejected = false;reading = true;
    clearPrivateView();
    const read = beginRead();activeRead = read;
    inline('quote-error','');inline('payment-error','');
    message('正在读取借款账户…');controls();
    try {
      const {response,data,owner} = await checkedRead(read);
      if (!response.ok || !snapshot(data)) throw new Error(errorText(data,'暂时无法读取借款账户，请重试。'));
      requireCurrentRead(read);acceptOwner(owner);render(data);
      if (pending?.uncertain) message('上次操作的结果尚未确认。可以查看记录，再用同一编号重试。','error');
      else if (statusAfter) message(statusAfter,'error');
      else message('已同步账户与分期记录。');
    } catch (err) {
      handleReadFailure(err,read);
    } finally {
      read.finish();if(activeRead===read)activeRead=null;
      reading = false;controls();resumeRead();
    }
  }

  async function preview(event) {
    event.preventDefault();
    if (reading || quoting || sending || activeRead || pending || !verified || !ownerKey || asleep || document.hidden || model.active || model.maxPrincipal < minPrincipal) return;
    invalidateQuote();
    const nonce = generation;
    const principal = parseCoin(el.principal.value);
    const weeks = Number(el.weeks.value);
    if (!principal || principal < minPrincipal || principal > model.maxPrincipal || !isTerm(weeks)) {
      inline('quote-error', '请输入至少 20 联邦币的正整数：最多 ' + coin(model.maxPrincipal) + '。');
      el.principal.focus();
      return;
    }
    inline('quote-error','');
    quoting = true;
    const openingOwner = ownerKey,read = beginRead();activeRead = read;
    message('正在试算，不会放款。');
    controls();
    try {
      const params = new URLSearchParams({principal:String(principal),weeks:String(weeks)});
      const {response,data} = await checkedRead(read,'?' + params.toString(),openingOwner);
      if (nonce !== generation) return;
      if (!response.ok || !snapshot(data) || data.active || !validQuote(data.quote,principal,weeks)) {
        // A completed, same-owner explicit validation reply is not a lost
        // read. Preserve the original form correction/retry behavior.
        if (response.ok && snapshot(data)) render(data);
        inline('quote-error',errorText(data,'暂时无法出具试算。请刷新账户后重试。'));
        message('没有生成有效试算。','error');return;
      }
      render(data);
      quote = data.quote;
      const rows = [
        ['借款本金',coin(quote.principal)],['年利率',pct.format(quote.apr)],['期限上限',quote.termWeeks + ' 周'],
        ['预计首期',coin(quote.installment)],['利息合计',coin(quote.interest)],['总应还',coin(quote.totalDue)],
        ['首个到期日',date(quote.firstDueAt)],['额度上限',coin(quote.maxPrincipal)]
      ];
      if (Number.isSafeInteger(quote.periods) && quote.periods > 0 && quote.periods <= quote.termWeeks) rows.splice(3,0,['实际计划期数',quote.periods + ' 期']);
      if (isCoin(quote.lastInstallment)) rows.splice(rows.length - 2,0,['预计末期',coin(quote.lastInstallment)]);
      facts(el['quote-data'],rows);
      el.quote.hidden = false;
      el['quote-title'].focus();
      message('试算完成，未发放任何联邦币。');
    } catch (err) {
      handleReadFailure(err,read,true);
    } finally {
      read.finish();if(activeRead===read)activeRead=null;
      quoting = false;controls();resumeRead();
    }
  }

  function hideDialog(restore = true) {
    if (el.dialog.open) {
      if (typeof el.dialog.close === 'function') el.dialog.close();
      else el.dialog.removeAttribute('open');
    }
    if (restore) {
      const focus = returnFocus && !returnFocus.disabled && returnFocus.closest('[hidden]') === null ? returnFocus : el.refresh;
      if (!el.dashboard.hidden) focus.focus();
    }
  }
  function presentDialog() {
    if (!pending || el.dialog.open || !verified || pending.owner !== ownerKey || asleep || document.hidden) return;
    el['confirm-title'].textContent = pending.title;
    el['confirm-body'].textContent = pending.summary;
    el.confirm.textContent = pending.uncertain ? '用原编号重试' : pending.label;
    el.cancel.textContent = pending.uncertain ? '暂不重试' : '取消';
    inline('dialog-status',pending.uncertain ? '上次请求尚未确认。本次将使用原操作编号，不会生成第二笔操作。' : '');
    if (typeof el.dialog.showModal === 'function') el.dialog.showModal();
    else el.dialog.setAttribute('open','');
    el.cancel.focus();
    controls();
  }
  function stage(body,title,summary,label,trigger) {
    if (reading || quoting || sending || pending || !verified || !ownerKey || asleep || document.hidden) return;
    let requestId;
    try { requestId = dedupeId(); } catch (_) { message('此环境无法创建安全操作编号，请改用正常的 HTTPS 页面。','error'); return; }
    pending = {body:{...body,requestId},title,summary,label,uncertain:false,owner:ownerKey};
    returnFocus = trigger;
    presentDialog();
  }

  function onBorrow() {
    if (!quote || !model || model.active || parseCoin(el.principal.value) !== quote.principal || Number(el.weeks.value) !== quote.termWeeks) return;
    stage({action:'borrow',principal:quote.principal,weeks:quote.termWeeks},'确认借款',
      '将有 ' + coin(quote.principal) + ' 转入你的站内钱包。' + quote.termWeeks + ' 周分期，年利率 ' + pct.format(quote.apr) +
      '，总应还 ' + coin(quote.totalDue) + '，首期到期 ' + date(quote.firstDueAt) + '。确认前不会放款。','确认借款',el.borrow);
  }
  function onRepay(event) {
    event.preventDefault();
    if (!model?.active || pending) return;
    const max = Math.min(model.wallet,model.active.outstanding);
    const amount = parseCoin(el.amount.value);
    if (!amount || amount > max) {
      inline('payment-error','请输入不超过 ' + coin(max) + ' 的正整数。');
      el.amount.focus();
      return;
    }
    inline('payment-error','');
    stage({action:'repay',amount},'确认本次还款','将从站内钱包扣除 ' + coin(amount) + '，用于偿还当前分期。','确认还款',el.repay);
  }
  function onPayoff() {
    if (!model?.active || model.wallet < model.active.outstanding) return;
    stage({action:'payoff'},'确认一次结清','当前剩余应还 ' + coin(model.active.outstanding) +
      '。确认后从站内钱包一次扣款，实际结清金额由服务器核算。','确认结清',el.payoff);
  }
  function cancel() {
    if (sending || !pending) return;
    if (!pending.uncertain) pending = null;
    hideDialog(false);
    controls();
    if (pending?.uncertain) {
      message('操作还未核实。可以先刷新记录，再继续核对。','error');
      el.resume.focus();
    } else if (returnFocus && !returnFocus.disabled) returnFocus.focus();
  }
  async function submit() {
    if (!pending || !el.dialog.open || reading || quoting || sending || !verified ||
        pending.owner !== ownerKey || asleep || document.hidden) return;
    const current = pending,issuedEpoch = readEpoch;
    const stillCurrent = ()=>verified && current.owner === ownerKey && readEpoch === issuedEpoch && !asleep && !document.hidden;
    sending = true;
    inline('dialog-status','');
    controls();
    try {
      const {response,data} = await request('',current.body);
      if (response.status === 401) { settlePending(current);if(stillCurrent())signedOut();return; }
      if (response.status >= 500) throw new Error('服务器暂时没有确认结果。');
      if (!response.ok) {
        const msg = errorText(data,'未能完成操作。请核对余额或分期状态。');
        const visible = stillCurrent();
        settlePending(current);
        if(visible){sending = false;hideDialog(false);verified = false;await load(msg);}
        return;
      }
      if (data?.ok !== true || !snapshot(data)) throw new Error('没有收到可核验的余额和分期记录。');
      const visible = stillCurrent();
      settlePending(current);
      if(!visible)return;
      el.amount.value = '';
      if (current.body.action === 'borrow') el.principal.value = '';
      invalidateQuote();
      hideDialog(false);
      render(data);
      message({borrow:'借款已入站内钱包。',repay:'本次还款已到账。',payoff:'分期已结清。'}[current.body.action],'success');
      el.refresh.focus();
    } catch (err) {
      current.uncertain = true;
      if(!stillCurrent()){parked.set(current.owner,current);return;}
      message('上次操作的结果尚未确认。','error');
      inline('dialog-status',(err instanceof TypeError ? '网络中断。' : err.message + ' ') +
        '你可以用当前操作编号重试，或暂时返回刷新记录。');
      el.confirm.textContent = '用原编号重试';
      el.cancel.textContent = '暂不重试';
    } finally {
      sending = false;
      controls();resumeRead();
    }
  }

  el['quote-form'].addEventListener('submit',preview);
  el.principal.addEventListener('input',() => { invalidateQuote(); inline('quote-error',''); controls(); });
  el.weeks.addEventListener('change',() => { invalidateQuote(); inline('quote-error',''); controls(); });
  el.amount.addEventListener('input',() => inline('payment-error',''));
  el.borrow.addEventListener('click',onBorrow);
  el['payment-form'].addEventListener('submit',onRepay);
  el.payoff.addEventListener('click',onPayoff);
  el.confirm.addEventListener('click',submit);
  el.cancel.addEventListener('click',cancel);
  el.dialog.addEventListener('cancel',event => { event.preventDefault(); cancel(); });
  el.resume.addEventListener('click',presentDialog);
  el.refresh.addEventListener('click',() => load());
  el.reload.addEventListener('click',() => load());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendReadView();else wakeReadView();});
  window.addEventListener('pagehide',suspendReadView);
  window.addEventListener('pageshow',event=>{if(event.persisted)wakeReadView();});
  load();
})();
