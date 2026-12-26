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
  'walk-patrol': '继续巡逻', 'log-patrol': '记录巡查并回站',
  'call-fire': '报告火情', 'call-flood': '请求汛期救援', 'crew-apply': '申请消防救援岗位',
  'crew-start': '救援人员从住所出发', 'crew-commute': '继续前往消防站', 'crew-check-in': '在消防站签到',
  'crew-dispatch': '调派消防救援人员', 'crew-walk-kit': '走到装备领取点', 'crew-issue': '领取本次出勤物资',
  'crew-exit': '走向消防站出口', 'crew-depart': '确认消防出勤', 'crew-walk-field': '前往警员所在现场',
  'crew-arrive': '确认救援人员到场', 'crew-assist': '处理现场险情', 'crew-complete': '核验消防救援记录',
  'crew-return': '返回消防站', 'crew-walk-back': '继续返回消防站', 'crew-sign-return': '在消防站报到'
});
const status = {quiet: '等待来电', opening: '居民正在出门', ready: '辖区待命', queued: '待接警',
  reviewed: '已接警', assigned: '已派员', door: '到达警局门口', travelling: '正在出警',
  scene: '抵达现场附近', arrived: '已确认到场', assisted: '已协助', closed: '已结案',
  returning: '回站途中', desk: '到达值班台', patrolling: '巡逻途中', inspecting: '已到巡查点'};
const responseStatus = {standby: '待命', requested: '等候支援', preparing: '准备出勤', equipment: '已到领取点',
  leaving: '前往出口', outside: '已到门口', travelling: '出勤途中', scene: '已达现场附近',
  arrived: '已确认到场', assisting: '正在处理', served: '处置完成', returning: '回站途中', desk: '回到值班台'};
const kind = {fire: '火情', flood: '汛期救援', help: '居民求助', property: '财物问题', hazard: '安全隐患'};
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
    const crew = s.response;
    const assisting = s.call?.emergency && crew?.stage !== 'standby' && s.stage === 'arrived';
    notice.textContent = hhmmss(s.worldMs) + ' · ' + (s.shortStaffed ? '暂无在岗警员，来电已排队' :
      assisting ? responseStatus[crew.stage] : status[s.stage]);
    add(body, 'strong', s.station + ' · ' + s.role + ' · ' +
      (s.checkedInAt ? hhmmss(s.checkedInAt) + ' 签到' : s.hired ? '已录用，待签到' : '待录用'));
    if (s.officer && !assisting) {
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
      add(body, 'p', '第 ' + s.call.number + ' 号 · ' + kind[s.call.emergency ?? s.call.kind]);
      const history = add(body, 'details');
      add(history, 'summary', s.call.resolvedAt ? '已结案 · 查看接处警记录' : '查看接处警记录');
      add(history, 'p', times.filter(([key]) => Number.isFinite(s.call[key]))
        .map(([key, title]) => title + ' ' + hhmmss(s.call[key])).join(' · '));
    }
    if (crew) {
      const c = crew.unit, job = crew.checkedInAt ? hhmmss(crew.checkedInAt) + ' 已签到' :
        crew.hired ? '通勤报到' : '岗位空缺';
      add(body, 'strong', crew.station + ' · ' + crew.role + ' · ' + job);
      if (assisting && c) {
        const where = c.room === 'street' ? '街道' : c.room === crew.room ? '消防站内' : '住所';
        add(body, 'p', where + ' · 步行 ' + c.walkedMetres.toFixed(1) + ' 米 · 本段剩余 ' +
          c.remainingMetres.toFixed(1) + ' 米');
      }
      add(body, 'p', '消防包 ' + crew.stock.fire + ' · 救援包 ' + crew.stock.flood +
        ' · 消防救援服务 ' + crew.serviceCount + ' 次');
      if (crew.exhausted) add(body, 'strong', '出勤物资不足，等候补给');
      if (crew.incident?.completedAt) {
        const details = add(body, 'details');
        const i = crew.incident;
        add(details, 'summary', crew.service.label + (i.returnedAt ? ' · 已回消防站' : ' · 待回站'));
        add(details, 'p', '领用 ' + hhmmss(i.issuedAt) + ' · 出发 ' + hhmmss(i.departedAt) +
          ' · 到场 ' + hhmmss(i.arrivedAt) + ' · 处置完毕 ' + hhmmss(i.completedAt));
        add(details, 'p', '已记录医疗接续需求，等待接收。');
      }
    }
    if (s.returnedAt) add(body, 'strong', hhmmss(s.returnedAt) + ' 警员已回站报到');
    add(body, 'p', '警务服务 ' + s.serviceCount + ' 次 · 巡查 ' + s.patrolCount + ' 次 · 已发薪 ' +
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
