// R1262 A: exact three reviewed read-only display groups, deterministic Web gzip.
// No network, upload, game runtime, state, permissions or resource writes.
// Original literal old/new anchors are reused unchanged from #2732/#2730/#2726.
const CONFIG={
  "entry": "c472c0fcd19c6102d65bf7662ff7da60a84f7b183b363598cbbc3404045fc4b9",
  "roster": "6fc923d5a383fbba71c10b4ee673e15e51c74a8dfd541eb5fe1c2c0124a3f556",
  "frame": "4c3be5aee1669fdc78d7e3135dcbfcd5120f150ba6c55c6214e9efed58fcb24c",
  "plans": [
    {
      "module": "pop-formal-current-activity-scene-readout-runtime.mjs",
      "originalSHA256": "5384f46f7c1e33dfe539657a8944bb1b9ffdfcaa7006a28ee24eff19e2234386",
      "candidateSHA256": "5d5b8a8dbd11cf14b742dd1caa853a58ab4f7d9e7fc9d2150f0c9b0fa7933351",
      "inverseSHA256": "5384f46f7c1e33dfe539657a8944bb1b9ffdfcaa7006a28ee24eff19e2234386",
      "edits": [
        {
          "start": 25055,
          "end": 25206,
          "old": "return {count,cap:12,limitReached:list.length===12,source:'verified-formal-nearby-position-receipt-v1',provesTravel:false,provesActualRendering:false};",
          "replacement": "return {count,cap:12,limitReached:list.length===12,source:'verified-formal-nearby-position-receipt-v1',evidenceBasis:'stored-formal-motion-position-receipt-only',currentNativePresence:null,provesCurrentPresence:false,provesTravel:false,provesActualRendering:false};",
          "originalSHA256": "9798b9b02f71bab3f6662adf3ae6ffc3a4869d3aa1cff36fea1e8e03519c6beb",
          "replacementSHA256": "320fb890977f5534b7d68fd9b0228de4d38b1ea68b0cea2aef67be0b4e831580"
        },
        {
          "start": 27809,
          "end": 27900,
          "old": "verifiedNearbyPositions:positions,actualRendering:null,actualAttendance:null,formalWrites:0",
          "replacement": "verifiedNearbyPositions:positions,currentNativePresence:null,actualRendering:null,actualAttendance:null,formalWrites:0",
          "originalSHA256": "6d88181f0cea72979fabff888b3c726fa5e8b4a4c5120cfc6a10a2dc4e3fae44",
          "replacementSHA256": "5b878650131ff90a2ce5b57faba17397d352b1c3783e3d55170874c6b3f97452"
        }
      ]
    },
    {
      "module": "/city2d-formal-local-scene-overlay.js",
      "originalSHA256": "65f84c999eccd8844593d368f2ba01e74cb6f822a8e7b2a1089481fbf4a414ce",
      "candidateSHA256": "d95724bdc1a6383d5739ea76f3541961cd0f21d985dc2989cc6566851362acd7",
      "inverseSHA256": "65f84c999eccd8844593d368f2ba01e74cb6f822a8e7b2a1089481fbf4a414ce",
      "edits": [
        {
          "start": 1483,
          "end": 1550,
          "old": "v.actualRendering!==null||v.actualAttendance!==null||!S(v.district)",
          "replacement": "v.actualRendering!==null||v.actualAttendance!==null||Object.hasOwn(v,'currentNativePresence')&&v.currentNativePresence!==null||!S(v.district)",
          "originalSHA256": "95472af4c6f41c1ed461a2fc27d2d1c3808c18c08ae65f7e8f84efef6fd6fb7e",
          "replacementSHA256": "ca7b8e1fe4f759ac0954fb092f373de86111d6427150a783132d8fcec03ff5c8"
        },
        {
          "start": 2810,
          "end": 3147,
          "old": "const p=v.verifiedNearbyPositions,position=p?.source==='verified-formal-nearby-position-receipt-v1'&&p.provesTravel===false&&p.provesActualRendering===false&&p.cap===12&&N(p.count)&&p.count<=12&&typeof p.limitReached==='boolean';\n sections.push('附近正式位置核验 '+(position?nice(p.count)+(p.limitReached?'（扫描上限12）':''):'未核验')+'（不代表已绘制、到岗或出行）');",
          "replacement": "const p=v.verifiedNearbyPositions,keys=['evidenceBasis','currentNativePresence','provesCurrentPresence'],position=p?.source==='verified-formal-nearby-position-receipt-v1'&&p.provesTravel===false&&p.provesActualRendering===false&&p.cap===12&&N(p.count)&&p.count<=12&&typeof p.limitReached==='boolean'&&(!keys.some(k=>Object.hasOwn(p,k))||keys.every(k=>Object.hasOwn(p,k))&&p.evidenceBasis==='stored-formal-motion-position-receipt-only'&&p.currentNativePresence===null&&p.provesCurrentPresence===false);\n sections.push('附近原正式运动位置回执核验 '+(position?nice(p.count)+(p.limitReached?'（扫描上限12）':''):'未核验')+'（不证明当前现役地图在场、已绘制、到岗或出行）');\n sections.push('现役地图正式当期在场 未核验');",
          "originalSHA256": "04f82d5ad0f4ea2ad68a26553e74d38b90dfffd9150671d88a0c68ac24293914",
          "replacementSHA256": "2fdb07aceed96921e9d5d5e1c53fe584236f54b1911e662fa8809e80f9ebeaec"
        },
        {
          "start": 4607,
          "end": 4683,
          "old": "r.actualRendering===null&&r.actualAttendance===null&&typeof r.modelRequested",
          "replacement": "r.actualRendering===null&&r.actualAttendance===null&&(!Object.hasOwn(r,'currentNativePresence')||r.currentNativePresence===null)&&typeof r.modelRequested",
          "originalSHA256": "8aa9f0c08e764cd8737f69f447f237e8a534d3e42e5b50666edfadb0833c4c19",
          "replacementSHA256": "b790c5490b988a94950f4a26e4abd0a0cb7fbf26b3f3fdfa352ab9cb96af544b"
        },
        {
          "start": 6349,
          "end": 6467,
          "old": "verifiedNearbyPositions:valid?r.verifiedNearbyPositions:null,actualRendering:null,actualAttendance:null,formalWrites:0",
          "replacement": "verifiedNearbyPositions:valid?r.verifiedNearbyPositions:null,currentNativePresence:null,actualRendering:null,actualAttendance:null,formalWrites:0",
          "originalSHA256": "210176975b507cf603f07b05115585bcb00563ba49701a6d40c8674186b47954",
          "replacementSHA256": "c19f9873546f5ae8cadcf7c7d78574dd81256eda4a46a724e3fb765730a838c4"
        }
      ]
    },
    {
      "module": "world63-statistics-runtime.mjs",
      "originalSHA256": "5bfeb7f3e1ad63ebd3f083be7dcf1c98e04748439088c2dc23a61772e6da03a2",
      "candidateSHA256": "9ff4f94c1f3d64af8a67ef36780d60ee31776ce26545b0fb9e77d643f40902e7",
      "edits": [
        {
          "old": "function _e(e,t,i){let a=\"\\u6B63\\u5F0F\\u6210\\u5E74 NPC \\u4E2D\\uFF0C\\u8FD1 7 \\u6E38\\u620F\\u65E5\\u63D0\\u4EA4\\u7533\\u8BF7\\u4E14\\u4ECD\\u672A\\u4EFB\\u804C\\u7684\\u4EBA\\u6570\\uFF0C\\u9664\\u4EE5\\u8FD9\\u4E9B\\u4EBA\\u548C\\u5DF2\\u4EFB\\u804C\\u8005\\u7684\\u603B\\u4EBA\\u6570\\u3002\\u4EC5\\u6838\\u5BF9\\u5F53\\u524D\\u6863\\u6848\\u7248\\u672C\\u7684\\u7533\\u8BF7\\uFF0C\\u542B\\u88AB\\u62D2\\u7533\\u8BF7\\uFF0C\\u6309\\u4EBA\\u53BB\\u91CD\\u3002\"",
          "replacement": "function _e(e,t,i){let a=\"正式成年NPC中，按原回执时间戳近7日分组提交申请且仍未任职的人数，除以这些人与已任职者人数之和。仅核对当前档案版本的申请，含被拒申请，按人去重。该记录时窗不证明真实累计经过7日。\""
        },
        {
          "old": "return{scope:a,unit:\"ratio\",value:l,numerator:r,denominator:o,employed:n,seeking:r,nationalUnemploymentRate:null,reason:",
          "replacement": "return{scope:a,unit:\"ratio\",value:l,numerator:r,denominator:o,employed:n,seeking:r,nationalUnemploymentRate:null,timeBasis:\"recorded-world-ms-7-day-window\",elapsedClockVerified:false,reason:"
        },
        {
          "old": "function fe(e,t){let i=\"\\u8FD1 7 \\u6E38\\u620F\\u65E5\\u6B63\\u5F0F NPC \\u9886\\u85AA\\u8D26\\u6237\\u7684\\u5E73\\u5747\\u5B9E\\u9886\\u5DE5\\u8D44\\u3002\\u6309\\u8D26\\u6237\\u5408\\u5E76\\u5230\\u8D26\\u56DE\\u6267\\uFF0C\\u4EC5\\u542B\\u4E0E\\u96C7\\u4E3B\\u6263\\u6B3E\\u76F8\\u7B26\\u7684\\u6B63\\u989D\\u5DE5\\u8D44\\u3002\"",
          "replacement": "function fe(e,t){let i=\"按原回执时间戳近7日分组的正式NPC领薪账户平均实领工资。按账户合并到账回执，仅含与雇主扣款相符的实额工资。记录时窗不证明真实累计经过7日。\""
        },
        {
          "old": "n={...Y1(i,\"\\u8054\\u90A6\\u5E01\",a?S1:Q1),recipients:null,payments:null,total:null,groups:null};",
          "replacement": "n={...Y1(i,\"\\u8054\\u90A6\\u5E01\",a?S1:Q1),recipients:null,payments:null,total:null,groups:null,timeBasis:\"recorded-world-ms-7-day-window\",elapsedClockVerified:false};"
        },
        {
          "old": "return{scope:i,unit:\"\\u8054\\u90A6\\u5E01\",value:e.recipients?e.amount/e.recipients:null,numerator:e.amount,denominator:e.recipients,recipients:e.recipients,payments:e.payments,total:e.amount,groups:r,reason:",
          "replacement": "return{scope:i,unit:\"\\u8054\\u90A6\\u5E01\",value:e.recipients?e.amount/e.recipients:null,numerator:e.amount,denominator:e.recipients,recipients:e.recipients,payments:e.payments,total:e.amount,groups:r,timeBasis:\"recorded-world-ms-7-day-window\",elapsedClockVerified:false,reason:"
        },
        {
          "old": "scope:\"仅已核验正式成年 NPC 登记样本；无任职不等于失业。领薪账户是独立七游戏日样本。\",",
          "replacement": "scope:\"仅已核验正式成年 NPC 登记样本；无任职不等于失业。领薪账户是独立原回执时间戳7日分组样本，未核真实累计时长。\",earnersTimeBasis:\"recorded-world-ms-7-day-window\",elapsedClockVerified:false,"
        },
        {
          "old": "observed:{payrollPeriod:\"last-seven-game-days\",",
          "replacement": "observed:{payrollPeriod:\"last-seven-game-days\",payrollTimeBasis:\"recorded-world-ms-7-day-window\",applicantsTimeBasis:\"recorded-world-ms-7-day-window\",elapsedClockVerified:false,"
        },
        {
          "old": "return {schema:\"xl5_receipt_period_v1\",basis:\"formal-epoch-relative-30-game-days\",unit:\"cent-view-v1\",",
          "replacement": "return {schema:\"xl5_receipt_period_v1\",basis:\"formal-epoch-relative-30-game-days\",timeBasis:\"recorded-world-ms-30-day-window\",elapsedClockVerified:false,unit:\"cent-view-v1\","
        },
        {
          "old": "const x={schema:\"xl5_business_period_v1\",readOnly:true,basis:\"formal-epoch-relative-30-game-days\",unit:\"cent-view-v1\",",
          "replacement": "const x={schema:\"xl5_business_period_v1\",readOnly:true,basis:\"formal-epoch-relative-30-game-days\",timeBasis:\"recorded-world-ms-30-day-window\",elapsedClockVerified:false,unit:\"cent-view-v1\","
        },
        {
          "old": "[\"近七日独立领薪账户\",workView.earners]",
          "replacement": "[\"按原回执时标近7日独立领薪账户\",workView.earners]"
        },
        {
          "old": "[\"\\u8FD1 7 \\u6E38\\u620F\\u65E5\\u7533\\u8BF7\\u4E14\\u4ECD\\u672A\\u4EFB\\u804C\",d.seeking]",
          "replacement": "[\"按原回执时标近7日申请且仍未任职\",d.seeking]"
        },
        {
          "old": "x(\"\\u8FD1 7 \\u6E38\\u620F\\u65E5\\u8D26\\u6237\\u5E73\\u5747\\u5B9E\\u9886\\u5DE5\\u8D44\",g,",
          "replacement": "x(\"按原回执时标近7日账户平均实领工资\",g,"
        },
        {
          "old": "L(\"NPC工资与租金周期账\"),C(\"正式原始回执\")),I(\"每30游戏日按正式世界代次起点分段。已跨过的时间区间仍是回执统计，不代表正式日历月结或全国GDP。\",\"fine\")",
          "replacement": "L(\"NPC工资与租金记录时窗\"),C(\"正式原始回执\")),I(\"按原账簿时间戳和正式代次起点每30日分组。只反映记账时窗，不证明真实累计经过、正式日历月结或全国GDP。\",\"fine\")"
        },
        {
          "old": "$(\"本期第\"+(periodView.current.index+1)+\"周期已走游戏日\",p(Math.floor((periodView.current.observedThroughWorldMs-periodView.current.startWorldMs)/86400000)))",
          "replacement": "$(\"原第\"+(periodView.current.index+1)+\"记账窗时间戳跨度（折算日）\",p(Math.floor((periodView.current.observedThroughWorldMs-periodView.current.startWorldMs)/86400000)))"
        },
        {
          "old": "$(\"上一个完整时间区间工资\",periodView.closed.wages.amountCents",
          "replacement": "$(\"上一原时间戳分组工资\",periodView.closed.wages.amountCents"
        },
        {
          "old": "$(\"上一个完整时间区间租金\",periodView.closed.rent.amountCents",
          "replacement": "$(\"上一原时间戳分组租金\",periodView.closed.rent.amountCents"
        },
        {
          "old": "I(\"当前正式代次尚未跨过完整的30游戏日区间。\",\"fine\")",
          "replacement": "I(\"当前原记录时标尚未形成上一30日记账分组。\",\"fine\")"
        },
        {
          "old": "I(\"每30游戏日分段，仅完整落入时间区间的已闭合班次和仍未闭合的原账分开显示；跨界班次不强行分摊。\",\"fine\")",
          "replacement": "I(\"按原账簿记录时标每30日分组，仅将落入该记账时窗的原已闭合班次和未闭合账分开；跨界班次不强行分摊，不证明真实累计经过或已结算月。\",\"fine\")"
        },
        {
          "old": "$(\"不属于所选完整时间区间的记录\",p(bookPeriod.omittedEntries))",
          "replacement": "$(\"不属于所选原记账时窗的记录\",p(bookPeriod.omittedEntries))"
        },
        {
          "old": "L(\"宏观经济结算依据\"),C(\"只读已核验样本\")),I(\"正式月结来源尚未接入，GDP、实际GDP和物价指数保持未知；已核验企业累计净盈亏与近七游戏日工资分别核算，不作为GDP。\",\"fine\")",
          "replacement": "L(\"宏观经济观察依据\"),C(\"只读已核验样本\")),I(\"正式月结来源尚未接入，GDP、实际GDP和物价指数保持未知；已核验企业累计净盈亏与按原记录时标近7日工资分别核算，未核真实累计时长，不作为GDP。\",\"fine\")"
        },
        {
          "old": "$(\"近七游戏日已核验实领工资\",p(macroPoint.observed.paidCents",
          "replacement": "$(\"按原回执时标近7日已核验实领工资\",p(macroPoint.observed.paidCents"
        },
        {
          "old": "worldVersion:h.worldVersion,worldMs:h.worldMs,basis:'elapsed-30-game-day-window',matchedSales:verified,observedBuyerReceipts:r.peerObservedBuys,",
          "replacement": "worldVersion:h.worldVersion,worldMs:h.worldMs,basis:'elapsed-30-game-day-window',timeBasis:'recorded-world-ms-30-day-window',elapsedClockVerified:false,matchedSales:verified,observedBuyerReceipts:r.peerObservedBuys,"
        },
        {
          "old": "  parts.push(L(\"玩家市场 · 双边回执核验\"),I(\"同一世界提交中的买家扣款与卖家收款只计一次成交，不相加为两笔营业额。\",\"fine\"));\n  if(peer.matchedSales)parts.push(_(\"dl\",\"\",...peer.windows.map(o=>$(o.window===\"closed\"?\"上一完整30游戏日\":\"当前时长区间\",p(o.matchedSales)+\" 笔 · \"+p(o.turnoverCents/100)+\" 联邦币\"))));\n  else parts.push(I(\"该时长区间没有已匹配的买卖双方回执；全国真实市场成交总量未知。\",\"fine\"));",
          "replacement": "  parts.push(L(\"玩家市场 · 双边回执核验\"),I(\"同一世界提交中的买家扣款与卖家收款只计一次成交，不相加为两笔营业额。按原记账时标分组，未核真实累计经过。\",\"fine\"));\n  if(peer.matchedSales)parts.push(_(\"dl\",\"\",...peer.windows.map(o=>$(o.window===\"closed\"?\"上一原记录时标30日分组\":\"当前原记录时窗\",p(o.matchedSales)+\" 笔 · \"+p(o.turnoverCents/100)+\" 联邦币\"))));\n  else parts.push(I(\"该原记录时窗没有已匹配的买卖双方回执；全国真实市场成交总量未知。\",\"fine\"));"
        }
      ]
    },
    {
      "module": "/city2d-rebuild-guide.js",
      "originalSHA256": "4eaf39747529595c6a023f6fee68556b48e6b187a65f8e92f51bc7040ab07d14",
      "candidateSHA256": "c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037",
      "edits": [
        {
          "old": "transfer.toName+' · 步行 '+walkLabel(route.walkM)",
          "replacement": "transfer.toName+' · 规划步行共约 '+walkLabel(route.walkM)"
        },
        {
          "old": "'步行到'+publicTitle(to)+' · '+walkLabel(route.distanceM)",
          "replacement": "'步行到'+publicTitle(to)+' · 规划全程约 '+walkLabel(route.distanceM)"
        },
        {
          "old": "message:'步行到'+g.entry.name+' · '+walkLabel(route.distanceM)",
          "replacement": "message:'步行到'+g.entry.name+' · 规划全程约 '+walkLabel(route.distanceM)"
        }
      ]
    }
  ],
  "edges": [
    [
      "city2d-rebuild-game.js",
      "city2d-rebuild-guide.js",
      1
    ],
    [
      "city2d-rebuild-link-guide.js",
      "city2d-rebuild-guide.js",
      1
    ],
    [
      "city2d-rebuild-metro-atlas.js",
      "city2d-rebuild-guide.js",
      1
    ],
    [
      "city2d-rebuild-session.js",
      "city2d-rebuild-guide.js",
      1
    ],
    [
      "city2d-rebuild-link-game.js",
      "city2d-rebuild-link-guide.js",
      1
    ],
    [
      "city2d-rebuild-game.js",
      "city2d-rebuild-link-game.js",
      1
    ],
    [
      "city2d-rebuild-game.js",
      "city2d-rebuild-metro-atlas.js",
      1
    ],
    [
      "city2d-rebuild-game.js",
      "city2d-rebuild-session.js",
      1
    ],
    [
      "city2d.js",
      "city2d-rebuild-game.js",
      2
    ],
    [
      "city2d.js",
      "city2d-formal-local-scene-overlay.js",
      1
    ]
  ],
  "tag": "r1262-readonly-scene-route-clock-a-v1"
};
const EXPECTED={
  "candidateRosterSHA": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
  "candidateFrame": {
    "sha": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "bytes": 36913936
  },
  "changed": [
    {
      "name": "pop-formal-current-activity-scene-readout-runtime.mjs",
      "bytes": 30174,
      "sha": "5d5b8a8dbd11cf14b742dd1caa853a58ab4f7d9e7fc9d2150f0c9b0fa7933351"
    },
    {
      "name": "world63-map296-entry.mjs",
      "bytes": 2917956,
      "sha": "966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d"
    },
    {
      "name": "world63-statistics-runtime.mjs",
      "bytes": 552300,
      "sha": "9ff4f94c1f3d64af8a67ef36780d60ee31776ce26545b0fb9e77d643f40902e7"
    }
  ],
  "leafChanges": [
    {
      "name": "city2d-formal-local-scene-overlay.js",
      "originalSHA": "65f84c999eccd8844593d368f2ba01e74cb6f822a8e7b2a1089481fbf4a414ce",
      "candidateSHA": "d95724bdc1a6383d5739ea76f3541961cd0f21d985dc2989cc6566851362acd7",
      "gzipReplacementSHA": "590a2ba2b570573854febaf29f942fd56b170ce75c9a9ece17867dfc7c193253",
      "oldBytes": 21615,
      "newBytes": 22167
    },
    {
      "name": "city2d-rebuild-guide.js",
      "originalSHA": "4eaf39747529595c6a023f6fee68556b48e6b187a65f8e92f51bc7040ab07d14",
      "candidateSHA": "c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037",
      "gzipReplacementSHA": "15dbd4d5b8c01fe3f74d0b8554d9971a56b3c7a04f85ae6bedae5da3a069b16b",
      "oldBytes": 33097,
      "newBytes": 33141
    },
    {
      "name": "city2d-rebuild-game.js",
      "originalSHA": "b0521b1d189c9a082ff40aac123a2d9a8e76579862002019b3df5185d510d01e",
      "candidateSHA": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "gzipReplacementSHA": "4549471efb9d169b9ec1baabcf0deee17ec6f4d76646a328465c89aaf2c5562b",
      "oldBytes": 61650,
      "newBytes": 61802
    },
    {
      "name": "city2d-rebuild-link-guide.js",
      "originalSHA": "e04ca5266da4cac9dda44deec74abb437354b718ab8090fbf0ce965c29badf65",
      "candidateSHA": "6166c293d1a09ff81111ad07ca5c71e879a19f7558a379ce486ae7436b000a76",
      "gzipReplacementSHA": "2fe4583af47bcdf1227b45774f657ce40352b1e3b24867fe586144658cffcad1",
      "oldBytes": 7378,
      "newBytes": 7416
    },
    {
      "name": "city2d-rebuild-metro-atlas.js",
      "originalSHA": "8314a69d0cd39e87b298af7b7ef88ffc2779736154cd151594a8bf0d26110987",
      "candidateSHA": "cbacd9a910462ef45ea87dd9a31395a365dc2372e2d59f10d74ed65fb37a3e13",
      "gzipReplacementSHA": "4b050494379f547eaaf19df30c51fae0c0f890a8b9da70e0b560b76a239dbdba",
      "oldBytes": 11626,
      "newBytes": 11664
    },
    {
      "name": "city2d-rebuild-session.js",
      "originalSHA": "e4aa5e97535967f6ac497f3d2246a3ef7536c483a00dccbf65634a089da8ec0c",
      "candidateSHA": "bff302cd8f89a4ef4b836cc032238f8249aaa6045c5f631d126a93b554aaee9b",
      "gzipReplacementSHA": "831d5a2ef021aaa1430cf0d4dff90a05a4fb7fd62cdfdb132e434f8775a87ee5",
      "oldBytes": 166061,
      "newBytes": 166099
    },
    {
      "name": "city2d-rebuild-link-game.js",
      "originalSHA": "f36ade91f9a11c182dbde8108ab488979c28e0566dd862f54496b068c5881590",
      "candidateSHA": "483e143f9514136ffe58132e83988f51fe3e078ac1e04945303fe49c4c4c3091",
      "gzipReplacementSHA": "e7e50900034a2f6502c084a03f0f2e685fdca21a4ec79e5dcee372a8e9fda6fc",
      "oldBytes": 45046,
      "newBytes": 45084
    },
    {
      "name": "city2d.js",
      "originalSHA": "03544643aa3bda2abf6bc03d535cc6a535acc319ae75346b5f93e84dcf570a67",
      "candidateSHA": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "gzipReplacementSHA": "b42012d5e05d0b00ab7db3a04fe3fce5e57d8716dfdcba3d2ffb238cc573e60f",
      "oldBytes": 961569,
      "newBytes": 961683
    }
  ]
};
export const exactR1262A=Object.freeze({versionId:'7db2dd30-0db7-45de-b030-d7ce558401c9',deploymentId:'650a8e3d-0ad6-4b1a-8c87-72e1a67d4c61',mainModule:'world63-map296-entry.mjs',roster:CONFIG.roster,sourceFrame:CONFIG.frame,candidateRoster:EXPECTED.candidateRosterSHA,candidateFrame:EXPECTED.candidateFrame.sha,bindingCount:91,bindingDigest:'27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9',settingsDigest:'0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b',runtimeDigest:'bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86',scriptEtag:'65a160a0768095986df768ba74b49435f529aaa6e78c1fce0d3855050bd99b89'});
async function computeA(modules,config,full){
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
 const rows=async()=>{const out=[];for(const name of [...modules.keys()].sort()){const s=modules.get(name),b=enc.encode(s);out.push({name,bytes:b.byteLength,sha:await sha(b)});}return out;};
 const frame=async roster=>{const total=roster.reduce((n,q)=>n+enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n').byteLength+q.bytes,0),buf=new Uint8Array(total);let at=0;for(const q of roster){const h=enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n'),b=enc.encode(modules.get(q.name));buf.set(h,at);at+=h.byteLength;buf.set(b,at);at+=b.byteLength;}return{sha:await sha(buf),bytes:total};};
 const original=await rows();let originalFrame=null;if(full){ck(original.length===72&&await sha(JSON.stringify(original)+'\n')===config.roster,'actual R1262 roster');originalFrame=await frame(original);ck(originalFrame.sha===config.frame,'actual original full frame');}
 const entryName='world63-map296-entry.mjs',entry=modules.get(entryName);ck(await sha(entry)===config.entry,'actual R1262 modern wrapper');
 const slot=n=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start),encoded=entry.slice(start,end);return{n,start,end,encoded};};
 const gzipDecode=async s=>{const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return dec.decode(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());};
 const gzipEncode=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let o='';for(let i=0;i<b.length;i+=16384)o+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(o);};
 const stage=async (s,p)=>{ck(await sha(s)===p.originalSHA256,'exact original '+p.module);const applied=[];let t=s;for(const e of p.edits){const at=t.indexOf(e.old);ck(at>=0&&t.lastIndexOf(e.old)===at,'unique source '+p.module);applied.push({at,...e});t=t.slice(0,at)+e.replacement+t.slice(at+e.old.length);}let inv=t;for(const e of applied.reverse()){ck(inv.slice(e.at,e.at+e.replacement.length)===e.replacement,'inverse span');inv=inv.slice(0,e.at)+e.old+inv.slice(e.at+e.replacement.length);}ck(inv===s&&await sha(t)===p.candidateSHA256,'exact semantic candidate '+p.module);return t;};
 const leaves=new Map(),leaf=async n=>{if(!leaves.has(n)){const q=slot(n);q.raw=await gzipDecode(q.encoded);q.next=q.raw;leaves.set(n,q);}return leaves.get(n)};
 for(const p of config.plans){if(p.module.startsWith('/')){const q=await leaf(p.module.slice(1));q.next=await stage(q.raw,p);}else modules.set(p.module,await stage(modules.get(p.module),p));}
 for(const [parent,child,count] of config.edges){const q=await leaf(parent);const re=new RegExp("('\\./"+child.replaceAll('.','\\.')+"\\?v=)([^']+)(')",'g');let n=0;q.next=q.next.replace(re,(_,a,v,b)=>{ck(!v.includes(config.tag)&&/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(v),'cache tag');n++;return a+v.replace(/(&retry=1)?$/,(_,x='')=>'-'+config.tag+x)+b;});ck(n===count,'cache count '+parent+' -> '+child);}
 const changes=[];for(const q of leaves.values()){ck(q.next!==q.raw,'unchanged staged leaf');q.replacement=await gzipEncode(q.next);ck(await gzipDecode(q.replacement)===q.next,'gzip readback');changes.push({name:q.n,originalSHA:await sha(q.raw),candidateSHA:await sha(q.next),gzipReplacementSHA:await sha(Uint8Array.from(atob(q.replacement),c=>c.charCodeAt(0))),oldBytes:enc.encode(q.raw).byteLength,newBytes:enc.encode(q.next).byteLength});}
 const edits=[...leaves.values()].sort((a,b)=>b.start-a.start);let packed=entry;for(const q of edits)packed=packed.slice(0,q.start)+q.replacement+packed.slice(q.end);let inv=packed;for(const q of [...edits].reverse())inv=inv.slice(0,q.start)+q.encoded+inv.slice(q.start+q.replacement.length);ck(inv===entry,'complete packed inverse');modules.set(entryName,packed);
 const candidate=await rows(),changed=candidate.filter((q,i)=>q.sha!==original[i].sha),candidateFrame=full?await frame(candidate):null;ck(changed.length===3&&changes.length===8,'actual narrow scope');
 return {originalFrame,originalRoster:full?original:null,candidateRoster:full?candidate:null,candidateRosterSHA:full?await sha(JSON.stringify(candidate)+'\n'):null,candidateFrame,changed,leafChanges:changes,sourceOnly:true,mayDeploy:false,officialAcceptance:false,requiredMainModule:entryName,packedInverse:true};
}
function exactResult(o){if(JSON.stringify(o.changed)!==JSON.stringify(EXPECTED.changed)||JSON.stringify(o.leafChanges)!==JSON.stringify(EXPECTED.leafChanges))throw Error('candidate exact source mismatch');}
export async function stageR1262AForInspection({entry,scene,statistics}){
 const modules=new Map([['world63-map296-entry.mjs',entry],['pop-formal-current-activity-scene-readout-runtime.mjs',scene],['world63-statistics-runtime.mjs',statistics]]);
 const proof=await computeA(modules,CONFIG,false);exactResult(proof);return{modules,proof}; // incomplete roster explicitly not publication-ready
}
export async function prepareR1262A({originalModules,observed}){
 const p=exactR1262A;if(!(originalModules instanceof Map)||observed?.versionId!==p.versionId||observed?.deploymentId!==p.deploymentId||observed?.mainModule!==p.mainModule||observed?.percentage!==100||observed?.bindingCount!==p.bindingCount||observed?.bindingDigest!==p.bindingDigest||observed?.settingsDigest!==p.settingsDigest||observed?.runtimeDigest!==p.runtimeDigest||observed?.scriptEtag!==p.scriptEtag||observed?.keepOriginalAssets!==true)throw Error('exact actual original and metadata required');
 const modules=new Map(originalModules),proof=await computeA(modules,CONFIG,true);exactResult(proof);if(proof.candidateRosterSHA!==EXPECTED.candidateRosterSHA||JSON.stringify(proof.candidateFrame)!==JSON.stringify(EXPECTED.candidateFrame))throw Error('candidate full frame mismatch');return{modules,proof};
}
