// Human-scale companion to the exact-cent tables. No substitute for them.
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {check,sum} from './calibration.mjs';

const names={agriculture:'农业',manufacturing:'制造业',services:'服务业',construction:'建筑业'};
const sectors=Object.keys(names);
const num=(n,digits=2)=>n.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const yi=n=>num(n/1e10);
const row=q=>'|'+q.join('|')+'|';
const years=Array.from({length:10},(_,i)=>String(2026+i));
const lines=bytes=>{
  const [head,...data]=gunzipSync(bytes).toString().trimEnd().split('\n');
  const fields=head.split(',');
  return data.map(line=>{
    const values=line.split(',');
    check(values.length===fields.length,'malformed rows');
    return Object.fromEntries(fields.map((f,i)=>[f,values[i]]));
  });
};
export function cityReport(bytes,operating=false){
  const data=lines(bytes);
  check(data.length===3720,'decade coverage');
  const result=['# 63 市生产地核算','',
    '以下是隔离情景。现价和不变价 GDP 以亿联邦币表示，人均为联邦币/人。基期为 2026 年 1 月。公司所得税单列，产品税减产品补贴按零计。各行业贡献是当期现价增加值。负贡献不归零。','',
    '原表的 296 区逐级汇总为 63 市、12 州和全国。人口为期初与期末的均值按月天数加权。工资份额按实发税前工资除以增加值。各列独立四舍五入，精确对账使用[年度分币表](decade-years.csv.gz)和[月度分币表](decade-months.csv.gz)。','',
    '## 全国逐年','',
    '|年份|现价|不变价|实际增速|人均现价|税前工资|工资份额|企业税后利润|期末在职|退出|',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|'];
  let prior;
  for(const y of years){
    const group=data.filter(q=>q.period===y);
    const country=group.find(q=>q.layer==='federal'),cities=group.filter(q=>q.layer==='city');
    check(cities.length===63&&new Set(cities.map(c=>c.id)).size===63,'city coverage');
    for(const k of [...sectors,'nominal','real','personDays2','exits','payroll','employed','profit'])
      check(sum(cities,q=>Number(q[k]))===Number(country[k]),'city aggregation '+k);
    result.push(row([y,yi(country.nominal),yi(country.real),prior?num(100*(country.real/prior.real-1))+'%':'—',
      num(country.nominalPerPerson/100),yi(country.payroll),num(100*country.wageShare)+'%',yi(country.profit),
      num(Number(country.employed),0),country.exits]));
    prior=country;
  }
  result.push('','## 首年及第十年','',
    '中间年份及企业退出家数按同一城市代码查询原表。下表前八列金额为 2026 年值，最后一列为 2035 年不变价 GDP。','',
    '|城市|现价|不变价|人均现价|人均不变价|农业|制造业|服务业|建筑业|2035 不变价|',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  const last=new Map(data.filter(q=>q.period==='2035'&&q.layer==='city').map(q=>[q.id,q]));
  for(const q of data.filter(q=>q.period==='2026'&&q.layer==='city')){
    result.push(row([q.name,yi(q.nominal),yi(q.real),num(q.nominalPerPerson/100),num(q.realPerPerson/100),
      ...sectors.map(k=>yi(q[k])),yi(last.get(q.id).real)]));
  }
  if(operating){
    result.splice(1,0,'','此表采用波兰行业工时、分行业中间投入和延续项目的税后开局预算。保留原 1,184 家代表企业与月度调度。每份代表岗位按标准 44 班估算。实际考勤和银行核对仅覆盖另表所列期间。行业字段 manufacturing 对应工业 B 至 E，包含能源等行业。产品税补未接入，与波兰比较采用基本价格增加值。');
    result[0]='# 接续经营情景的 63 市生产地核算';
    const k=result.findIndex(s=>s.startsWith('|城市|'));
    result[k]=result[k].replace('制造业','工业');
  }
  return result.join('\n');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(cityReport(readFileSync(new URL('../evidence/decade-years.csv.gz',import.meta.url))));
