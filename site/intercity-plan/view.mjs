import {createIntercityPlanner, planningTime} from './planner.mjs';
import {createPlanningStations} from './planning-stations.mjs';

const at = id => document.getElementById(id);
const text = (t, name = 'p') => {const e = document.createElement(name);e.textContent = t;return e;};
function replace(select, rows, selected) {
  const safe = rows.map(r => {const o = text(r.name, 'option');o.value = r.id;return o;});
  select.replaceChildren(...safe);
  if (safe.some(o => o.value === selected)) select.value = selected;
}
function populate(planner, side, defaultCity) {
  const state = at(side+'-state'), city = at(side+'-city'), district = at(side+'-district');
  const districtChange = () => replace(district, [{id:'',name:'只选所属城市'},...planner.districts.filter(d=>d.parentId===city.value)], '');
  const cityChange = selected => {
    replace(city,planner.cities.filter(c=>c.parentId===state.value),selected);
    districtChange();
  };
  replace(state,planner.states,planner.resolve(defaultCity).state.id);
  cityChange(defaultCity);
  state.addEventListener('change',()=>cityChange(''));
  city.addEventListener('change',districtChange);
  return () => district.value || city.value;
}
async function setup() {
  const response = await fetch('./catalog-v0.2.json',{credentials:'omit',cache:'no-cache'});
  if (!response.ok) throw new Error('CATALOG_HTTP');
  const planner = await createIntercityPlanner(await response.json());
  const readFrom = populate(planner,'from','YD-XL-XLC'), readTo = populate(planner,'to','YD-HT-01');
  let stationDirectory=null;
  function showStations() {
    if (!stationDirectory) return;
    for (const [side,read] of [['from',readFrom],['to',readTo]]) {
      const item=stationDirectory.lookup(read());
      const box=at(side+'-planning-stations');
      box.replaceChildren(text((side==='from'?'出发地：':'目的地：')+item.territory.name+' · '+item.count+' 个筹设投票站'));
      if (item.stations) {
        const list=text('','ul');
        for (const s of item.stations) list.append(text(s.name+'（'+s.id+'）','li'));
        box.append(list);
      }
    }
  }
  for (const side of ['from','to']) for (const tier of ['state','city','district']) at(side+'-'+tier).addEventListener('change',showStations);
  void fetch('/api/world/territory-plan',{credentials:'omit',cache:'no-cache'})
    .then(r=>{if(!r.ok)throw Error('STATION_HTTP');return r.json();})
    .then(createPlanningStations).then(value=>{
      stationDirectory=value;
      at('station-status').textContent='各地数量来自全国政区筹设名册，与城际试算使用同一州、市、区。';
      showStations();
    }).catch(()=>{at('station-status').textContent='暂时无法核对筹设投票站目录；仍可试算城际行程。';});
  let active;
  const show = async () => {
    active?.abort();
    const thisQuery = active = new AbortController();
    const input = at('depart').value;
    at('legs').replaceChildren();
    at('access').textContent = '';
    if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(input)) {
      at('summary').textContent='请选择有效的模拟出发时间。';
      return;
    }
    const [h,m] = input.split(':').map(Number);
    const query = new URLSearchParams({from:readFrom(), to:readTo(), depart:h*60+m});
    at('summary').textContent='正在查询行程…';
    let j;
    try {
      const response = await fetch('/api/world/intercity-plan?'+query, {
        signal:thisQuery.signal, credentials:'omit'
      });
      if (!response.ok) throw new Error('PLAN_HTTP');
      j = await response.json();
      if (j.schema !== 'xile-intercity-api/1' || j.mode !== 'planning-only' ||
          j.bookable !== false || j.territoryVersion !== '0.2') throw new Error('PLAN_CONTRACT');
    } catch {
      if (!thisQuery.signal.aborted) at('summary').textContent='暂时无法查询城际行程，请稍后重试。';
      return;
    }
    if (thisQuery.signal.aborted) return;
    if (j.from.access==='district-connection-unplanned'||j.to.access==='district-connection-unplanned')
      at('access').textContent='按所属城市规划城际段。所选区到城际规划节点之间的交通不计入试算。';
    if (j.status==='same-city') {
      at('summary').textContent='起讫地同属'+j.from.city.name+'，没有城际段。';return;
    }
    if (j.status!=='planned') {
      at('summary').textContent='在试算范围内没有合适的班次组合。';return;
    }
    at('summary').textContent=j.from.city.name+' → '+j.to.city.name+'；'+planningTime(j.arrivalMinute)+' 到达，约 '+j.durationMinutes+' 分钟（含等车），换乘 '+j.transfers+' 次。';
    for (const leg of j.legs) {
      const li = text('','li');
      li.append(text(leg.lineName,'strong'),text(leg.fromCityName+' '+planningTime(leg.departureMinute)+' → '+leg.toCityName+' '+planningTime(leg.arrivalMinute)));
      if (leg.waitMinutes) li.append(text('等车 '+leg.waitMinutes+' 分钟。'));
      if (leg.throughCityIds.length) li.append(text('途经 '+leg.throughCityIds.map(id=>planner.resolve(id).city.name).join('、')+'，无需换车。'));
      at('legs').append(li);
    }
  };
  at('trip').addEventListener('submit',e=>{e.preventDefault();void show();});
  at('planner').hidden=false;
  at('loading').textContent='';
  void show();
}
void setup().catch(()=>{at('loading').textContent='暂时无法核实 v0.2 全国政区和线路试算表，未生成行程。';});
