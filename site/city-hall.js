(() => {
  'use strict';
  const button = document.querySelector('#refresh');
  const status = document.querySelector('#assembly-status');
  const items = document.querySelector('#assembly-items');
  async function refresh() {
    button.disabled = true;
    items.hidden = true;
    items.replaceChildren();
    status.textContent = '正在读取全站议会记录…';
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 10000);
    try {
      const result = await fetch('/api/assembly', {
        cache:'no-store', credentials:'omit', signal:abort.signal
      });
      if (!result.ok) throw Error();
      const data = await result.json();
      if (!Array.isArray(data.proposals) || !Array.isArray(data.activePolicies)) throw Error();
      const proposals = data.proposals.filter(p => p.stage === 'open');
      const policies = data.activePolicies;
      const add = (row,label,section) => {
        if (!row.title || typeof row.title !== 'string') throw Error();
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = '/assembly#as-' + section;
        link.textContent = row.title + '　↗';
        li.append(label + '　',link);
        items.append(li);
      };
      const now = Date.parse(result.headers.get('date')) || Date.now();
      proposals.forEach(p => add(p, Date.parse(p.closesAt) <= now ? '已截止，待结案' : '审议中','proposals'));
      policies.forEach(p => add(p,'已生效','policies'));
      status.textContent = '未结案议案 ' + proposals.length + ' 项　·　生效中的政策 ' + policies.length + ' 项';
      items.hidden = !items.children.length;
    } catch {
      status.textContent = '暂时无法读取议会记录，请稍后刷新。';
    } finally {
      clearTimeout(timer);
      button.disabled = false;
    }
  }
  button.hidden = false;
  button.addEventListener('click',refresh);
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  refresh();
})();
