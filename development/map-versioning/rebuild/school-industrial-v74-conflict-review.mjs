// Static source plan-grid comparison only, not real construction/collision/road/land evidence.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const decode=b64=>gunzipSync(Buffer.from(b64,'base64')).toString('utf8');
export const sourcePins=Object.freeze({
  "primary": {
    "school": {
      "path": "development/map-versioning/rebuild/evidence/school-multiparcel-v74-priority-national-summary.json",
      "ref": "71378114318ef05daed92cfdc91370585f9b8630",
      "sha": "d85bb5ed268b59cb4f56576e8fa19c7f9eecf7b9ca67b47c637759d9e794b270"
    },
    "industry": {
      "path": "development/map-versioning/rebuild/evidence/industrial-current-rail-reservation-overlay-v1.json",
      "ref": "ca614232ff0373e7f7f8001c9fdf6bc66fc1f2d9",
      "sha": "2e278c30332365c5b2a84c9c59531d1d30ce9b00eac913c4c0f48b0a05ceb327"
    },
    "shared": {
      "path": "development/map-versioning/rebuild/evidence/shared-industry-current-reservations-v2.json",
      "ref": "83732d22e79d1e58468ac5016ad479ce39f3a28c",
      "sha": "fff846708f097f9d31de8a435dd2a7018957830d5bf4ca0c419071a204354291"
    },
    "expansion": {
      "path": "development/map-versioning/rebuild/evidence/industrial-designated-expansion-current-v1.json",
      "ref": "ad55073ff768d7a8055044f7c6749662d507c341",
      "sha": "455159fdfc98a1f57be7e36992f0f909dbe83515245bee1c838fb8202277aa68"
    }
  },
  "ownerManifest": {
    "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/manifest.json",
    "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea",
    "sha": "af560ca8c8883a7b8d0d7038bc4e79fdc8413f488576a5b3c2f46155788d3c40"
  },
  "partitions": [
    {
      "state": "BC",
      "districts": 20,
      "raw": "5c767d1f8d6e608d8f5cc072ba281befda674e9297ad9f9b5366c8d8fc4426a9",
      "decoded": "069eb267104360aab193f2183c8dcb5aa09823088a585d81df23e930cde82e24",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/BC.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "CG",
      "districts": 27,
      "raw": "9dfdce31e7cc2c42c4878db1fab7363fc6780e0dbd0e584a2fc879784f2d7a22",
      "decoded": "0024fded058cfbc3c31e9b4936f1d1f27aefee26f12a6afe581a534fbbd142fe",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/CG.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "FY",
      "districts": 24,
      "raw": "e2fcd8de39ad3f429874bcaa00ed6c1a0c055b196b52bcfedf9a1bf27d120341",
      "decoded": "594ffe6288eacf27527d233fb6456566be6fe4aa0d48df40203a6ad97e6bf8b7",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/FY.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "HT",
      "districts": 27,
      "raw": "f4248148b72d85856d1375aa36423eae2897e41f9922e2b1b461a7ccccc6a3ce",
      "decoded": "811f6e158cf5392625829608fd47f8c3477c68d079b4ca02633588099997adb8",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/HT.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "JC",
      "districts": 27,
      "raw": "0155a03b4a4aa4b1253aa01f30a921e49223ae262f0c25a2a3e64bb3834f87dd",
      "decoded": "1b634b7e1b5f1bcce2ba87fdbd56b4f97f7e985ee1c48b9628073bf59568071b",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/JC.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "JH",
      "districts": 24,
      "raw": "ba23b25cc7661df6e151b92b97530ada30a3827f8f943cb2fb33d99ab417b13b",
      "decoded": "a368bfa35c7c1b67f468f5092e60c4d8b2ab2106a597e0e517f0a1546414eb6d",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/JH.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "QL",
      "districts": 24,
      "raw": "12fa013315322ccc8f12ac73b2ae11a03fdf7c61f99847dd841f16c151fbf167",
      "decoded": "618f54a02894fdbe2575f3de29d7bd0984862be4f9c043d8d620858038483df9",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/QL.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "SY",
      "districts": 24,
      "raw": "8438b20b5698d98c38e6b1077fc9e6cecff06901faff3c2d490cc485690e6fcd",
      "decoded": "a17169d3c4630c7a8a6542bc42948203329b3ca5d7d14f132d112527c823e574",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/SY.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "XL",
      "districts": 27,
      "raw": "a30d3b85c859a2ef317b53708a9750e7aedb513346a5edb3960395061d261147",
      "decoded": "52d93ee242f6123efc40992f9e1f30fcad3d9b486b163e895d9b83d98ebdee12",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/XL.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "XL2",
      "districts": 24,
      "raw": "cc4ee09ad9d5c69a2459261869f287e22fce6a9119908cf88f655eb9972397e8",
      "decoded": "037976d7cd47dcba8b1b9e4c3ac619057093bdcf387d29012e2c88e5d124c974",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/XL2.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    },
    {
      "state": "YJ",
      "districts": 24,
      "raw": "575f6dc5f0787955a6d9d0514efc1e1369a05ea0bd7392c275d0ac3481f48b53",
      "decoded": "8c341e956a49b8c0da94040b2df2fe244bd72eda1db590507934c6610ae10a2b",
      "path": "development/map-versioning/rebuild/evidence/industrial-candidate-owner-index-v1/YJ.json",
      "ref": "3142d0f74ff6dd1139b9672da2de98fd27a463ea"
    }
  ],
  "changes": [
    {
      "path": "development/map-versioning/rebuild/evidence/industrial-annex-school-reconcile-v1.json",
      "ref": "d209b3e24bacc79fed3dd3a6b98dc558fea24a7c",
      "sha": "c6157f889b216eda4e9a133d1330075ff0ef76d007934b77e2868d35337c2c1d",
      "key": "industrial-annex-school-reconcile-v1.json"
    },
    {
      "path": "development/map-versioning/rebuild/evidence/industrial-annex-school304-reconcile-v1.json",
      "ref": "d209b3e24bacc79fed3dd3a6b98dc558fea24a7c",
      "sha": "0047f5571607521686420411f4ead5a84f2672941021eb2b12d616e8fa0131c7",
      "key": "industrial-annex-school304-reconcile-v1.json"
    },
    {
      "path": "development/map-versioning/rebuild/evidence/factory-annex-rail-campus-repair-v2.json",
      "ref": "d209b3e24bacc79fed3dd3a6b98dc558fea24a7c",
      "sha": "bc6614e5942f8ddc3d4acc0417e71ead6edbc8d4305ab0b1d83d77b1e20126aa",
      "key": "factory-annex-rail-campus-repair-v2.json"
    },
    {
      "path": "development/map-versioning/rebuild/evidence/legacy-factory-serial-continuation-v1.json",
      "ref": "a290615dd31131e6b8ec9d1ce0d867326671987c",
      "sha": "4ae179ad51d468373eb05fac47c6aa0397e9a521e9cfe937e9c8d0696a98a679",
      "key": "legacy-factory-serial-continuation-v1.json"
    },
    {
      "path": "development/map-versioning/rebuild/evidence/freight-terminal-annex-plan-v3.json",
      "ref": "d209b3e24bacc79fed3dd3a6b98dc558fea24a7c",
      "sha": "07e3a56145e819ea562119006a82b7037df3bd7feaffeb1bd47d45964752c6f3",
      "key": "freight-terminal-annex-plan-v3.json"
    },
    {
      "path": "development/map-versioning/rebuild/evidence/shared-industry-rail-contact-owners-v1.json",
      "ref": "83732d22e79d1e58468ac5016ad479ce39f3a28c",
      "sha": "e6e2204f59d30800b93e56d34ce7ecf631dd78d986e06ae55ca21ae199328ff4",
      "key": "shared-industry-rail-contact-owners-v1.json"
    }
  ]
});
const requireExact=(raw,pin)=>{if(typeof raw!=='string'||sha(raw)!==pin)throw Error('exact source pin mismatch');return JSON.parse(raw)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),id=(d,q)=>d+'/'+q.join(',');
const qr=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[2]>0&&q[3]>0;
const group=(r)=>r.flatMap(([district,qs])=>qs.map(q=>({district,q})));
function overlap(school,layers){
 const results=[];
 for(const [kind,list] of layers){
  const bins=new Map(),keys=new Set();
  for(const f of list){const q=f.q,k=id(f.district,q);if(!qr(q)||keys.has(k))throw Error('invalid duplicate industrial reservation');keys.add(k);for(let i=q[0];i<=q[0]+q[2];i++)for(let j=q[1];j<=q[1]+q[3];j++){const key=i+','+j;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(f)}}
  const hits=[],edges=[];
  for(const r of school){const q=r.q;if(!qr(q))throw Error('invalid school component grid');const seen=new Set();
   for(let i=q[0];i<=q[0]+q[2];i++)for(let j=q[1];j<=q[1]+q[3];j++)for(const f of bins.get(i+','+j)||[]){const k=id(f.district,f.q);if(seen.has(k))continue;seen.add(k);
    const x=Math.min(q[0]+q[2],f.q[0]+f.q[2])-Math.max(q[0],f.q[0]),y=Math.min(q[1]+q[3],f.q[1]+f.q[3])-Math.max(q[1],f.q[1]);
    const ob={schoolDistrict:r.district,sourceId:r.sourceId,component:r.kind,schoolQ:q,industrialDistrict:f.district,industrialQ:f.q,overlapCells:x*y};if(x>0&&y>0)hits.push(ob);else if(x>=0&&y>=0)edges.push(ob);
   }
  }
  results.push({kind,industrialCount:list.length,strict:hits,edgeCount:edges.length,strictSchools:new Set(hits.map(v=>v.schoolDistrict+'/'+v.sourceId)).size,strictIndustrial:new Set(hits.map(v=>id(v.industrialDistrict,v.industrialQ))).size,strictCrossDistrict:hits.filter(v=>v.schoolDistrict!==v.industrialDistrict).length});
 }
 return results;
}
export function auditLatestSchoolIndustryOverlap(raw){
 const get=(key,pin)=>requireExact(raw[key],pin),p=sourcePins.primary;
 const school=get('school',p.school.sha),industry=get('industry',p.industry.sha),shared=get('shared',p.shared.sha),expansion=get('expansion',p.expansion.sha);
 if(school.rows.length!==1532||new Set(school.rows.map(r=>r.district+'/'+r.sourceId)).size!==383||new Set(school.rows.map(r=>r.district+'/'+r.sourceId+'/'+r.kind)).size!==1532)throw Error('school source count mismatch');
 const layers=[['factoryCurrent',group(JSON.parse(decode(industry.currentFactoryPlanarReservations)))],['factoryProtected',group(JSON.parse(decode(industry.factorySoftProtectedReservations)))],['sharedCurrent',group(JSON.parse(decode(shared.currentPlanarCandidateReservations)))],['sharedProtected',group(JSON.parse(decode(shared.compressedReservations)))],['freightCurrent',industry.currentFreightPlanarReservations.map(([district,q])=>({district,q}))],['freightProtected',industry.freightSoftProtectedReservations.map(([district,q])=>({district,q}))],['industrialExpansion',expansion.newGroups]];
 if(!eq(layers.map(v=>v[1].length),[6935,7339,1480,1557,59,70,3]))throw Error('industrial source count mismatch');
 const observed=overlap(school.rows,layers),manifest=get('manifest',sourcePins.ownerManifest.sha),districts=[];
 for(const pin of sourcePins.partitions){const mp=manifest.partitions.find(v=>v.state===pin.state);if(!mp||mp.rawSHA!==pin.raw||mp.decodedSHA!==pin.decoded)throw Error('owner index manifest mismatch');const part=get(pin.state,pin.raw),decoded=decode(part.gzip);if(sha(decoded)!==pin.decoded||part.sha!==pin.decoded)throw Error('owner index decode mismatch');districts.push(...JSON.parse(decoded))}
 const changes=new Map(sourcePins.changes.map(v=>[v.key,get(v.key,v.sha)])),factory=new Map(),sharedMap=new Map(),freight=new Map();
 for(const d of districts){for(const f of d.dedicated)factory.set(id(d.district,f.q),{id:f.factoryId,source:'original #2478 index',originalDoor:f.originalDoor,originalQ:f.originalQ});for(const f of d.shared)sharedMap.set(id(d.district,f.q),{members:f.members.map(m=>({id:m.factoryId,originalDoor:m.originalDoor})),source:'original #2478 index',oldQ:f.q})}
 for(const file of ['factory-annex-rail-campus-repair-v2.json','industrial-annex-school-reconcile-v1.json','industrial-annex-school304-reconcile-v1.json']){const a=changes.get(file),rows=a.districts?a.districts.flatMap(d=>d.corrections.filter(v=>v.kind==='factory').map(v=>({district:d.district,v}))):[{district:'YD-XL2-01-D01',v:a}];for(const {district,v}of rows)if(v.next?.annex?.q)factory.set(id(district,v.next.annex.q),{id:v.next.factoryId,source:file,originalDoor:v.next.originalDoor,originalQ:v.next.originalQ})}
 for(const x of changes.get('legacy-factory-serial-continuation-v1.json').results)if(x.candidate?.q)factory.set(id(x.district,x.candidate.q),{id:x.factoryId,source:'legacy-factory-serial-continuation-v1.json',originalDoor:x.originalDoor,originalQ:x.originalBlock.slice(0,4)});
 for(const f of changes.get('freight-terminal-annex-plan-v3.json').plans)if(f.best?.q)freight.set(id(f.district,f.best.q),{id:f.terminalId,source:'freight-terminal-annex-plan-v3.json',originalDoor:f.originalDoor?.point,originalQ:f.originalBlock.slice(0,4)});
 for(const x of shared.newReplacementQ){const prev=sharedMap.get(id(x.district,x.old));if(prev)sharedMap.set(id(x.district,x.q),{...prev,source:'shared-industry-current-reservations-v2.json + original index',oldQ:x.old})}
 for(const x of industry.newReplacements){const m=x.kind==='factory'?factory:freight,old=m.get(id(x.district,x.oldProjectedQ));m.set(id(x.district,x.newQ),{...old,id:x.originalOwnerId,source:'industrial-current-rail-reservation-overlay-v1.json',oldQ:x.oldProjectedQ})}
 const current=observed.filter(x=>x.kind.endsWith('Current')||x.kind==='industrialExpansion').flatMap(v=>v.strict.map(x=>({...x,kind:v.kind})));
 const mapped=current.map(x=>{const m=x.kind==='factoryCurrent'?factory:x.kind==='sharedCurrent'?sharedMap:freight,owner=m.get(id(x.industrialDistrict,x.industrialQ));if(!owner)throw Error('unresolved original industrial owner');return {...x,owner}});
 const protectedPairs=observed.filter(x=>x.kind.endsWith('Protected')||x.kind==='industrialExpansion').flatMap(v=>v.strict.map(x=>({...x,kind:v.kind})));
 if(mapped.length!==79||protectedPairs.length!==86)throw Error('source result unexpected');
 return {counts:observed.map(v=>({kind:v.kind,industrialCount:v.industrialCount,strictPairs:v.strict.length,strictSchools:v.strictSchools,strictIndustrial:v.strictIndustrial,edgeCount:v.edgeCount,strictCrossDistrict:v.strictCrossDistrict})),currentExactOwners:mapped,conservativeConflicts:protectedPairs,sourceOnly:true,changesMade:0,mayActivate:false};
}
