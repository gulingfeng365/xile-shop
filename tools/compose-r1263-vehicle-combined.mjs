// Optional source-only combined vehicle continuity and surface speed candidate.
import { prepareR1263B } from './compose-r1263-cabin-continuity-b.mjs';
import { prepareR1263StreetSpeed } from './compose-r1263-street-speed-continuity.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
const getSlot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);return{n,start,end,encoded:entry.slice(start,end)}};
export const expectedVehicleCombined=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "requiredMainModule": "world63-map296-entry.mjs",
  "original": {
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "framed": 36913936
  },
  "candidate": {
    "frame": "864a73716deea1b60aeef0239f8043721e1e4ad9b76efe19174c55e5aa247344",
    "roster": "a0abd9403da80a3fab32990c10fa91ed569160d19e50f16ba5e6a9d360fd41f2",
    "framed": 36915264,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2919284,
        "sha": "d9b70fba52def74a1e327518fb963e1b62cf9d0ac3a2ece1d6ae2d910219a3f4"
      }
    ]
  },
  "leaves": [
    {
      "name": "city2d.js",
      "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "new": "51fd9673624695661b213448f7fd8a32b09be1126d71fbd7c370d0f6f8f28d43",
      "bytes": 962778
    },
    {
      "name": "city2d-steering.js",
      "old": "853c9e93d1f3e6e9956e9eab344ffdf0d20b706092ca991f4e9313770cbcaa16",
      "new": "e9f48095e390959441b42b20c3aef7ee9bb64c4a3900e9dc5609e99c4ec1fc0b",
      "bytes": 11992
    },
    {
      "name": "city2d-rebuild-vehicle-resume.js",
      "old": "798699137d565acf6014ce37048ff662b935c2681624917ef574cab4ceedd3f9",
      "new": "e46f4d78eca611b7840aa8eb1cc45498f5ba2250bc13dff1fa87aa5511dc5b6d",
      "bytes": 12151
    }
  ],
  "packedInverse": true,
  "soleCacheEdgeCommutative": true
});
export async function prepareR1263VehicleCombined({originalModules,observed}){
 const [b,s]=await Promise.all([prepareR1263B({originalModules,observed}),prepareR1263StreetSpeed({originalModules,observed})]);const name='world63-map296-entry.mjs',orig=originalModules.get(name),be=b.modules.get(name),se=s.modules.get(name);
 const names=['city2d.js','city2d-steering.js','city2d-rebuild-vehicle-resume.js'],ol=names.map(n=>getSlot(orig,n)),bl=names.map(n=>getSlot(be,n)),sl=names.map(n=>getSlot(se,n));
 ck(ol[1].encoded===bl[1].encoded&&ol[2].encoded===sl[2].encoded,'disjoint source leaves');
 const before=await unpack(ol[0].encoded),bc=await unpack(bl[0].encoded),sc=await unpack(sl[0].encoded),a="'./city2d-steering.js?v=street-dr-2'",z="'./city2d-steering.js?v=street-dr-2-surface-continuity-e9f48095e390'";
 ck(before.split(a).length===2&&sc===before.replace(a,z)&&bc.split(a).length===2,'sole commuting speed cache edge');const city=bc.replace(a,z);ck(city.replace(z,a)===bc,'complete B inverse city');const newCity=await pack(city);ck(await unpack(newCity)===city,'gzip inverse city');
 const patches=ol.map((x,i)=>({...x,replacement:[newCity,sl[1].encoded,bl[2].encoded][i]})).sort((a,b)=>b.start-a.start);let out=orig;for(const x of patches)out=out.slice(0,x.start)+x.replacement+out.slice(x.end);let inverse=out;for(const x of [...patches].reverse())inverse=inverse.slice(0,x.start)+x.encoded+inverse.slice(x.start+x.replacement.length);ck(inverse===orig,'full packed inverse');
 const leaves=await Promise.all(names.map(async(n,i)=>({name:n,old:await sha(await unpack(ol[i].encoded)),new:await sha(await unpack(getSlot(out,n).encoded)),bytes:enc.encode(await unpack(getSlot(out,n).encoded)).length})));
 const modules=new Map(originalModules);modules.set(name,out);const prior=await summary(originalModules),after=await summary(modules),changed=after.rows.filter((x,i)=>x.sha!==prior.rows[i].sha);ck(changed.length===1&&changed[0].name===name,'only entry changed; 71 unchanged');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,requiredMainModule:name,original:{frame:prior.frame,roster:prior.roster,framed:prior.framed},candidate:{frame:after.frame,roster:after.roster,framed:after.framed,changed},leaves,packedInverse:true,soleCacheEdgeCommutative:true};ck(JSON.stringify(proof)===JSON.stringify(expectedVehicleCombined),'exact independently pinned combined source');return{modules,proof};
}