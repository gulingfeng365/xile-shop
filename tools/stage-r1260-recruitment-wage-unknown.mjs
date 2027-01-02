import{createHash}from'node:crypto';
const h=s=>createHash('sha256').update(s).digest('hex');
export const r1260RecruitmentWageUnknownPlan=Object.freeze({
  "module": "/city2d-society.js",
  "edits": [
    {
      "start": 129707,
      "end": 129760,
      "old": "Number.isSafeInteger(job.pay)&&job.pay>0?job.pay:null",
      "replacement": "null /* no owner-approved current wage source is mounted */",
      "originalSHA256": "adf7f22fc787173bc3303d5bb3aaef1da4c99c2b56d303f9fa7d1f538d407917",
      "replacementSHA256": "d890e3529d08b950c2b8be3fd33c9b66220bf56199b1fe140343d72cfc114968"
    },
    {
      "start": 131444,
      "end": 131523,
      "old": " const wages=(a,b)=>a.pay===null?b.pay===null?0:1:b.pay===null?-1:b.pay-a.pay;\n",
      "replacement": "",
      "originalSHA256": "c54a61124dab21aefc067bb44e3c98bc6a49b089f4b31f4746e59f129861af65",
      "replacementSHA256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "start": 131721,
      "end": 131797,
      "old": "(sort==='pay'?wages(a,b)||conditions(a,b)||housing(a,b):\n  sort==='housing'?",
      "replacement": "(sort==='housing'?",
      "originalSHA256": "18a22307771ac3acb05c3f5d5bbb511bf03b121c7892aa079765a7c5635d1333",
      "replacementSHA256": "03672278308965c1304e6b52d950c05e70ae99db9923b07e52c0ab8e6b9aa213"
    },
    {
      "start": 132765,
      "end": 132861,
      "old": " return Number.isSafeInteger(pay)&&pay>0?pay+' 联邦币/4小时班（现役未更新旧制原值，仅过渡核对，非新报价）':'现行每4小时班旧制报价待核实';",
      "replacement": " return '当前正式雇主新工资报价待核实';",
      "originalSHA256": "1bb074d881fa336a55a1fc4a9d4dd64a5b901f999ec4e50424302afd413178c0",
      "replacementSHA256": "2a9615f8fcb137a8a11cc8d7ab1337e42bc0d6e4b207abd75b2177538dc5fcc5"
    },
    {
      "start": 139016,
      "end": 139037,
      "old": "可手动选择旧报价过渡对照，旧值不是新报价；",
      "replacement": "新版正式工资未核实，暂不提供工资高低排序；",
      "originalSHA256": "d23f962631a4f31bf698cefbf4c6575b8259e68c137805c77999dbcbc0fb1737",
      "replacementSHA256": "dbb1da69c346f72dbd24ae92afe439547d18d5ea2d7b778af764fe79ce175297"
    },
    {
      "start": 139679,
      "end": 139704,
      "old": "['pay','旧报价过渡对照（非新薪推荐）'],",
      "replacement": "",
      "originalSHA256": "52d71e47e9d1cd69039c924d3db3e2c07fadcc2053b84311afd8cd6e507b111f",
      "replacementSHA256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    {
      "start": 139774,
      "end": 139810,
      "old": "  sorting.value=jobChoiceState.sort;",
      "replacement": "  if(!['conditions','housing'].includes(jobChoiceState.sort))jobChoiceState.sort='conditions';\n  sorting.value=jobChoiceState.sort;",
      "originalSHA256": "edf3dea961d1f30e980a42e01376d418d966bffa2c679f136b1b240b94657b43",
      "replacementSHA256": "cba540d656b0c83e4a96fdedc185fac7bb642494abf262d3fd4153585bdf288a"
    },
    {
      "start": 144969,
      "end": 144992,
      "old": "可自行逐项查原公示条件、过渡旧报价及登记地址。",
      "replacement": "可自行逐项查原公示条件及登记地址；工资比较待正式报价接入。",
      "originalSHA256": "16bdfd8515eaedf25d9f346521ff9af8bf592f52fb8b345a08cf0d051eb83d73",
      "replacementSHA256": "4e06377ae7401e7e92ebbed773eebbe8063177a6badb7ab35c48aa66957b4bc8"
    }
  ],
  "originalSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
  "candidateSHA256": "3494eac482b7d97faacba465b6d77d60ad371bc65b35f61baf1e556d0c33e9a2",
  "inverseSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
  "searchBothOrdersSHA256": "5181001c77c262b2a6c3395425b626d259a25069f2f5515ceb345d1a6d5eb352",
  "variants": [
    {
      "variant": "currentIndependentV10",
      "rawSHA256": "8f7103af45492a187c12b87f631cfccf799a7139eb99984d07dba4357a08a0e3",
      "candidateSHA256": "a444ea82071e2984509f81797c993774b437e9a64ed2c90ce830c77711e4c3b2",
      "allUniqueAnchors": 8
    },
    {
      "variant": "ordinaryNativeEvidenceV10",
      "rawSHA256": "8f7103af45492a187c12b87f631cfccf799a7139eb99984d07dba4357a08a0e3",
      "candidateSHA256": "a444ea82071e2984509f81797c993774b437e9a64ed2c90ce830c77711e4c3b2",
      "allUniqueAnchors": 8
    }
  ]
});
export function stageR1260RecruitmentWageUnknown(raw){const p=r1260RecruitmentWageUnknownPlan;if(typeof raw!=='string'||h(raw)!==p.originalSHA256)throw Error('exact historical source required');let c=raw;for(const e of [...p.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||h(e.old)!==e.originalSHA256||h(e.replacement)!==e.replacementSHA256)throw Error('invalid original span');c=c.slice(0,e.start)+e.replacement+c.slice(e.end)}let inv=c;for(const e of p.edits){if(inv.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('invalid inverse');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}if(inv!==raw||h(c)!==p.candidateSHA256)throw Error('candidate/inverse mismatch');return c}
