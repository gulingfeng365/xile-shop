// Exact full immutable source-only R1263 private resident artwork continuity.
import { prepareR1263NativeAppearance } from './compose-r1263-native-roster-appearance.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}


export const exactAppearanceFull=Object.freeze({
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
    "roster": "db55fb99c543ddc6c0a92f3516bbac00dd360024ba54676489174de1adf95f81",
    "frame": "c8af1f4f3703c459542ec27b9f0eedf8ab5c52d4846d7d90cbc4ce6ae7f468fd",
    "framed": 36916656,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2920676,
        "sha": "17d9fd5a60a57921a20a523c82501471347866c66ffff38c15da1ec654c9dfc6"
      }
    ]
  },
  "leafCount": 3,
  "exactInverse": true
});
const baseline={version:'4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf',deployment:'ea276459-809b-482b-b8ab-b68c22863c9c',main:'world63-map296-entry.mjs',bindingCount:91,bindingDigest:'27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9',settingsDigest:'0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b',runtimeDigest:'bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86',etag:'aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81'};

export async function prepareR1263NativeAppearanceFull({originalModules,observed}){
const p=baseline,x=exactAppearanceFull;ck(originalModules instanceof Map&&originalModules.size===72&&observed?.versionId===p.version&&observed?.deploymentId===p.deployment&&observed?.mainModule===p.main&&observed?.percentage===100&&observed?.bindingCount===p.bindingCount&&observed?.bindingDigest===p.bindingDigest&&observed?.settingsDigest===p.settingsDigest&&observed?.runtimeDigest===p.runtimeDigest&&observed?.scriptEtag===p.etag&&observed?.keepOriginalAssets===true,'exact current original metadata');const o=await summary(originalModules);ck(o.roster===x.original.roster&&o.frame===x.original.frame&&o.framed===x.original.framed,'actual complete source proof');const a=await prepareR1263NativeAppearance(originalModules.get(p.main)),modules=new Map(originalModules);modules.set(p.main,a.entry);const now=await summary(modules),changed=now.rows.filter((v,i)=>v.sha!==o.rows[i].sha);const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,requiredMainModule:p.main,original:{roster:o.roster,frame:o.frame,framed:o.framed},candidate:{roster:now.roster,frame:now.frame,framed:now.framed,changed},leafCount:Object.keys(a.leaves).length,exactInverse:true};ck(JSON.stringify(proof)===JSON.stringify(x),'exact pinned full source result');return{modules,proof};}
