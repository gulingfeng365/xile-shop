// Bounded actions from the shift owner. Never simulates a timer, updates
// a local position or resumes a previous HTTP command after a page reload.
const aidStage = {preparing:'准备值勤',site:'到达指定门口','pending-intake':'等待接警','pending-request':'已接警',
  requested:'待分队长批准',approved:'已获支援许可',withdrawn:'已撤回应援',deployed:'应援中',returning:'已结案，返岗中',returned:'已归队'};
const hhmm = total => String(Math.floor(total/60)).padStart(2,'0') + ':' + String(total%60).padStart(2,'0');
const display = t => new Date(t + 8 * 3600000).toISOString().slice(11,19);
const text = {
  'call-fire':'居民报告火情','call-flood':'居民请求汛期救援',
  'request-aid':'接警员申请支援','approve-aid':'分队长批准支援','withdraw-aid':'接警员撤回申请',
  'shift-apply':'申请岗位','shift-start':'从家出发','shift-commute':'继续通勤','shift-wait':'在岗等候开班',
  'shift-check-in':'工位签到','reporter-walk':'居民出门','call-help':'居民求助','call-property':'报告财物纠纷',
  'call-hazard':'报告现场险情','intake-call':'登记来电','relay-call':'移交现场任务','review-call':'核查来电',
  'dispatch-call':'承接本次出警','exit-station':'走出警局','depart-call':'确认出发','walk-field':'前往现场',
  'arrive-call':'确认到场','assist-call':'现场协助','resolve-call':'登记结果并结案','return-station':'返回警局',
  'walk-back':'继续回站','sign-return':'回到工位报到','start-patrol':'前往市政厅巡逻','walk-patrol':'继续巡逻',
  'log-patrol':'记录巡查并回站','advance-watch':'留守值班台至下一时段','offer-handover':'提出交班',
  'accept-handover':'核对记录并接班','release-watch':'下班离岗','walk-home':'步行回家'
};
const commandPhase = {release:'早班交接',visit:'居民返回本辖区',roster:'补岗签到',local:'本区警情',
  home:'居民回家',relief:'任务交还',field:'专项勤务',complete:'当次勤务已完成',
  'stage-watch':'腾出接待工位',handover:'消防站交班',relieve:'原班人员离岗',alert:'居民前往报案地点',emergency:'警消协作'};
