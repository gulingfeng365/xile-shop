// Optional exact read-only + road colour release composition. Reuse reviewed #2758/#2761, no source copying or upload.
import {prepareR1263CShoulder} from './compose-r1263-c-shoulder-optional.mjs';
import {stageR1263PopulationMobilityTime} from './stage-r1263-population-mobility-time.mjs';
const enc=new TextEncoder(),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
export const exact=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "original": {
    "sha": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "bytes": 36913936
  },
  "originalRoster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
  "candidate": {
    "sha": "26fd35df0f9be82538d04393528fc65265d550934647f778439bfa25a97d4d97",
    "bytes": 36914463
  },
  "roster": "01108958563d80cdefe0b20d882e32f7068a49abb26c245ee87f5ce1ff25366a",
  "changed": [
    {
      "name": "pop-formal-workforce-capacity-runtime.mjs",
      "bytes": 33712,
      "sha": "fc021247064a102b1d702dbc4cc2bd14b6b0ec0080a0ac9fe6ca4c53e8fefe16"
    },
    {
      "name": "world63-map296-entry.mjs",
      "bytes": 2918560,
      "sha": "7d9db0cec75fc75ef687b79c9b9b5f58128faf9040eb207a0b76f49d91d93d1d"
    },
    {
      "name": "world63-statistics-runtime.mjs",
      "bytes": 552121,
      "sha": "995459ca32036e04283df06a4e761eb97aae239f87f8a3789d2d36c0e68df45d"
    }
  ],
  "observed": {
    "versionId": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
    "main": "world63-map296-entry.mjs",
    "bindingCount": 91
  }
});
const rows=async modules=>{const out=[];for(const name of [...modules.keys()].sort()){const b=enc.encode(modules.get(name));out.push({name,bytes:b.length,sha:await sha(b)})}return out};
const frame=async(modules,roster)=>{const total=roster.reduce((n,q)=>n+enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n').length+q.bytes,0),buf=new Uint8Array(total);let at=0;for(const q of roster){const h=enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n'),b=enc.encode(modules.get(q.name));buf.set(h,at);at+=h.length;buf.set(b,at);at+=b.length}return{sha:await sha(buf),bytes:total}};
export async function prepareR1263CShoulderMobility({originalModules,observed,material}){
 const base=await rows(originalModules);if(base.length!==72||await sha(JSON.stringify(base)+'\n')!==exact.originalRoster||JSON.stringify(await frame(originalModules,base))!==JSON.stringify(exact.original))throw Error('actual immutable original');
 const prior=await prepareR1263CShoulder({originalModules,observed,material});
 const modules=new Map(prior.modules),name='world63-statistics-runtime.mjs';
 if(modules.get(name)!==originalModules.get(name))throw Error('unexpected stats overlap');
 modules.set(name,stageR1263PopulationMobilityTime(originalModules.get(name)));
 const roster=await rows(modules),f=await frame(modules,roster),changed=roster.filter((x,i)=>x.sha!==base[i].sha);
 if(JSON.stringify(changed)!==JSON.stringify(exact.changed)||JSON.stringify(f)!==JSON.stringify(exact.candidate)||await sha(JSON.stringify(roster)+'\n')!==exact.roster)throw Error('actual exact candidate frame');
 return{modules,proof:{...exact,originalCombination:prior.proof,unchangedOtherModules:69,officialAcceptance:false}};
}
