import{createHash}from'node:crypto';const h=s=>createHash('sha256').update(s).digest('hex');
export const r1262HistoricalSceneReceiptPlans=Object.freeze([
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
  }
]);
export function stageR1262HistoricalSceneReceipt(module,raw){const p=r1262HistoricalSceneReceiptPlans.find(x=>x.module===module);if(!p||typeof raw!=='string'||h(raw)!==p.originalSHA256)throw Error('exact current source required');let v=raw;for(const e of [...p.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||h(e.old)!==e.originalSHA256||h(e.replacement)!==e.replacementSHA256)throw Error('source mismatch');v=v.slice(0,e.start)+e.replacement+v.slice(e.end)}let inv=v;for(const e of p.edits){if(inv.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse mismatch');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}if(inv!==raw||h(v)!==p.candidateSHA256)throw Error('candidate mismatch');return v}
