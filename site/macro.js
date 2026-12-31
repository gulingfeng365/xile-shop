const $=id=>document.getElementById(id),fmt=new Intl.NumberFormat('zh-CN'),pct=value=>Number.isFinite(value)?`${(value*100).toFixed(2)}%`:'—';
const labels=[['population.total','人口','人'],
  ['economy.gdp','GDP','联邦币'],
  ['economy.realGdp','实际 GDP','联邦币'],
  ['economy.priceIndex','物价指数','指数'],
  ['economy.unemployment','失业人数','人'],
  ['fiscal.publicDebt','公共债务','联邦币'],
  ['health.lifeExpectancy','预期寿命','年'],
  ['development.technologyLevel','科技水平','指数'],
  ['publicSafety.safetyIndex','安全指数','指数'],
  ['food.foodSecurity','粮食安全','%'],
  ['households.incomeGini','收入基尼','指数'],
  ['environment.environment.carbonPpm','碳浓度','ppm'],
  ['housing.medianRent','全国租金中位数','联邦币'],
  ['housing.shortage','住房短缺','户'],
  ['transport.congestion','交通拥堵','指数'],
  ['transport.logisticsCostIndex','物流成本指数','指数'],
  ['governance.publicTrust','公共信任','指数'],
  ['socialProtection.fundingGap','社会保障资金缺口','联邦币'],
  ['credit.financialStress','金融压力','指数'],
  ['fiscalRisk.overallRisk','财政风险','指数'],
  ['publicPolicy.opinion.approval','政策支持度','%'],
  ['resilience.systemicRisk','系统性风险','指数']];
const fixed = (value, places) => Number.isFinite(value) ? value.toFixed(places) : '—';
function unemploymentRate(report) {
  const {unemployment, laborForce} = report.economy ?? {};
  return Number.isFinite(unemployment) && laborForce > 0 && Number.isFinite(laborForce)
    ? pct(unemployment / laborForce) : '—';
}
function path(obj,key){return key.split('.').reduce((v,k)=>v==null?undefined:v[k],obj)}
function number(value){return Number.isFinite(value)?fmt.format(Math.round(value)):'—'}
function renderSummary(report) {
  const box = $('summary');
  box.replaceChildren(...labels.map(([key, label, unit]) => {
    const article = document.createElement('article');
    article.className = 'card';
    const dl = document.createElement('dl');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    const value = path(report, key);
    dt.textContent = label;
    if (unit === '指数') {
      dd.textContent = fixed(value, key === 'economy.priceIndex' ? 2 : 3);
    } else if (unit === '%') {
      dd.textContent = pct(value);
    } else {
      const formatted = unit === '年' || unit === 'ppm' ? fixed(value, 2) : number(value);
      dd.textContent = `${formatted} ${unit}`;
    }
    dl.append(dt, dd);
    article.append(dl);
    return article;
  }));
  box.hidden = false;
}
function renderDetails(report){const dl=$('details');const rows=[
  ['人口',number(path(report,'population.total'))+' 人'],
  ['GDP',number(path(report,'economy.gdp'))+' 联邦币'],
  ['实际 GDP',number(path(report,'economy.realGdp'))+' 联邦币'],
  ['就业',number(path(report,'economy.employment'))+' 人'],
  ['失业率',unemploymentRate(report)],
  ['平均工资',number(path(report,'economy.wages'))+' 联邦币'],
  ['CPI',fixed(path(report,'economy.priceIndex'), 2)],
  ['公共债务',number(path(report,'fiscal.publicDebt'))+' 联邦币'],
  ['教育在读',number(path(report,'education.students'))+' 人'],
  ['医疗服务',number(path(report,'health.patients'))+' 人'],
  ['预期寿命',fixed(path(report,'health.lifeExpectancy'), 2)+' 年'],
  ['科技水平',fixed(path(report,'development.technologyLevel'), 3)],
  ['安全指数',fixed(path(report,'publicSafety.safetyIndex'), 3)],
  ['犯罪率',pct(path(report,'publicSafety.crimeRate'))],
  ['粮食安全',pct(path(report,'food.foodSecurity'))],
  ['食品价格指数',fixed(path(report,'food.priceIndex'), 2)],
  ['贫困率',pct(path(report,'households.povertyRate'))],
  ['收入基尼',fixed(path(report,'households.incomeGini'), 3)],
  ['碳浓度',fixed(path(report,'environment.environment.carbonPpm'), 2)+' ppm'],
  ['可再生能源占比',pct(path(report,'environment.energy.renewableShare'))],
  ['全国租金中位数',number(path(report,'housing.medianRent'))+' 联邦币'],
  ['住房短缺',number(path(report,'housing.shortage'))+' 户'],
  ['交通拥堵',fixed(path(report,'transport.congestion'), 3)],
  ['物流成本指数',fixed(path(report,'transport.logisticsCostIndex'), 2)],
  ['公共信任',fixed(path(report,'governance.publicTrust'), 3)],
  ['政策执行率',pct(path(report,'governance.policyExecutionRate'))],
  ['社会保障资金缺口',number(path(report,'socialProtection.fundingGap'))+' 联邦币'],
  ['金融压力',fixed(path(report,'credit.financialStress'), 3)],
  ['财政风险',fixed(path(report,'fiscalRisk.overallRisk'), 3)],
  ['政策支持度',pct(path(report,'publicPolicy.opinion.approval'))],
  ['系统性风险',fixed(path(report,'resilience.systemicRisk'), 3)]
];dl.replaceChildren(...rows.map(([label,value])=>{const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;div.append(dt,dd);return div;}))}

