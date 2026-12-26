// Optional life-dialog panel. Real movement commands advance just one server
// step. No client location, local save, timer or background polling.
const url = '/api/world/world63/pop-safety-field';
const hhmmss = t => new Date(t + 8 * 3600000).toISOString().slice(11, 19);
const labels = {
  'seek-work': '申请本岗', 'start-commute': '从家出发', 'advance-commute': '继续通勤',
  'wait-for-shift': '在接待处等候开班', 'check-in': '签到', 'open-post': '前往值勤工位',
  'walk-field': '继续步行', 'walk-visitor': '访客继续步行', 'issue-vest': '领取背心并前往路口',
  'direct-traffic': '清空路口并指挥东西放行', 'restore-signal': '恢复自动信号并返岗',
  'admit-visitor': '接待出门办事的居民', 'lend-vest': '登记借用反光背心', 'leave-item': '访客在门外放下背心',
  'check-entrance': '步行到门口查看遗落物', 'recover-item': '拾取背心并返回柜台', 'return-vest': '核对原单归还背心',
  'inspect-station': '核对出入口与巡检装备', 'issue-kit': '携带巡检包前往校园',
  'start-session': '在大学开展安全课堂', 'complete-session': '登记消防协作并返站',
  'restock-kit': '归还巡检包', 'sign-return': '回岗登记服务记录'
};
const stages = {
  toPost: '前往工位', post: '已到工位', toSignal: '前往执勤路口', intersection: '已到路口',
  directing: '东西放行中', toCabinet: '返回器材柜', cabinet: '已到器材柜',
  visitorIn: '访客来访', visitorCounter: '访客到达柜台', visitorOut: '访客离开',
  goingHome: '访客返回住所', visitorHome: '访客已到家', visitorGate: '访客到达门口',
  toGate: '前往入口', found: '已找到遗落物', store: '核对完毕', toSchool: '前往大学',
  campus: '已到大学', teaching: '安全课堂结束', toStation: '返回消防站', returned: '已到消防站',
  toDesk: '返回接待处', reception: '待登记', done: '已回岗'
};
const where = v => v.room === 'street' ? '街道' : v.room === 'district-1-5:1' ? '云埠市大学' :
  v.room === 'post-1-2:1' ? '消防救援站' : v.room === 'district-1-1:1' ? '警察局' : '住所';
const services = {'traffic-control': '路口指挥', 'lost-property-return': '入口失物归还', 'fire-inspection': '消防巡检与校园协作'};

