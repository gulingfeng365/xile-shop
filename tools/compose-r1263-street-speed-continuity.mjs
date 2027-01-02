// Exact R1263 only, reuse reviewed #2657 ordinary surface speed continuity.
// Pure artifact preparation; no network, deployment or actual game execution.
export const exact=Object.freeze({
  "version": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
  "main": "world63-map296-entry.mjs",
  "original": {
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "framed": 36913936
  },
  "candidate": {
    "frame": "0f3a896caf5773bb45b756730223e68ffd045e47d41e94be0bebe10f531a2306",
    "roster": "2b257904ac53238b11709489b7bf1528ce5a423be6e7810d14f19f62f771b6a6",
    "framed": 36914340,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918360,
        "sha": "6300265ca6a3ad73a7b08aa1578955d6778111b4f12cc5a43aa57df8571b4a2e"
      }
    ]
  },
  "leaves": [
    {
      "name": "city2d-steering.js",
      "before": "853c9e93d1f3e6e9956e9eab344ffdf0d20b706092ca991f4e9313770cbcaa16",
      "after": "e9f48095e390959441b42b20c3aef7ee9bb64c4a3900e9dc5609e99c4ec1fc0b",
      "beforeBytes": 11126,
      "afterBytes": 11992,
      "gzip": "f53b861fcd3ea558e2e4921a8be171a073e50bff7d59f001ae982da1659369e8"
    },
    {
      "name": "city2d.js",
      "before": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "after": "60da485346a11dd308137885ec5c433a97ebd029885e7901e19c56b764a6f0f9",
      "beforeBytes": 961683,
      "afterBytes": 961715,
      "gzip": "651f2470bca61bb82393c6aad985458039902f415a7a198ddb4f0ea9d65b421c"
    }
  ],
  "oldEntry": "966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d",
  "bindingCount": 91,
  "bindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
  "runtimeDigest": "bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86",
  "settingsDigest": "0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b",
  "deployment": "ea276459-809b-482b-b8ab-b68c22863c9c",
  "etag": "aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81"
});
const edits=[
  {
    "start": 3023,
    "end": 3206,
    "before": "export function streetMotion(speed,dt,input,braking,limit,accel,heading){\n if(braking||input.brake||!input.strength)return roadMotion(speed,dt,false,braking||input.brake,limit,accel);",
    "after": "// The original highway integrator clamps its starting speed to the new\n// top. On the ordinary street only, a changed surface/cap must preserve\n// the actually reached speed and brake/coast through the excess before\n// rejoining that same original integrator. Collision and water owners\n// still reject/stop physical strides; this is not a new road permission.\nfunction streetReleaseOverNewLimit(speed,dt,brake,limit,accel){\n const cap=Math.max(0,limit);\n if(!(speed>cap))return roadMotion(speed,dt,false,brake,limit,accel);\n const elapsed=Math.max(0,dt),decel=brake?340:85;\n const part=Math.min(elapsed,(speed-cap)/decel),next=speed-part*decel;\n const distance=(speed+next)*part*.5;\n if(part>=elapsed)return {speed:next,distance};\n const tail=roadMotion(cap,elapsed-part,false,brake,limit,accel);\n return {speed:tail.speed,distance:distance+tail.distance};\n}\nexport function streetMotion(speed,dt,input,braking,limit,accel,heading){\n if(braking||input.brake||!input.strength)return streetReleaseOverNewLimit(speed,dt,braking||input.brake,limit,accel);"
  },
  {
    "start": 4155,
    "end": 4228,
    "before": "  const v=Math.min(speed,limit),t=Math.min(dt,Math.max(0,(v-cap)/decel));",
    "after": "  const v=Math.max(0,speed),t=Math.min(dt,Math.max(0,(v-cap)/decel));"
  }
];
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join(''),check=(x,m)=>{if(!x)throw Error(m)};
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const compress=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
export async function stageR1263StreetSpeedEntry(entry){
 check(await sha(entry)===exact.oldEntry,'exact current entry');const packed=[...entry.matchAll(/"\/([a-zA-Z0-9_.-]+\.js)":"([A-Za-z0-9+/=]+)"/g)];check(packed.length===181&&new Set(packed.map(m=>m[1])).size===packed.length,'unique JS asset scope');
 const getSlot=n=>{const x=packed.find(m=>m[1]===n);check(x,'missing slot');const prefix=JSON.stringify('/'+n)+':"',start=x.index+prefix.length;return{n,start,end:start+x[2].length,encoded:x[2]}};
 const s=getSlot('city2d-steering.js'),c=getSlot('city2d.js');s.raw=await unpack(s.encoded);c.raw=await unpack(c.encoded);let next=s.raw;for(const e of edits){check(next.split(e.before).length===2,'unique semantic anchor');next=next.replace(e.before,e.after)}let inv=next;for(const e of [...edits].reverse())inv=inv.replace(e.after,e.before);check(inv===s.raw,'semantic inverse');s.next=next;
 const a="'./city2d-steering.js?v=street-dr-2'",b="'./city2d-steering.js?v=street-dr-2-surface-continuity-e9f48095e390'";check(c.raw.split(a).length===2,'city exact cache anchor');c.next=c.raw.replace(a,b);check(c.next.replace(b,a)===c.raw,'cache inverse');
 const refs=[];for(const slot of packed){const raw=slot[1]===s.n?s.raw:slot[1]===c.n?c.raw:await unpack(slot[2]);const count=(raw.match(/\.\/city2d-steering\.js\?v=/g)||[]).length;if(count)refs.push({name:slot[1],count})}check(refs.length===1&&refs[0].name===c.n&&refs[0].count===1,'complete JS import closure');
 const rows=[s,c];const actual=[];for(const x of rows){x.replacement=await compress(x.next);check(await unpack(x.replacement)===x.next,'gzip inverse');actual.push({name:x.n,before:await sha(x.raw),after:await sha(x.next),beforeBytes:enc.encode(x.raw).length,afterBytes:enc.encode(x.next).length,gzip:await sha(Uint8Array.from(atob(x.replacement),c=>c.charCodeAt(0)))})}check(JSON.stringify(actual)===JSON.stringify(exact.leaves),'exact raw and compressed leaves');
 let result=entry;for(const x of rows.sort((a,b)=>b.start-a.start))result=result.slice(0,x.start)+x.replacement+result.slice(x.end);let restored=result;for(const x of [...rows].reverse())restored=restored.slice(0,x.start)+x.encoded+restored.slice(x.start+x.replacement.length);check(restored===entry&&await sha(result)===exact.candidate.changed[0].sha,'packed full inverse/current exact candidate');return{entry:result,city:c.next,steering:s.next,proof:{leaves:actual,refs,sourceOnly:true,mayDeploy:false,packedInverse:true}};
}
export async function prepareR1263StreetSpeed({originalModules,observed}){
 check(originalModules instanceof Map&&originalModules.size===72,'actual 72 modules');check(observed?.versionId===exact.version&&observed?.deploymentId===exact.deployment&&observed?.mainModule===exact.main&&observed?.percentage===100&&observed?.bindingCount===exact.bindingCount&&observed?.bindingDigest===exact.bindingDigest&&observed?.runtimeDigest===exact.runtimeDigest&&observed?.settingsDigest===exact.settingsDigest&&observed?.scriptEtag===exact.etag&&observed?.keepOriginalAssets===true,'exact current metadata');
 const modules=new Map(originalModules),before=await summary(modules);check(before.roster===exact.original.roster&&before.frame===exact.original.frame&&before.framed===exact.original.framed,'actual full original bytes');
 const staged=await stageR1263StreetSpeedEntry(modules.get(exact.main));modules.set(exact.main,staged.entry);const after=await summary(modules),changed=after.rows.filter((x,i)=>x.sha!==before.rows[i].sha);check(after.roster===exact.candidate.roster&&after.frame===exact.candidate.frame&&after.framed===exact.candidate.framed&&JSON.stringify(changed)===JSON.stringify(exact.candidate.changed),'exact full result/71 unchanged');return{modules,proof:{...staged.proof,original:exact.original,candidate:exact.candidate,requiredMainModule:exact.main}};
}
