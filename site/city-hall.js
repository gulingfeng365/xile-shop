(() => {
  'use strict';
  const button = document.querySelector('#refresh');
  const status = document.querySelector('#assembly-status');
  const items = document.querySelector('#assembly-items');
  async function refresh() {
    button.disabled = true;
    items.hidden = true;
    items.replaceChildren();
    status.textContent = '正在读取历史议案…';
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 10000);
    try {
      const result = await fetch('/api/assembly', {
        cache:'no-store', credentials:'omit', signal:abort.signal
      });
      if (!result.ok) throw Error();
      const data = await result.json();
      if (!Array.isArray(data.proposals) || !Array.isArray(data.activePolicies)) throw Error();
      if (data.readOnly !== true || data.proposals.some(p => p.stage !== 'archived')) throw Error();
      const proposals = data.proposals;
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
      proposals.forEach(p => add(p, '只读', 'proposals'));
      policies.forEach(p => add(p, '有效期内', 'policies'));
      status.textContent = '历史议案 ' + proposals.length + ' 项　·　有效期内的历史政策 ' + policies.length + ' 项';
      items.hidden = !items.children.length;
    } catch {
      status.textContent = '暂时无法读取历史议案，请稍后刷新。';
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