const duty = {
  'stage-watch':'步行回专属工位','walk-watch':'继续前往交接岗','fire-offer':'核对记录并交班',
  'fire-accept':'查验两班到岗记录并接班',alert:'居民步行到住所门外',
  'crew-dispatch':'接收现场支援请求','crew-walk-kit':'前往装备领取点','crew-issue':'领取本次出勤物资',
  'crew-exit':'走到消防站出口','crew-depart':'确认出发','crew-walk-field':'步行前往事故现场',
  'crew-arrive':'核对到场位置','crew-assist':'处理现场险情','crew-complete':'登记救援及待转介记录',
  'crew-return':'返回消防站','crew-walk-back':'继续步行回站','crew-sign-return':'回站报到并提交凭证',
  begin:'核对归队记录并接班',watch:'分队长留守至交班',visit:'居民步行返回本区',home:'居民步行回家',
  apply:'申请岗位',start:'从住所出发',commute:'继续通勤',sign:'在指定工位签到',
  register:'登记本区派警申请',audit:'复核出勤及回站凭证',leave:'交还任务并离岗',back:'步行回家',
  'open-post':'前往值勤工位','walk-field':'继续步行','walk-visitor':'访客继续步行',
  'issue-vest':'领取反光背心并前往路口','direct-traffic':'清空路口并指挥东西放行',
  'restore-signal':'恢复自动信号并返岗','admit-visitor':'接待来访居民','lend-vest':'登记借出反光背心',
  'leave-item':'居民在门口放下背心','check-entrance':'步行至门口查看遗落物','recover-item':'拾取背心并返回柜台',
  'return-vest':'核对票据并归还背心','inspect-station':'检查出入口及装备','issue-kit':'领取巡检包并前往大学',
  'start-session':'在大学开展安全课堂','complete-session':'登记消防协作并返站','restock-kit':'归还巡检包',
  'sign-return':'回到工位并登记记录'
};
for (const [key,label] of Object.entries(duty)) text['command-'+key] = label;
function workerStatus(p) {
  if (!p.hired) return '待录用';
  if (!p.location) return '未出发';
  const v = p.location;
  if (!p.active && p.checkedInAt) return v.room === 'home' && v.phase === 'arrived' ? '已回家' : '交班离岗';
  if (v.phase !== 'arrived') return '步行 ' + v.walkedMetres.toFixed(1) + ' 米';
  if (!p.checkedInAt) return '待签到';
  return v.room === 'street' ? '在现场' : '在岗';
}
export function mountShiftPanel(host, {admitted = false, fetcher = globalThis.fetch, mutualAid = false, command = false} = {}) {
  const aid = mutualAid === true;
  const endpoint = command ? '/api/world/world63/pop-safety-command' : aid ? '/api/world/world63/pop-safety-aid' : '/api/world/world63/pop-safety-shifts';
  if (admitted !== true || !host?.ownerDocument || typeof fetcher !== 'function') return null;
  const add = (parent, tag, value) => {
    const el = host.ownerDocument.createElement(tag);
    if (value) el.textContent = value;
    parent.append(el);
    return el;
  };
  const root = add(host,'article');
  root.setAttribute('aria-label',command ? '云埠综合勤务' : aid ? '云埠同城应援' : '云埠警务交接班');
  add(root,'h3',command ? '云埠市 · 综合勤务' : aid ? '云埠市警察局 · 同城应援' : '云埠市警察局 · 轮班');
  add(root,'small','合成居民 · 独立时钟 · 正式存档不受影响');
  const status = add(root,'p','正在读取勤务记录…'), staff = add(root,'div'), call = add(root,'div');
  status.setAttribute('role','status');
  const controls = add(root,'div'), refresh = add(root,'button','刷新记录');
  refresh.type = 'button';
  refresh.style.minHeight = '44px';
  refresh.onclick = () => update();
  let busy = false, closed = false;
  function render(s) {
    const phase = s?.command?.phase;
    const showAid = command ? phase === 'aid' : aid;
    if (command && !showAid && (!Object.hasOwn(commandPhase,phase) || s.command.staff?.length !== (s.command.joint ? 7 : 5)))
      throw Error('unverified-command');
    if (!s?.ok || !s.synthetic || s.formal !== false || s.clock !== 'private-discrete-test-clock' ||
        s.staff?.length !== 4 || !Array.isArray(s.capabilities) ||
        (showAid ? !Object.hasOwn(aidStage,s.aid?.status) : !!s.aid)) throw Error('unverified-shift');
    staff.replaceChildren();
    call.replaceChildren();
    controls.replaceChildren();
    status.textContent = display(s.worldMs) + ' · ' + (s.shortStaffed ? '来电待处理，人员未齐' :
      s.handover && !s.handover.acceptedAt ? '班次待交接' : s.team === 0 ? '早班' : '午班');
    for (const group of [0,1]) {
      const members = s.staff.filter(p => p.group === group), start = members[0].startMinute;
      add(staff,'strong',hhmm(start) + ' – ' + hhmm(start + members[0].durationMinutes) +
        '　巡查 ' + s.patrols[group] + ' 次');
      add(staff,'p',members.map(p => p.role + ' ' + workerStatus(p)).join(' · '));
    }
    if (showAid) {
      const a = s.aid;
      add(call,'strong',a.from + ' → ' + a.to + ' · ' + aidStage[a.status]);
      add(call,'p','指定地点为' + a.place + '门外，' + display(a.starts) + ' 至 ' + display(a.ends) + '。');
      add(call,'p','在岗留守 ' + a.retained + ' 人 · 外派 ' + a.active + ' / ' + a.limit +
        ' 人 · 外派时至少留守 ' + a.minimumReserve + ' 人');
      if (a.visit) add(call,'p','报案人步行 ' + a.visit.metres.toFixed(1) + ' 米 · ' +
        (a.doorVerified ? '已核实门牌' : '前往指定门口'));
      if (a.attempt) add(call,'p','第 ' + a.attempt + ' 次申请 · ' + display(a.requestedAt) +
        (a.approvedAt ? ' 分队长已批准' : '') + (a.withdrawnAt ? ' · 已撤回' : ''));
    }
    if (command && !showAid) {
      const q = s.command;
      add(call,'strong',commandPhase[phase]+' · 当前实勤 '+q.active+' / 4 人');
      add(call,'div','警局内 '+q.stationCount+' 人 · 消防站内 '+q.fireCount+' 人');
      add(call,'p','应援第 '+q.first.number+' 号已于 '+display(q.first.returnedAt)+' 归队。');
      for (const member of q.staff.filter(m => m.hired)) {
        const v = member.location;
        const summary = member.homeAt ? '已回家' : !v ? '待出发' : v.phase !== 'arrived' ?
          '步行 '+v.metres.toFixed(1)+' 米' : !member.checkedInAt ? '待签到' :
          member.service ? (q.joint?.pending?.from===member.role ? '待交班' : '待离岗') :
          v.room === 'street' ? '现场' : v.room === 'district-1-5:1' ? '大学安全课堂' :
            v.room === 'post-1-2:1' ? '消防站到岗' : '到岗';
        add(call,'div',member.role+'　'+summary+(member.service ? ' · '+display(member.service.at)+' 已登记' : ''));
      }
      if (q.audit) add(call,'p','局长已复核第 '+q.audit.caseNumber+' 号的 '+q.audit.checked+' 项出勤记录。');
      add(call,'p','反光背心 '+q.vest+' 件 · 借出 '+q.checkouts+' 次 · 消防巡检包 '+q.kit+' 个');
      if (q.joint) {
        const j = q.joint, transfer = j.pending ?? j.handoffs.at(-1);
        if (transfer) add(call,'div',transfer.from+' → '+transfer.to+' · '+
          (transfer.acceptedAt ? display(transfer.acceptedAt)+' 已接班' : transfer.offeredAt ? '待接班' : '待交接'));
        add(call,'div','消防包剩余 '+j.stock.fire+' 份 · 救援包剩余 '+j.stock.flood+' 份');
        for (const p of q.staff.filter(m => m.event?.care)) {
          const e = p.event;
          add(call,'div','第 '+e.number+' 号 · '+(e.kind==='fire' ? '险情已控制' : e.branch.task)+
            ' · '+display(e.returnedAt)+' 回站');
        }
        if (q.staff.some(m=>m.event?.care)) add(call,'small','仅登记医疗转介申请，等待医疗机构接收。');
      }
      if (q.shortage) {
        const item = {vest:'反光背心','inspection-kit':'巡检包',fire:'消防包',flood:'救援包'}[q.shortage];
        add(call,'strong','缺少'+item+'，暂缓相关出勤。');
      }
    }
    if (s.call) {
      const c = s.call, state = c.resolvedAt ? '已结案' : c.arrivedAt ? '已到场' : c.departedAt ? '出警途中' :
        c.dispatchAt ? '已派员' : c.relayAt ? '已交现场组' : c.intakeAt ? '已接警' : '待接警';
      const application = s.command?.staff?.[0]?.service && c.number === s.command.first.number+1;
      const intake = application ? ' · 接警 '+s.command.staff[0].role+(c.intakeRole ? ' · 核单 '+c.intakeRole : '') :
        c.intakeRole ? ' · 接警 ' + c.intakeRole : '';
      const relay = c.relayRole && c.relayRole !== c.intakeRole ? ' · 转派 ' + c.relayRole : '';
      const response = c.dispatchAt ? ' · 出勤 ' + s.responder : '';
      add(call,'p','第 ' + c.number + ' 号 · ' + state + intake + relay + response);
    }
    if (s.handover) {
      const h = s.handover;
      add(call,'p',(h.acceptedAt ? display(h.acceptedAt) + ' 已交班' : '等待接班') +
        (h.pendingNumber ? ' · 移交第 ' + h.pendingNumber + ' 号来电' : ' · 无待办来电'));
    }
    add(call,'p','接警 ' + s.intakeCount + ' 次 · 处理 ' + s.serviceCount + ' 次 · 已发薪 ' + s.wagesPaid + ' 联邦币');
    for (const op of s.capabilities) {
      if (!Object.hasOwn(text,op)) continue;
      const prefix = op.startsWith('command-') && !['command-begin','command-watch','command-visit','command-home','command-alert'].includes(op) ?
        s.command.role : op.startsWith('shift-') ? s.rosterRole : op === 'intake-call' || op === 'relay-call' ?
        s.operator : op === 'dispatch-call' || op === 'review-call' ? s.responder : '';
      const label = showAid && op === 'reporter-walk' ? '居民前往指定门口' : text[op];
      const b = add(controls,'button',(prefix ? prefix + ' · ' : '') + label);
      b.type = 'button';
      b.style.minHeight = '44px';
      b.dataset.shiftAction = op;
      b.onclick = () => update(op,s.selection);
    }
    root.dataset.shiftSnapshot = s.selection;
  }
  async function update(action,selection) {
    if (busy || closed) return;
    busy = refresh.disabled = true;
    root.setAttribute('aria-busy','true');
    for (const b of controls.children) b.disabled = true;
    try {
      const req = {credentials:'same-origin', cache:'no-store', headers:{'X-Xile-Map-Mode':'national-63'}};
      if (action) {
        req.method = 'POST';
        req.headers['Content-Type'] = 'application/json';
        req.body = JSON.stringify({action,selection,requestId:crypto.randomUUID()});
      }
      const response = await fetcher(endpoint,req);
      if (!response.ok) throw Error('shift-unavailable');
      const result = await response.json();
      if (!closed) render(result.pilot);
    } catch {
      staff.replaceChildren();
      call.replaceChildren();
      controls.replaceChildren();
      status.textContent = '记录已更新或暂不可用，请刷新。';
    } finally {
      busy = refresh.disabled = false;
      root.setAttribute('aria-busy','false');
    }
  }
  update();
  return {refresh: () => update(), remove() {closed = true; root.remove();}};
}
