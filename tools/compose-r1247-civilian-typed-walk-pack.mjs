// Exact R1247 composition successor for typed same-trip walking continuation.
// #2386 and #2387 must both be verified independent source composers.
// No data, game runtime, bucket, owner permission or deployment work.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
export const r1247TypedWalkPackPins=freeze({
  "owner": {
    "parent": "f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655",
    "previous": "86e7dc8547dcdfcc23902d0c18bf5b758dbe504e166820eebcf2106c9b49e32e",
    "candidate": "a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8",
    "bytes": 2880060
  },
  "worker": {
    "parent": "6d8e388e286c2f1d1a5c85bd997915d9d8b7638e82cd9324f40f014277aaa8f1",
    "previous": "a398fac7b030b23d076b40f820084a0ff53985318921a63e4196d40fdf78dc36",
    "candidate": "d7afe5c0677eda26a712cf7f3291b23ea5321ecd8bff1a62af6b5ed5e598da85",
    "bytes": 5823878
  },
  "pins": {
    "/city2d.js": {
      "parent": "7dd591810804ef001758cfc97ea0f0d15b32c59ef71dee686494fd3773abf516",
      "candidate": "8b3b0c0ab593722e506943277d3e2d48d0f3bf646e7ea214e17fb98a152989f1",
      "packedParent": "d2c29998f445638fe7b5b68c1ebbbebcf971bd90d2a7c3c367d0b73b34710a31",
      "packedCandidate": "0ff5105cf907ee083d0679c36d636f46a906a196c17c38b61491a7d421f97bcf",
      "bytes": 959126,
      "range": [
        1942250,
        2354302
      ]
    },
    "/city2d-journey-guide.js": {
      "parent": "a0bfc568e24eb3065cbba7b8a51c00ba2441c5bec842c814ec77ae7560e52c74",
      "candidate": "12ce206453f8aecee32d74ba901bf430b4d223d210b80ed4a4fa959868836877",
      "packedParent": "e6d85e9c140c294a98437c78619a50fd165f1eed2ac76d8682809490787246ad",
      "packedCandidate": "7443c0f5d76d5e2a6c343c2a6135c21ff2217fc3caf55594e18aab06966263f8",
      "bytes": 46556,
      "range": [
        2399816,
        2420880
      ]
    },
    "/open-world.html": {
      "parent": "7cbc2a0201e88cdf28f0b88b7eebee0e720abc5df38aaa4a383cd20f823a9e96",
      "candidate": "bb5adde95c1a57affec2f984d4267a0d1255d7cc7eb3d2da93d8e3601e4fe5b3",
      "packedParent": "b950bae2232e4b73e1822fbb04255baa7ab8bc1bdd9529b25a4533c8ecb213cf",
      "packedCandidate": "ab7ccf97c0353f5098d584b73c1490404f29f23ecfc34887b8062e164865e89b",
      "bytes": 21294,
      "range": [
        3722127,
        3733823
      ]
    }
  },
  "walkCityRanges": [
    [
      609914,
      610117,
      118
    ],
    [
      608642,
      608692,
      470
    ],
    [
      608832,
      608944,
      200
    ],
    [
      610908,
      610995,
      370
    ],
    [
      669722,
      669940,
      3578
    ],
    [
      686576,
      686760,
      381
    ]
  ],
  "walkGuideRanges": [
    [
      1814,
      1945,
      207
    ],
    [
      4744,
      4940,
      227
    ],
    [
      5199,
      5338,
      148
    ],
    [
      5638,
      5682,
      58
    ],
    [
      6163,
      6236,
      87
    ],
    [
      7329,
      7373,
      636
    ]
  ],
  "independent": {
    "city": "6465fabfbf2bcf4c707c8f86df3bfeb0293f852f415c76d1483bba17a04c3a36",
    "guide": "12ce206453f8aecee32d74ba901bf430b4d223d210b80ed4a4fa959868836877"
  }
});
const sha=x=>createHash('sha256').update(x).digest('hex'),must=(x,m)=>{if(!x)throw Error('R1247 typed walk pack: '+m)};
function once(s,a,b,n=1){must(s.split(a).length===n+1,'exact anchor count');return s.split(a).join(b)}
function slot(module,path){
 const k='"'+path+'":"',s=module.indexOf(k)+k.length,e=module.indexOf('"',s),packed=module.slice(s,e),bytes=Buffer.from(packed,'base64');
 must(module.split(k).length===2&&s>=k.length&&e>s&&bytes.toString('base64')===packed,'unique canonical slot '+path);
 const d=gunzipSync(bytes,{maxOutputLength:2*1024*1024}),raw=new TextDecoder('utf-8',{fatal:true}).decode(d);
 must(Buffer.from(raw,'utf8').equals(d),'exact UTF8 '+path);return {s,e,packed,raw}
}
const owner='world63-map296-entry.mjs',worker='worker.js',citypath='/city2d.js',guidepath='/city2d-journey-guide.js',htmlpath='/open-world.html';
function applyEdits(src,edits,inverse=false){
 return (inverse?[...edits].reverse():edits).reduce((v,[a,b])=>once(v,inverse?b:a,inverse?a:b),src)
}
function checkRanges(src,edits,ranges){
 must(edits.length===ranges.length,'exact original edit count');
 for(const [i,[a,b]] of edits.entries()){
 const [start,end,length]=ranges[i];must(src.indexOf(a)===start&&src.lastIndexOf(a)===start&&src.slice(start,end)===a&&b.length===length,'exact original typed edit interval')
 }
}
// composePrevious is #2387 composeR1247CivilianMarketViewportPack.
// previousDependencies are its same exact original functions.
// composeWalk and walkSourceEdits are the #2386 exports from e5c9bae… .
export function composeR1247CivilianTypedWalkPack(original,{composePrevious,previousDependencies,composeWalk,walkSourceEdits}={}){
 const p=r1247TypedWalkPackPins,o=original?.[owner],w=original?.[worker];
 must(typeof o==='string'&&sha(o)===p.owner.parent&&typeof w==='string'&&sha(w)===p.worker.parent,'exact original owners');
 const prev=composePrevious(original,previousDependencies),entry=prev.modules[owner],main=prev.modules[worker];
 must(sha(entry)===p.owner.previous&&sha(main)===p.worker.previous,'exact previously verified pack');
 const old={};for(const [path,q] of Object.entries(p.pins)){const z=slot(path===htmlpath?main:entry,path);must(sha(z.raw)===q.parent&&sha(z.packed)===q.packedParent&&z.s===q.range[0]&&z.e===q.range[1],'exact prior slot '+path);old[path]=z}
 const originalCity=slot(o,citypath).raw,originalGuide=slot(o,guidepath).raw,ind=composeWalk({city:originalCity,guide:originalGuide}),edits=walkSourceEdits();
 must(ind.exactInverse===true&&sha(ind.city)===p.independent.city&&sha(ind.guide)===p.independent.guide&&old[guidepath].raw===originalGuide,'independent exact typed source');
 checkRanges(originalCity,edits.city,p.walkCityRanges);checkRanges(originalGuide,edits.guide,p.walkGuideRanges);
 must(applyEdits(originalCity,edits.city)===ind.city&&applyEdits(originalGuide,edits.guide)===ind.guide,'independent exact transforms');
 const joined=applyEdits(old[citypath].raw,edits.city);
 must(applyEdits(joined,edits.city,true)===old[citypath].raw,'typed changes disjoint from prior pack');
 const city=once(joined,"-obliqueCross1340-crossingwait-r872-v1';","-obliqueCross1340-crossingwait-r872-v1-typed-walk-"+sha(ind.guide).slice(0,12)+"';");
 const html=once(old[htmlpath].raw,'-street-order-retail-v1-r1247-bus-stride-park-market-viewport-'+sha(old[citypath].raw).slice(0,12)+'"','-street-order-retail-v1-r1247-bus-stride-park-market-viewport-typed-walk-'+sha(city).slice(0,12)+'"');
 const fresh={[citypath]:city,[guidepath]:ind.guide,[htmlpath]:html};
 let outEntry=entry,outMain=main;const changes=[];
 for(const [path,raw] of Object.entries(fresh)){const q=p.pins[path],packed=gzipSync(Buffer.from(raw),{level:6}).toString('base64'),before=old[path].packed;
 must(sha(raw)===q.candidate&&sha(packed)===q.packedCandidate&&Buffer.byteLength(raw)===q.bytes,'exact successor asset '+path);
 if(path===htmlpath)outMain=once(outMain,before,packed);else outEntry=once(outEntry,before,packed);changes.push({path,before,after:packed})
 }
 must(sha(outEntry)===p.owner.candidate&&sha(outMain)===p.worker.candidate,'exact final module hashes');
 const output=Object.freeze({[owner]:outEntry,[worker]:outMain});
 const rollback=next=>{
  let a=next[owner],b=next[worker];must(sha(a)===p.owner.candidate&&sha(b)===p.worker.candidate,'exact rollback candidate');
  for(const q of changes){if(q.path===htmlpath)b=once(b,q.after,q.before);else a=once(a,q.after,q.before)}
  must(a===entry&&b===main,'exact additional typed source inverse');
  const result=prev.rollback({[owner]:a,[worker]:b});must(result[owner]===o&&result[worker]===w,'entire actual R1247 inverse');return result
 };
 rollback(output);
 return {modules:output,rollback,previousModules:prev.modules,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,exactInverse:true})}
}
// Base plan from #2387 is generated directly over original verified modules.
// Retain its unchanged spans and exact replacement strings. Replace only the
// city/HTML source slots and add a disjoint original guide slot.
export function originalTypedWalkCoordinatePatchPlan(original,result,previousPlanFunction){
 const p=r1247TypedWalkPackPins,out=result.modules,prev=result.previousModules;
 must(sha(original[owner])===p.owner.parent&&sha(original[worker])===p.worker.parent&&sha(out[owner])===p.owner.candidate&&sha(out[worker])===p.worker.candidate,'exact plan original/target pins');
 const base=previousPlanFunction(original,prev),g0=slot(original[owner],guidepath),g1=slot(out[owner],guidepath);
 const plan=base.map(m=>({...m,candidateSha256:m.name===worker?p.worker.candidate:p.owner.candidate,edits:[...m.edits.map(e=>{
  const path=e.path;if(path!==citypath&&path!==htmlpath)return e;
  const replacement=slot(out[m.name],path).packed;return {...e,replacement,replacementSha256:sha(replacement)}
 }),...(m.name===owner?[{path:guidepath,start:g0.s,end:g0.e,beforeSha256:sha(g0.packed),replacement:g1.packed,replacementSha256:sha(g1.packed)}]:[])].sort((a,b)=>a.start-b.start)}));
 for(const m of plan){let i=0,copy='';const before=original[m.name];for(const e of m.edits){must(e.start>=i&&sha(before.slice(e.start,e.end))===e.beforeSha256&&sha(e.replacement)===e.replacementSha256,'disjoint original-coordinate plan');copy+=before.slice(i,e.start)+e.replacement;i=e.end}copy+=before.slice(i);must(copy===out[m.name]&&sha(copy)===m.candidateSha256,'exact final plan source')}
 return freeze(plan)
}
