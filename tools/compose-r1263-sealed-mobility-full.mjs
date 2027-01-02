// Exact R1263 existing public sealed activity feedback and optional mobility time source package.
import { stageR1263PublicSealedModelActivity, edits as sealedPairs } from './stage-r1263-public-sealed-model-activity.mjs';
import { stageR1263PopulationMobilityTime, mobilityTimePairs } from './stage-r1263-population-mobility-time.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}


export const exactSealedMobilityFull=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "requiredMainModule": "world63-map296-entry.mjs",
  "original": {
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "framed": 36913936
  },
  "results": [
    {
      "mode": "sealedActivityOnly",
      "frame": "0d871c7d274028234300a44ee0164f05f32b9354ea54c936cc60160b1ea240d6",
      "roster": "cd06b82b9a8fbefa5bc2e6f370ae2a6f4cd412516786790210c87bc5fd553b30",
      "framed": 36915231,
      "changed": [
        {
          "name": "world63-statistics-runtime.mjs",
          "bytes": 553595,
          "sha": "804bf77f5fde4cc2fd89052e74771d47c7e8a6842c7ff4039e9f0b34d09b7aed"
        }
      ]
    },
    {
      "mode": "sealedActivityAndMobility",
      "frame": "1e93251f9881333ad57c391bfb904ba2ff8a73166ebdb8d4bd6c366fd559f341",
      "roster": "539bfdd32b978d1c6ff15fb39564a77d276204bf481e33536339faa5dd8fa4ff",
      "framed": 36915052,
      "changed": [
        {
          "name": "world63-statistics-runtime.mjs",
          "bytes": 553416,
          "sha": "d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8"
        }
      ]
    }
  ],
  "bothOrders": true,
  "exactInverse": true
});
const baseline={version:'4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf',deployment:'ea276459-809b-482b-b8ab-b68c22863c9c',main:'world63-map296-entry.mjs',bindingCount:91,bindingDigest:'27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9',settingsDigest:'0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b',runtimeDigest:'bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86',etag:'aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81'};

const name='world63-statistics-runtime.mjs';
function apply(raw,ed){let next=raw;for(const p of ed){ck(next.split(p.old).length===2&&!next.includes(p.replacement),'unique exact source spans');next=next.replace(p.old,()=>p.replacement)}let inv=next;for(const p of [...ed].reverse()){ck(inv.split(p.replacement).length===2,'inverse unique');inv=inv.replace(p.replacement,()=>p.old)}ck(inv===raw,'exact inverse');return next}
export async function prepareR1263SealedMobilityFull({originalModules,observed}){
const p=baseline,x=exactSealedMobilityFull;ck(originalModules instanceof Map&&originalModules.size===72&&observed?.versionId===p.version&&observed?.deploymentId===p.deployment&&observed?.mainModule===p.main&&observed?.percentage===100&&observed?.bindingCount===p.bindingCount&&observed?.bindingDigest===p.bindingDigest&&observed?.settingsDigest===p.settingsDigest&&observed?.runtimeDigest===p.runtimeDigest&&observed?.scriptEtag===p.etag&&observed?.keepOriginalAssets===true,'exact original current metadata');const o=await summary(originalModules);ck(o.roster===x.original.roster&&o.frame===x.original.frame&&o.framed===x.original.framed,'actual original full frame');const original=originalModules.get(name),a=stageR1263PublicSealedModelActivity(original),b=stageR1263PopulationMobilityTime(original),c=apply(a,mobilityTimePairs);ck(c===apply(b,sealedPairs),'independent order equivalence');const results=[],options={};for(const [mode,source]of [['sealedActivityOnly',a],['sealedActivityAndMobility',c]]){const modules=new Map(originalModules);modules.set(name,source);const now=await summary(modules),changed=now.rows.filter((v,i)=>v.sha!==o.rows[i].sha);results.push({mode,frame:now.frame,roster:now.roster,framed:now.framed,changed});options[mode]=modules;}
const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,requiredMainModule:p.main,original:{frame:o.frame,roster:o.roster,framed:o.framed},results,bothOrders:true,exactInverse:true};ck(JSON.stringify(proof)===JSON.stringify(x),'exact pinned full source results');return{options,proof};}
