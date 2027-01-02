// Source-only complete standalone ordinary scope-wait promotion. Not a publisher.
import{scopeWaitEdit}from'./stage-r1263-ordinary-scope-wait-promotion.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const main='world63-map296-entry.mjs',city='city2d.js';
const originalEntry='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',candidateEntry='2005bef88efc1ad40757172b0ef1d67723bbd05dc6eb131a12ff6ca131a03c94',originalCity='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72',candidateCity='69d7c466a55a89a5279e540aee70ede22a15f924de762ccd0580579b6bfb6a47';
const originalFrame={roster:'db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158',frame:'0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8',framed:36913936};
const metadataPin={"versionId":"4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf","deploymentId":"ea276459-809b-482b-b8ab-b68c22863c9c","mainModule":"world63-map296-entry.mjs","percentage":100,"bindingCount":91,"bindingDigest":"27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9","settingsDigest":"0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b","runtimeDigest":"bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86","scriptEtag":"aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81","keepOriginalAssets":true};
const slot=(s,n)=>{const k=JSON.stringify('/'+n)+':"',i=s.indexOf(k);ck(i>=0&&s.lastIndexOf(k)===i,'unique packed '+n);const start=i+k.length,end=s.indexOf('"',start);return{start,end,encoded:s.slice(start,end)}};
function signedPin(entry){const marker='attachNational(prior,{...',start=entry.indexOf(marker)+marker.length,end=entry.lastIndexOf(',readRelease:');ck(start>=marker.length&&end>start,'exact original signed owner bundle');const p=JSON.parse(entry.slice(start,end)).bundle.pin;ck(p.revision==='xl-map-02-05f56dbbb7a3b6f9ac5af2f9'&&p.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&p.world==='YD'&&p.unitsPerMetre===24,'original signed map pin/frame');return JSON.stringify(p)}
async function prepareR1263ScopeWaitEntry(base){
 ck(await sha(base)===originalEntry,'exact original actual modern owner');const old=slot(base,city),raw=await unpack(old.encoded),{before,after}=scopeWaitEdit;ck(await sha(raw)===originalCity&&raw.split(before).length===2,'exact unique reviewed ordinary span');
 const next=raw.replace(before,()=>after);ck(next.split(after).length===2&&next.replace(after,()=>before)===raw&&await sha(next)===candidateCity,'full raw parent inverse');
 const encoded=await pack(next),entry=base.slice(0,old.start)+encoded+base.slice(old.end);ck(await unpack(encoded)===next&&signedPin(base)===signedPin(entry)&&entry.slice(0,old.start)+old.encoded+entry.slice(old.start+encoded.length)===base&&await sha(entry)===candidateEntry,'full packed inverse and unchanged signed pin');
 const detail={start:old.start,end:old.end,rawBefore:await sha(raw),rawAfter:await sha(next),encodedBefore:await sha(old.encoded),encodedAfter:await sha(encoded),rawBytes:enc.encode(next).length,encodedBytes:encoded.length,entrySHA:await sha(entry),entryBytes:enc.encode(entry).length,originalSpan:await sha(before),newSpan:await sha(after),inverse:true};
 return{entry,city:next,detail};
}
async function summary(mods){const rows=[];for(const [name,raw]of [...mods].sort((a,b)=>a[0].localeCompare(b[0],'en'))){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const heads=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+heads[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(heads[i],pos);pos+=heads[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos}}
const frameOf=x=>({roster:x.roster,frame:x.frame,framed:x.framed});
const expectedProof={
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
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
    "roster": "4176bf25ac523868cda61396e607d1dfef6a36af8ffc17d117c75d5986fa2fdc",
    "frame": "d239e0ac46433489fc1747f470422a7a20ace8d97feea7a79b5641bac5a2e3f4",
    "framed": 36914724,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918744,
        "sha": "2005bef88efc1ad40757172b0ef1d67723bbd05dc6eb131a12ff6ca131a03c94"
      }
    ]
  },
  "city": {
    "start": 1967550,
    "end": 2382394,
    "rawBefore": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
    "rawAfter": "69d7c466a55a89a5279e540aee70ede22a15f924de762ccd0580579b6bfb6a47",
    "encodedBefore": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
    "encodedAfter": "047394a1d7396518aeaecb37adb8a6a47da89059fc1584be6407597b0788a11d",
    "rawBytes": 964561,
    "encodedBytes": 415632,
    "entrySHA": "2005bef88efc1ad40757172b0ef1d67723bbd05dc6eb131a12ff6ca131a03c94",
    "entryBytes": 2918744,
    "originalSpan": "1282fc46b431b7a02f385fa6284355f5fc5abc9841c13831359e28d3ad97d4c1",
    "newSpan": "755d8c842498479d8d4053e24b19e7c24f8ac30f9a237eefc8c0572d62d8d10c",
    "inverse": true
  },
  "originalSignedMapUnchanged": true,
  "oldNewApiDependencies": 0,
  "unchangedOriginalModules": 71
};
async function prepareR1263ScopeWaitFull({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72&&Object.keys(metadataPin).every(k=>observed?.[k]===metadataPin[k]),'exact original immutable version and 91 bindings');const runtime=originalModules.get('world63-map296-runtime.mjs');
 ck(await sha(runtime)==='bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562'&&runtime.includes('mM={"Cache-Control":"private, no-store",Vary:"Cookie","X-Content-Type-Options":"nosniff"}')&&runtime.includes('if(cached?.packed===packed)')&&runtime.includes('if(observed.get(key)!==packed||!data'),'same original no-store content-keyed asset owner');
 const base=await summary(originalModules);ck(JSON.stringify(frameOf(base))===JSON.stringify(originalFrame),'original full exact artifact');
 const q=await prepareR1263ScopeWaitEntry(originalModules.get(main)),modules=new Map(originalModules);modules.set(main,q.entry);
 const out=await summary(modules),changed=out.rows.filter((r,i)=>r.sha!==base.rows[i].sha),unchanged=[...modules].filter(([n,v])=>v===originalModules.get(n)).length;ck(unchanged===71&&changed.length===1&&[...modules].every(([n,v])=>n===main||v===originalModules.get(n)),'only modern entry changed');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,metadata:observed,original:frameOf(base),candidate:{...frameOf(out),changed},city:q.detail,originalSignedMapUnchanged:true,oldNewApiDependencies:0,unchangedOriginalModules:unchanged};
 if(expectedProof)ck(JSON.stringify(proof)===JSON.stringify(expectedProof),'exact final immutable full proof');
 return{modules,proof};
}
export{prepareR1263ScopeWaitEntry,prepareR1263ScopeWaitFull,expectedProof};
