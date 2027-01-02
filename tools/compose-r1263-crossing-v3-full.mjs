// Optional immutable R1263 #2840 V3 source-only crossing package. No publisher or game runtime.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(ok,m)=>{if(!ok)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
const main='world63-map296-entry.mjs',guide='city2d-rebuild-guide.js',city='city2d.js';
const expectedR1263CrossingV3={
  "metadata": {
    "versionId": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
    "deploymentId": "ea276459-809b-482b-b8ab-b68c22863c9c",
    "mainModule": "world63-map296-entry.mjs",
    "percentage": 100,
    "bindingCount": 91,
    "bindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
    "settingsDigest": "0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b",
    "runtimeDigest": "bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86",
    "scriptEtag": "aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81",
    "keepOriginalAssets": true
  },
  "explicitRuntime": {
    "digest": "f4362c6db884a36ffa310bf3fb9e7d9a5a9dc617e30aa4f699fccd4418452e12",
    "mainModule": "world63-map296-entry.mjs",
    "compatibilityDate": "2026-12-12",
    "flagCount": 0,
    "usageModel": "standard",
    "handlerCount": 2,
    "assetsPresent": true,
    "historicalDigestReferenceOnly": true
  },
  "original": {
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "framed": 36913936
  },
  "stage": {
    "commit": "ff97f71cdff60a587e65b7731a35ac8822d97ea7",
    "sha": "c4315fbbbd663b7f404079f889f91a534ca0d40e68fb052e31de3b8a6e9b35e1",
    "sourceMerged": "93d81a150583813dcabdfd98bf068b35d7a67204"
  },
  "originalEntry": "966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d",
  "leaves": {
    "guide": {
      "original": "c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037",
      "originalBytes": 33141,
      "candidate": "3ece41563490507a3b85fa256fb3a1a3c5a2c4fd0cfef49f1e70198e9d1da94d",
      "candidateBytes": 34016,
      "originalEncoded": "96f51b06f9cad26c9a3e3e4d59132a8250927fbbd1ddf3772661d9b7bde2e280",
      "candidateEncoded": "c47118bf9ef07e60db978cbbd1414bfe14b67a452fa4d002ec0a1fff5044a68f"
    },
    "city": {
      "original": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "originalBytes": 961683,
      "candidate": "81bfc70f162dcafdad81b0728e10ac47c5c94bd6baccd9a2a6d4817aaab8bb2e",
      "candidateBytes": 963243,
      "originalEncoded": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
      "candidateEncoded": "41a2b2fa54a7a09517d71ecbe671f4038b33dc38e6ed5613e2510a9d5064a74e"
    }
  },
  "standalone": {
    "roster": "b5ba2ade29c8c55cc4dad65e3dd5f31154bafadc9d827db1c617dd76c9f4e011",
    "frame": "044f82b125f5d157af1302e51bf53edb7910a2e30084b7be94ad947ddbf9730f",
    "framed": 36915064,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2919084,
        "sha": "0df8be556486f2f6d95649839cd1c017038fd751983aeb5eb1d7e6ff48919f0e"
      }
    ]
  },
  "prior2832": {
    "commit": "f496027391cc14116e6607695ac63aff4e123ff4",
    "roster": "921f3b3f121824a1dc5c818d4a89a63e5da045bff10b560df8582fc17bcbf8b2",
    "frame": "09cea53259102218a3e2984231accf78179ee0c1b4ee16c337d90a841cad33fc",
    "framed": 36929534,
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
        "bytes": 2931880,
        "sha": "80266da99c66eff2544e65ccb5120c02242341f8766fe34f76867ecac3f6922f"
      },
      {
        "name": "world63-statistics-runtime.mjs",
        "bytes": 553416,
        "sha": "d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8"
      }
    ],
    "citySHA": "d69e6f1370a3aaf965b4565f28b9e2b36a35801d7ab883e221fb5aa1f3661eca",
    "cityEncoded": "399b63f7b20d43510632d767d25637e488f3ee5b4e38d933826c56ff8585f770"
  },
  "combined": {
    "roster": "30646c646967dd6b9c8e7f48b3b7c882873824d91bacfa0a057eb3e7725f1141",
    "frame": "da47a419f9bc6bbf586e30edb057cded8a2af0adb08cbc178c06ed46b543a031",
    "framed": 36930718,
    "entry": {
      "name": "world63-map296-entry.mjs",
      "bytes": 2933064,
      "sha": "3a95246024ff63667de0ec6789b3aa895c0673e787cae239885c2b72e93db641"
    },
    "citySHA": "b000c09fa3760058a88cfda361115f148267dc1867a29ec1086276c30a7098be",
    "cityBytes": 968149,
    "cityEncoded": "891f8ffda9b2556483e5008f602027212d334e2a94cfc226ef1381d7fa8df74b"
  },
  "anchors": [
    {
      "id": 0,
      "originalStart": 181153,
      "priorStart": 181796,
      "beforeSHA": "c8a138f3a06fad30899f6bb1396892d959f56e4d48de77036d7702f85565ab11",
      "afterSHA": "2b2cd6920287760f6b478560527d0bf9abcd48019f73909b0b3b5c904b8f1ed9"
    },
    {
      "id": 1,
      "originalStart": 203786,
      "priorStart": 204429,
      "beforeSHA": "44e1924cc4f21eca214574c17bd146df40b09fb56f11e01deffa6de3e38617bb",
      "afterSHA": "20dfc56166bc13e92ac7d3d04aa1f6c97fbdf396a25e56fcfe6c83c142ee4ad5"
    },
    {
      "id": 2,
      "originalStart": 204345,
      "priorStart": 204988,
      "beforeSHA": "70350b40586cdfdf9c2df5113040bc92d1bc19a227304b493c54d9883820b1ee",
      "afterSHA": "cc65a7fe44c26d19de0ba6ae4e1327c324e7b274f3ea4911e3d7bcfd3790e17f"
    }
  ]
};
const P=expectedR1263CrossingV3;
const frameOnly=x=>({roster:x.roster,frame:x.frame,framed:x.framed});
const slot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);ck(end>start,'complete packed '+n);return{n,start,end,encoded:entry.slice(start,end)}};
const parts=(raw,edits,changed)=>{const spans=edits.map((e,i)=>{const value=changed?e.after:e.before,start=raw.indexOf(value);ck(start>=0&&start===raw.lastIndexOf(value),'unique source span '+i);return{id:i,start,end:start+value.length,value,replacement:changed?e.before:e.after}}).sort((a,b)=>a.start-b.start),pieces=[];let at=0;for(const x of spans){ck(x.start>=at,'nonoverlap source spans');pieces.push(raw.slice(at,x.start));at=x.end}pieces.push(raw.slice(at));return{spans,pieces}};
const join=(pieces,values)=>pieces.map((x,i)=>x+(values[i]??'')).join('');
async function stageEdits(raw){
 ck(typeof raw==='string'&&await sha(raw)===P.stage.sha,'exact independently reviewed V3 source');
 const literal=name=>{const pre='export const '+name+'='+String.fromCharCode(96),i=raw.indexOf(pre);ck(i>=0&&i===raw.lastIndexOf(pre),'one exact literal '+name);const a=i+pre.length,b=raw.indexOf(String.fromCharCode(96)+';',a);ck(b>=a,'complete stage literal');const s=raw.slice(a,b);ck(!s.includes(String.fromCharCode(96))&&!s.includes(String.fromCharCode(36)+'{')&&!s.includes(String.fromCharCode(92)),'literal unescaped source span');return s};
 const start='function steerPlannedFoot(a,b){';
 return{guide:[{before:literal('oldWait'),after:literal('newWait')},{before:'  return {follow,wait,priority};',after:'  return {follow,wait,priority,progress};'}],city:[{before:start,after:literal('trafficWaitHelper')+start},{before:literal('oldCaller'),after:literal('newCaller')},{before:literal('oldProgress'),after:literal('newProgress')}]};
}
function replaceLeaf(raw,edits){const a=parts(raw,edits,false),next=join(a.pieces,a.spans.map(x=>x.replacement)),b=parts(next,edits,true);ck(same(a.spans.map(x=>x.id),b.spans.map(x=>x.id))&&same(a.pieces,b.pieces)&&join(b.pieces,b.spans.map(x=>x.replacement))===raw,'whole source inverse; outside changed spans unchanged');return{next,a,b}}
async function replaceSlots(entry,raws){
 const list=Object.entries(raws).map(([n,r])=>({...slot(entry,n),raw:r})).sort((a,b)=>b.start-a.start);
 for(const p of list){p.replacement=await pack(p.raw);ck(await unpack(p.replacement)===p.raw,'gzip inverse '+p.n)}
 let out=entry;for(const p of list)out=out.slice(0,p.start)+p.replacement+out.slice(p.end);
 let inv=out;for(const p of [...list].reverse()){ck(inv.slice(p.start,p.start+p.replacement.length)===p.replacement,'reverse packed span');inv=inv.slice(0,p.start)+p.encoded+inv.slice(p.start+p.replacement.length)}ck(inv===entry,'whole packed inverse');
 return{entry:out,slots:await Promise.all(list.map(async p=>({name:p.n,original:await sha(p.encoded),candidate:await sha(p.replacement),start:p.start,end:p.end,candidateEncodedLength:p.replacement.length})))};
}
async function stageR1263CrossingV3Entry(originalEntry,stageSource){
 ck(await sha(originalEntry)===P.originalEntry,'exact immutable original packed entry');
 const e=await stageEdits(stageSource),gs=slot(originalEntry,guide),cs=slot(originalEntry,city),og=await unpack(gs.encoded),oc=await unpack(cs.encoded),g=replaceLeaf(og,e.guide),c=replaceLeaf(oc,e.city);
 for(const [raw,next,z,p]of [[og,g.next,gs.encoded,P.leaves.guide],[oc,c.next,cs.encoded,P.leaves.city]])ck(await sha(raw)===p.original&&enc.encode(raw).length===p.originalBytes&&await sha(z)===p.originalEncoded&&await sha(next)===p.candidate&&enc.encode(next).length===p.candidateBytes,'exact original and V3 leaf');
 const q=await replaceSlots(originalEntry,{[guide]:g.next,[city]:c.next});
 ck(await sha(q.entry)===P.standalone.changed[0].sha&&enc.encode(q.entry).length===P.standalone.changed[0].bytes&&q.slots.find(x=>x.name===guide).candidate===P.leaves.guide.candidateEncoded&&q.slots.find(x=>x.name===city).candidate===P.leaves.city.candidateEncoded,'actual measured standalone packed entry');
 return{entry:q.entry,guide:g.next,city:c.next,slots:q.slots,wholePackedInverse:true};
}
async function combineR1263CrossingV3With2832Entry(originalEntry,priorEntry,stageSource){
 const alone=await stageR1263CrossingV3Entry(originalEntry,stageSource),e=await stageEdits(stageSource),priorMain=P.prior2832.changed.find(r=>r.name===main);
 ck(await sha(priorEntry)===priorMain.sha&&enc.encode(priorEntry).length===priorMain.bytes,'exact #2832 parent packed entry');
 const og=slot(originalEntry,guide),pg=slot(priorEntry,guide),pcSlot=slot(priorEntry,city),oc=await unpack(slot(originalEntry,city).encoded),pc=await unpack(pcSlot.encoded);
 ck(og.encoded===pg.encoded&&await sha(pg.encoded)===P.leaves.guide.originalEncoded&&await sha(pcSlot.encoded)===P.prior2832.cityEncoded&&await sha(pc)===P.prior2832.citySHA,'actual unchanged guide and exact parent city');
 const a=parts(oc,e.city,false),b=replaceLeaf(pc,e.city),c=parts(alone.city,e.city,true);
 ck(a.spans.length===3&&same(a.spans.map(x=>x.id),b.a.spans.map(x=>x.id))&&a.spans.every((x,i)=>x.value===b.a.spans[i].value)&&same(a.pieces,c.pieces),'all three original crossing anchors intact');
 const anchors=await Promise.all(a.spans.map(async(x,i)=>({id:x.id,originalStart:x.start,priorStart:b.a.spans[i].start,beforeSHA:await sha(x.value),afterSHA:await sha(b.a.spans[i].replacement)})));
 ck(same(anchors,P.anchors)&&join(b.a.pieces,c.spans.map(x=>x.value))===b.next&&join(b.b.pieces,a.spans.map(x=>x.value))===pc,'exact source two orders and inverse');
 const q=await replaceSlots(priorEntry,{[guide]:alone.guide,[city]:b.next});
 ck(await sha(b.next)===P.combined.citySHA&&enc.encode(b.next).length===P.combined.cityBytes&&await sha(q.entry)===P.combined.entry.sha&&enc.encode(q.entry).length===P.combined.entry.bytes&&q.slots.find(x=>x.name===city).candidate===P.combined.cityEncoded&&q.slots.find(x=>x.name===guide).candidate===P.leaves.guide.candidateEncoded,'exact measured #2832 composition');
 return{entry:q.entry,guide:alone.guide,city:b.next,slots:q.slots,anchors,sourceBothOrdersSame:true,wholePackedInverse:true};
}
async function summary(modules){
 ck(modules instanceof Map&&modules.size===72&&[...modules].every(([n,r])=>typeof n==='string'&&typeof r==='string'),'exact 72 source module strings');
 const rows=await Promise.all([...modules].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;
 for(let i=0;i<rows.length;i++){const b=enc.encode(modules.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}
 return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size};
}
const changed=(a,b)=>b.rows.filter((r,i)=>r.sha!==a.rows[i].sha);
function observedCheck(observed,observedRuntimeDigest){
 ck(observed&&Object.keys(observed).length===Object.keys(P.metadata).length&&Object.entries(P.metadata).every(([k,v])=>observed[k]===v),'exact original 91-binding and active metadata');
 // Historical metadata runtimeDigest is a pin only; this distinct explicit
 // digest must come from actual current version/settings/script readback.
 ck(observedRuntimeDigest===P.explicitRuntime.digest,'explicit actual runtime shape');
}
const common={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,historicalRuntimeDigestNotRecomputed:true};
async function prepareR1263CrossingV3Full({originalModules,observed,observedRuntimeDigest,stageSource}){
 observedCheck(observed,observedRuntimeDigest);const before=await summary(originalModules);ck(same(frameOnly(before),P.original),'actual exact original module roster/frame');
 const q=await stageR1263CrossingV3Entry(originalModules.get(main),stageSource),modules=new Map(originalModules);modules.set(main,q.entry);
 const after=await summary(modules),delta=changed(before,after);
 ck(same(frameOnly(after),frameOnly(P.standalone))&&same(delta,P.standalone.changed)&&[...modules].every(([n,r])=>n===main||r===originalModules.get(n)),'exact standalone full roster/frame; other 71 unchanged');
 const inv=new Map(modules);inv.set(main,originalModules.get(main));ck([...inv].every(([n,r])=>r===originalModules.get(n)),'full original module inverse');
 return{modules,proof:{...common,metadata:observed,actualRuntimeDigest:observedRuntimeDigest,original:P.original,candidate:{...frameOnly(after),changed:delta},unchangedOtherModules:71,wholeModuleInverse:true,slots:q.slots,wholePackedInverse:q.wholePackedInverse}};
}
async function prepareR1263CrossingV3With2832Full({originalModules,prior2832Modules,observed,observedRuntimeDigest,stageSource}){
 observedCheck(observed,observedRuntimeDigest);const before=await summary(originalModules),prior=await summary(prior2832Modules);
 ck(same(frameOnly(before),P.original)&&same(frameOnly(prior),frameOnly(P.prior2832))&&same(changed(before,prior),P.prior2832.changed),'exact actual original and independently reviewed #2832 full parent');
 const q=await combineR1263CrossingV3With2832Entry(originalModules.get(main),prior2832Modules.get(main),stageSource),modules=new Map(prior2832Modules);modules.set(main,q.entry);
 const after=await summary(modules),delta=changed(prior,after),total=changed(before,after),expectedTotal=P.prior2832.changed.map(r=>r.name===main?P.combined.entry:r);
 ck(same(frameOnly(after),frameOnly(P.combined))&&same(delta,[P.combined.entry])&&same(total,expectedTotal)&&[...modules].every(([n,r])=>n===main||r===prior2832Modules.get(n)),'exact composition full roster/frame; only original 4 and prior 1 changed');
 const inv=new Map(modules);inv.set(main,prior2832Modules.get(main));ck([...inv].every(([n,r])=>r===prior2832Modules.get(n)),'full prior module inverse');
 return{modules,proof:{...common,metadata:observed,actualRuntimeDigest:observedRuntimeDigest,original:P.original,prior2832:{...frameOnly(prior),changed:P.prior2832.changed},candidate:{...frameOnly(after),changed:total},deltaVsPrior:delta,unchangedOtherModules:68,wholeParentModuleInverse:true,anchors:q.anchors,slots:q.slots,sourceBothOrdersSame:true,wholePackedInverse:true}};
}
export{expectedR1263CrossingV3,stageR1263CrossingV3Entry,combineR1263CrossingV3With2832Entry,prepareR1263CrossingV3Full,prepareR1263CrossingV3With2832Full};
