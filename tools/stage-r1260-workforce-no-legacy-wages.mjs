import{createHash}from'node:crypto';const h=s=>createHash('sha256').update(s).digest('hex');export const r1260WorkforceNoLegacyWagePlans=Object.freeze([
  {
    "module": "pop-formal-workforce-capacity-runtime.mjs",
    "originalSHA256": "ee24bbd82bab70b391d5f843ba703dc47c1e4904c77d0912b55037e7088801aa",
    "candidateSHA256": "b34eeb8410c666cf057b19bbb26d00a358e6048d556a8aed47cb25b8160aeb16",
    "inverseSHA256": "ee24bbd82bab70b391d5f843ba703dc47c1e4904c77d0912b55037e7088801aa",
    "syntax": 0,
    "edits": [
      {
        "old": "configuredRoleQuotes:0,legacySlotsObserved:0",
        "replacement": "configuredRoleQuotes:null,configuredRoleDefinitions:0,legacySlotsObserved:0",
        "start": 15858,
        "end": 15902,
        "originalSHA256": "49697e0ab4682bd796b070db7dfd93f7ad5ccb9a739694af48d6a2aa50cb3474",
        "replacementSHA256": "eb87506aeea0e39355adf875df3d029c9a62f5e847ed799265bcafb024ad78b0"
      },
      {
        "old": "observedCashCoversEntryQuoteUnits:0,recentObservedTradeUnits:0",
        "replacement": "observedCashCoversEntryQuoteUnits:null,recentObservedTradeUnits:0",
        "start": 15977,
        "end": 16039,
        "originalSHA256": "68e53cbc5c4f47ad11cc0a36daf625aa4f399a5d92b01743d61a0d6f6e6eb91e",
        "replacementSHA256": "2551764bd2231f92c405b5034f0352784c34259123d7fe7df73bc40ff3a5c602"
      },
      {
        "old": "reviewableEntryRetailUnits:0,verifiedWorksiteVacancies:null",
        "replacement": "reviewableEntryRetailUnits:null,verifiedWorksiteVacancies:null",
        "start": 16352,
        "end": 16411,
        "originalSHA256": "1c2ee0c04f56e276f13b4b431f9474b899e920bd84a5b7a3e02023277aadc86a",
        "replacementSHA256": "7814520c6aabb88c78afc36e73016c4f6f93ac3f531312d00ae258397d8c13f3"
      },
      {
        "old": "alreadyPostedOrAppointed:0,ownerApprovalRequired:0};",
        "replacement": "alreadyPostedOrAppointed:0,ownerApprovalRequired:0,missingCurrentFormalWage:0};",
        "start": 17370,
        "end": 17422,
        "originalSHA256": "d0e15efcd1980d2b14527ad04f71ba0a17916c4e9a7ffc2ef9b9520f15cccdf6",
        "replacementSHA256": "ae3c133fb1faa77155c81419d77dc8e9094314e39654a85c1c970f0ff02f863b"
      },
      {
        "old": "if(jobs.some((j,i)=>!j||!key(j.title)||!n(j.pay,1)||!n(j.requires)))return fail('unverified-role-catalog');const open=r.opened===1&&r.sealed===0,advertised=open&&r.hiring===1,conditionalCash=r.unknownLivePosts?null:Math.max(0,r.cash-r.conditionalEarmark),entry=jobs[0],",
        "replacement": "if(jobs.some((j,i)=>!j||!key(j.title)||!n(j.requires)))return fail('unverified-role-catalog');const open=r.opened===1&&r.sealed===0,advertised=open&&r.hiring===1,entry=jobs[0],",
        "start": 17607,
        "end": 17876,
        "originalSHA256": "f0b2948f1fa94a2125a9c1e32f4d46869ce6ea4c8ca1b60c7e309c7968d889ac",
        "replacementSHA256": "46b7b320adc1549d81dc15470053cfceeef2ca6489e914c9945195ac56907910"
      },
      {
        "old": "conditionalCash===null||conditionalCash<entry.pay?'cashOrEarmark':'ownerApprovalRequired';\n const canReview=reason==='ownerApprovalRequired';blocked[reason]++;",
        "replacement": "'missingCurrentFormalWage';\n blocked[reason]++;",
        "start": 18447,
        "end": 18606,
        "originalSHA256": "b25864987487e3dcd10d2f23b11f5fd7f666d6508cd0fed68edf8b57122bea5d",
        "replacementSHA256": "417593cd19bfa78b9df5c61d56c287ed9b3fa19c9b6ef8cee7c2e5923f515d88"
      },
      {
        "old": "configuredRoleQuotes:jobs.length,legacySlotsObserved:r.legacySlots",
        "replacement": "configuredRoleDefinitions:jobs.length,legacySlotsObserved:r.legacySlots",
        "start": 18793,
        "end": 18859,
        "originalSHA256": "7b9ce8736b51de6e6a7f9a2e5ceea05fbdd02d75b20df449a117b3a3dec0e7ae",
        "replacementSHA256": "297f6c76c5a78a2cb50c697f6d41e5ff80eccb2861719ba9d754326542e0fdfc"
      },
      {
        "old": "observedCashCoversEntryQuoteUnits:Number(advertised&&conditionalCash!==null&&conditionalCash>=entry.pay),",
        "replacement": "",
        "start": 19002,
        "end": 19107,
        "originalSHA256": "b11abe828874b57d7ee6af7d89ddfa214a2746b18caf721c2b1045b16b607600",
        "replacementSHA256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      {
        "old": "currentReceiptLinkedAppointments:r.currentAppointment,reviewableEntryRetailUnits:Number(canReview)",
        "replacement": "currentReceiptLinkedAppointments:r.currentAppointment",
        "start": 19614,
        "end": 19712,
        "originalSHA256": "955a1500fb5a365ac81394aa7dc712ec23754245140032b602ca83d0b4119c87",
        "replacementSHA256": "108d97cafa6a7b38bdf937de5cd12bd7d0af09503e9c8c60d4ac7206c08ccbef"
      },
      {
        "old": " if(canReview)review.push({firmKey:r.firmKey,city:r.city,sector:r.sector,roleIndex:0,roleTitle:entry.title,quotedWage:entry.pay,currency:CUR,revision:r.revision,demandBasis:r.playerSaleReceiptCount?'committed-player-shop-receipt-last-game-day':'legacy-npc-daybook-observed-last-game-day',currentObservedCashCoversQuote:true,firmRegisteredStaff:0,legacyRolePresent:true,requiredNext:['verify-actual-workplace','find-nonoverlapping-legacy-window','verify-signed-owner-approval','verify-actual-applicant-eligibility','revalidate-firm-cash-and-CAS'],candidateOnly:true,actualVacancy:null,authorizesEmployment:false,authorizesPay:false});",
        "replacement": " // No current employer-authorized wage quote provider is mounted; no entry candidate is derived from the abolished fixed catalog pay.",
        "start": 19731,
        "end": 20364,
        "originalSHA256": "05e177b28bf93ce4b66938afd3374f57bf05bac24b2e6c254d87cb6238252875",
        "replacementSHA256": "1803d27c047e60df208373b816f3b9f3de7f6bbe72f1db4264a1a12b6c92a947"
      },
      {
        "old": "configuredRoleQuotesNotVacancies:true,currentAppointmentEventsNotAttendance:true",
        "replacement": "configuredRoleQuotesNotVacancies:true,legacyCatalogNotCurrentWageQuote:true,currentFormalWageQuotes:null,currentAppointmentEventsNotAttendance:true",
        "start": 21530,
        "end": 21610,
        "originalSHA256": "6335b84419517ca8abcf8d5ad74a22b1e9460f2a9395c7bc6fddfc1693b52776",
        "replacementSHA256": "cc3075dcea539fc9bfb673a3419db828d7bf5ab7af29daa10bd80e8153c91a51"
      },
      {
        "old": "if(roles.some(j=>!j||!key(j.title)||!n(j.pay,1)||!n(j.requires)))return null;const open=r.opened===1&&!r.sealed,advertising=open&&r.hiring===1,remaining=r.unknownLivePosts?null:Math.max(0,r.cash-r.conditionalEarmark);",
        "replacement": "if(roles.some(j=>!j||!key(j.title)||!n(j.requires)))return null;const open=r.opened===1&&!r.sealed,advertising=open&&r.hiring===1;",
        "start": 25419,
        "end": 25636,
        "originalSHA256": "53b866016555e9b9ddab3733fe70f22b16b02b4ee32faa28fc279207d5ca8d62",
        "replacementSHA256": "930a33902efd3eb377355001ac04b7306808440df249d72d2eafe7b926adf42e"
      },
      {
        "old": "quotePerShift:j.pay,currency:CUR,observedCashCoversOneQuote:remaining===null?null:remaining>=j.pay,actualAvailableVacancies:null",
        "replacement": "quotePerShift:null,currency:CUR,observedCashCoversOneQuote:null,formalWageQuoteState:'current-employer-quote-unverified',actualAvailableVacancies:null",
        "start": 25825,
        "end": 25953,
        "originalSHA256": "d118ff12bd4ca63a162b9348cd5fa98c90e5c7f45277cb3e6800618dafaafe62",
        "replacementSHA256": "ed55064d4c1a15c9b66353282f02fc50661fc99c66e812b18c2385d9f3419d7c"
      },
      {
        "old": "return {title:catalog.specialized[f.form]?.[role]??row[0],pay:row[1],requires:row[2]};",
        "replacement": "return {title:catalog.specialized[f.form]?.[role]??row[0],pay:null,requires:row[2],formalWageQuoteState:'current-employer-quote-unverified'};",
        "start": 28284,
        "end": 28370,
        "originalSHA256": "363f1bcfad4668535668dfad119ee3d7025bb18cef9b1304a4af1e1d44675fda",
        "replacementSHA256": "ea4ab3c4dc778c186baf9bc9b4c2a26fa73960e9977e98d45e0b5f1c36c928c3"
      }
    ]
  },
  {
    "module": "/city2d-society.js",
    "originalSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
    "candidateSHA256": "4e1df98e71bee579ae05f1dc702c03f314e21f4a4b3c79f528df3cfb75dc4104",
    "inverseSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
    "syntax": 0,
    "edits": [
      {
        "old": "已设角色报价 '+fmt(a.configuredRoleQuotes)+'，旧NPC经济槽",
        "replacement": "已登记角色定义 '+fmt(a.configuredRoleDefinitions)+'，当前新正式工资报价待核；旧NPC经济槽",
        "start": 79220,
        "end": 79266,
        "originalSHA256": "9415cb55b98157629279fb5fb40b3c94a4a17e63f1cf454d4094c2731700c439",
        "replacementSHA256": "657e003d496f4ebef8946d70033178ff460ee7b605e7e802192c298cdc2cc3f1"
      },
      {
        "old": "；现有入口可继续核验的系统零售单位 '+fmt(a.reviewableEntryRetailUnits)+'，须独立场地、错峰、实际候选资格与授权；不是已发布的招聘岗位。",
        "replacement": "；系统零售入口的正式新工资及预算尚待同一雇主正式核价，旧固定薪资不再用于推定可招聘单位；现有招聘标志不等于岗位批准。",
        "start": 79926,
        "end": 80012,
        "originalSHA256": "0cfef861b163e57ff6ecf2131524e7a03e1256adf1c3cbd76b02aefeccd0d222",
        "replacementSHA256": "965421f345cacfcbc315e78c0dcef73c9d1e8ee0a43cb449b5c6a728ac97d85d"
      },
      {
        "old": "；资金报价覆盖不代表批准工资。",
        "replacement": "；新正式工资报价与预算尚待原雇主核验，旧固定数额不作批准工资。",
        "start": 83951,
        "end": 83966,
        "originalSHA256": "fe9d2fcdf61096a69b9d4e76fc9b41300ae5aaed7b8f5a6253191d86d92e627b",
        "replacementSHA256": "6e47c7f08615a6f7ac4017f0f018c3561f16e26956958ab582fb34a759c12581"
      }
    ]
  }
]);export function stageR1260WorkforceNoLegacyWages(module,raw){const p=r1260WorkforceNoLegacyWagePlans.find(x=>x.module===module);if(!p||typeof raw!=='string'||h(raw)!==p.originalSHA256)throw Error('exact original required');let c=raw;for(const e of [...p.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||h(e.old)!==e.originalSHA256||h(e.replacement)!==e.replacementSHA256)throw Error('original span mismatch');c=c.slice(0,e.start)+e.replacement+c.slice(e.end)}let inv=c;for(const e of p.edits){if(inv.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}if(inv!==raw||h(c)!==p.candidateSHA256||h(inv)!==p.inverseSHA256)throw Error('candidate/inverse mismatch');return {candidate:c,...p}}