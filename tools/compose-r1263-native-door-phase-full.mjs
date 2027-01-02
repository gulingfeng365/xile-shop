// Exact full immutable source-only R1263 private native door visual phase.
import { prepareR1263NativeDoorPhase } from './compose-r1263-native-door-phase.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}

export const expectedNativeDoorFull=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "requiredMainModule": "world63-map296-entry.mjs",
  "original": {
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "framed": 36913936
  },
  "candidate": {
    "roster": "d91b6d3d1ff3971a7cadf6fbdd34edb182946f81f41df6be9138f9709a274fb6",
    "frame": "8c64d16a96a8307a22bb597fc4e7625d6a2925b2fb26725e8fe0ed1389e3c9b4",
    "framed": 36917432,
    "changed": [
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2920996,
        "sha": "fded37ef7b1caff5eebd36fa606a384e379b85797a81153888606f425894b436"
      }
    ]
  },
  "leafCount": 5,
  "inverseExact": true
});
const baseline={version:'4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf',deployment:'ea276459-809b-482b-b8ab-b68c22863c9c',main:'world63-map296-entry.mjs',bindingCount:91,bindingDigest:'27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9',settingsDigest:'0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b',runtimeDigest:'bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86',etag:'aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81'};
export async function prepareR1263NativeDoorPhaseFull({originalModules,observed}){
const p=baseline,x=expectedNativeDoorFull;ck(originalModules instanceof Map&&originalModules.size===72&&observed?.versionId===p.version&&observed?.deploymentId===p.deployment&&observed?.mainModule===p.main&&observed?.percentage===100&&observed?.bindingCount===p.bindingCount&&observed?.bindingDigest===p.bindingDigest&&observed?.settingsDigest===p.settingsDigest&&observed?.runtimeDigest===p.runtimeDigest&&observed?.scriptEtag===p.etag&&observed?.keepOriginalAssets===true,'exact original current metadata');const o=await summary(originalModules);ck(o.roster===x.original.roster&&o.frame===x.original.frame&&o.framed===x.original.framed,'actual complete source frame');const a=await prepareR1263NativeDoorPhase({originalWorker:originalModules.get('worker.js'),originalEntry:originalModules.get(p.main)}),modules=new Map(originalModules);modules.set('worker.js',a.worker);modules.set(p.main,a.entry);const now=await summary(modules),changed=now.rows.filter((v,i)=>v.sha!==o.rows[i].sha);const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,requiredMainModule:p.main,original:{roster:o.roster,frame:o.frame,framed:o.framed},candidate:{roster:now.roster,frame:now.frame,framed:now.framed,changed},leafCount:Object.keys(a.leaves).length,inverseExact:true};ck(JSON.stringify(proof)===JSON.stringify(x),'exact full candidate and no additional modules');return{modules,proof};}
