import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {evaluate} from './arithmetic.mjs';
const source=new URL('civ38-input.json',import.meta.url);
const bytes=readFileSync(source);
const result=evaluate(JSON.parse(bytes));
result.inputSHA256=createHash('sha256').update(bytes).digest('hex');
const write=(path,text)=>{
  const url=new URL(path,import.meta.url);
  if(process.argv.includes('--check')) assert.equal(createHash('sha256').update(readFileSync(url)).digest('hex'),
    createHash('sha256').update(text).digest('hex'),path+' differs');
  else writeFileSync(url,text);
};
const nums=x=>x.toLocaleString('en-US');
const pct=x=>(100*x).toFixed(4)+'%';
const report=[
 '# 喜乐.shop｜玩家与 NPC 投票的两种计法',
 '',
 '**离线对照，未选定正式制度。** 四档 NPC 选票均从 CIV38 原种子重放，逐档核对名册、投票与结果摘要。玩家列使用给定的虚构有效票总数，没有真人资料、没有代投，也没有为正式世界选定权重或院制。',
 '',
 '## 同样 100 张玩家有效票会怎样？',
 '',
 '按'+result.choices.join('、')+'的顺序，固定玩家票为 40、30、20、10，分散到 8 个区。每区 5 席。票数相加后仍逐区分席，不能把全国得票率直接乘以 40。',
 '',
 '|NPC 总人口|NPC 有效票|玩家票占合并有效票|NPC 原席次|合并后席次|各区合计易手|',
 '|---:|---:|---:|:---|:---|---:|'
];
for(const d of result.sources){
  const x=result.cases.find(c=>c.size===d.size && c.playerValid===100 && c.where==='spread' && c.control[0]===40);
  report.push('|'+[nums(x.size),nums(d.valid),pct(x.pooled.playerShare),d.seats.join('/'),x.pooled.seats.join('/'),x.pooled.seatsMoved].join('|')+'|');
}
report.push('',
 '玩家票所占比重不等于改变议席的概率。200 万人口时，上述 100 票分散投下没有让议席易手；同样是 100 票，若全部投给丰桥党，分散时仍无变化，全部落在编号 3 区则丰桥党多得 1 席、新岸党少 1 席。这个反例来自特定合成档案，不能外推为所有选举的门槛。',
 '',
 '**分开报告**时，NPC 原席次不改，玩家的四党支持率为 40% / 30% / 20% / 10%。另按相同的 8 区各 5 席作独立玩家院席次参照，得到 18 / 14 / 7 / 1。两组席次不相加，未设两院效力、议案门槛、否决权或保留席权重。只有 1 张玩家票时，这套机械分席会让该票所属党取得本区全部 5 席，其余 35 席空缺。这是稀疏参与风险，不是建议。',
 '',
 '## 变换票数、构成与地理分布',
 '',
 '表中每格为测试网格中的最少至最多易手席数（合并制相对 NPC 原席次）。不是理论界限或胜率。不同地区方向相反的变化不会相互抵消。',
 '',
 '|NPC 总人口|0 票|1 票|10 票|100 票|1,000 票|10,000 票|',
 '|---:|---:|---:|---:|---:|---:|---:|');
for (const {size} of result.sources){
 const ranges=[0,1,10,100,1000,10000].map(n=>{
   const ns=result.cases.filter(c=>c.size===size && c.playerValid===n).map(c=>c.pooled.seatsMoved);
   return Math.min(...ns)+'–'+Math.max(...ns);
 });
 report.push('|'+[nums(size),...ranges].join('|')+'|');
}
report.push('',
 '- 4 档 × 每档 325 个网格点（含零票对照）＝ '+nums(result.cases.length)+' 次比较。非零时轮换四党的一致投票；10 票起再加入 4∶3∶2∶1 比例的四个循环排列。每个构成均测试分散和集中在 0 至 7 区。1 票分散到首区与集中到首区等价，所以网格点不代表独立样本。',
 '- 分散规则：每党票数除以 8，整份均分，余票从上党结束处逐区轮发。全区总数、各党在各区的票数差均不超过 1。仅测试有效票组成，不虚构玩家登记率、投票率或无效票率。',
 '- 先冻结 4 档完整 NPC 档案，再将同一组玩家条件应用到全部档案。不根据玩家票补造 NPC。单院玩家票占比 = 玩家有效票 ÷（NPC 有效票 + 玩家有效票）；合并前后每区各党席差绝对值之和除以 2 后跨区相加，即易手席数。全国政党净移席另存为 netPartyMoves。',
 '- 参照沿用 CIV38 分区 D’Hondt 商数法与原封存的同商顺序。没有有效票的玩家区全部留空；没有玩家票时玩家支持率为 null。未把玩家人数等同于其席位，也未从 NPC 经济或人口属性推断真人选择。',
 '',
 '## 复核',
 '',
 '在本目录使用 Node 24：运行 node compare.mjs --check 检查交付结果，node --test test.mjs 由另一套逐席算法重算全部网格。node compare.mjs 可再生成报告和 cases.json。civ38-input.json 含四档完整的分区、分站汇总及来源摘要，不含逐人资料。需要从人口种子开始时，运行 node recover.mjs /path/to/civ38 --check；或在默认相邻目录结构下直接运行 node recover.mjs --check。原始配套目录须含 pop、vote 和 vote/evidence/scale.json。所有重放使用内存数据库。',
 '',
 '输入 SHA-256：'+result.inputSHA256,
 '');
write('cases.json',JSON.stringify(result)+'\n');
write('REPORT.md',report.join('\n'));
console.log('Checked CIV38 reports:',result.sources.length,'controlled cases:',result.cases.length,'adopted rule:',result.selectedRule);
