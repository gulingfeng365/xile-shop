// Exact R1263 source-only rebase of the reviewed R1260 ruler (#2687 V2).
import { edits, applyStreetMetricRuler } from './compose-r1260-street-metric-ruler.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
const getSlot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);return{n,start,end,encoded:entry.slice(start,end)}};
export const expectedR1263StreetRuler=Object.freeze({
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
    "frame": "e207a29020b91363877a5ba2313902adcc329a0287b684924e8b4d68765e6a88",
    "roster": "8b74e9ccb48c6305424d4ce92dceb42d067654b8a8c7b24804070adf41d8844d",
    "framed": 36914940,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918960,
        "sha": "643174308ebaa0e5bee55af78553a55bd7484549539d81ffe6b6f6c4e7a3f0a0"
      }
    ]
  },
  "leaf": {
    "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
    "new": "9b4569a3b97c495816073033af39608b00a12317e9515aac07d3f4f47a75aac7",
    "oldBytes": 961683,
    "newBytes": 963617,
    "gzip": "e7be0dcaea4a56efe9522ba6d859a67d90a1401edc7f60fd099120f5cbff2fcc"
  },
  "completeInverse": true,
  "otherModulesUnchanged": 71,
  "geometryInputs": {
    "city2d-orbit.js": {
      "sha": "570d33d3d4314a3bf3f8f38ba23807f508d6f13f11629d129d31a28734adb14e",
      "bytes": 44278,
      "packedOwner": "world63-map296-entry.mjs"
    },
    "city2d-projection.js": {
      "sha": "2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4",
      "bytes": 6332,
      "packedOwner": "world63-map296-entry.mjs"
    },
    "city2d-grid.js": {
      "sha": "cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e",
      "bytes": 2888,
      "packedOwner": "worker.js"
    }
  },
  "metricTests": {
    "cases": 175,
    "maxError": 9.769962616701378e-15,
    "invalid": 5,
    "unit": 0.041666666666666664,
    "drawer": true
  }
});
const requiredObservation=Object.freeze({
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
const main='world63-map296-entry.mjs',oldEntry='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export async function stageR1263StreetRulerEntry(entry){
 const expected=expectedR1263StreetRuler;ck(await sha(entry)===oldEntry,'exact immutable R1263 modern main');
 const slot=getSlot(entry,'city2d.js'),old=await unpack(slot.encoded);
 ck(edits.length===2&&await sha(old)===expected.leaf.old&&!old.includes('streetMetricRulerPlan'),'exact original and two reviewed spans');
 const next=applyStreetMetricRuler(old);
 let inverse=next;for(const e of [...edits].reverse()){ck(inverse.split(e.after).length===2,'unique reviewed inverse');inverse=inverse.replace(e.after,()=>e.before)}ck(inverse===old,'exact city inverse');
 const transport=old.match(/function travelling\(\)\{return !!\(([^)]+)\);?\}/)?.[1];ck(transport==='car||cab||cycleRide||passage||silverRide||streetTramRide||coastRide||bridgeRide||trainRide||roadTrip','all 10 original modes');
 const gz=await pack(next);ck(await unpack(gz)===next,'gzip inverse');
 const result=entry.slice(0,slot.start)+gz+entry.slice(slot.end);ck(result.slice(0,slot.start)+slot.encoded+result.slice(slot.start+gz.length)===entry,'exact packed inverse');
 const leaf={old:await sha(old),new:await sha(next),oldBytes:enc.encode(old).length,newBytes:enc.encode(next).length,gzip:await sha(Uint8Array.from(atob(gz),c=>c.charCodeAt(0)))};
 ck(same(leaf,expected.leaf)&&await sha(result)===expected.candidate.changed[0].sha,'exact output pins');return{entry:result,city:next,leaf};
}
export async function prepareR1263StreetRuler({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.entries(requiredObservation).every(([k,v])=>observed?.[k]===v),'exact reviewed version and metadata');
 const before=await summary(originalModules),expected=expectedR1263StreetRuler;ck(same({frame:before.frame,roster:before.roster,framed:before.framed},expected.original),'actual complete original 72 roster/frame');
 for(const [n,p]of Object.entries(expected.geometryInputs)){const q=await unpack(getSlot(originalModules.get(p.packedOwner),n).encoded);ck(await sha(q)===p.sha&&enc.encode(q).length===p.bytes,'exact metric source '+n)}
 const staged=await stageR1263StreetRulerEntry(originalModules.get(main)),modules=new Map(originalModules);modules.set(main,staged.entry);
 const after=await summary(modules),changed=after.rows.filter((x,i)=>x.sha!==before.rows[i].sha);ck(same({frame:after.frame,roster:after.roster,framed:after.framed,changed},expected.candidate),'exact output full frame and 71 unchanged');
 return {modules,proof:expected};
}
