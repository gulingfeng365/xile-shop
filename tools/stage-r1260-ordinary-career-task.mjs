import{createHash}from'node:crypto';const h=s=>createHash('sha256').update(s).digest('hex');export const r1260OrdinaryCareerTaskPlans=Object.freeze([
  {
    "module": "worker.js",
    "originalSHA256": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
    "candidateSHA256": "e656c3634184f07c2e7a5e64ca0ac394373369e7304ed1296bde00d6321b3581",
    "inverseSHA256": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
    "syntax": 0,
    "edits": [
      {
        "old": "function pt(e,t,n,r,o,i=[],s=null,a=null,A=null,l=!1,xileIssueInstances=false,xileHighwayContext=null){",
        "replacement": "function _xlOrdinaryCareerTaskR1260(n){return !!n&&(n.type===\"backup\"||n.type===\"duty\"&&![\"manufacturing-batch\",\"manufacturing-inspect\",\"manufacturing-release\",\"manufacturing-freight-offer\",\"manufacturing-freight-cancel\"].includes(n.op))}function _xlOrdinaryCareerSiteR1260(firm,work,spot,worldMs){return !!firm&&!!work&&spot?.vehicle===0&&typeof spot.room===\"string\"&&(Pe(firm,spot)===true||!!(work.post&&work.post.until>worldMs&&spot.room===\"street\"&&Math.hypot(spot.x-work.post.x,spot.y-work.post.y)<=265))}function pt(e,t,n,r,o,i=[],s=null,a=null,A=null,l=!1,xileIssueInstances=false,xileHighwayContext=null){",
        "start": 2204801,
        "end": 2204904,
        "originalSHA256": "cbd10a9713c1fbe0b4966b5a56609df87f0dc91deb79f163c4cd6b36907d5f83",
        "replacementSHA256": "58956bb68fb75df25d7b04a21ab31e5b8db1f2cd74e2ed55c45d429d6d1b7cc2"
      },
      {
        "old": "case\"backup\":{Y(m&&!m.done&&s0(u)&&u.cash>=h.pay),",
        "replacement": "case\"backup\":{Y(m&&!m.done&&s0(u)&&u.cash>=h.pay),l&&Y(o?._careerEvidence&&!!_xlCareerPresenceV1.startRecord(c,n.request,e.now,o._careerEvidence)&&_xlOrdinaryCareerSiteR1260(u,m,o,e.now),\"本次任务需要当前实际在岗或有效外勤地点，未提交任务或工资。\"),",
        "start": 2220036,
        "end": 2220086,
        "originalSHA256": "c4e3aa65a1b1c8513c9a9281ad31b6b1546ebc786d8930e70af105f9dc69161a",
        "replacementSHA256": "1ef61fbda7c679a352bd6e0bfbfaa150e6e5abccf18ff365835de275212756bf"
      },
      {
        "old": "Y(m&&!m.done&&s0(u)&&u.cash>=32+h.pay);const source=C7(e,u),",
        "replacement": "Y(m&&!m.done&&s0(u)&&u.cash>=32+h.pay);l&&_xlOrdinaryCareerTaskR1260(n)&&Y(o?._careerEvidence&&!!_xlCareerPresenceV1.startRecord(c,n.request,e.now,o._careerEvidence)&&_xlOrdinaryCareerSiteR1260(u,m,o,e.now),\"本次任务需要当前实际在岗或有效外勤地点，未提交任务或工资。\");const source=C7(e,u),",
        "start": 2221198,
        "end": 2221258,
        "originalSHA256": "d846de028fbdaf6c7f466a5e42480f72308d33028e5584cf446a71c9250f04a1",
        "replacementSHA256": "31dc7f97ea31f2efb632f88832a7efaeeee80dc909045084a09883b77bdc252e"
      },
      {
        "old": "_careerPulseEntry=null,careerStartFence=null;",
        "replacement": "_careerPulseEntry=null,careerStartFence=null,careerDutyFence=null;",
        "start": 2366506,
        "end": 2366551,
        "originalSHA256": "e4c701eaded29f0a56da946600b981739615834ca1dcd5456354dd01ebb64d75",
        "replacementSHA256": "96b833c8128ed57827fdc10737022c1d3d7cacede55268c10e6644de99dbe01f"
      },
      {
        "old": "n.type===\"start\"||n.type===\"pulse\"&&h.people[t]?.work)?`SELECT p.room,p.x,p.y,p.vehicle,p.seen",
        "replacement": "n.type===\"start\"||n.type===\"pulse\"&&h.people[t]?.work||_xlOrdinaryCareerTaskR1260(n)&&h.people[t]?.work)?`SELECT p.room,p.x,p.y,p.vehicle,p.seen",
        "start": 2379334,
        "end": 2379428,
        "originalSHA256": "47d2f1c40d6bd41a46e80a89705412ff896b764ecfba6b0ba0233391a1df0494",
        "replacementSHA256": "2dc88b7a71d1c6942afc22520cd6609eedebec0211ae12e6d03dedb9690fe01d"
      },
      {
        "old": "careerStartFence||(S._careerEvidence=null)),_mfgPresenceSnapshot&&",
        "replacement": "careerStartFence||(S._careerEvidence=null)),e[u2]===!0&&_xlOrdinaryCareerTaskR1260(n)&&h.people[t]?.work&&S&&_xlOrdinaryCareerSiteR1260(h.firms[h.people[t].firm],h.people[t].work,S,h.now)&&(S._careerEvidence=await _xlCareerPresenceV1.validate(t,h.people[t],S.careerEpoch,S,S.careerMark,Date.now(),d),careerDutyFence=S._careerEvidence?_xlCareerPresenceV1.startFence(t,h.people[t],S.careerEpoch,S,S.careerMark,S._careerEvidence):null,careerDutyFence||(S._careerEvidence=null)),_mfgPresenceSnapshot&&",
        "start": 2380665,
        "end": 2380731,
        "originalSHA256": "a5ea814d7b44b6cbcdb0695ef8e04693ba64e411d2be329e850e1abea439f32b",
        "replacementSHA256": "ab63c7ae0547040ff25bb81c20aedca4bf07a0bbaaba77ed7416f49c816aa722"
      },
      {
        "old": "??parkingFence??careerStartFence;try{if(_xile2053StagedFoot",
        "replacement": "??parkingFence??careerStartFence??careerDutyFence;try{if(careerDutyFence&&__g10QaReceiptFence1147!==careerDutyFence)throw new d0(\"本次任务现场证据发生冲突，未提交任务或工资。\");if(_xile2053StagedFoot",
        "start": 2390319,
        "end": 2390378,
        "originalSHA256": "7bff5c657290afd8ac145a81f75a926b58142b5f6bf05087e5a3619a8a50f93b",
        "replacementSHA256": "1af3ee18f39d520ca6d61a7970166c290df5a647b0cf6a612293dd634082223d"
      },
      {
        "old": "if(careerStartFence)throw new d0(\"实际工作地点位置已变化，未开始班次，请重新同步\");",
        "replacement": "if(careerDutyFence)throw new d0(\"实际工作地点位置已变化，未提交任务或工资；原班次已保留。\");if(careerStartFence)throw new d0(\"实际工作地点位置已变化，未开始班次，请重新同步\");",
        "start": 2391257,
        "end": 2391317,
        "originalSHA256": "e7dd74488b0613fed0c4f50772d6b59712490705d2b74796085ee15fe7285583",
        "replacementSHA256": "a77ab070cb0f7b3be39e1270df03ea5dc39163eeeb29b2d0fe9f1f26a5cdca28"
      }
    ]
  },
  {
    "module": "/city2d-society.js",
    "originalSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
    "candidateSHA256": "cf3736fea4c3ecb75deeb7387026ebe2d7811434dcb4427d82727fb65a4c7aa8",
    "inverseSHA256": "67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01",
    "syntax": 0,
    "edits": [
      {
        "old": "     if(!work.done&&!employer.supplied){",
        "replacement": "     if(formalCareerPay&&!work.done)el(box,'small','完成本班普通任务或维护须处于原工作地点或有效外勤点；短时离开不等于结束班次，实际位置同步和原工资审核仍由服务器办理。');\n     if(!work.done&&!employer.supplied){",
        "start": 310510,
        "end": 310550,
        "originalSHA256": "8c271ef583f741e15b648b35a4da04d2c4989f1cba4cb53ca2fb78cf8116c959",
        "replacementSHA256": "2ce1853a73cec0823e8e59a657f508627616a587d2d127264b6635e700fdb96d"
      }
    ]
  }
]);export function stageR1260OrdinaryCareerTask(module,raw){const p=r1260OrdinaryCareerTaskPlans.find(x=>x.module===module);if(!p||typeof raw!=='string'||h(raw)!==p.originalSHA256)throw Error('exact original required');let c=raw;for(const e of [...p.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||h(e.old)!==e.originalSHA256||h(e.replacement)!==e.replacementSHA256)throw Error('original span mismatch');c=c.slice(0,e.start)+e.replacement+c.slice(e.end)}let inv=c;for(const e of p.edits){if(inv.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}if(inv!==raw||h(c)!==p.candidateSHA256||h(inv)!==p.inverseSHA256)throw Error('candidate/inverse mismatch');return {candidate:c,...p}}