export function mountFieldPanel(host, {admitted = false, fetcher = globalThis.fetch} = {}) {
  if (!host?.ownerDocument || admitted !== true || typeof fetcher !== 'function') return null;
  const add = (parent, tag, label) => {
    const el = host.ownerDocument.createElement(tag);
    if (label) el.textContent = label;
    parent.append(el);
    return el;
  };
  const button = (parent, label) => {
    const b = add(parent, 'button', label);
    b.type = 'button';
    b.style.minHeight = '44px';
    return b;
  };
  const root = add(host, 'article');
  root.setAttribute('aria-label', '云埠市专项勤务');
  add(root, 'small', '合成居民 · 独立试点 · 不影响正式存档');
  const title = add(root, 'h3', '云埠市专项勤务'), status = add(root, 'p', '正在读取班次…');
  status.setAttribute('role', 'status');
  const activity = add(root, 'div'), entries = add(root, 'div'), controls = add(root, 'div');
  const refresh = button(root, '刷新记录');
  refresh.onclick = () => update();
  let busy = false, closed = false;
  function render(s) {
    if (s?.ok !== true || s.synthetic !== true || s.formal !== false || s.clock !== 'private-discrete-test-clock' ||
        !Array.isArray(s.capabilities) || s.capabilities.length > 1 ||
        s.capabilities.some(k => !Object.hasOwn(labels, k))) throw Error('field-unverified');
    title.textContent = s.station + ' · ' + s.role;
    const step = s.unavailable ? '物资不足，暂停出发' : stages[s.stage] ??
      (s.checkedInAt ? '已签到' : !s.hired ? '待申请' : !s.worker ? '已录用' :
        s.worker.phase === 'arrived' ? '已到单位' : '通勤途中');
    status.textContent = hhmmss(s.worldMs) + '　' + step;
    activity.replaceChildren();
    entries.replaceChildren();
    controls.replaceChildren();
    const guest = s.capabilities[0] === 'walk-visitor', v = guest ? s.visitor : s.worker;
    if (v) {
      add(activity, 'strong', (guest ? '访客' : s.role) + ' · ' + where(v));
      add(activity, 'p', '步行 ' + v.walkedMetres.toFixed(1) + ' 米 · 经过 ' + v.crossedDoors +
        ' 道门 · 等待 ' + Math.ceil(v.waitMs / 1000) + ' 秒');
      if (v.remainingMetres > 0) add(activity, 'p', '本段还需步行 ' + v.remainingMetres.toFixed(1) + ' 米');
    }
    add(activity, 'p', '在库 ' + s.stock + ' 件 · 已发薪 ' + s.wagesPaid + ' 联邦币');
    if (!s.hired && s.wageOffer) add(activity, 'p', '本班报价 ' + s.wageOffer + ' 联邦币，需录用并到岗。');
    const e = s.event;
    if (s.checkedInAt) add(entries, 'p', hhmmss(s.checkedInAt) + '　签到');
    if (e?.issuedAt) add(entries, 'p', hhmmss(e.issuedAt) + '　' +
      (e.item ? e.item + ' 借用单 #' + e.ticket : '巡检包领用 · ' + e.venue));
    if (e?.droppedAt) add(entries, 'p', hhmmss(e.droppedAt) + '　门前发现遗落物');
    if (e?.recoveredAt) add(entries, 'p', hhmmss(e.recoveredAt) + '　已拾回原物');
    if (e?.active) add(entries, 'p', hhmmss(e.performedAt) + '　' + e.active.mode + '，现已恢复自动信号');
    if (e?.task) add(entries, 'p', hhmmss(e.performedAt) + '　' + e.task + ' · 消防协作 ' +
      e.progress[2] + ' 分，其他部门仍待完成');
    if (e?.restockedAt) add(entries, 'p', hhmmss(e.restockedAt) + '　器材归还');
    if (s.service) add(entries, 'strong', hhmmss(e.returnedAt) + '　' + services[s.service.service] + '已登记');
    for (const op of s.capabilities) {
      const b = button(controls, labels[op]);
      b.dataset.fieldAction = op;
      b.onclick = () => update(op, s.selection);
    }
    root.dataset.fieldSnapshot = s.selection;
  }
  async function update(action, selection) {
    if (busy || closed) return;
    busy = refresh.disabled = true;
    root.setAttribute('aria-busy', 'true');
    for (const b of controls.children) b.disabled = true;
    try {
      const req = {credentials: 'same-origin', cache: 'no-store', headers: {'X-Xile-Map-Mode': 'national-63'}};
      if (action) {
        req.method = 'POST';
        req.headers['Content-Type'] = 'application/json';
        req.body = JSON.stringify({action, selection, requestId: crypto.randomUUID()});
      }
      const res = await fetcher(url, req);
      if (!res.ok) throw Error('field-unavailable');
      const result = await res.json();
      if (!closed) render(result.pilot);
    } catch {
      title.textContent = '云埠市专项勤务';
      activity.replaceChildren();
      entries.replaceChildren();
      controls.replaceChildren();
      delete root.dataset.fieldSnapshot;
      status.textContent = '记录已变化或暂不可用，请刷新。';
    } finally {
      busy = refresh.disabled = false;
      root.setAttribute('aria-busy', 'false');
    }
  }
  update();
  return {refresh: () => update(), remove() {closed = true; root.remove();}};
}