function renderChart(rows) {
  const points = rows.map(({periodKey, report}) => ({
    periodKey, value: report.economy?.realGdp ?? report.stock?.realGdp
  })).filter(({value}) => Number.isFinite(value));
  $('empty').hidden = points.length > 0;
  const max = Math.max(1, ...points.map(point => point.value));
  $('chart').replaceChildren(...points.reverse().map(({periodKey, value}) => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    const column = document.createElement('i');
    const label = document.createElement('b');
    column.style.setProperty('--h', `${Math.max(0, value / max * 100)}%`);
    column.title = `${periodKey}：${number(value)}`;
    label.textContent = periodKey;
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', column.title);
    bar.append(column, label);
    return bar;
  }));
  $('chart').scrollLeft = $('chart').scrollWidth;
}

let pending;
async function load() {
  pending?.abort();
  const request = new AbortController();
  pending = request;
  const frequency = $('frequency').value;
  $('state').textContent = '正在读取统计快照……';
  $('chart').replaceChildren();
  $('empty').hidden = true;
  $('summary').hidden = true;
  $('summary').replaceChildren();
  $('details').replaceChildren();
  try {
    const res = await fetch(`/api/world/macro?frequency=${frequency}&limit=24`,
      {cache: 'no-store', signal: request.signal});
    if (!res.ok) throw Error();
    const data = await res.json();
    if (pending !== request) return;
    if (!data.ok || !data.current?.report || !Array.isArray(data.history) ||
        !data.history.every(row => row.frequency === frequency && row.report)) throw Error();
    renderSummary(data.current.report);
    renderDetails(data.current.report);
    renderChart(data.history);
    const {report, periodKey, revision} = data.current;
    const sources = [];
    if (report.population?.baselineStatus === 'candidate') sources.push('候选人口基线');
    if (report.workforceSource === 'candidate-model') sources.push('就业估算');
    if (report.fiscal?.inputStatus === 'candidate-model') sources.push('财政估算');
    $('state').textContent = [`模拟至 ${periodKey}`, `世界时间倍率 ${data.worldRate}x`,
      `修订 ${revision}`, ...sources].join(' · ');
  } catch {
    if (pending === request) $('state').textContent = '宏观快照暂时无法读取或核验。';
  } finally {
    if (pending === request) pending = undefined;
  }
}

$('frequency').addEventListener('change', load);
load();
