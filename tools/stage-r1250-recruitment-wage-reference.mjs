// R1250 source-only public recruitment wage distinction. No game runtime.
import {createHash} from 'node:crypto';
const edits=[
  {
    "before": "export function renderRecruitmentChoiceRows(host,rows,{el,button,openChoice,appendRoute}){",
    "after": "// Public P0-PLN taskbook (6ba9808638980c0008b0d4795fc233674342131d,\n// #1410) national tax-before reference. Integer cents, not current money,\n// not an employer wage quote or a grant. No role/district rate is inferred.\nconst recruitmentNationalWageReference=Object.freeze({monthMinimumCents:480600,monthMedianCents:757476,shifts:44,hours:4});\nfunction recruitmentReferenceText(){\n const q=recruitmentNationalWageReference,amount=cents=>(cents/100).toFixed(2);\n const perShift=cents=>Math.floor((cents+q.shifts/2)/q.shifts);\n return 'P0-PLN 新制全国购买力参考（税前、非现行工资）：月最低目标 '+amount(q.monthMinimumCents)+'、月中位目标 '+amount(q.monthMedianCents)+\n  ' 联邦币；按模型全职44个4小时班，约 '+amount(perShift(q.monthMinimumCents))+' / '+amount(perShift(q.monthMedianCents))+\n  ' 联邦币/4小时班。以1联邦币约1兹罗提的消费篮子购买力为目标，非货币兑换。当前各地区、行业和岗位的新薪档未由正式雇主报价接入；不是合同、实际到账或保证。';\n}\nfunction currentRecruitmentRateText(pay){\n return Number.isSafeInteger(pay)&&pay>0?pay+' 联邦币/4小时班（现行旧制原值，未按新购买力校准）':'现行每4小时班旧制报价待核实';\n}\nexport function renderRecruitmentChoiceRows(host,rows,{el,button,openChoice,appendRoute}){"
  },
  {
    "before": "  const pay=q.pay===null?'每班报价待核实':q.pay+' 联邦币/班（公示报价）';",
    "after": "  const pay=currentRecruitmentRateText(q.pay)+'；该地区及岗位的新薪档待核价';"
  },
  {
    "before": "el(group,'p','只比较已同步的实际单位原岗位入口。每班公示报价不等于承诺发薪；招聘标志不等于全国正式空缺数。住房同城不代表实测通勤，实际路程与耗时未核实。可筛选行业及原公示条件，不减少默认全量记录。点击查看原岗位或由正式地图规划原登记单位地址；不自动应聘、到岗或发薪。');",
    "after": "el(group,'p','只比较已同步的实际单位原岗位入口。排序使用现行旧制原班薪，不是新购买力参考。每4小时班原报价不等于承诺发薪；完成工时、原雇主托管和本人银行回执才证明实际到账。招聘标志不等于全国正式空缺数。住房同城不代表实测通勤，实际路程与耗时未核实。可筛选行业及原公示条件，不减少默认全量记录。点击查看原岗位或由正式地图规划原登记单位地址；不自动应聘、到岗或发薪。');"
  },
  {
    "before": "['pay','每班报价从高到低']",
    "after": "['pay','现行旧制4小时班报价从高到低']"
  },
  {
    "before": "el(suggested,'p',best.pay+' 联邦币/班（公示报价） · '+best.condition+'。实际录用未确认。');",
    "after": "el(suggested,'p',currentRecruitmentRateText(best.pay)+'；该地区及岗位的新薪档待核价 · '+best.condition+'。实际录用未确认。');"
  },
  {
    "before": "  if(tab===1&&towns.length>3)appendCurrentJobChoices(body);",
    "after": "  if(tab===1&&towns.length>3){el(body,'p',recruitmentReferenceText());appendCurrentJobChoices(body)}"
  },
  {
    "before": "const row=card(j.title+'　'+j.pay+' / 班',j.duty+' · '+(j.requires?",
    "after": "const row=card(j.title+'　'+currentRecruitmentRateText(j.pay),j.duty+' · 新薪档待核价 · '+(j.requires?"
  }
];
export const r1250WageReferenceProof=Object.freeze({
  "before": "6386b0c88541bb16df669260334671a41c09e1ec02d36f7ff4bfcf8784ff0475",
  "after": "bd09b067e99c17d6861381fcc7b327c05449e592cb47ef43d4ce5c569610dddc",
  "inverse": true,
  "spans": [
    [
      131919,
      132009
    ],
    [
      132126,
      132182
    ],
    [
      137244,
      137387
    ],
    [
      137950,
      137968
    ],
    [
      142023,
      142095
    ],
    [
      282972,
      283031
    ],
    [
      288618,
      288683
    ]
  ]
});
const sha=s=>createHash('sha256').update(s).digest('hex');
export function applyR1250RecruitmentWageReference(source){
 const proof=r1250WageReferenceProof;
 if(typeof source!=='string'||sha(source)!==proof.before)throw Error('R1250 society source changed');
 let result=source;
 for(const [i,e] of edits.entries()){
  if(source.split(e.before).length!==2||result.split(e.before).length!==2||
     source.indexOf(e.before)!==proof.spans[i][0]||source.indexOf(e.before)+e.before.length!==proof.spans[i][1])throw Error('wage reference anchor changed');
  result=result.replace(e.before,e.after)
 }
 let inverse=result;
 for(const e of [...edits].reverse()){
  if(inverse.split(e.after).length!==2)throw Error('wage reference inverse ambiguous');
  inverse=inverse.replace(e.after,e.before)
 }
 if(inverse!==source||sha(result)!==proof.after)throw Error('wage reference proof mismatch');
 return result;
}
