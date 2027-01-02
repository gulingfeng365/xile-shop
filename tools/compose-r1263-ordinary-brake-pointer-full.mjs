// Source-only full modern R1263 preparation; no deployment or game runtime.
import {stageR1263OrdinaryBrakePointer} from './stage-r1263-ordinary-brake-pointer.mjs';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true});
const unpack=async x=>dec.decode(await new Response(new Blob([Buffer.from(x,'base64')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>Buffer.from(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).toString('base64');
const main='world63-map296-entry.mjs',oldEntry='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d';
export const requiredBrakeObservation=Object.freeze({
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
export const expectedR1263BrakePointerFull=Object.freeze({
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
    "roster": "68ab5ab86908cb758a200798e9818e61d66bb2df20b4e2552918f67a1e96b106",
    "frame": "755057c3e0254e7984555ea11ceea5f7a9c599bf0ea7738ef11e6c17bb6f877d",
    "framed": 36914068,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918088,
        "sha": "9af0add777c1cc0de54ffacf0fde394d77f2e8566e755d12397bf124623a696b"
      }
    ]
  },
  "leaf": {
    "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
    "new": "3fc4eaaead6e513b651f6d8f02dbc32dd8b2ff5e576aba3ae887b90d67a2e24a",
    "oldBytes": 961683,
    "newBytes": 961940,
    "oldGzip": "b42012d5e05d0b00ab7db3a04fe3fce5e57d8716dfdcba3d2ffb238cc573e60f",
    "newGzip": "219dc6d2f6afd32089cce768b50849ac73360a71db18d0bf3d6ee71e256c1ca0",
    "oldGzipBytes": 311131,
    "newGzipBytes": 311231
  },
  "otherModulesUnchanged": 71,
  "otherPackedContentUnchanged": true,
  "completeInverse": true,
  "runtimeSourceSHA": "bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562",
  "assetRouting": "existing exact pathname lookup and private no-store headers"
});
function slot(entry,n){const tag=JSON.stringify('/'+n)+':"',i=entry.indexOf(tag);ck(i>=0&&entry.lastIndexOf(tag)===i,'unique actual packed '+n);const start=i+tag.length,end=entry.indexOf('"',start);ck(end>start,'actual packed extent');return{start,end,encoded:entry.slice(start,end)};}
function summary(mods){const rows=[...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(([name,v])=>({name,bytes:Buffer.byteLength(v),sha:sha(v)})),parts=rows.flatMap(r=>[Buffer.from(JSON.stringify([r.name,r.bytes,'application/javascript+module'])+'\n'),Buffer.from(mods.get(r.name))]);const frame=Buffer.concat(parts);return{rows,roster:sha(JSON.stringify(rows)+'\n'),frame:sha(frame),framed:frame.length};}
const pinSummary=x=>({roster:x.roster,frame:x.frame,framed:x.framed});
export async function stageR1263BrakePointerEntry(entry){
 const x=expectedR1263BrakePointerFull;ck(typeof entry==='string'&&sha(entry)===oldEntry,'exact real modern R1263 entry');
 const old=slot(entry,'city2d.js'),oldRaw=await unpack(old.encoded),staged=stageR1263OrdinaryBrakePointer(oldRaw),candidate=staged.city;
 const packed=await pack(candidate);ck(await unpack(packed)===candidate,'exact compressed/raw inverse');
 const next=entry.slice(0,old.start)+packed+entry.slice(old.end);
 ck(next.slice(0,old.start)+old.encoded+next.slice(old.start+packed.length)===entry,'original full exact packed inverse');
 const leaf={old:staged.originalSHA,new:staged.candidateSHA,oldBytes:staged.originalBytes,newBytes:staged.candidateBytes,oldGzip:sha(Buffer.from(old.encoded,'base64')),newGzip:sha(Buffer.from(packed,'base64')),oldGzipBytes:Buffer.from(old.encoded,'base64').length,newGzipBytes:Buffer.from(packed,'base64').length};
 ck(same(leaf,x.leaf)&&sha(next)===x.candidate.changed[0].sha&&Buffer.byteLength(next)===x.candidate.changed[0].bytes,'exact independently observed output pins');
 return{entry:next,city:candidate,leaf};
}
export async function prepareR1263BrakePointerFull({originalModules,observed}){
 const x=expectedR1263BrakePointerFull,p=requiredBrakeObservation;
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.entries(p).every(([k,v])=>observed?.[k]===v),'exact real current verified release metadata');
 const before=summary(originalModules);ck(same(pinSummary(before),x.original),'actual exact original 72 frame and roster');
 const runtime=originalModules.get('world63-map296-runtime.mjs');
 ck(sha(runtime)===x.runtimeSourceSHA&&runtime.includes('C.pathname.slice(f.prefix.length)')&&runtime.includes('...mM,"Content-Type"')&&runtime.includes('mM={"Cache-Control":"private, no-store"'),'exact original cache routing owner');
 const staged=await stageR1263BrakePointerEntry(originalModules.get(main)),modules=new Map(originalModules);modules.set(main,staged.entry);
 const after=summary(modules),changed=after.rows.filter((r,i)=>r.sha!==before.rows[i].sha);ck(same({...pinSummary(after),changed},x.candidate),'exact candidate full frame and only modern entry changed');
 return{modules,proof:x};
}
