// Controlled C38 ballots only. A timely progress snapshot is not voting authority.
const host = document.getElementById('count-view');
const params = new URLSearchParams(location.search);
const id = params.get('id');
if (host && host.dataset.manual !== 'true' && params.size === 1 &&
    /^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id)) {
  const url = '/api/governance/referendums/' + encodeURIComponent(id) + '/ballot';
  const panel = document.createElement('section');
  panel.id = 'official-ballot';
  panel.setAttribute('aria-label', '本场公投');
  panel.hidden = true;
  host.querySelector('header').after(panel);
  const el = (tag,text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const valid = (s,n) => typeof s === 'string' && s.trim() !== '' && s.length <= n;
  let revision = 0, pending = false;
  async function request(body) {
    const headers = {Accept:'application/json'};
    const init = {method:'GET', cache:'no-store', credentials:'same-origin',
      redirect:'error', headers, signal:AbortSignal.timeout(10000)};
    if (body) {
      headers['Content-Type'] = 'application/json';
      init.method = 'POST';
      init.body = JSON.stringify(body);
    }
    const res = await fetch(url,init);
    if (body) return res.ok;
    if (res.status !== 200 || !/^application\/json\b/i.test(res.headers.get('content-type') || '')) return null;
    const s = await res.json();
    if (s?.id !== id || s.source !== 'official' || s.available === false ||
        typeof s.eligible !== 'boolean' || typeof s.hasVoted !== 'boolean' ||
        !['scheduled','open','closed','awaiting-close','counting','counted-awaiting-certification','certified','cancelled'].includes(s.phase)) return null;
    return s;
  }
  function show(text) {
    const note = el('p',text);
    note.setAttribute('role','status');
    panel.replaceChildren(note);
    panel.hidden = false;
  }
  function draw(s) {
    if (!s || s.phase !== 'open') { panel.replaceChildren(); panel.hidden=true; return; }
    if (s.hasVoted) return show('你的选票已登记。');
    if (!s.eligible) return show('当前账户没有本场投票资格。');
    const options = s.options;
    if (!valid(s.sessionTag,256) || !Array.isArray(options) || options.length !== 2 ||
        !options.every(o=>valid(o?.id,80) && valid(o?.label,120)) ||
        options[0].id === options[1].id || options[0].label.trim() === options[1].label.trim() ||
        !window.crypto?.randomUUID) return show('暂时无法核验选票，请刷新。');
    const title = valid(s.title,150) ? s.title : '公投 '+id;
    const form = el('form',''), choose = el('fieldset','');
    choose.append(el('legend','请选择一项'));
    const submit = el('button','核对选票');
    submit.type = 'submit';
    submit.disabled = true;
    let choice;
    for (const option of options) {
      const row=el('label',''), input=el('input','');
      input.type='radio'; input.name='official-option'; input.autocomplete='off';
      input.addEventListener('change',()=>{
        if (input.checked) { choice=option; submit.disabled=false; }
      });
      row.append(input,' '+option.label);
      const line=el('p',''); line.append(row); choose.append(line);
    }
    choose.append(submit); form.append(choose);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if (pending || !choice || !form.isConnected ||
          !window.confirm(title+'\n你选择了「'+choice.label+'」。提交后不能修改，确认投票？')) return;
      const version=++revision;
      pending=true;
      show('正在提交并核对登记…');
      try {
        await request({optionId:choice.id,requestId:crypto.randomUUID(),sessionTag:s.sessionTag}).catch(()=>false);
        const check=await request();
        if(version!==revision)return;
        if(check?.sessionTag===s.sessionTag && check.hasVoted && check.phase!=='cancelled'){
          show('你的选票已登记。');
        }else if (check?.phase==='cancelled') {
          show('本场公投已撤销。');
        }else{
          show('未确认登记，请刷新后核对。');
        }
      }catch{
        if(version===revision)show('未确认登记，请刷新后核对。');
      }finally{pending=false;}
    });
    panel.replaceChildren(el('h2',title),form);
    panel.hidden=false;
  }
  async function refresh(){
    const version=++revision;
    const s=await request().catch(()=>null);
    if(version===revision)draw(s);
  }
  // The progress channel can only withdraw the form or trigger a new
  // authoritative GET. No event or displayed phase confers a vote.
  host.addEventListener('xile-official-phase',event=>{
    if (event.detail?.id!==id) return;
    if (host.dataset.officialPhase!=='open') { revision++;draw(null); }
    else if (panel.hidden && !pending) void refresh();
  });
  window.addEventListener('pagehide',()=>{revision++;draw(null);delete host.dataset.officialPhase;});
  window.addEventListener('pageshow',e=>{if(e.persisted)void refresh();});
  if (!host.dataset.officialPhase || host.dataset.officialPhase==='open') void refresh();
}

