import{createHash}from'node:crypto';const h=s=>createHash('sha256').update(s).digest('hex');
export const r1260RecruitmentModelReferencePlan=Object.freeze({
  "module": "/city2d-society.js",
  "edits": [
    {
      "start": 131252,
      "end": 131304,
      "old": "name:firm.name,title:job.title,pay,status,condition,",
      "replacement": "name:firm.name,title:job.title,pay,status,condition,modelReference:formalRecruitmentModelReference(firm,role),",
      "originalSHA256": "a6e2ecea57e81448d357a0d0208bafca63c62c2bed0cba54e18cfb1b3b0b2dde",
      "replacementSHA256": "d0ee29346b67abce23d6a4596493ba4ef50377ec9d766ff04320b908479284a2"
    },
    {
      "start": 131895,
      "end": 131963,
      "old": "// Public P0-PLN taskbook (6ba9808638980c0008b0d4795fc233674342131d,",
      "replacement": "// Exact #562 base catalogue title and duty + #1410 original roster grouping.\n// No specialized/extended-role inference, no private regional amounts, no actual wage/appointment authority.\nconst originalP0BaseRoles=[[[\"里长\",\"走访商户\"],[\"办事员\",\"受理登记\"],[\"科长\",\"审核材料\"],[\"局长\",\"签发许可\"],[\"市长\",\"核定预算\"]],[[\"警员\",\"接听报案\"],[\"巡逻员\",\"街区巡逻\"],[\"调查员\",\"核实线索\"],[\"分队长\",\"安排勤务\"],[\"警察局长\",\"复核出勤\"]],[[\"律师\",\"提供辩护\"],[\"检察官\",\"审阅案卷\"],[\"法官\",\"主持听证\"],[\"监察员\",\"复核程序\"],[\"书记员\",\"登记证言\"]],[[\"银行柜员\",\"办理开户\"],[\"信贷员\",\"审查贷款\"],[\"会计师\",\"核对凭证\"],[\"保险员\",\"评估风险\"],[\"行长\",\"审批额度\"]],[[\"医生\",\"门诊体检\"],[\"护士\",\"记录体征\"],[\"药师\",\"核对处方\"],[\"急救员\",\"转运病人\"],[\"院长\",\"审核病历\"]],[[\"教师\",\"讲授基础课\"],[\"大学教授\",\"指导实习\"],[\"研究员\",\"整理实验数据\"],[\"教务员\",\"登记成绩\"],[\"校长\",\"签发证书\"]],[[\"店员\",\"烘烤面包\"],[\"收银员\",\"核对货款\"],[\"采购员\",\"验收面粉\"],[\"店长\",\"安排上架\"],[\"企业经理\",\"核算销量\"]],[[\"操作工\",\"启动磨机\"],[\"工程师\",\"校准转速\"],[\"质检员\",\"抽检面粉\"],[\"维修员\",\"保养设备\"],[\"厂长\",\"安排生产\"]],[[\"公交司机\",\"接送工人\"],[\"货车司机\",\"运输麦粮\"],[\"快递员\",\"送交运单\"],[\"调度员\",\"调配车辆\"],[\"仓管员\",\"清点入库\"]],[[\"建筑工\",\"铺设地砖\"],[\"设计师\",\"绘制平面图\"],[\"测绘员\",\"测定边界\"],[\"房产经纪\",\"签订租约\"],[\"项目经理\",\"验收工程\"]],[[\"农户\",\"收割小麦\"],[\"渔民\",\"清理灌渠\"],[\"牧场工\",\"堆制肥料\"],[\"林业员\",\"维护防护林\"],[\"农场主\",\"核算收成\"]],[[\"记者\",\"采访居民\"],[\"编辑\",\"校对稿件\"],[\"摄影师\",\"拍摄街景\"],[\"导游\",\"收集游客反馈\"],[\"酒店经理\",\"汇总客流\"]]].map(row=>Object.freeze(row.map(role=>Object.freeze(role))));\nObject.freeze(originalP0BaseRoles);\nconst originalP0MacroIndustry=Object.freeze([\"services\",\"services\",\"services\",\"services\",\"services\",\"services\",\"services\",\"manufacturing\",\"services\",\"construction\",\"agriculture\",\"services\"]);\nconst p0IndustryLabels=Object.freeze({services:'服务业',manufacturing:'制造业',construction:'建筑业',agriculture:'农业'});\nexport function formalRecruitmentModelReference(firm,role){\n if(!firm||!Number.isSafeInteger(firm.sector)||!Number.isSafeInteger(role)||firm.sector<0||firm.sector>=12||role<0||role>=5||!(firm.form===undefined||firm.form===null||firm.form===''))return null;\n const expected=originalP0BaseRoles[firm.sector]?.[role],job=jobAt(firm,role);\n if(!expected||!job||job.title!==expected[0]||job.duty!==expected[1])return null;\n const macroIndustry=originalP0MacroIndustry[firm.sector];\n if(!Object.hasOwn(p0IndustryLabels,macroIndustry))return null;\n return Object.freeze({kind:'P0-PLN-model-catalogue-mapping',formal:false,baseRoleKey:'base:'+role,macroIndustry,modelGradeOrdinal:role,actualSeniority:null,currentApprovedQuote:null,regionalModelGrossMonthlyCents:null});\n}\nfunction recruitmentModelReferenceText(reference){\n return reference?.kind==='P0-PLN-model-catalogue-mapping'&&reference.formal===false&&Object.hasOwn(p0IndustryLabels,reference.macroIndustry)&&Number.isSafeInteger(reference.modelGradeOrdinal)&&reference.modelGradeOrdinal>=0&&reference.modelGradeOrdinal<5&&reference.actualSeniority===null&&reference.currentApprovedQuote===null&&reference.regionalModelGrossMonthlyCents===null\n ?'P0-PLN 原模型目录：'+p0IndustryLabels[reference.macroIndustry]+' · 原角色槽序第 '+(reference.modelGradeOrdinal+1)+' / 5 档（不是实际资历或工资）。地区金额由原授权参考资料核对；当前正式雇主报价仍未知。'\n :'P0-PLN：此专门、扩展或不明目录岗位未核实角色映射，不推定薪档或区域金额。';\n}\n// Public P0-PLN taskbook (6ba9808638980c0008b0d4795fc233674342131d,",
      "originalSHA256": "ec74dfa27a5f15e2080e26d8dfcee649d5d9e7ac2f89de17e904ea986f4a8dda",
      "replacementSHA256": "e00ee2ddeb72e816f2a62c1b2295a7eb5267b67c9d1df42dd5fc0ed20eb180dd"
    },
    {
      "start": 133135,
      "end": 133184,
      "old": "  const relation=q.housingRelation==='same-city'?",
      "replacement": "  el(row,'small',recruitmentModelReferenceText(q.modelReference));\n  const relation=q.housingRelation==='same-city'?",
      "originalSHA256": "553c228ba01509a297f73e9ceb8c040cb5769d2fa2f7e89ddcf37a73f677f4c1",
      "replacementSHA256": "69e176ceab55e8650cc91a318089c933973eed585214fcc6cbd47fc9320c6116"
    }
  ],
  "originalSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
  "candidateSHA256": "6a63be5095a62eebfa76b097a60fa683deba8e103f1b94a7a7cf2d3a781b6ff2",
  "inverseSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
  "searchWageBothOrdersSHA256": "283b2b57140bc7a565801009f22d54e345c1d95aed1c5a82a5419e11a85de0e6",
  "variants": [
    {
      "variant": "currentIndependentV10",
      "rawSHA256": "8f7103af45492a187c12b87f631cfccf799a7139eb99984d07dba4357a08a0e3",
      "candidateSHA256": "6290fe233b93be0a57b1ae81064f975fcf7a237592bf33162b1db29da97675b0",
      "allUniqueAnchors": 3
    },
    {
      "variant": "ordinaryNativeEvidenceV10",
      "rawSHA256": "8f7103af45492a187c12b87f631cfccf799a7139eb99984d07dba4357a08a0e3",
      "candidateSHA256": "6290fe233b93be0a57b1ae81064f975fcf7a237592bf33162b1db29da97675b0",
      "allUniqueAnchors": 3
    }
  ]
});
export function stageR1260RecruitmentModelReference(raw){const p=r1260RecruitmentModelReferencePlan;if(typeof raw!=='string'||h(raw)!==p.originalSHA256)throw Error('exact original required');let c=raw;for(const e of [...p.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||h(e.old)!==e.originalSHA256||h(e.replacement)!==e.replacementSHA256)throw Error('invalid original span');c=c.slice(0,e.start)+e.replacement+c.slice(e.end)}let inv=c;for(const e of p.edits){if(inv.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('invalid inverse');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}if(inv!==raw||h(c)!==p.candidateSHA256)throw Error('candidate/inverse mismatch');return c};
