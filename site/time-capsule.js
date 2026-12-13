/* Time Capsule account client. Server time and server decisions are authoritative. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const WORLD_ZONE_MS = 8 * 60 * 60 * 1000;
  const allowedStates = new Set(['sealed', 'ready', 'opened']);
  const worldOutput = $('world'), clockNote = $('clock-note'), identity = $('identity');
  const form = $('seal-form'), labelField = $('caption'), textField = $('letter'), dateField = $('date');
  const seal = $('seal'), refresh = $('refresh'), list = $('capsules');
  const formFeedback = $('form-result'), listFeedback = $('list-result');
  const yearsButtons = [...document.querySelectorAll('[data-years]')];
  const messages = new Map(), hints = new Map();
  let records = [], snapshot = null, busy = false, prepared = null, lastActor = null;

  const copy = {
    not_due: '还没到开启时间。请以服务器显示的世界时间为准。',
    not_found: '没有找到这枚胶囊，或当前账号无权访问。',
    request_id_conflict: '这次请求已用于其他封存内容，请刷新后重试。',
    clock_unavailable: '还无法读取世界时钟。稍后再试。',
    invalid_input: '请检查标题、信件和开启时间。',
    past_unlock: '开启时间须在当前世界时间之后。请重新选择。',
    identity_unavailable: '请登录后再试。',
    origin_required: '请从当前站点打开。', account_changed:'登录账号已更换，请刷新。', quota:'每个游戏日最多封存 6 封信，最多保留 12 封。', erased:'这封信已删除。'
  };

  function report(el, message, isError = false) {
    el.textContent = message;
    el.classList.toggle('error', isError);
  }

  function formatWorld(ms, showSeconds = false) {
    if (!Number.isSafeInteger(ms)) return '—';
    const date = new Date(ms + WORLD_ZONE_MS);
    if (!Number.isFinite(date.getTime())) return '—';
    return date.toISOString().slice(0, showSeconds ? 19 : 16).replace('T', ' ');
  }

  // A datetime-local control supplies a calendar string, not a UTC epoch. Parse it
  // as the game's UTC+8 explicitly, irrespective of the device's timezone.
  function dateValue(value) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN;
    const wall = Date.parse(value + ':00Z');
    if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 16) !== value) return NaN;
    return wall - WORLD_ZONE_MS;
  }

  function presetYears(years) {
    if (!snapshot) return;
    const worldWall = new Date(snapshot.worldMs + WORLD_ZONE_MS);
    const day = worldWall.getUTCDate(), month = worldWall.getUTCMonth();
    const year = worldWall.getUTCFullYear() + years;
    if (year > 9999) return report(formFeedback, '这个年份超出了日期范围，请手动选择。', true);
    worldWall.setUTCDate(1);
    worldWall.setUTCFullYear(year);
    worldWall.setUTCDate(Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate()));
    dateField.value = worldWall.toISOString().slice(0, 16);
    report(formFeedback, '');
  }

  function acceptSnapshot(json) {
    if (!json || !Number.isSafeInteger(json.worldMs) || json.offsetMinutes !== 480
      || !Number.isSafeInteger(json.rate) || json.rate <= 0 || (json.authenticated ? typeof json.actorRef !== 'string' : json.actorRef !== null)) {
      throw Object.assign(new Error('Unexpected snapshot'), { status: 502, code: 'clock_unavailable' });
    }
    const actorRef = json.actorRef;
    const changed = lastActor !== null && lastActor !== actorRef;
    lastActor = actorRef;
    if (changed) {
      records = [];
      messages.clear();
      hints.clear();
      prepared = null;
      form.reset();
      countMessage();
      report(formFeedback, '账号已更换，草稿已清除。');
    }
    snapshot = { worldMs: json.worldMs, rate: json.rate, actorRef };
    worldOutput.textContent = formatWorld(snapshot.worldMs, true);
    clockNote.textContent = '世界以 ' + snapshot.rate + ' 倍速运行。日期为最近一次服务器读数。';
    identity.textContent = actorRef ? '选一个开启日期，或写给十年后的自己。' : '登录后才可写信、查阅档案。';
    $('login').hidden = !!actorRef;
    form.hidden = !actorRef;
    if (changed) render();
  }

  function invalidateSnapshot() {
    snapshot = null;
    records = [];
    messages.clear();
    hints.clear();
    worldOutput.textContent = '暂不可用';
    clockNote.textContent = '无法确认世界时间，请点击刷新。';
    identity.textContent = '尚未确认账号和世界时间。';
    render();
  }

  async function api(input) {
    const options = { method: input ? "POST" : "GET", credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000) };
    if (input !== undefined) {
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify(input);
    }
    const response = await fetch('/api/world/time-capsule', options);
    const body = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error('Request failed'), {
      status: response.status, code: body?.code, detail: body
    });
    if (!body || typeof body !== 'object') throw Object.assign(new Error('Invalid response'), { status: 502 });
    return body;
  }

  function snapshotAfterError(err) {
    if(err.status===401 || err.code==='account_changed'){
      prepared=null;form.reset();countMessage();invalidateSnapshot();return;
    }
    try { acceptSnapshot(err.detail); } catch { /* Only well-formed authoritative readings update time. */ }
  }

  function explain(err, fallback) {
    if (copy[err.code]) return copy[err.code];
    if (err.status === 423) return copy.not_due;
    if (err.status === 401) return copy.identity_unavailable;
    if (err.status === 403 || err.status === 404) return copy.not_found;
    if (err.status === 409) return copy.request_id_conflict;
    if (err.status === 422 || err.status === 400) return copy.invalid_input;
    return fallback;
  }

  function countMessage() {
    $('counter').textContent = textField.value.length + ' / ' + textField.maxLength;
  }

  function element(tag, content, klass) {
    const e = document.createElement(tag);
    if (content !== undefined) e.textContent = content;
    if (klass) e.className = klass;
    return e;
  }

  function metadata(row) {
    return { id: String(row.id), label: String(row.label),
      unlockWorldMs: row.unlockWorldMs, sealedWorldMs: row.sealedWorldMs,
      openedWorldMs: row.openedWorldMs, state: allowedStates.has(row.state) ? row.state : 'sealed' };
  }

  function render() {
    if (!records.length) {
      list.replaceChildren(element('li', snapshot ? snapshot.actorRef ? '还没有胶囊。等你写下第一封信。' : '登录后查看。' : '暂时无法读取档案。', 'empty'));
      return;
    }
    list.replaceChildren(...records.map(item => {
      const row = element('li', undefined, 'record');
      row.dataset.state = item.state;
      const state = { sealed: '封存中', ready: '已到开启时间', opened: '已开启' }[item.state];
      row.append(element('div', state, 'state'), element('h3', item.label),
        element('p', '开启日期：' + formatWorld(item.unlockWorldMs) + '（世界时间）'));
      if (messages.has(item.id)) row.append(element('p', messages.get(item.id), 'letter'));
      else {
        const text = { sealed: '检查是否到期', ready: '开启信件', opened: '重新阅读' }[item.state];
        const button = element('button', text, 'secondary open');
        button.type = 'button'; button.disabled = busy || !snapshot?.actorRef;
        button.addEventListener('click', () => openLetter(item.id));
        row.append(button);
      }
      const erase=element('button', item.state==='opened'?'删除':'撤回并删除','erase');
      erase.type='button';erase.disabled=busy||!snapshot?.actorRef;
      erase.addEventListener('click',()=>eraseLetter(item.id));
      row.append(erase);
      if (hints.has(item.id)) {
        const p = element('p', hints.get(item.id), 'error');
        p.setAttribute('role', 'status');
        row.append(p);
      }
      return row;
    }));
  }

  function lock(value) {
    busy = value;
    seal.disabled = busy || !snapshot?.actorRef;
    refresh.disabled = busy;
    for (const f of [labelField, textField, dateField, $('consent')]) f.disabled = busy || !snapshot?.actorRef;
    for (const b of yearsButtons) b.disabled = busy || !snapshot?.actorRef;
    for (const b of list.querySelectorAll('button')) b.disabled = busy || !snapshot?.actorRef;
  }

  async function refreshList() {
    if (busy) return;
    lock(true);
    report(listFeedback, '正在读取档案…');
    try {
      const body = await api();
      if (!Array.isArray(body.capsules)) throw new Error('Invalid list');
      acceptSnapshot(body);
      records = body.capsules.map(metadata);
      for (const id of messages.keys()) if (!records.some(r => r.id === id)) messages.delete(id);
      hints.clear();
      report(listFeedback, '');
      if (snapshot.actorRef && !dateField.value) presetYears(10);
    } catch (err) {
      invalidateSnapshot();
      report(listFeedback, explain(err, '读取失败，请稍后点击刷新。'), true);
    } finally {
      lock(false); render();
    }
  }

  function upsert(item) {
    const row = metadata(item), i = records.findIndex(r => r.id === row.id);
    if (i < 0) records.unshift(row); else records[i] = row;
  }

  async function eraseLetter(id) {
    if(busy || !snapshot?.actorRef || !confirm('删除这封信及标题？删除后无法找回。'))return;
    const actorRef=snapshot.actorRef;
    lock(true);
    try{
      const result=await api({action:'erase',actorRef,id,confirm:true});
      acceptSnapshot(result);
      if(result.actorRef!==actorRef || result.id!==id || !result.erased) throw new Error('Unexpected deletion result');
      records=records.filter(r=>r.id!==id);messages.delete(id);hints.delete(id);
      // Other unresolved seal requests retain their nonce on unrelated erasures.
      report(listFeedback,'信件及标题已删除。');
      report(formFeedback,'');
    }catch(err){
      messages.delete(id);
      snapshotAfterError(err);
      report(listFeedback,explain(err,'尚未确认删除结果，请刷新。'),true);
    }finally{lock(false);render()}
  }

  async function openLetter(id) {
    if (busy || !snapshot?.actorRef) return;
    const actorRef = snapshot.actorRef;
    lock(true);
    hints.delete(id);
    report(listFeedback, '正在向服务器复核…');
    try {
      const result = await api({action:'open',actorRef,id});
      acceptSnapshot(result);
      if (snapshot.actorRef !== actorRef || String(result.capsule?.id) !== id || typeof result.capsule?.message !== 'string') {
        throw new Error('Unexpected open result');
      }
      upsert(result.capsule);
      if(!document.hidden)messages.set(id, result.capsule.message);
      report(listFeedback, '已打开信件。');
      if(!textField.value)report(formFeedback,'');
    } catch (err) {
      snapshotAfterError(err);
      hints.set(id, explain(err, '暂时无法开启。可以再次向服务器复核。'));
      report(listFeedback, '未开启信件。', true);
    } finally {
      lock(false); render();
    }
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy || !snapshot?.actorRef) return;
    const label = labelField.value.trim(), message = textField.value.trim(), unlockWorldMs = dateValue(dateField.value);
    if (!label || !message || !Number.isSafeInteger(unlockWorldMs)) {
      return report(formFeedback, '请填写标题、信件和有效的开启日期。', true);
    }
    const signature = JSON.stringify([snapshot.actorRef, label, message, unlockWorldMs]);
    const sameRequest = prepared?.signature === signature;
    if (!sameRequest && unlockWorldMs <= snapshot.worldMs) {
      return report(formFeedback, '开启时间须在世界时间之后，请选一个未来日期。', true);
    }
    const actorRef = snapshot.actorRef;
    try {
      if (!sameRequest) prepared = { signature, requestId: crypto.randomUUID() };
    } catch {
      return report(formFeedback, '不能生成封存编号，请使用安全连接重新打开。', true);
    }
    lock(true);
    try {
      const result = await api({action:'seal',actorRef,consent:$('consent').checked,label,message,unlockWorldMs,requestId:prepared.requestId});
      acceptSnapshot(result);
      if (snapshot.actorRef !== actorRef || result.capsule?.id == null) throw new Error('Unexpected seal result');
      upsert(result.capsule);
      prepared = null;
      form.reset();
      countMessage();
      presetYears(10);
      report(formFeedback, result.replayed ? '已查到之前的封存记录，不重复创建。' : '已封存。到指定的世界日期再打开。');
    } catch (err) {
      snapshotAfterError(err);
      const uncertain = err.status == null || err.status >= 500 || err.status === 429;
      if (!uncertain) prepared = null;
      report(formFeedback, uncertain
        ? '暂无法确认封存结果。保留原文再按一次，会使用同一封存编号。'
        : explain(err, '没有封存，确认日期或刷新后再试。'), true);
    } finally {
      lock(false); render();
    }
  });

  textField.addEventListener('input', countMessage);
  refresh.addEventListener('click', () => refreshList());
  for (const button of yearsButtons) button.addEventListener('click', () => presetYears(Number(button.dataset.years)));
  window.addEventListener('pagehide',()=>{
    prepared=null;form.reset();countMessage();invalidateSnapshot();
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)refreshList()});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){messages.clear();render()}
    else refreshList();
  });
  countMessage();
  refreshList();
})();
