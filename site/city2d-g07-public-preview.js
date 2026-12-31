import {publicInfillAt, publicInfillFixtures} from './city2d-g07-public-infill.js';

// Inert UI source. No host, session, game server or route is installed.
export function mountPublicServiceCandidates(document) {
const game = document.getElementById('game');
const controls = document.getElementById('action').parentElement;
const clinic = {
  plotId: 'district-0-4',
  scope: 'g07-isolated-outpatient',
  endpoint: '/api/world/society/g07-clinic',
  title: '门诊挂号与候诊',
  errors: {
    closed: '门诊已结束当日服务。',
    'duty-unverified': '排班缺少已核验的在岗记录。',
    'registration-desk-required': '请先沿室内导航走到一楼导诊台。',
    'already-registered': '已有挂号，请查看当前叫号。',
    'no-receptionist': '当前没有在岗挂号人员。',
    'waiting-area-full': '候诊区已满。',
    'no-current-visit': '没有有效的挂号，请重新挂号。',
    'waiting-area-required': '请到导诊台附近的候诊区。',
    'wait-your-turn': '前面还有正在等待的患者。',
    'no-consultation-capacity': '医生、护士、设备或药品暂时无法安排接诊。',
    'call-required': '请先确认叫号。',
    'consultation-desk-required': '请回到一楼导诊台旁的接诊点。',
    'insufficient-visit-time': '今日剩余时间不足以完成接诊，请在下次开诊时再来。',
    'visit-in-progress': '接诊仍在进行，请稍后确认完成。',
    'care-not-needed': '当前隔离角色无需再次护理。',
    'care-unavailable': '原护理服务目前无法确认。'
  },
  lines(view) {
    const {facility, capacity, activity, own} = view;
    const lines = [
      facility.name + ' · 1F · ' + facility.plotId,
      '隔离试点 · 门诊每日 08:00–18:00（游戏时间）',
      '候诊 ' + activity.waiting + '/' + capacity.waitingSeats + ' · 接诊中 ' + activity.inService +
        ' · 可用接诊位 ' + (capacity.freeConsultations ?? '待核'),
      '隔离在岗医生 ' + (capacity.duty?.doctor ?? '待核') + '、护士 ' + (capacity.duty?.nurse ?? '待核') +
        ' · 检查设备 ' + capacity.examKits + ' · 护理库存 ' + capacity.treatmentStock,
      '住院床位待核 · 已完成接诊 ' + activity.completed,
      own ? '挂号 ' + own.number + ' 号 · ' + ({
        waiting: '候诊中', called: '已叫号', completed: '已接诊', cancelled: '已取消', expired: '已过号'
      })[own.status] : '到一楼导诊台可挂号。'
    ];
    if (own?.status === 'waiting') {
      lines.push('前面还有 ' + own.ahead + ' 人 · 预计等待 ' +
        (own.estimatedWaitMinutes === null ? '待定' : own.estimatedWaitMinutes + ' 游戏分钟'));
    }
    if (own?.status === 'called') {
      lines.push('接诊还需 ' + Math.max(0, Math.ceil((own.readyAt - view.now) / 60_000)) + ' 游戏分钟');
    }
    if (own?.receipt) {
      const r = own.receipt;
      lines.push('接诊回执 · 等待 ' + r.observedWaitMinutes + ' 游戏分钟 · 健康 ' + r.healthBefore + ' → ' +
        r.healthAfter + ' · 体力 ' + r.energyBefore + ' → ' + r.energyAfter + ' · 正式扣费 ' + r.officialCharge);
    }
    return lines;
  },
  actions(view) {
    switch (view.own?.status) {
      case 'waiting': return [['call', '确认叫号'], ['cancel', '取消挂号']];
      case 'called': return [['complete', '确认接诊完成'], ['cancel', '取消挂号']];
      default: return [['register', '挂号']];
    }
  }
};

const school = {
  plotId: 'road-964043736',
  scope: 'g07-isolated-primary-school',
  endpoint: '/api/world/society/g07-school',
  title: '小学入学与课堂',
  errors: {
    closed: '教务开放时间为周一至周五 08:00–16:00（游戏时间）。',
    'duty-unverified': '排班缺少已核验的在岗记录。',
    'registration-desk-required': '请先走到一楼服务台办理教务。',
    'no-registrar': '当前没有在岗教务员。',
    'student-eligibility-unverified': '无法核验本校服务范围内的学龄。',
    'already-enrolled': '已登记学位。',
    'no-school-seat': '当前学位已满或教师不足，已记录申请。',
    'enrollment-required': '请先登记入学。',
    'no-teacher': '当前没有在岗教师。',
    'classroom-required': '请到一楼课堂服务点或座位。',
    'already-taught-today': '当日已授课。',
    'lesson-in-progress': '授课仍在进行，请稍后确认学业记录。',
    'insufficient-class-time': '今日剩余时间不足，请下一个开放日到校。',
    'lesson-required': '请先开始课堂。',
    'student-energy-insufficient': '当前隔离学生体力不足。'
  },
  lines(view) {
    const {facility, capacity, activity, own} = view;
    const lines = [
      facility.name + ' · 1F · ' + facility.plotId,
      '隔离试点 · 周一至周五 08:00–16:00（游戏时间）',
      '教室 ' + capacity.mappedClassrooms + ' · 座位 ' + capacity.mappedSeats +
        ' · 剩余学位 ' + (capacity.freeStaffedSeats ?? '待核'),
      '隔离在岗教师 ' + (capacity.duty?.teacher ?? '待核') + '、教务员 ' +
        (capacity.duty?.registrar ?? '待核') + ' · 当前入学 ' + activity.enrolled + ' · 待学位 ' + activity.waitlisted
    ];
    if (!own) lines.push('隔离学生可在一楼教务台申请入学。');
    if (own) {
      lines.push(own.status === 'enrolled' ? '已入学' : '已退学');
      lines.push('掌握度 ' + own.mastery + ' / 100 · 已上课 ' + own.attendance + ' 次');
      if (own.lessonEndsAt !== null) {
        lines.push('授课中 · 还需 ' + Math.max(0, Math.ceil((own.lessonEndsAt - view.now) / 60_000)) + ' 游戏分钟');
      } else if (own.taughtToday) {
        lines.push('当日已完成课程。');
      }
    }
    return lines;
  },
  actions(view) {
    if (view.own?.status !== 'enrolled') return [['enroll', '登记入学']];
    const withdraw = ['withdraw', '退学并释放学位'];
    if (view.own.lessonEndsAt !== null) return [['complete-lesson', '确认授课完成'], withdraw];
    if (!view.own.taughtToday) return [['start-lesson', '开始课堂'], withdraw];
    return [withdraw];
  }
};

function mount(spec) {
  const button = document.createElement('button');
  button.textContent = spec.title;
  button.type = 'button';
  button.hidden = true;
  controls.append(button);

  const dialog = document.createElement('dialog');
  dialog.className = 'g07-public-pilot';
  dialog.setAttribute('aria-label', spec.title);
  const title = document.createElement('h2');
  title.textContent = spec.title;
  const details = document.createElement('div');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const actions = document.createElement('div');
  actions.className = 'g07-public-actions';
  const close = document.createElement('button');
  close.textContent = '关闭';
  close.addEventListener('click', () => dialog.close());
  dialog.append(title, details, status, actions, close);
  document.body.append(dialog);
  let busy = false;
  let lastView;
  let revision = 0;

  function render() {
    details.replaceChildren();
    actions.replaceChildren();
    if (lastView) {
      for (const line of spec.lines(lastView)) {
        const item = document.createElement('p');
        item.textContent = line;
        details.append(item);
      }
    }
    const add = (label, handler) => {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = label;
      control.disabled = busy;
      const captured = revision;
      control.addEventListener('click', () => {
        if (captured === revision && control.isConnected) handler();
      });
      actions.append(control);
    };
    add('刷新进度', () => void request());
    if (lastView) for (const [action, label] of spec.actions(lastView)) {
      add(label, () => void request({action, requestId: crypto.randomUUID()}));
    }
  }

  async function request(command) {
    if (busy || !dialog.open || button.hidden) return;
    const current = ++revision;
    busy = true;
    status.textContent = '正在核对隔离服务记录…';
    render();
    try {
      const options = {cache: 'no-store'};
      if (command) Object.assign(options, {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(command)
      });
      const result = await (await fetch(spec.endpoint, options)).json();
      if (current !== revision) return;
      lastView = result.view?.scope === spec.scope && result.view.official === false ? result.view : undefined;
      status.textContent = result.ok ? '' : spec.errors[result.reason] || result.error || '服务暂不可用。';
    } catch {
      if (current === revision) {
        lastView = undefined;
        status.textContent = '连接中断，请先刷新进度并核实上一次操作。';
      }
    } finally {
      if (current === revision) {
        busy = false;
        render();
      }
    }
  }

  button.addEventListener('click', () => {
    if (button.hidden || dialog.open) return;
    dialog.showModal();
    void request();
  });
  dialog.addEventListener('close', () => {
    revision++;
    busy = false;
    lastView = undefined;
  });
  function updateLocation() {
    button.hidden = game.dataset.location !== spec.plotId || game.dataset.floor !== '1';
    if (button.hidden && dialog.open) dialog.close();
  }
  new MutationObserver(updateLocation).observe(game, {
    attributes: true, attributeFilter: ['data-location', 'data-floor']
  });
  updateLocation();
}

mount(clinic);
mount(school);

const infillButton = document.createElement('button');
infillButton.type = 'button';
infillButton.textContent = '设施信息';
controls.append(infillButton);
const infillDialog = document.createElement('dialog');
infillDialog.className = 'g07-public-pilot';
infillDialog.setAttribute('aria-label', '公共设施信息');
const infillTitle = document.createElement('h2');
const infillBody = document.createElement('div');
const closeInfill = document.createElement('button');
closeInfill.type = 'button';
closeInfill.textContent = '关闭';
closeInfill.onclick = () => infillDialog.close();
infillDialog.append(infillTitle, infillBody, closeInfill);
document.body.append(infillDialog);

function currentInfill() {
  const id = game.dataset.g07Infill;
  return game.dataset.location === id && game.dataset.floor === '1' ? publicInfillAt(id) : null;
}

function updateInfill() {
  infillButton.hidden = !currentInfill();
  if (infillButton.hidden && infillDialog.open) infillDialog.close();
}

function openInfill() {
  const candidate = currentInfill();
  if (!candidate || infillDialog.open) return;
  infillTitle.textContent = candidate.name;
  infillBody.replaceChildren();
  const {days, startMinute, endMinute} = candidate.hours;
  const displayTime = minute => String(Math.floor(minute / 60)).padStart(2, '0') + ':' +
    String(minute % 60).padStart(2, '0');
  const counters = publicInfillFixtures(candidate.id);
  const labels = {bed: '床位', seat: '座位', equipment: '设备', 'training-bench': '实训位'};
  const furniture = Object.entries(counters).filter(([, number]) => number > 0)
    .map(([kind, number]) => labels[kind] + ' ' + number).join(' · ');
  for (const text of [
    '扩建候选 · ' + candidate.id + ' · 1F',
    '规划服务区 · ' + candidate.planningCatchment.name,
    '规划开放 · ' + (days.length === 7 ? '每日 ' : '工作日 ') + displayTime(startMinute) + '–' + displayTime(endMinute),
    candidate.service + ' · ' + furniture,
    '实际在岗和有效服务容量待核验。'
  ]) {
    const line = document.createElement('p');
    line.textContent = text;
    infillBody.append(line);
  }
  infillDialog.showModal();
}

new MutationObserver(updateInfill).observe(game, {
  attributes: true, attributeFilter: ['data-g07-infill', 'data-location', 'data-floor']
});
infillButton.addEventListener('click', openInfill);
document.addEventListener('g07-open-infill', openInfill);
updateInfill();
}
