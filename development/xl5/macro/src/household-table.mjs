import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import impact from '../evidence/impact.json' with {type:'json'};
import {referenceTable,householdCases} from './pl-household.mjs';
import {formatCents as money} from './money.mjs';

export function monthlySensitivity(data){
  const [header,...rows]=gunzipSync(data).toString().trimEnd().split('\n');
  const fields=header.split(','),seen=new Set(),results={};
  for(const line of rows){
    const values=line.split(','),q=Object.fromEntries(fields.map((k,i)=>[k,values[i]]));
    const key=[q.period,q.city,q.profile].join('/');
    if(seen.has(key)||q.reason||!q.profile)throw Error('monthly sensitivity coverage');
    seen.add(key);
    const raw=Object.fromEntries(['workers','gross','children','essentials','rent','food'].map(k=>[k,Number(q[k])]));
    const {variants}=householdCases(raw,Number(q.basket));
    const current=results[q.profile]??={tested:0,short:0,shortEvenWithBenefit:0,worstCents:0};
    current.tested++;
    current.short+=Number(variants[0].remaining<0);
    current.shortEvenWithBenefit+=Number(variants.at(-1).remaining<0);
    current.worstCents=Math.min(current.worstCents,variants[0].remaining);
  }
  return results;
}
const pct=ratio=>(100*ratio).toFixed(1)+'%';
export function table(report,byMonth){
  const labels={low:'最低薪单亲租户',single:'单身租户',parents:'双职工带孩',rural:'乡村家庭',upper:'较高收入单身'};
  const out=['# 波兰家庭到手工资与生活负担参照','',
    '同一套基期消费量、同一套 63 城报价，改用波兰工资扣缴例子比较。这里的 1 兹罗提与 1 联邦币只用于比较购买力。表中单位为元。城市、就业和住房都是游戏情景。','',
    '## 个人工资','',
    '|档位|税前|养老|失能保险|疾病保险|医保|个税预扣|到手|',
    '|---|---:|---:|---:|---:|---:|---:|---:|'];
  for(const [name,r] of [['最低',report.minimum],['中位',report.median]])
    out.push('|'+[name,...['gross','pension','disability','sickness','health','tax','net'].map(k=>money(r[k]))].join('|')+'|');
  out.push('','假设单一工作地、26 岁以上、标准劳动合同、无 PPK 和特殊减免，年收入在第一税档。雇员侧三项费率 9.76%、1.5%、2.45%，医保按扣除三项后的余额收 9%。每月费用扣除 250，税基按整数计，预扣率 12%，全年 3,600 抵减按月分摊。工资按分核对，预扣按元。双职家庭逐人计算后相加，年终汇算、额外抵免和资格差异可能改变结果。','',
    '家庭部 Rodzina 800 plus 参照为每名获批未满 18 岁的孩子每月 800。无获批待遇与全部符合两种结果分开。家庭资格及资金来源未与正式服务对接。本表仅比较负担，不向任何人推定资格或发款。每月采用同一基期法规衡量价格变化，不预测波兰未来十年税法。','',
    '[原始费率与政府链接](../fixtures/pl-household.json) · [商品、住房及 GUS 调查](../fixtures/poland.json) · [联合模型原有 20% 扣除假设](burden.md)','',
    '## 不同家庭','',
    '后两列中的样本数按月和城市计。同一城市各月会重复出现，不能相加当作家庭人数。住房支出超过净工资 40% 作为本表诊断标记，未计入额外福利。','',
    '|样本|基期结余为负的城市|基期租金超过净工资 40% 的城市|十年负结余样本 / 7,560|全部符合儿童待遇时 / 7,560|',
    '|---|---:|---:|---:|---:|');
  for(const [k,label] of Object.entries(labels)){
    const b=byMonth[k],c=report.counts[k];
    if(b.tested!==7560)throw Error('missing monthly samples');
    out.push('|'+[label,c.shortWithout,c.above40PercentRent,b.short,b.shortEvenWithBenefit].join('|')+'|');
  }
  out.push('','## 一名最低薪家长带一个孩子','',
    '租用城外一居室。必要支出含租金、食品、通勤、水电暖、生活纸品和宽带。可负担月租按到手与假定获批的 800 减去其余必要支出，未留应急与医疗等预算。结余为负不能直接当作缺餐记录。','',
    '|城市|食品|月租|房租占到手|必要支出|无儿童待遇结余|获批后结余|获批后可负担月租上限|',
    '|---|---:|---:|---:|---:|---:|---:|---:|');
  for(const c of report.cities){
    const q=c.households.low,[a,b]=q.variants;
    out.push('|'+[c.name,money(q.food),money(q.rent),pct(a.rentShare),money(q.essentials),
      money(a.remaining),money(b.remaining),money(b.affordableRent)].join('|')+'|');
  }
  return out.join('\n');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const byMonth=monthlySensitivity(readFileSync(new URL('../evidence/households.csv.gz',import.meta.url)));
  console.log(table(referenceTable(impact),byMonth));
}
