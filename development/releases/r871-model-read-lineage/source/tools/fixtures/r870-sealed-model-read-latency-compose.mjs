// #1513/#1521 R870 read-only repair. Exact source inputs are existing live
// modules, not generated from unrelated branch. No write/deploy side effects.
import {createHash} from 'node:crypto';
export const ownerSteps=[
  [
    "const same=h=>h?.ok===true&&h.source==='formal-committed-processed-clock-v1'&&h.epochId===query.epochId&&",
    "const same=h=>h?.ok===true&&h.source==='formal-committed-model-read-head-v1'&&h.epochId===query.epochId&&"
  ],
  [
    "const h=await l2(effective);if(!active()||!same(h))return null;",
    "const readCommitted=async()=>{try{const row=await O1(effective.XILE_DB,M1);return k1(row)&&row.epochId===query.epochId&&row.epochAt===query.epochAt?{ok:true,source:'formal-committed-model-read-head-v1',epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,processedWorldMs:row.processedWorldMs}:null}catch{return null}};\n  // Historical sealed report is read-only: use the exact persisted world head,\n  // never require permission for current real-time activities or synthesize a clock.\n  const h=await readCommitted();if(!active()||!same(h))return null;"
  ],
  [
    "const report=await o2(archive,prefix+'reports/'+day,512*1024,p.reportHash,active);\n  if(!report||report.closedHash!==p.closedHash||report.worldVersion>p.worldVersion||\n   !E1(report,{...scope,processedWorldMs:cal.start+day*86400000}))return null;\n  const closed=await o2(archive,prefix+'national-life/'+query.root+'/'+day+'/complete',4*1024*1024,p.closedHash,active);",
    "const [report,closed]=await Promise.all([\n   o2(archive,prefix+'reports/'+day,512*1024,p.reportHash,active),\n   o2(archive,prefix+'national-life/'+query.root+'/'+day+'/complete',4*1024*1024,p.closedHash,active)]);\n  if(!report||report.closedHash!==p.closedHash||report.worldVersion>p.worldVersion||\n   !E1(report,{...scope,processedWorldMs:cal.start+day*86400000}))return null;"
  ],
  [
    "await R2(report.totals,report.rows)!==closed.publicHash||!active()||!same(await l2(effective))||!active())return null;",
    "await R2(report.totals,report.rows)!==closed.publicHash||!active()||!same(await readCommitted())||!active())return null;"
  ]
];
export const mainSteps=[
  [
    "new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000)})]);",
    "new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2500)})]);"
  ],
  [
    "now=Date.now,ttlMs=2000,timeoutMs=1000}={}){",
    "now=Date.now,ttlMs=2000,timeoutMs=2500}={}){"
  ],
  [
    "||!nat(timeoutMs)||timeoutMs>1000||!timeoutMs)return null;",
    "||!nat(timeoutMs)||timeoutMs>2500||!timeoutMs)return null;"
  ]
];
export const ownerPin={
  "active": [
    {
      "version_id": "bddf56fd-3e1b-4bec-ae95-fea759c490ae",
      "percentage": 100
    }
  ],
  "old": "0baed048e34b742ce4d03a855bc8205404c2387359689fdc635936885d2ac7e5",
  "candidate": "d23ad42f84a2f26384bdeb941d39343f2c5a63c4efe7a65ca7de6ca2f56da608",
  "core": "f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6",
  "bytes": 326986,
  "bindings": 16,
  "fullInverse": true
};
export const mainPin={
  "active": [
    {
      "version_id": "62293f60-6f10-4998-ad86-47ad84b30205",
      "percentage": 100
    }
  ],
  "main": "430e86ab48fcec9c03bad5315491b2197e66a729151ded668b0ff37e0eef009b",
  "old": "da4cf53bbfa1ac95ff58b6d425e0a2ecb9abeaaa7ac5c60403b8bbe93e8d9806",
  "candidate": "2051e3a999cdce2fcf5fc88f2c896b35731dda59b5ebb6e508d7d82c481946b5",
  "bytes": 491488,
  "bindings": 84,
  "modules": 58,
  "assets": 271,
  "fullInverse": true
};
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,[a,b])=>{if(s.split(a).length!==2)throw Error('exact source anchor mismatch');return s.replace(a,b)};
const apply=(s,steps,old,next)=>{if(sha(s)!==old)throw Error('parent changed');const out=steps.reduce(one,s);if(sha(out)!==next||[...steps].reverse().reduce((s,[a,b])=>one(s,[b,a]),out)!==s)throw Error('candidate/inverse mismatch');return out};
export function prepareR870ModelOwnerReadRepair({owner,core}){if(sha(core)!==ownerPin.core)throw Error('historical core changed');return {owner:apply(owner,ownerSteps,ownerPin.old,ownerPin.candidate),core,bindings:'inherit exactly',cron:'unchanged'};}
export function prepareR870StatisticsReadRepair(stats){return apply(stats,mainSteps,mainPin.old,mainPin.candidate);}
