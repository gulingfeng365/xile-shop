// Exact R1263 source-only sparse local street artwork continuity, no formal NPC or game runtime.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
const getSlot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);return{n,start,end,encoded:entry.slice(start,end)}};


export const sparsePopulationEdits=Object.freeze([
  [
    "let mode=enabled?'live-v1':'off',packet=null,task=null,next=0,until=0,shown=0,hidden=true,screenEvaluated=false,last=null,recenterAt=Infinity;",
    "let mode=enabled?'live-v1':'off',packet=null,task=null,next=0,until=0,shown=0,hidden=true,screenEvaluated=false,lowDensity=false,last=null,recenterAt=Infinity;"
  ],
  [
    "const liveFallback=()=>enabled&&mode==='live-v1'&&!hidden&&\n   (!packet||now()>=until||packet.plans.length===0||screenEvaluated&&shown===0);",
    "// Local door-to-door artwork is not a sealed resident or an added formal person.\n // A sparse genuine screen (0–2) may retain its existing natural departures;\n // 3 holds the last decision, and 4+ drains new local trips. Never change\n // the original route proof, viewport, clock, packet cap or fetch cadence.\n const liveFallback=()=>enabled&&mode==='live-v1'&&!hidden&&\n   (!packet||now()>=until||packet.plans.length===0||screenEvaluated&&lowDensity);"
  ],
  [
    "task?.controller.abort();task=null;packet=null;last=null;next=until=shown=0;screenEvaluated=false;recenterAt=Infinity;",
    "task?.controller.abort();task=null;packet=null;last=null;next=until=shown=0;screenEvaluated=lowDensity=false;recenterAt=Infinity;"
  ],
  [
    "shown===0&&now()<until&&last&&",
    "lowDensity&&now()<until&&last&&"
  ],
  [
    "packet=q;screenEvaluated=!!emptyStillEvaluated;until=now()+15000;",
    "packet=q;screenEvaluated=!!emptyStillEvaluated;lowDensity=!!emptyStillEvaluated;until=now()+15000;"
  ],
  [
    "const changed=shown!==n;shown=n;screenEvaluated=evaluated;",
    "const changed=shown!==n;shown=n;screenEvaluated=evaluated;\n  lowDensity=evaluated&&Number.isSafeInteger(n)&&n>=0&&(n<=2||n===3&&lowDensity);"
  ],
  [
    "if(fallback&&screenEvaluated&&plans>0)return '附近有 '+plans+' 条已核实匿名模型路线，当前画面未绘制；显示原街区步行模型（非正式NPC在场记录）。';",
    "if(fallback&&screenEvaluated&&plans>0)return shown>0?'附近有 '+plans+' 条已核实匿名模型路线，画面内 '+shown+' 个；另保留独立街区步行模型（非正式NPC在场记录）。':'附近有 '+plans+' 条已核实匿名模型路线，当前画面未绘制；显示原街区步行模型（非正式NPC在场记录）。';"
  ],
  [
    " // plans. If no verified plan is actually in the current canvas, preserve\n // the existing local schedule only in live mode; never turn a frozen",
    " // plans. For a sparse actual screen preserve the existing local schedule\n // only in live mode; never turn a frozen"
  ],
  [
    "   // the last actual empty frame remains the last evaluated frame. Resetting\n   // it here briefly drains the existing local schedule and can permanently",
    "   // the last actual low-density decision remains the last evaluated frame.\n   // Resetting it here briefly drains the existing local schedule and can permanently"
  ],
  [
    "  // renderer has evaluated this packet may an empty canvas retain the\n  // existing local door-to-door artwork schedule. No additional server\n  // request or identity is introduced; a shown genuine plan immediately\n  // prevents NEW local departures and existing admitted trips drain.",
    "  // renderer has evaluated this packet may a sparse canvas retain the\n  // existing local door-to-door artwork schedule. No additional server\n  // request or identity is introduced; a sufficiently populated actual\n  // screen stops NEW local departures and existing admitted trips drain."
  ]
].map(Object.freeze));
export const exactSparsePopulation=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "actual": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
  "main": "world63-map296-entry.mjs",
  "modules": 72,
  "bindingCount": 91,
  "original": {
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "framed": 36913936
  },
  "candidate": {
    "frame": "9e84a786abe8d71fe7c9d9a2d515441602ed3d31aaa091014b3df6620f205c26",
    "roster": "370cfaae70d46a5e5633adb187ecf6dc599cc17ae6c43207f2bff283fae7a492",
    "framed": 36914356,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918376,
        "sha": "7a4e5fd2664cf4895dd55ee56217760eed65aff33ae8ffd5a842a67a3d56a6c2"
      }
    ]
  },
  "tag": "local-sparse-58fa331f54c0",
  "leaf": [
    {
      "name": "city2d-rebuild-population.js",
      "old": "6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628",
      "new": "58fa331f54c06bbe79e8c91990cc4d6345603b61a5744fa2cb09979872772042",
      "oldBytes": 19998,
      "newBytes": 20597,
      "gzip": "9085466b85bd2c64f82fd4cd5ea2b4d8116c6472ac92797e656ad0f33210e692"
    },
    {
      "name": "city2d-rebuild-access.js",
      "old": "4b55a8862252392c7cd6f2ec09e73fe1b182d4c5a52ad6bced5ae4c96cd8f0c5",
      "new": "f57a0d06fa38fba8e747604caf4d82afba18b8ee69dce55e263686070af70928",
      "oldBytes": 20078,
      "newBytes": 20123,
      "gzip": "f021029399e15918b57ad0d13c6c02af45350be3373698509cde3ed0e5edd92a"
    },
    {
      "name": "city2d-rebuild-game.js",
      "old": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "new": "96800c2352a4e45ac53a2b625ac1888d5efb203bbb4b802c379026d06951ea0e",
      "oldBytes": 61802,
      "newBytes": 61867,
      "gzip": "475f98769f3ade52a2c8ae6b08854999f65cef04496c46acabbf3e2e56789d24"
    },
    {
      "name": "city2d.js",
      "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "new": "0bd31b5e8a14582a0d35cee9750400e379c648dd3d92b0ec79354e06bb203fa6",
      "oldBytes": 961683,
      "newBytes": 961761,
      "gzip": "39f0caaa1c0378ad6678dbcc37e473857b9da1d8b148927c344cf23b8478f25b"
    }
  ],
  "sourceEdits": 10,
  "v12Compatible": true,
  "packedInverse": true
});
const metadata=Object.freeze({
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
});
function apply(s,e){let r=s;for(const[a,b]of e){ck(r.split(a).length===2,'unique span');r=r.replace(a,()=>b)}let inv=r;for(const[a,b]of [...e].reverse()){ck(inv.split(b).length===2,'unique inverse');inv=inv.replace(b,()=>a)}ck(inv===s,'whole leaf inverse');return r}
export function applySparsePopulation(source){return apply(source,sparsePopulationEdits)}
export async function stageR1263SparsePopulationEntry(entry){
 const p=exactSparsePopulation;ck(await sha(entry)==='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d','exact original entry');
 const slots={};for(const l of p.leaf){const q=getSlot(entry,l.name);q.raw=await unpack(q.encoded);ck(await sha(q.raw)===l.old,'exact original leaf');slots[l.name]=q}
 const pop=slots['city2d-rebuild-population.js'],a=slots['city2d-rebuild-access.js'],g=slots['city2d-rebuild-game.js'],c=slots['city2d.js'];
 pop.next=applySparsePopulation(pop.raw);
 const psha=await sha(pop.next),base='retail-current-model-v1-order-6a11b972e8f1',tag='local-sparse-'+psha.slice(0,12),edge=(name,t)=>"'./"+name+'?v='+t+"'";ck(tag===p.tag,'exact new tag');
 a.next=apply(a.raw,[[edge('city2d-rebuild-population.js','retail-current-model-v1'),edge('city2d-rebuild-population.js',base+'-'+tag)]]);
 const asha=await sha(a.next);g.next=apply(g.raw,[[edge('city2d-rebuild-population.js',base),edge('city2d-rebuild-population.js',base+'-'+tag)],[edge('city2d-rebuild-access.js','w63owner3-nation296-building-net-room-4b55a8862252'),edge('city2d-rebuild-access.js','w63owner3-nation296-building-net-room-4b55a8862252-'+tag+'-'+asha.slice(0,12))]]);
 const gsha=await sha(g.next),gc=c.raw.match(/'\.\/city2d-rebuild-game\.js\?v=[^']+'/g);ck(gc?.length===2,'two original city edges');c.next=apply(c.raw,gc.map(o=>[o,o.replace(/(&retry=1)?'$/,(_,r='')=>'-'+tag+'-'+gsha.slice(0,12)+r+"'")]));
 const patches=Object.values(slots);const leaf=[];for(const q of patches){q.replacement=await pack(q.next);ck(await unpack(q.replacement)===q.next,'gzip inverse');leaf.push({name:q.n,old:await sha(q.raw),new:await sha(q.next),oldBytes:enc.encode(q.raw).length,newBytes:enc.encode(q.next).length,gzip:await sha(q.replacement)})}
 ck(JSON.stringify(leaf)===JSON.stringify(p.leaf),'exact leaf pins');patches.sort((a,b)=>b.start-a.start);let out=entry;for(const q of patches)out=out.slice(0,q.start)+q.replacement+out.slice(q.end);
 let inv=out;for(const q of [...patches].reverse())inv=inv.slice(0,q.start)+q.encoded+inv.slice(q.start+q.replacement.length);ck(inv===entry&&await sha(out)===p.candidate.changed[0].sha,'full exact packed inverse');
 return{entry:out,leaves:Object.fromEntries(Object.values(slots).map(q=>[q.n,q.next])),originalPopulation:pop.raw};
}
export async function prepareR1263SparsePopulation({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.entries(metadata).every(([k,v])=>observed?.[k]===v),'exact original metadata and module count');
 const before=await summary(originalModules),p=exactSparsePopulation;ck(JSON.stringify({frame:before.frame,roster:before.roster,framed:before.framed})===JSON.stringify(p.original),'actual original full frame');
 const staged=await stageR1263SparsePopulationEntry(originalModules.get(p.main)),modules=new Map(originalModules);modules.set(p.main,staged.entry);
 const after=await summary(modules),changed=after.rows.filter((q,i)=>q.sha!==before.rows[i].sha);ck(JSON.stringify({frame:after.frame,roster:after.roster,framed:after.framed,changed})===JSON.stringify(p.candidate),'exact output full frame, 71 unchanged');return{modules,proof:p};
}
