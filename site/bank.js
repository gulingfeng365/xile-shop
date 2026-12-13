/* 原耽银行｜只操作喜乐站内的联邦币。 */
(() => {
  'use strict';
  const endpoint = '/api/bank';
  const maxAmount = 100000000;
  const format = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 0});
  const dateFormat = new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai',hourCycle:'h23',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const find = id => document.getElementById('bank-' + id);
  const el = Object.fromEntries([
    'status','unauth','retry','reload','dashboard','wallet','deposit','card-status','plastic','card-number','card-help','card-button',
    'transfer','transfer-fields','action','amount','amount-error','available','transfer-button','review','review-title','review-text','confirm','cancel',
    'refresh','history-empty','history-list','flow-summary','flow-filters'
  ].map(id => [id,find(id)]));
  if (!el.dashboard) return;

  const amounts = action => action === 'deposit' || action === 'withdraw';
  const kinds = {open:'开户并开卡',freeze:'冻结虚拟卡',unfreeze:'解冻虚拟卡',deposit:'存入银行',withdraw:'取回钱包','card-purchase':'银行卡购物'};
  const successCopy = {open:'虚拟银行卡已开通。',freeze:'虚拟卡已冻结。钱包购物不受影响。',unfreeze:'虚拟卡已解冻，可以购物、存入或取回联邦币。'};
  let model = null, verified = false, busy = false, pending = null;

  const money = value => format.format(value) + ' 联邦币';
  const isBalance = value => Number.isSafeInteger(value) && value >= 0;
  const snapshot = value => !!value && isBalance(value.wallet) && isBalance(value.deposit) && Array.isArray(value.history) &&
    (value.card === null || (typeof value.card?.last4 === 'string' && /^[0-9]{4}$/.test(value.card.last4) && typeof value.card.frozen === 'boolean'));
  const make = (tag,text,cl) => {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (cl) item.className = cl;
    return item;
  };
  function message(text,tone) {
    if (tone) el.status.dataset.tone = tone;
    else delete el.status.dataset.tone;
    el.status.textContent = text;
  }
  function noteAvailable() {
    if (!model) return;
    if (!model.card) el.available.textContent = '开通虚拟卡后，就可以转存联邦币。';
    else if (model.card.frozen) el.available.textContent = '虚拟卡已冻结，解冻后可继续转存。';
    else {
      const deposit = el.action.value !== 'withdraw';
      const available = model[deposit ? 'wallet' : 'deposit'];
      el.available.textContent = available > 0
        ? '最多可' + (deposit ? '存入 ' : '取回 ') + money(Math.min(maxAmount, available)) + '。'
        : deposit ? '钱包里暂时没有联邦币可以存入。' : '银行账户没有存款可以取回。';
    }
  }
  const filters = el['flow-filters'].querySelectorAll('[data-flow]');
  let filter = 'all';
  for (const button of filters) button.addEventListener('click', () => {
    if (!model) return;
    filter = button.dataset.flow;
    showHistory(model.history);
  });
  function showHistory(entries) {
    const newest = entries.filter(item => !!item && typeof item.kind === 'string').slice(0,50);
    const rows = newest.filter(line => filter === 'all' ||
      (filter === 'transfer' ? amounts(line.kind) : line.kind === 'card-purchase'));
    for (const button of filters) button.setAttribute('aria-pressed', String(filter === button.dataset.flow));
    el['history-empty'].hidden = rows.length > 0;
    el['history-empty'].textContent = !newest.length ? '还没有银行记录。'
      : filter === 'shopping' ? '近期没有银行卡购物记录。' : '近期没有存取记录。';
    let incoming = 0, outgoing = 0, complete = true;
    const fragment = document.createDocumentFragment();
    for (const line of rows) {
      const row = make('li',undefined,'bank-history-item');
      row.append(make('strong',Object.prototype.hasOwnProperty.call(kinds,line.kind) ? kinds[line.kind] : '银行操作'));
      const d = typeof line.createdAt === 'string' ? new Date(line.createdAt) : null;
      if (d && Number.isFinite(d.valueOf())) {
        const time = make('time',dateFormat.format(d));time.dateTime = d.toISOString();row.append(time);
      } else row.append(make('span','时间未记录','bank-note'));
      const movement = amounts(line.kind) || line.kind === 'card-purchase';
      const known = movement && isBalance(line.amount);
      if (known) {
        if (line.kind === 'deposit') incoming += line.amount;
        else outgoing += line.amount;
      } else if (movement || !Object.hasOwn(kinds, line.kind)) complete = false;
      const number = known ? (line.kind === 'deposit' ? '+' : '−') + money(line.amount) : '—';
      const amount = make('span',number,'bank-history-amount');
      if (number !== '—') amount.setAttribute('aria-label',(line.kind === 'deposit' ? '银行存款增加 ' : '银行存款减少 ') + money(line.amount));
      row.append(amount);fragment.append(row);
    }
    el['history-list'].replaceChildren(fragment);
    el['flow-summary'].textContent = !rows.length ? '' : !complete || !isBalance(incoming) || !isBalance(outgoing)
      ? '部分流水金额不可用，暂不合计。'
      : rows.length + ' 条 · 存入 ' + format.format(incoming) + ' / 支出 ' + format.format(outgoing) + ' 联邦币';
  }
  function toggleControls() {
    const ready = !busy && verified && !!model, locked = !ready || !!pending;
    el.dashboard.setAttribute('aria-busy',String(busy));
    el.reload.disabled = busy || !!pending;
    el.refresh.disabled = busy || !!pending;
    el['card-button'].disabled = locked;
    el['transfer-fields'].disabled = locked || !model?.card || model.card.frozen;
    el['transfer-button'].disabled = locked || (model?.[el.action.value === 'withdraw' ? 'deposit' : 'wallet'] ?? 0) < 1;
    el.confirm.disabled = busy || !pending;
    el.cancel.disabled = busy || !!pending?.uncertain;
  }
  function render(data) {
    model = data;verified = true;
    el.unauth.hidden = true;el.retry.hidden = true;el.dashboard.hidden = false;
    el.wallet.textContent = format.format(data.wallet);
    el.deposit.textContent = format.format(data.deposit);
    const {card} = data;
    const state = !card ? 'none' : card.frozen ? 'frozen' : 'active';
    el.plastic.dataset.state = state;el['card-status'].dataset.state = state;
    el['card-status'].textContent = state === 'none' ? '未开卡' : state === 'frozen' ? '已冻结' : '使用中';
    el['card-number'].textContent = card ? '••••  ' + card.last4 : '尚未开卡';
    if (card) el['card-number'].setAttribute('aria-label','卡号尾号 ' + card.last4.split('').join(' '));
    else el['card-number'].removeAttribute('aria-label');
    el['card-button'].textContent = !card ? '开通虚拟银行卡' : card.frozen ? '解冻虚拟卡' : '冻结虚拟卡';
    el['card-help'].textContent = !card ? '免费开通，存入联邦币后可用银行卡购物。'
      : card.frozen ? '冻结期间不能用此卡购物、存入或取回联邦币，钱包仍可用。'
      : '结账时选择「原耽银行卡余额」，直接从存款扣款。余额不足不会改扣钱包。';
    noteAvailable();showHistory(data.history);toggleControls();
  }
  function signedOut() {
    model = null;verified = false;pending = null;
    el.review.hidden = true;el.dashboard.hidden = true;el.unauth.hidden = false;el.retry.hidden = true;
    el.wallet.textContent = '—';el.deposit.textContent = '—';el['card-number'].textContent = '尚未开卡';
    el['card-number'].removeAttribute('aria-label');el['history-list'].replaceChildren();el['flow-summary'].textContent = '';filter = 'all';el.amount.value = '';clearValidation();
    message('请先登录喜乐账户。');toggleControls();
  }
  function getId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const rnd = crypto.getRandomValues(new Uint8Array(16));
    rnd[6] = (rnd[6] & 15) | 64;rnd[8] = (rnd[8] & 63) | 128;
    const hex = Array.from(rnd,b => b.toString(16).padStart(2,'0')).join('');
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
  }
  async function api(method, body) {
    const options = {method, credentials:'same-origin', cache:'no-store',headers:{accept:'application/json'}};
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timeout;
    if (controller) {options.signal = controller.signal;timeout = setTimeout(() => controller.abort(),12000);}
    if (body) {options.headers['content-type'] = 'application/json';options.body = JSON.stringify(body);}
    try {
      const reply = await fetch(endpoint,options);
      const data = await reply.json().catch(() => null);
      if (!reply.ok) throw Object.assign(new Error(typeof data?.error === 'string' ? data.error.slice(0,160) : '银行暂时未能完成操作。'),{http:reply.status});
      return data;
    } finally {if (timeout) clearTimeout(timeout);}
  }
  async function readBalance(showSuccess = false, preservedError = '') {
    if (busy || pending) return;
    busy = true;verified = false;toggleControls();
    if (!preservedError) message('正在读取银行账户…');
    try {
      const data = await api('GET');
      if (!snapshot(data)) throw new Error('银行账户数据未能载入。');
      render(data);
      message(preservedError || (showSuccess ? '已更新余额和近期记录。' : ''),preservedError ? 'error' : showSuccess ? 'success' : '');
    } catch (failure) {
      if (failure.http === 401) signedOut();
      else {el.retry.hidden = false;message(preservedError || '暂时没能读取账户。请重试。','error');}
    } finally {busy = false;toggleControls();}
  }
  function review(action,amount,returnFocus) {
    if (busy || pending || !model || !verified) return;
    if (!['open','freeze','unfreeze','deposit','withdraw'].includes(action)) return;
    let requestId;
    try {requestId = getId();}
    catch {message('此浏览器暂时无法生成安全的请求编号。请使用 HTTPS 访问本站后重试。','error');return;}
    pending = {body:{action,...(amounts(action) ? {amount} : {}),requestId},returnFocus,uncertain:false};
    const copies = {
      open:'免费开通原耽银行账户与虚拟银行卡。',
      freeze:'冻结虚拟卡？冻结期间不能用银行卡购物、存入或取回。钱包和信用卡仍可正常使用。',
      unfreeze:'解冻虚拟卡？解冻后就可以再次购物、存入或取回联邦币。',
      deposit:'从钱包存入银行 ' + (amount ? money(amount) : '') + '。',
      withdraw:'从银行取回钱包 ' + (amount ? money(amount) : '') + '。'
    };
    el['review-title'].textContent = '确认这次操作';
    el['review-text'].textContent = copies[action];
    el.confirm.textContent = amounts(action) ? action === 'deposit' ? '确认存入' : '确认取回' : action === 'open' ? '确认开通' : action === 'freeze' ? '确认冻结' : '确认解冻';
    el.cancel.hidden = false;el.review.hidden = false;
    message('');toggleControls();el['review-title'].focus();
  }
  function clearReview(restoreFocus) {
    const last = pending?.returnFocus;
    pending = null;el.review.hidden = true;toggleControls();
    if (restoreFocus && last && !last.disabled && !last.closest('fieldset[disabled]')) last.focus();
  }
  function validAmount() {
    const raw = el.amount.value.trim(), n = Number(raw), action = el.action.value;
    const available = model?.[action === 'withdraw' ? 'deposit' : 'wallet'] ?? 0;
    if (!/^[1-9]\d{0,8}$/.test(raw) || !Number.isSafeInteger(n) || n > maxAmount || n > available) {
      const error = n > available && n <= maxAmount ? '余额不足。这次最多可转存 ' + money(available) + '。'
        : '请输入 1 到 ' + format.format(maxAmount) + ' 之间的整数。';
      el.amount.setCustomValidity(error);el.amount.setAttribute('aria-invalid','true');
      el['amount-error'].textContent = error;el['amount-error'].hidden = false;
      el.amount.focus();el.amount.reportValidity?.();return null;
    }
    return n;
  }
  function clearValidation() {
    el.amount.setCustomValidity('');el.amount.removeAttribute('aria-invalid');
    el['amount-error'].hidden = true;el['amount-error'].textContent = '';
  }
  async function submit() {
    if (!pending || busy) return;
    const operation = pending, {action,amount} = operation.body;
    busy = true;message('正在处理银行操作…');toggleControls();
    let definitiveError = '';
    try {
      const data = await api('POST',operation.body);
      // Only a confirmed acknowledgement closes the request. Retrying an ambiguous response reuses its exact identifier.
      if (data?.ok !== true) throw new Error('没有收到明确的银行回执。');
      clearReview(false);
      if (amounts(action)) {el.amount.value = '';clearValidation();}
      if (snapshot(data)) {
        render(data);
        message(successCopy[action] || (action === 'deposit' ? '已存入银行 ' : '已取回钱包 ') + money(amount) + '。','success');
      } else {
        verified = false;el.retry.hidden = false;
        message('操作已确认。余额暂未更新，请重新读取账户。','success');
      }
    } catch (failure) {
      if (failure.http === 401 && !operation.uncertain) signedOut();
      else if (failure.http === 401) {
        message('登录已失效，操作结果尚未确认。重新登录后，请先核对银行流水，不要再发一笔相同操作。','error');
        el.confirm.textContent = '核对同一请求';
        el.unauth.hidden = false;
      } else if (failure.http >= 400 && failure.http < 500 && failure.http !== 408 && failure.http !== 429) {
        definitiveError = failure.message;
        clearReview(false);
      } else {
        operation.uncertain = true;verified = false;
        el['review-title'].textContent = '操作尚未确认';
        el['review-text'].textContent = '暂时没有收到回执。下方按钮只核对原请求，不会另发一笔。';
        el.confirm.textContent = '核对同一请求';el.cancel.hidden = true;
        message('连接中断，银行操作结果尚未确认。','error');
      }
    } finally {busy = false;toggleControls();}
    if (definitiveError) await readBalance(false,definitiveError);
    if (!pending && !el.dashboard.hidden && model) {
      const target = amounts(action) ? el.amount : el['card-button'];
      if (!target.disabled && !target.closest('fieldset[disabled]')) target.focus();
    } else if (pending && !el.confirm.disabled) el.confirm.focus();
  }

  el['card-button'].addEventListener('click',() => {
    if (model) review(!model.card ? 'open' : model.card.frozen ? 'unfreeze' : 'freeze',undefined,el['card-button']);
  });
  el.transfer.addEventListener('submit',event => {
    event.preventDefault();
    if (!model?.card || model.card.frozen || busy || pending || !verified) return;
    clearValidation();const amt = validAmount();
    if (amt !== null) review(el.action.value,amt,el['transfer-button']);
  });
  el.action.addEventListener('change',() => {clearValidation();noteAvailable();toggleControls();});
  el.amount.addEventListener('input',clearValidation);
  el.confirm.addEventListener('click',submit);
  el.cancel.addEventListener('click',() => {if (!busy && pending && !pending.uncertain) clearReview(true);});
  el.review.addEventListener('keydown',event => {
    if (event.key === 'Escape' && !busy && pending && !pending.uncertain) {event.preventDefault();clearReview(true);}
  });
  el.refresh.addEventListener('click',() => readBalance(true));
  el.reload.addEventListener('click',() => readBalance(true));
  window.addEventListener('pageshow',event => {if (event.persisted && !pending) readBalance();});
  readBalance();
})();
