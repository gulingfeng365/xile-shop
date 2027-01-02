// Source-only complete R1263 modern public freight-door finder candidate. No parking authorization, write, deployment or gameplay.
import {freightPublicDoorEdits} from './stage-r1263-freight-public-door.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const main='world63-map296-entry.mjs',cityName='city2d.js',runtimeName='world63-map296-runtime.mjs';
const originalEntrySHA='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',originalWorkerSHA='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b',originalRuntimeSHA='bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562',originalCitySHA='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72',candidateCitySHA='6ea0170c36cea0665c862b50d56ea4772f9018a21a233cc66c282a3bd3d5b1ce';
function signedPin(entry){const marker='attachNational(prior,{...',start=entry.indexOf(marker)+marker.length,end=entry.lastIndexOf(',readRelease:');ck(start>=marker.length&&end>start,'exact original signed owner bundle');const pin=JSON.parse(entry.slice(start,end)).bundle.pin;ck(pin.revision==='xl-map-02-05f56dbbb7a3b6f9ac5af2f9'&&pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&pin.world==='YD'&&pin.unitsPerMetre===24,'original signed map pin/frame');return JSON.stringify(pin);}
const originalRoster={"roster":"db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158","frame":"0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8","framed":36913936},metadataPin={"versionId":"4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf","deploymentId":"ea276459-809b-482b-b8ab-b68c22863c9c","mainModule":"world63-map296-entry.mjs","percentage":100,"bindingCount":91,"bindingDigest":"27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9","settingsDigest":"0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b","runtimeDigest":"bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86","scriptEtag":"aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81","keepOriginalAssets":true};
const slot=(s,n)=>{const k=JSON.stringify('/'+n)+':"',i=s.indexOf(k);ck(i>=0&&s.lastIndexOf(k)===i,'unique original packed leaf');const start=i+k.length,end=s.indexOf('"',start);ck(end>start,'complete packed city span');return {start,end,encoded:s.slice(start,end)}};
function once(s,a,b){ck(typeof s==='string'&&s.split(a).length===2,'exact unique freight span');return s.replace(a,()=>b)}
function reverse(s,a,b){return once(s,b,a)}
async function prepareR1263FreightPublicDoorEntry(entry,worker){
 ck(await sha(entry)===originalEntrySHA&&await sha(worker)===originalWorkerSHA,'actual immutable modern/prior owners');
 const pin=signedPin(entry),old=slot(entry,cityName),raw=await unpack(old.encoded);ck(await sha(raw)===originalCitySHA&&enc.encode(raw).length===961683&&await sha(old.encoded)==='e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d','exact original city');
 let next=raw;ck(freightPublicDoorEdits.length===4,'exact reviewed four freight edits');for(const e of freightPublicDoorEdits)next=once(next,e.before,e.after);
 let inv=next;for(const e of [...freightPublicDoorEdits].reverse())inv=reverse(inv,e.before,e.after);
 ck(inv===raw&&await sha(next)===candidateCitySHA&&enc.encode(next).length===964379,'exact reviewed source and inverse');
 const encoded=await pack(next);ck(await unpack(encoded)===next,'exact gzip roundtrip');const candidate=entry.slice(0,old.start)+encoded+entry.slice(old.end),inverse=candidate.slice(0,old.start)+old.encoded+candidate.slice(old.start+encoded.length);ck(inverse===entry&&signedPin(candidate)===pin,'full packed inverse and original signed map unchanged');
 const a=slot(candidate,cityName);ck(a.start===old.start&&a.encoded===encoded&&candidate.slice(0,a.start)===entry.slice(0,old.start)&&candidate.slice(a.end)===entry.slice(old.end),'only one verified slot');
 const detail={name:cityName,start:old.start,end:old.end,originalRawSHA:await sha(raw),candidateRawSHA:await sha(next),originalEncodedSHA:await sha(old.encoded),candidateEncodedSHA:await sha(encoded),originalRawBytes:enc.encode(raw).length,candidateRawBytes:enc.encode(next).length,originalEncodedBytes:old.encoded.length,candidateEncodedBytes:encoded.length,reviewedSpans:freightPublicDoorEdits.length,exactInverse:true};
 return {entry:candidate,city:next,detail,sourceOnly:true,mayAuthorizePickup:false,exactPackedInverse:true};
}
async function summary(mods){const rows=[];for(const [name,raw]of [...mods].sort((a,b)=>a[0].localeCompare(b[0],'en'))){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const heads=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+heads[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(heads[i],pos);pos+=heads[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos}}
const expectedProof={
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "mayAuthorizePickup": false,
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
  "original": {
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "framed": 36913936
  },
  "candidate": {
    "roster": "f15b6486bc28898861f127f2dd8f3bbb8722619126f020efa360c82bbdee6b67",
    "frame": "47651fda1eb85be991ffd783c142af64fd17d61bdfc4fac5f96cf5b338f5b3df",
    "framed": 36914856,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918876,
        "sha": "65580a3382c669a0621d6149efd9c30db0f6a7f0bf173aa6515a5cf7882842af"
      }
    ]
  },
  "detail": {
    "name": "city2d.js",
    "start": 1967550,
    "end": 2382394,
    "originalRawSHA": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
    "candidateRawSHA": "6ea0170c36cea0665c862b50d56ea4772f9018a21a233cc66c282a3bd3d5b1ce",
    "originalEncodedSHA": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
    "candidateEncodedSHA": "5fc9a2f08fa241e1c96c297651fda2c86c12b726ad523314c842d6c71eb29ad9",
    "originalRawBytes": 961683,
    "candidateRawBytes": 964379,
    "originalEncodedBytes": 414844,
    "candidateEncodedBytes": 415764,
    "reviewedSpans": 4,
    "exactInverse": true
  },
  "parentRuntimeSHA": "bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562",
  "parentNoStore": true,
  "parentCacheUsesPackedContent": true,
  "originalSignedMapPin": "xl-map-02-05f56dbbb7a3b6f9ac5af2f9",
  "originalSignedManifestSHA": "306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27",
  "publicDoorOnly": true,
  "exactPackedInverse": true,
  "unchangedOtherModules": 71
};
async function prepareR1263FreightPublicDoorFull({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.keys(metadataPin).every(k=>observed?.[k]===metadataPin[k]),'actual original exact version/owner metadata');const originalRuntime=originalModules.get(runtimeName);
 ck(await sha(originalRuntime)===originalRuntimeSHA&&originalRuntime.includes('mM={"Cache-Control":"private, no-store",Vary:"Cookie","X-Content-Type-Options":"nosniff"}')&&originalRuntime.includes('if(Object.hasOwn(a,H)){let G=Y.method==="HEAD"?null:__xilePublicAssetBytes.body(H,a[H],')&&originalRuntime.includes('return new Response(G,{headers:{...mM,"Content-Type":')&&originalRuntime.includes('if(cached?.packed===packed)')&&originalRuntime.includes('if(observed.get(key)!==packed||!data'),'original no-store asset parent exact');
 const b=await summary(originalModules),original={roster:b.roster,frame:b.frame,framed:b.framed};ck(JSON.stringify(original)===JSON.stringify(originalRoster),'actual immutable full frame');
 const q=await prepareR1263FreightPublicDoorEntry(originalModules.get(main),originalModules.get('worker.js')),modules=new Map(originalModules);modules.set(main,q.entry);
 const a=await summary(modules),candidate={roster:a.roster,frame:a.frame,framed:a.framed,changed:a.rows.filter((x,i)=>x.sha!==b.rows[i].sha)};
 ck(candidate.changed.length===1&&candidate.changed[0].name===main&&[...modules].filter(([n,raw])=>n!==main&&raw===originalModules.get(n)).length===71,'only modern entry, 71 original exact modules');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,mayAuthorizePickup:false,metadata:observed,original,candidate,detail:q.detail,parentRuntimeSHA:await sha(originalRuntime),parentNoStore:true,parentCacheUsesPackedContent:true,originalSignedMapPin:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',originalSignedManifestSHA:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',publicDoorOnly:true,exactPackedInverse:q.exactPackedInverse,unchangedOtherModules:71};
 if(expectedProof)ck(JSON.stringify(proof)===JSON.stringify(expectedProof),'exact independent complete freight frame pinned');
 return {modules,proof};
}
export{prepareR1263FreightPublicDoorEntry,prepareR1263FreightPublicDoorFull,expectedProof};
