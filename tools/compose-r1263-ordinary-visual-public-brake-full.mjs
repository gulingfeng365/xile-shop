// Optional integrated ordinary-visual/public-readout/brake source composition, NOT a publisher.
// Exact parent-derived data plan only. No credentials, game, network, account or data writes.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join(''),ck=(x,m)=>{if(!x)throw Error(m)};
export const exactR1263OrdinaryVisualPublicBrake=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "metadata": {
    "versionId": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
    "deploymentId": "ea276459-809b-482b-b8ab-b68c22863c9c",
    "percentage": 100,
    "bindingCount": 91,
    "bindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
    "settingsDigest": "0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b",
    "runtimeDigest": "bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86",
    "scriptEtag": "aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81",
    "keepOriginalAssets": true
  },
  "originalRoster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
  "planSHA": "7e0a28ad8790b51b1577ed4978aba949a3b84a2d52aafd48fe954f1caf7b4577",
  "candidate": {
    "frame": "f7a3ccea8407b6e7c8bed1dd742646184cbec49f871aa32832f2d15d584a35b7",
    "roster": "5df04775c91866b8a38aa4b5f7111229d45abaa2547468bb8370a4882c12908e",
    "framed": 36927046,
    "changed": [
      {
        "name": "pop-formal-workforce-capacity-runtime.mjs",
        "bytes": 33712,
        "sha": "fc021247064a102b1d702dbc4cc2bd14b6b0ec0080a0ac9fe6ca4c53e8fefe16"
      },
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2929392,
        "sha": "6976c70ff67f36d3204e5d319928d5314d537f71a18f2d9fa9f1b9fc789a4d18"
      },
      {
        "name": "world63-statistics-runtime.mjs",
        "bytes": 553416,
        "sha": "d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8"
      }
    ]
  },
  "unchangedOtherModules": 68,
  "exactAllInverses": true,
  "owners": [
    {
      "name": "world63-map296-entry.mjs",
      "leaves": 12,
      "spans": 93
    },
    {
      "name": "worker.js",
      "leaves": 1,
      "spans": 4
    }
  ],
  "directSpans": [
    {
      "name": "pop-formal-workforce-capacity-runtime.mjs",
      "spans": 1
    },
    {
      "name": "world63-statistics-runtime.mjs",
      "spans": 17
    }
  ]
});
export const requiredMainModule='world63-map296-entry.mjs';
const originalFrame='0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8',originalFramed=36913936;
const unpack=async z=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(z),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pack=async t=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(t)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
function apply(raw,ed){let last=-1;for(const x of ed){ck(Number.isSafeInteger(x.start)&&Number.isSafeInteger(x.end)&&x.start>=last&&x.end>=x.start&&raw.slice(x.start,x.end)===x.old,'exact ordered nonoverlap original content');last=x.end}let out=raw;for(const x of [...ed].reverse())out=out.slice(0,x.start)+x.replacement+out.slice(x.end);let inv=out;for(const x of ed){ck(inv.slice(x.start,x.start+x.replacement.length)===x.replacement,'inverse exact span');inv=inv.slice(0,x.start)+x.old+inv.slice(x.start+x.replacement.length)}ck(inv===raw,'whole source inverse');return out}
export async function stageR1263OrdinaryVisualPublicBrakePlan({originalModules,planRaw}){
 const x=exactR1263OrdinaryVisualPublicBrake;ck(originalModules instanceof Map&&typeof planRaw==='string'&&await sha(planRaw)===x.planSHA,'exact parent-derived plan bytes');
 const plan=JSON.parse(planRaw);ck(plan.format==='r1263-ordinary-visual-public-brake-full-source-plan-v1'&&plan.sourceOnly===true&&plan.mayDeploy===false&&plan.officialAcceptance===false&&plan.owners.length===2&&plan.directModules.length===2,'exact source-only plan');
 const active=new Map(),names=new Set();for(const q of plan.owners){ck(!names.has(q.name),'unique owner');names.add(q.name);const old=originalModules.get(q.name);ck(typeof old==='string'&&await sha(old)===q.originalSHA&&enc.encode(old).length===q.originalBytes,'exact original packed owner '+q.name);const edits=[],seen=new Set();
  for(const t of q.slots){ck(!seen.has(t.name),'unique packed leaf');seen.add(t.name);const anchor=JSON.stringify('/'+t.name)+':"',i=old.indexOf(anchor),start=i+anchor.length,end=old.indexOf('"',start),z=old.slice(start,end);ck(i>=0&&old.lastIndexOf(anchor)===i&&end>start&&await sha(z)===t.oldPackedSHA,'exact original packed leaf '+t.name);const original=await unpack(z);ck(await sha(original)===t.oldRawSHA,'exact original raw leaf');const next=apply(original,t.edits),packed=await pack(next);ck(await sha(next)===t.newRawSHA&&await sha(packed)===t.newPackedSHA&&await unpack(packed)===next,'exact final leaf');edits.push({start,end,old:z,replacement:packed})}
  const next=apply(old,edits.sort((a,b)=>a.start-b.start));ck(await sha(next)===q.candidateSHA&&enc.encode(next).length===q.candidateBytes,'exact owner candidate');active.set(q.name,next)
 }
 for(const q of plan.directModules){ck(!names.has(q.name),'unique direct module');names.add(q.name);const old=originalModules.get(q.name);ck(typeof old==='string'&&await sha(old)===q.originalSHA&&enc.encode(old).length===q.originalBytes,'exact direct original');const next=apply(old,q.edits);ck(await sha(next)===q.candidateSHA&&enc.encode(next).length===q.candidateBytes,'exact direct candidate');active.set(q.name,next)}
 ck(active.size===4&&x.candidate.changed.every(r=>active.has(r.name)),'exact four changed source modules');for(const r of x.candidate.changed)ck(await sha(active.get(r.name))===r.sha&&enc.encode(active.get(r.name)).length===r.bytes,'exact final module pin');
 return active;
}
async function summary(mods){const rows=[];for(const name of [...mods.keys()].sort()){const raw=mods.get(name);ck(typeof raw==='string','immutable original module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const heads=rows.map(r=>enc.encode(JSON.stringify([r.name,r.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,r,i)=>n+r.bytes+heads[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(heads[i],pos);pos+=heads[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
export async function prepareR1263OrdinaryVisualPublicBrakeFull({originalModules,observed,planRaw}){
 const x=exactR1263OrdinaryVisualPublicBrake;ck(originalModules instanceof Map&&originalModules.size===72&&observed?.mainModule===requiredMainModule,'actual modern main and 72 originals');
 for(const [k,v]of Object.entries(x.metadata))ck(observed[k]===v,'exact original metadata '+k);
 const o=await summary(originalModules);ck(o.roster===x.originalRoster&&o.frame===originalFrame&&o.framed===originalFramed,'exact original full frame and roster');
 const changes=await stageR1263OrdinaryVisualPublicBrakePlan({originalModules,planRaw}),mods=new Map(originalModules);for(const [n,t]of changes)mods.set(n,t);const z=await summary(mods),changed=z.rows.filter((r,i)=>r.sha!==o.rows[i].sha);ck(JSON.stringify(changed)===JSON.stringify(x.candidate.changed)&&z.roster===x.candidate.roster&&z.frame===x.candidate.frame&&z.framed===x.candidate.framed,'exact final complete candidate');ck([...mods].filter(([n])=>!changes.has(n)).length===68&&[...mods].every(([n,r])=>changes.has(n)||originalModules.get(n)===r),'68 original modules untouched');
 return{modules:mods,proof:x};
}

