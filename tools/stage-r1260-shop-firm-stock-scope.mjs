import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const originalR1260ModernEntrySHA="50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724";
export const shopFirmStockLeaves=Object.freeze([
  {
    "leaf": "/city2d-enterprise.js",
    "originalSHA256": "bed607b1173b1abb42f73ea2569a0e7e1506fd3009cb0168cfe050e7fc5ff223",
    "candidateSHA256": "203f5757b6f908d64eba3b82841f47d3a29536c890b355b26174e5862522ded4",
    "inverseSHA256": "bed607b1173b1abb42f73ea2569a0e7e1506fd3009cb0168cfe050e7fc5ff223",
    "syntax": 0,
    "edits": [
      {
        "start": 3409,
        "end": 3640,
        "old": " const doorCounts=new Map();\n for(const q of eligible)doorCounts.set(q.index,(doorCounts.get(q.index)??0)+1);\n return chosen.map(q=>({...q,lowestKnown:lowest!==null&&q.price===lowest,\n  sharedInventory:doorCounts.get(q.index)>1}));",
        "replacement": " return chosen.map(q=>{\n  const firm=firms[q.index],registered=new Set((Array.isArray(firm?.sites)?firm.sites:[]).filter(n=>Number.isSafeInteger(n)&&n>=0).map(n=>frontage(q.city,n).id));\n  if(q.index===q.city*industries.length+q.sector)registered.add(address(q.city,q.sector).id);\n  return {...q,lowestKnown:lowest!==null&&q.price===lowest,sharedInventory:registered.size>1,stockScope:'firm-total',actualDoorStock:null};\n });",
        "originalSHA256": "c6f8c173318704d08a6449a39b047fda5c27bbce8af6a45be44056b855ea8938",
        "replacementSHA256": "34d06c8db754cae5389e79ed992fe027fc731fed6474b3ff36ad47166ea5b0c5"
      }
    ]
  },
  {
    "leaf": "/city2d.js",
    "originalSHA256": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
    "candidateSHA256": "2af0516518dfbdb1adbdc84bf7b45968380622b8bfb471ee9b0790717e934dbc",
    "inverseSHA256": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
    "syntax": 0,
    "edits": [
      {
        "start": 116498,
        "end": 116524,
        "old": "附近暂未找到仍在营业、有库存且设有可用入口的同类店。",
        "replacement": "附近暂未找到企业仍营业、有库存且通过门点检查的同类店。",
        "originalSHA256": "c5c33fb47ea75ac8530a543c131e1fdc82ba04374dc4cfe664f9306f5111980b",
        "replacementSHA256": "8d1db86d297597946ba7829e922c289905bdc790380bee7e75b6d441ee049996"
      },
      {
        "start": 116610,
        "end": 116623,
        "old": "附近已核同品有货最低报价 ",
        "replacement": "附近门点筛选范围内已核同品最低报价 ",
        "originalSHA256": "efab3a33158752e9237e6ba58f0f6677f93eeb7ead8faf87eda99f3c9711fbcd",
        "replacementSHA256": "4e18d05130d55345a24df5b0d9fb66701ce0099f818c7e891e59aab8ffd32bb7"
      },
      {
        "start": 116639,
        "end": 116667,
        "old": " 联邦币/份（限当前门点检查范围）；可自行选择其他门店。",
        "replacement": " 联邦币/份（企业有库存；门店可售量与实际步行路线尚待核实）；可自行选择其他门店。",
        "originalSHA256": "8d96f75e3f13bf95b10a81d713b969d4aafad9d78f6a02eb74bd939c6dee9f50",
        "replacementSHA256": "4a72ba6c4269e391cfbbb00b4a599c149250be65d7ef056885c85e5fa756a369"
      },
      {
        "start": 116675,
        "end": 116702,
        "old": "附近暂没有已核实的同品价格；仍可自行选择有库存的门店。",
        "replacement": "附近暂没有已核实的同品价格；仍可自行选择企业有库存的门点，实际门店供应由原柜台核对。",
        "originalSHA256": "4510a9f2f6c8aa22b3beebaffa30d9f1fffc93c09e978d4303ff6e3780115f2e",
        "replacementSHA256": "7dfa3f90ed7dfbd8dc70ec8a3b41c8c7639c49bdcdad1944fb5613f92bee092f"
      },
      {
        "start": 117908,
        "end": 117919,
        "old": " · 附近已核最低报价",
        "replacement": " · 已核最低报价（路线待核）",
        "originalSHA256": "e97a0050e5a5cf10377ea9a4b9b8c5c423336588cd8f5729787dd0eb9c8f2a27",
        "replacementSHA256": "1dd764a13c32ceb8cdf56eada19766c03b471b7ca6f3067906c227f2260a3219"
      },
      {
        "start": 117924,
        "end": 117992,
        "old": "+' · 余 '+other.stock+' 份'+(other.sharedInventory?' · 同企业分店共享库存':'');",
        "replacement": "+' · 企业总库存 '+other.stock+' 份 · 门店库存待核'+(other.sharedInventory?' · 多登记门点共用企业库存':'');",
        "originalSHA256": "0ff4f8857981e20baea59bace70c00095f5d5792fb83a3099bea1c5799bb1e20",
        "replacementSHA256": "dd77b3a14b3b2ccd36e58df71f08ac03bdb9d4dcab04cdf73de6acf870814776"
      }
    ]
  }
]);
export function stageR1260ShopFirmStockLeaf(leaf,raw){
 const plan=shopFirmStockLeaves.find(x=>x.leaf===leaf);if(!plan||typeof raw!=='string'||hash(raw)!==plan.originalSHA256)throw Error('wrong original leaf');
 let candidate=raw;for(const e of [...plan.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||hash(e.old)!==e.originalSHA256||hash(e.replacement)!==e.replacementSHA256)throw Error('original span mismatch');candidate=candidate.slice(0,e.start)+e.replacement+candidate.slice(e.end)}
 let inverse=candidate;for(const e of plan.edits){if(inverse.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse span mismatch');inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length)}
 if(inverse!==raw||hash(candidate)!==plan.candidateSHA256||hash(inverse)!==plan.inverseSHA256)throw Error('candidate/inverse mismatch');
 return {candidate,edits:plan.edits,originalSHA256:plan.originalSHA256,candidateSHA256:plan.candidateSHA256,inverseSHA256:plan.inverseSHA256};
}
