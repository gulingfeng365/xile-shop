import {pathToFileURL} from 'node:url';
import {withEngine} from './engine.mjs';
import {calibration} from './calibration.mjs';
import {impactReport} from './burden.mjs';
import {formatCents} from './money.mjs';

export const buildImpact=()=>withEngine(async({source})=>impactReport(await calibration(source)));
export function table(report){
  const lines=['# 波兰基准下的 63 市家庭试算','',
    '单位为联邦币。租金为城外一居室月度情景，住房估价另用城外每平方米参考价与 45 平方米假设。偏差列按固定篮子分项相对波兰代表品超过 25% 标记。家庭列为必要支出后可用余额，负数保留。','',
    '|城市|全职税前中位|样本价格比|一居租金|房价/年薪|年租金/房价|单身|双职带孩|乡村|低收入带孩|较高收入|偏差原因|',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|'];
  const reasons={federal:'首都挂牌梯度',regional:'州府挂牌梯度',local:'一般市规模折价假设'};
  for(const c of report.cities){
    const left=['single','parents','rural','low','upper'].map(k=>formatCents(c.burden[k].remaining));
    const why=c.deviating.length?'租金 '+((c.deviating[0].ratio-1)*100).toFixed(1)+'% · '+reasons[c.tier]:'—';
    lines.push('|'+[c.name,formatCents(c.medianPay),c.ratio.toFixed(4),formatCents(c.quotes.rent),
      c.homePriceToGrossYears.toFixed(2),(c.grossRentYield*100).toFixed(2)+'%',...left,why].join('|')+'|');
  }
  return lines.join('\n');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const report=await buildImpact();
  console.log(process.argv[2]==='table'?table(report):JSON.stringify(report,null,2));
}
