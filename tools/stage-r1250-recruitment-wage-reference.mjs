// R1250 public recruitment wage distinction V2; old rate never a default recommendation.
import {createHash} from 'node:crypto';
const edits=[
  {
    "before": "export function renderRecruitmentChoiceRows(host,rows,{el,button,openChoice,appendRoute}){",
    "after": "// Public P0-PLN taskbook (6ba9808638980c0008b0d4795fc233674342131d,\n// #1410) national tax-before reference. Integer cents, not current money,\n// not an employer wage quote or a grant. No role/district rate is inferred.\nconst recruitmentNationalWageReference=Object.freeze({monthMinimumCents:480600,monthMedianCents:757476,shifts:44,hours:4});\nfunction recruitmentReferenceText(){\n const q=recruitmentNationalWageReference,amount=cents=>(cents/100).toFixed(2);\n const perShift=cents=>Math.floor((cents+q.shifts/2)/q.shifts);\n return 'P0-PLN 新制全国购买力参考（税前、非现行工资）：月最低目标 '+amount(q.monthMinimumCents)+'、月中位目标 '+amount(q.monthMedianCents)+\n  ' 联邦币；按模型全职44个4小时班，约 '+amount(perShift(q.monthMinimumCents))+' / '+amount(perShift(q.monthMedianCents))+\n  ' 联邦币/4小时班。以1联邦币约1兹罗提的消费篮子购买力为目标，非货币兑换。当前各地区、行业和岗位的新薪档未由正式雇主报价接入；不是合同、实际到账或保证。';\n}\nfunction currentRecruitmentRateText(pay){\n return Number.isSafeInteger(pay)&&pay>0?pay+' 联邦币/4小时班（现役未更新旧制原值，仅过渡核对，非新报价）':'现行每4小时班旧制报价待核实';\n}\nexport function renderRecruitmentChoiceRows(host,rows,{el,button,openChoice,appendRoute}){"
  },
  {
    "before": "  const pay=q.pay===null?'每班报价待核实':q.pay+' 联邦币/班（公示报价）';",
    "after": "  const pay=currentRecruitmentRateText(q.pay)+'；该地区及岗位的新薪档待核价';"
  },
  {
    "before": "el(group,'p','只比较已同步的实际单位原岗位入口。每班公示报价不等于承诺发薪；招聘标志不等于全国正式空缺数。住房同城不代表实测通勤，实际路程与耗时未核实。可筛选行业及原公示条件，不减少默认全量记录。点击查看原岗位或由正式地图规划原登记单位地址；不自动应聘、到岗或发薪。');",
    "after": "el(group,'p','默认仅按已同步原岗位公示条件与登记住房范围查看，不使用废止的固定旧薪作为推荐依据。可手动选择旧报价过渡对照，旧值不是新报价；实际到账须由真实工时、原雇主托管和本人银行回执证明。招聘标志不等于全国正式空缺数；实际通勤未核实。缺少已批准新薪档，不推荐最优岗位，不自动应聘、到岗或发薪。');"
  },
  {
    "before": "['pay','每班报价从高到低']",
    "after": "['pay','旧报价过渡对照（非新薪推荐）']"
  },
  {
    "before": "  if(tab===1&&towns.length>3)appendCurrentJobChoices(body);",
    "after": "  if(tab===1&&towns.length>3){el(body,'p',recruitmentReferenceText());appendCurrentJobChoices(body)}"
  },
  {
    "before": "const row=card(j.title+'　'+j.pay+' / 班',j.duty+' · '+(j.requires?",
    "after": "const row=card(j.title+'　'+currentRecruitmentRateText(j.pay),j.duty+' · 新薪档待核价 · '+(j.requires?"
  },
  {
    "before": " sort==='housing'?housing(a,b)||conditions(a,b)||wages(a,b):conditions(a,b)||wages(a,b)||housing(a,b))||",
    "after": " sort==='housing'?housing(a,b)||conditions(a,b):conditions(a,b)||housing(a,b))||"
  },
  {
    "before": "['conditions','公示条件优先，再按工资']",
    "after": "['conditions','仅按原公示条件优先']"
  },
  {
    "before": "   // A salary-first or housing-first sort may start with a blocked role.\n   // Recommend only a currently understood direct/appointment/exam path;\n   // retain every original row for manual comparison and never apply.\n   const best=rows.find(q=>['direct','appointment','exam'].includes(q.status)&&\n    Number.isSafeInteger(q.pay)&&q.pay>0);\n   if(best){\n    el(suggested,'strong','按当前排序优先查看：'+towns[best.city]+' · '+best.name+' · '+best.title);\n    el(suggested,'p',best.pay+' 联邦币/班（公示报价） · '+best.condition+'。实际录用未确认。');\n    button(suggested,'查看此原岗位',()=>openChoice(best));\n    appendRoute(suggested,best);\n   }else el(suggested,'p','当前范围暂无已核实可优先推荐的原岗位；仍可自行逐项查看。');",
    "after": "   // No approved new wage source is mounted. All original role entries\n   // remain inspectable, but do not rank a best job from deprecated pay.\n   el(suggested,'p','新版岗位薪档尚未由正式雇主批准接入，暂不推荐最优岗位。可自行逐项查原公示条件、过渡旧报价及登记地址。');"
  }
];
export const r1250WageReferenceProof=Object.freeze({
  "before": "6386b0c88541bb16df669260334671a41c09e1ec02d36f7ff4bfcf8784ff0475",
  "after": "cd018590464e18c4083ff7cc06104d7d39af9b6f5678f5b6e2669003afa976fe",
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
      282972,
      283031
    ],
    [
      288618,
      288683
    ],
    [
      131779,
      131883
    ],
    [
      137921,
      137949
    ],
    [
      141573,
      142240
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
