(() => {
  'use strict';
  const look = {
    top: {teal:'苔绿',blue:'港蓝',amber:'琥珀',violet:'暮紫',slate:'石墨'},
    skin: {light:'浅杏',warm:'暖棕',deep:'深棕'},
    accessory: {none:'无配饰',cap:'鸭舌帽',satchel:'斜挎包'},
  };
  const keys = Object.keys(look);
  const defaults = {top:'teal',skin:'warm',accessory:'none'};
  const $ = id => document.getElementById(id);
  const form = $('av-form');
  if (!form) return;
  const model = $('av-model'), caption = $('av-caption'), modelTitle = $('av-model-title');
  const save = $('av-save'), restore = $('av-restore'), reload = $('av-reload');
  const turn = $('av-turn'), login = $('av-login'), status = $('av-status');
  let selected = {...defaults};
  let stored = null;
  let view = 'front';
  let mode = 'loading';
  let busy = false;
  let changedLocally = false;
  let conflict = false;

  function ownOption(key,value) {
    return keys.includes(key) && typeof value === 'string'
      && Object.prototype.hasOwnProperty.call(look[key],value);
  }
  function asSnapshot(body) {
    if (!body || !Number.isSafeInteger(body.revision) || body.revision < 0
      || !keys.every(key => ownOption(key,body[key]))) {
      throw new Error('Invalid avatar snapshot');
    }
    return {top:body.top,skin:body.skin,accessory:body.accessory,revision:body.revision};
  }
  function dirty() {
    return !!stored && keys.some(key => selected[key] !== stored[key]);
  }
  function say(words,kind = '') {
    status.textContent = words;
    status.dataset.kind = kind;
  }
  function show() {
    for (const key of keys) model.dataset[key] = selected[key];
    model.dataset.view = view;
    for (const input of form.querySelectorAll('input[type="radio"]')) {
      input.checked = selected[input.name] === input.value;
    }
    const summary = look.top[selected.top]+'上衣 · '+look.skin[selected.skin]+'肤色 · '+look.accessory[selected.accessory];
    caption.textContent = summary;
    modelTitle.textContent = (view === 'front' ? '正面：' : '背面：')+summary+'的成年游戏角色';
    turn.textContent = view === 'front' ? '看背面' : '看正面';
    turn.setAttribute('aria-pressed',view === 'back' ? 'true' : 'false');
  }
  function buttons() {
    save.disabled = busy || conflict || mode !== 'member' || !dirty();
    restore.hidden = mode !== 'member' || conflict || !dirty();
    restore.disabled = busy;
    reload.hidden = mode !== 'error' && !conflict;
    reload.disabled = busy;
    login.hidden = mode !== 'guest';
    form.setAttribute('aria-busy',busy ? 'true' : 'false');
  }
  async function call(options = {}) {
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(),12000);
    try {
      const response = await fetch('/api/avatar',{
        credentials:'same-origin',
        cache:'no-store',
        signal:control.signal,
        ...options,
      });
      let data = null;
      if (response.ok) data = await response.json();
      return {status:response.status,ok:response.ok,data};
    } finally {
      clearTimeout(timer);
    }
  }
  async function load() {
    if (busy) return;
    busy = true;
    const keepDraft = changedLocally || dirty();
    say(conflict ? '正在取得新版本，当前预览不会丢失…' : '正在读取保存的外观…');
    buttons();
    try {
      const result = await call();
      if (result.status === 401) {
        mode = 'guest';
        conflict = false;
        stored = null;
        say('可以先试搭配。登录后才能保存到账号。');
      } else {
        if (!result.ok) throw new Error('Unable to load avatar');
        stored = asSnapshot(result.data);
        mode = 'member';
        conflict = false;
        if (!keepDraft && !changedLocally) {
          selected = {top:stored.top,skin:stored.skin,accessory:stored.accessory};
        }
        say(dirty() ? '已读取账号外观，当前搭配尚未保存。' : '当前是账号保存的外观。');
      }
    } catch {
      mode = 'error';
      say('暂时读取不到账号外观。你可以继续预览，或刷新后再保存。','error');
    } finally {
      busy = false;
      show();
      buttons();
    }
  }
  form.addEventListener('change',event => {
    const {name,value} = event.target;
    if (!ownOption(name,value)) return;
    selected[name] = value;
    changedLocally = true;
    show();
    if (!busy && mode === 'member' && !conflict) {
      say(dirty() ? '预览已更新，尚未保存。' : '当前是账号保存的外观。');
    }
    buttons();
  });
  turn.addEventListener('click',() => {
    view = view === 'front' ? 'back' : 'front';
    show();
  });
  restore.addEventListener('click',() => {
    if (!stored || busy || conflict) return;
    selected = {top:stored.top,skin:stored.skin,accessory:stored.accessory};
    changedLocally = false;
    show();
    say('已恢复上次保存的外观。');
    buttons();
  });
  reload.addEventListener('click',load);
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (mode !== 'member' || conflict || busy || !dirty()) return;
    busy = true;
    const pending = {...selected};
    const payload = {...pending,revision:stored.revision};
    say('正在保存外观…');
    buttons();
    try {
      const result = await call({
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),
      });
      if (result.status === 409) {
        conflict = true;
        say('账号外观在别处有更新。先刷新账号外观，再决定是否保存当前搭配。','error');
      } else if (result.status === 401) {
        mode = 'guest';
        stored = null;
        say('登录已失效。当前预览仍在，重新登录后可保存。','error');
      } else {
        if (!result.ok) throw new Error('Unable to save avatar');
        stored = asSnapshot(result.data);
        // Updating controls while the request is in flight must not erase newer choices.
        if (keys.every(key => pending[key] === selected[key])) {
          selected = {top:stored.top,skin:stored.skin,accessory:stored.accessory};
        }
        changedLocally = dirty();
        say(dirty() ? '刚才提交的外观已保存，之后的改动还未保存。' : '外观已保存到账号。','ok');
      }
    } catch {
      say('没能确认外观是否保存成功。请刷新或重试，当前预览仍在。','error');
    } finally {
      busy = false;
      show();
      buttons();
    }
  });
  show();
  buttons();
  load();
})();
