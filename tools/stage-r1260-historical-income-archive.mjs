import{createHash}from'node:crypto';const h=s=>createHash('sha256').update(s).digest('hex');export const r1260HistoricalIncomeArchivePlans=Object.freeze([
  {
    "module": "pop-formal-income-runtime.mjs",
    "originalSHA256": "8bdd5abe82799f453d1673c47d85a3a9799bd8a5473f966fb83a2274e4af4190",
    "candidateSHA256": "15554792b576aa5178029ab3e5913d3d3c18d3711a4365ac1328c68dc4323cc4",
    "inverseSHA256": "8bdd5abe82799f453d1673c47d85a3a9799bd8a5473f966fb83a2274e4af4190",
    "edits": [
      {
        "start": 13453,
        "end": 13523,
        "old": "reference:TARGET,aggregate:view,writes:0,productionLedgerChanged:false",
        "replacement": "reference:TARGET,referenceStatus:{basis:'legacy-c38-initial-equivalized-disposable-household',historicalOnly:true,currentWagePolicyApplicable:false,currentRentBudgetApplicable:false,currentP0PlnHouseholdBudget:null,currentEffectiveHouseholdIncome:null,currentAffordability:null,currentRentQuote:null,currentTransportBudget:null,currentConsumptionBudget:null},aggregate:view,writes:0,productionLedgerChanged:false",
        "originalSHA256": "d0b0c76c75938459b0cf58ead58d697fe2d2ea17379278da97e1650c056a4f07",
        "replacementSHA256": "941c78f9d7daffa845eecaaf6d4fe087b6de4fe20cdc67b9b434f587569c1708"
      }
    ]
  },
  {
    "module": "/city2d-society.js",
    "originalSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
    "candidateSHA256": "f0808f2d092b772b77aa4b4923a0a55215f75ee2f15b0c9149efbfebc3c53983",
    "inverseSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
    "syntax": 0,
    "edits": [
      {
        "old": "source:'existing-C38-initial-income-aggregate-model',query,modelHouseholds:",
        "replacement": "source:'existing-C38-initial-income-aggregate-model',historicalLegacyReferenceOnly:true,currentAffordability:null,currentP0PlnHouseholdBudget:null,query,modelHouseholds:",
        "start": 89524,
        "end": 89599,
        "originalSHA256": "278b9f63edadec8435385fb13b794d102579c7724cea16adc11fa156dbea35f1",
        "replacementSHA256": "347c34dfe4b63b4fb68003bf1dde2652152f11083aff9cb559446c1976643044"
      },
      {
        "old": "notACommitment:true}:null,actualTenure:null,actualRentPrice:null",
        "replacement": "notACommitment:true,historicalLegacyUnitsOnly:true,validForCurrentRentDecision:false}:null,actualTenure:null,actualRentPrice:null",
        "start": 90038,
        "end": 90102,
        "originalSHA256": "0fbe6b4e07367a6d7c9cd8ec7f1f0cf32eb98374fc8a0d5118a0b07bee1ca82c",
        "replacementSHA256": "b222e86b099933a2f05ab58cd2a5f4ce3162018b8cc17418ea0383076187cd2d"
      },
      {
        "old": "payload.reference?.median!==528||payload.reference?.monthShifts!==44||payload.coverage?.population",
        "replacement": "payload.reference?.median!==528||payload.reference?.monthShifts!==44||payload.reference?.incomeBasis!=='modeled-disposable-household-per-game-month'||payload.snapshotTimeBasis!=='historical-initial-model'||Object.hasOwn(payload,'referenceStatus')&&(!payload.referenceStatus||typeof payload.referenceStatus!=='object'||Array.isArray(payload.referenceStatus)||!['basis','historicalOnly','currentWagePolicyApplicable','currentRentBudgetApplicable','currentP0PlnHouseholdBudget','currentEffectiveHouseholdIncome','currentAffordability','currentRentQuote','currentTransportBudget','currentConsumptionBudget'].every(key=>Object.hasOwn(payload.referenceStatus,key))||payload.referenceStatus.basis!=='legacy-c38-initial-equivalized-disposable-household'||payload.referenceStatus.historicalOnly!==true||payload.referenceStatus.currentWagePolicyApplicable!==false||payload.referenceStatus.currentRentBudgetApplicable!==false||payload.referenceStatus.currentP0PlnHouseholdBudget!==null||payload.referenceStatus.currentEffectiveHouseholdIncome!==null||payload.referenceStatus.currentAffordability!==null||payload.referenceStatus.currentRentQuote!==null||payload.referenceStatus.currentTransportBudget!==null||payload.referenceStatus.currentConsumptionBudget!==null)||payload.coverage?.population",
        "start": 90642,
        "end": 90740,
        "originalSHA256": "cd536e8fc7c0696e32a6d54c09661f16a8914300979c699120388c27a3b328ad",
        "replacementSHA256": "5e6055f7c5b535ffae42f9c3ddcabaedb7cc5b6ff03da1fe4e71efbcf1369bfa"
      },
      {
        "old": "租住承受力：六档收入与家庭规模（模型）",
        "replacement": "历史C38旧收入档案：租住情景（非当前租购参考）",
        "start": 92015,
        "end": 92034,
        "originalSHA256": "3451c544e4f5c9b25d40332e1f2c76d1273aac2c9a25a191b0090dc3d3c75d4c",
        "replacementSHA256": "074fa45321a794d8277b913689b0bdde28a114e4d0084449d33b7283e2291818"
      },
      {
        "old": "以下按家庭等价收入和30%月租预算推算，不是实际租金、住户、资产或租赁资格。实际租住供给与租户占比仍未知。",
        "replacement": "以下仅按旧C38家庭等价可支配收入中位528和30%预算假设重现历史模型。新版P0-PLN个人税前工资与本档案家庭等价收入分母不同，当前家庭实际可负担租金、住房与通勤消费预算尚待核实，不用于当前租购或付款。",
        "start": 92056,
        "end": 92109,
        "originalSHA256": "c09702c652e21859b44c96fd9016fe984c0aedb27df304d1997258f5c8e22968",
        "replacementSHA256": "22aeb827ae411e7eda9d39488b38eff26bae95ad4cb241dcbbe7c816ea2de0b7"
      },
      {
        "old": "想判断某个假设租价时，先填写各收入档假设租户比例（0–100%，默认不填写）。结果是保守户数区间，不能当作实际出租或付款。",
        "replacement": "仅复核历史旧口径情景时，填写历史假设月租与六档假设租户比例（0–100%，默认不填写）。勿将现行租价或新工资输入旧模型作当前负担判断。",
        "start": 92463,
        "end": 92524,
        "originalSHA256": "b198e366fa650407bff622c741a4bd1044eb297ab90f3e7afd279a0956021a0e",
        "replacementSHA256": "46dd96098094927d82b5cdbc12e720b1db29e2726ec187d0dcb52bcb541f183a"
      },
      {
        "old": "假设月租（联邦币） '),rent",
        "replacement": "历史假设月租（旧模型联邦币） '),rent",
        "start": 92562,
        "end": 92579,
        "originalSHA256": "22bb3adbb697d7695592d5707c78844da0a214788dfc056c4cd905f11360b025",
        "replacementSHA256": "a2cc2d84f5b4da087c38c494387bcfe458ff6b327e3632c7d06be66ef94d50da"
      },
      {
        "old": "假设月租');rent.placeholder",
        "replacement": "历史假设月租');rent.placeholder",
        "start": 92722,
        "end": 92745,
        "originalSHA256": "2641b56da1d56d19d07ff6ce7334e06f15ac3bf4539065c8d19c7e4c7d6ae022",
        "replacementSHA256": "639d6d596772f1a3a85c54504d07a1b37c39f07e8aa01075671e8085ac9d85b3"
      },
      {
        "old": "计算租住情景",
        "replacement": "复算历史租住情景",
        "start": 93200,
        "end": 93206,
        "originalSHA256": "b4b5375741b003b935f631bd3bcd57ce46f0cde7003c8a464ea297c99d30b9da",
        "replacementSHA256": "5fe419403d6fb8ab6604626228e806fe66e2f216f1abd7e10e79803b62d14c70"
      },
      {
        "old": "以上仅为情景。",
        "replacement": "以上仅为历史旧口径情景，非现行支付能力。",
        "start": 94263,
        "end": 94270,
        "originalSHA256": "695e85b7023b988eea2bfab52cc925ec9414634f7875e09227467e630c1f19bf",
        "replacementSHA256": "6652e598ad3695633586a04b5329ad80bdb0cf3668babf842d5c3f6766930b53"
      },
      {
        "old": "全国收入分组与贫富差距",
        "replacement": "历史C38开点收入分组与贫富差距",
        "start": 95256,
        "end": 95267,
        "originalSHA256": "553788b5864e38635097e6c4f7f25463539d1b389b4625ab6ab919c788daafff",
        "replacementSHA256": "39e773ef8a56b0c75c79ff446b3570499e3f8bec3c75141cfe0278ead06150dd"
      },
      {
        "old": "波兰2025参照的初始收入模型：使用历史人口与整户城乡方案。不是实际工资、钱包、已就业或资产统计。",
        "replacement": "保留旧C38开点等价可支配收入模型（参考中位528）：仅历史人口与整户城乡方案，不是新版P0-PLN工资、当前家庭收入、钱包、已就业或资产统计。当前同窗家庭预算未核。",
        "start": 95316,
        "end": 95365,
        "originalSHA256": "e344ed54050aa2554d90a61cf8eebdab8cc361b51ac2b707d807bb439acda2e7",
        "replacementSHA256": "8b5ec111b41076650d9aaa1b1977215c62f98939d997c0f03af52ad2c098cefc"
      },
      {
        "old": "v?.model!==true||v?.writes!==0||v?.coverage?.formalIncome!==null||!a||a.groups?.length!==6||!Number.isFinite(k?.gini)",
        "replacement": "v?.model!==true||v?.initialSnapshot!==true||v?.snapshotTimeBasis!=='historical-initial-model'||v?.reference?.median!==528||v?.reference?.incomeBasis!=='modeled-disposable-household-per-game-month'||Object.hasOwn(v,'referenceStatus')&&(!v.referenceStatus||typeof v.referenceStatus!=='object'||Array.isArray(v.referenceStatus)||!['basis','historicalOnly','currentWagePolicyApplicable','currentRentBudgetApplicable','currentP0PlnHouseholdBudget','currentEffectiveHouseholdIncome','currentAffordability','currentRentQuote','currentTransportBudget','currentConsumptionBudget'].every(key=>Object.hasOwn(v.referenceStatus,key))||v.referenceStatus.basis!=='legacy-c38-initial-equivalized-disposable-household'||v.referenceStatus.historicalOnly!==true||v.referenceStatus.currentWagePolicyApplicable!==false||v.referenceStatus.currentRentBudgetApplicable!==false||v.referenceStatus.currentP0PlnHouseholdBudget!==null||v.referenceStatus.currentEffectiveHouseholdIncome!==null||v.referenceStatus.currentAffordability!==null||v.referenceStatus.currentRentQuote!==null||v.referenceStatus.currentTransportBudget!==null||v.referenceStatus.currentConsumptionBudget!==null)||k?.median!==528||v?.writes!==0||v?.coverage?.formalIncome!==null||!a||a.groups?.length!==6||!Number.isFinite(k?.gini)",
        "start": 96748,
        "end": 96865,
        "originalSHA256": "e5b118359fe8ec3f6288fa758e09cebbc91e2758f927fb51a574b118636b623d",
        "replacementSHA256": "f3043ceb1eac80e2ed19621f247f2595c0e223c4d41fed700e24ac5d4f6819c3"
      },
      {
        "old": "已核实初始收入模型 · 非真实收入流水",
        "replacement": "已核实历史C38开点模型 · 非当前实际收入",
        "start": 97281,
        "end": 97300,
        "originalSHA256": "6905f36588ebad20eafe3b9dd45abac578137eaee280d5118e22dc315aa0958a",
        "replacementSHA256": "cf9a56d67763913df7c2dc02ad3281ad4f6cf7ffd1a57a6901592f9f6321927d"
      },
      {
        "old": "全国等价收入中位数 '+fmt(k.median)",
        "replacement": "历史全国等价可支配收入中位数 '+fmt(k.median)",
        "start": 97665,
        "end": 97690,
        "originalSHA256": "2c5846245850dc37ccde7a7abd410d59fb7720f659c24493c17c128e7101e07d",
        "replacementSHA256": "245793f86a9e56c65a29c6334e4336570a0dd8f448f482531837ba400ee1b36f"
      },
      {
        "old": "模型家庭月收入均值 '+fmt(g.meanHousehold)+'，月租参考 ",
        "replacement": "历史模型家庭月收入均值 '+fmt(g.meanHousehold)+'，旧模型30%假设租住预算 ",
        "start": 98103,
        "end": 98143,
        "originalSHA256": "af10d400910f685d5cc60d282502788a7d5a95ef092d3c54f6b0e6210b6db2b6",
        "replacementSHA256": "17572ba92ee219815c7ba5d4a96d985215458eae997185b2f50e32dfc4cb92db"
      },
      {
        "old": "真实正式家庭收入、失业率和财富分布：尚无完整权威记录。住房参考月租不构成实际支付能力或交易授权。",
        "replacement": "当前真实正式家庭收入、失业率、财富分布及新版家庭租购/通勤/生活消费预算：尚无完整权威记录。历史旧模型租住预算不构成当前价格建议、实际支付能力或交易授权。",
        "start": 98400,
        "end": 98448,
        "originalSHA256": "395c714d26acd09b9586dce2d0022885cbb24483b847d96105ee5bfc77685450",
        "replacementSHA256": "1cea191eee5008ba320b2deb1938b437401de32ff67a13278eacb1e15af55265"
      }
    ],
    "pureChecks": 70,
    "actualHistoricScenarioPreserved": true
  }
]);export function stageR1260HistoricalIncomeArchive(module,raw){const p=r1260HistoricalIncomeArchivePlans.find(x=>x.module===module);if(!p||typeof raw!=='string'||h(raw)!==p.originalSHA256)throw Error('exact original required');let candidate=raw;for(const e of [...p.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||h(e.old)!==e.originalSHA256||h(e.replacement)!==e.replacementSHA256)throw Error('original span mismatch');candidate=candidate.slice(0,e.start)+e.replacement+candidate.slice(e.end)}let inv=candidate;for(const e of p.edits){if(inv.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}if(inv!==raw||h(candidate)!==p.candidateSHA256||h(inv)!==p.inverseSHA256)throw Error('candidate/inverse mismatch');return {candidate,...p}}