// Standalone, optional client. No local save, position writes or background poll.
const endpoint = '/api/world/world63/pop-safety-pilot';
const labels = Object.freeze({
  'reporter-walk': '居民走出家门', 'call-help': '居民报警求助', 'call-property': '报告财物问题',
  'call-hazard': '报告安全隐患', 'seek-work': '申请警员岗位', 'start-commute': '从家出发上班',
  'advance-commute': '继续通勤', 'wait-for-shift': '在岗等候开班', 'check-in': '在警局签到',
  'review-call': '接听并核查辖区', 'dispatch-call': '派出值班警员', 'exit-station': '走到警局门口',
  'depart-call': '确认出发', 'walk-field': '步行前往现场', 'arrive-call': '确认到场',
  'assist-call': '开展现场协助', 'resolve-call': '登记处理并结案', 'return-station': '开始回站',
  'walk-back': '继续回站', 'sign-return': '在值班台报到', 'start-patrol': '前往市政厅巡逻',
  'walk-patrol': '继续巡逻', 'log-patrol': '记录巡查并回站'
});
const status = {quiet: '等待来电', opening: '居民正在出门', ready: '辖区待命', queued: '待接警',
  reviewed: '已接警', assigned: '已派员', door: '到达警局门口', travelling: '正在出警',
  scene: '抵达现场附近', arrived: '已确认到场', assisted: '已协助', closed: '已结案',
  returning: '回站途中', desk: '到达值班台', patrolling: '巡逻途中', inspecting: '已到巡查点'};
const kind = {help: '居民求助', property: '财物问题', hazard: '安全隐患'};
const times = [['at', '报警'], ['reviewedAt', '接警'], ['dispatchAt', '派员'], ['departedAt', '出发'],
  ['arrivedAt', '到场'], ['assistedAt', '处理'], ['resolvedAt', '结案']];
const hhmmss = ms => new Date(ms + 8 * 3600000).toISOString().slice(11, 19);

export function mountSafetyPilot(container, {admitted = false, fetcher = globalThis.fetch} = {}) {
  if (admitted !== true || !container?.ownerDocument || typeof fetcher !== 'function') return null;
  const doc = container.ownerDocument;
  const add = (parent, tag, text) => {
    const el = doc.createElement(tag);
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  };
  const panel = add(container, 'div');
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', '云埠市公共安全试点');
  add(panel, 'h3', '公共安全 · 云埠市');
  add(panel, 'small', '合成居民 · 独立试点时钟 · 不影响正式存档');
  const notice = add(panel, 'p', '正在读取值班记录…');
  notice.setAttribute('role', 'status');
  const body = add(panel, 'div'), controls = add(panel, 'div');
  const refresh = add(panel, 'button', '刷新值班记录');
  refresh.type = 'button';
  refresh.style.minHeight = '44px';
  refresh.onclick = () => run();
  let busy = false, disposed = false;
  function show(s) {
    if (!s?.ok || s.synthetic !== true || s.formal !== false || s.clock !== 'private-discrete-test-clock' ||
        typeof s.selection !== 'string' || !Array.isArray(s.capabilities) || !Object.hasOwn(status, s.stage)) {
      throw Error('snapshot-unavailable');
    }
    body.replaceChildren();
    controls.replaceChildren();
    notice.textContent = hhmmss(s.worldMs) + ' · ' + (s.shortStaffed ? '暂无在岗警员，来电已排队' : status[s.stage]);
    add(body, 'strong', s.station + ' · ' + s.role + ' · ' +
      (s.checkedInAt ? hhmmss(s.checkedInAt) + ' 签到' : s.hired ? '已录用，待签到' : '待录用'));
    if (s.officer) {
      const v = s.officer, where = v.room === 'street' ? '街道' : v.room === s.room ? '警察局内' : '住所';
      add(body, 'p', where + ' · 步行 ' + v.walkedMetres.toFixed(1) + ' 米 · 通过 ' +
        v.crossedDoors + ' 道门 · 等待 ' + Math.ceil(v.waitMs / 1000) + ' 秒');
      if (v.remainingMetres > 0) {
        const progress = add(body, 'progress');
        progress.setAttribute('aria-label', '本段步行进度');
        progress.max = v.walkedMetres + v.remainingMetres;
        progress.value = v.walkedMetres;
        add(body, 'small', ' 剩余 ' + v.remainingMetres.toFixed(1) + ' 米');
      }
    }
    if (s.call) {
      add(body, 'p', '第 ' + s.call.number + ' 号 · ' + kind[s.call.kind]);
      add(body, 'p', times.filter(([key]) => Number.isFinite(s.call[key]))
        .map(([key, title]) => title + ' ' + hhmmss(s.call[key])).join(' · '));
    }
    if (s.returnedAt) add(body, 'strong', hhmmss(s.returnedAt) + ' 已回站报到');
    add(body, 'p', '核验服务 ' + s.serviceCount + ' 次 · 巡查 ' + s.patrolCount + ' 次 · 已发薪 ' +
      s.wagesPaid + ' 联邦币');
    for (const action of s.capabilities) {
      if (!Object.hasOwn(labels, action)) continue;
      const b = add(controls, 'button', labels[action]);
      b.type = 'button';
      b.style.minHeight = '44px';
      b.dataset.safetyAction = action;
      b.onclick = () => run(action, s.selection);
    }
    panel.dataset.safetyStage = s.stage;
  }
  async function run(action, selection) {
    if (busy || disposed) return;
    busy = refresh.disabled = true;
    panel.setAttribute('aria-busy', 'true');
    for (const b of controls.children) b.disabled = true;
    try {
      const options = {credentials: 'same-origin', cache: 'no-store', headers: {'X-Xile-Map-Mode': 'national-63'}};
      if (action) {
        options.method = 'POST';
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify({action, selection, requestId: crypto.randomUUID()});
      }
      const response = await fetcher(endpoint, options);
      if (!response.ok) throw Error('access-denied');
      const {pilot} = await response.json();
      if (!disposed) show(pilot);
    } catch {
      notice.textContent = '记录暂不可用或已更新，请刷新核对。';
      body.replaceChildren();
      controls.replaceChildren();
    } finally {
      busy = refresh.disabled = false;
      panel.setAttribute('aria-busy', 'false');
    }
  }
  run();
  return {refresh: () => run(), remove() { disposed = true; panel.remove(); }};
}
