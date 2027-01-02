// Offline, read-only validation of the exact reviewed-owner DRAFT package.
// No authority object, policy function, signing operation or runtime export.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const ck=(v,m)=>{if(!v)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex'),bytes=j=>Buffer.from(JSON.stringify(j)+'\n');
const gitBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const raw=p=>readFileSync(p),exact=(b,h)=>{ck(sha(b)===h,'source raw SHA mismatch '+h);const o=JSON.parse(b);ck(b.equals(bytes(o)),'noncanonical source raw');return o};
const expectedPackage='32541ded274c57efeda5014d97cfc3e6178ee6ce98a14f894e2cabb352d214a1',expectedGzip='36dfddb7964beac7de9afe63694e122f41b745e7d3e4b9d708d5d5e3ad923fe5',expectedInventory='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',expectedParent='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27';
const keys=(a,b)=>!!a&&Object.keys(a).length===b.length&&b.every(k=>Object.hasOwn(a,k)),hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function checkOptions(a){const required=['parentRoot','inventoryPath','priorRawIndexPath','newRawIndexPath','certificateGzipBase64'];ck(a&&Object.getPrototypeOf(a)===Object.prototype&&keys(a,required)&&required.every(k=>typeof a[k]==='string'&&a[k].length>0),'only exact source paths/compressed bytes accepted');}
function readDraft(base,old,row,entry,pin){
 const c=entry.certificate;
 ck(keys(entry,['district','certificateDigest','certificateBytes','originalDistrictDigest','candidateBaseDigest','hypotheticalUnsignedDistrictDigest','hypotheticalUnsignedDistrictBytes','targets','certificate']),'draft package row schema');
 ck(keys(c,['format','sourceOnly','mayActivate','district','originalPin','originalDistrictDigest','candidateBaseDigest','sourceEvidence','targets','policy']),'draft certificate schema');
 ck(c.format==='xl-original-street-retention-draft-v1'&&c.sourceOnly===true&&c.mayActivate===false&&c.district===entry.district&&entry.district===row.district&&base.district===row.district&&old.district===row.district,'draft status or district identity');
 ck(same(c.originalPin,pin)&&c.originalDistrictDigest===row.originalDigest&&entry.originalDistrictDigest===row.originalDigest&&c.candidateBaseDigest===row.unsignedCandidateDigest&&entry.candidateBaseDigest===row.unsignedCandidateDigest&&sha(bytes(old))===row.originalDigest&&sha(bytes(base))===row.unsignedCandidateDigest,'old/current exact owner binding');
 ck(keys(c.sourceEvidence,['inventorySHA','proofSHA','policyDigest'])&&c.sourceEvidence.inventorySHA===expectedInventory&&['79cee3416d923655d38e668a5bc1f1a2883375c77d091d0ec98b58d3c157bc59','79cff894155817da9146517e0bd5d6e03c089aa4b92321da64e49fd83978e0c0'].includes(c.sourceEvidence.proofSHA),'source proof lineage');
 ck(keys(c.policy,['affected','junctions','beforeWalkKeys','originalWalkKeys','priorSameSideNativePaths']),'draft policy schema');
 const {priorSameSideNativePaths,...policy}=c.policy;
 ck(sha(bytes(policy))===c.sourceEvidence.policyDigest,'exact original policy digest mismatch');
 ck(Array.isArray(c.targets)&&c.targets.length>0&&c.targets.length===entry.targets&&c.targets.length<=1000&&Array.isArray(policy.affected)&&policy.affected.length<=4000&&Array.isArray(policy.beforeWalkKeys)&&policy.beforeWalkKeys.length<=32768&&Array.isArray(policy.originalWalkKeys)&&policy.originalWalkKeys.length<=32768,'bounded draft policy');
 const oldIDs=new Set();
 for(const t of c.targets){ck(keys(t,['id','edge','originalGeometrySHA','originalProofSHA','finalProofSHA'])&&typeof t.id==='string'&&!oldIDs.has(t.id)&&Array.isArray(t.edge)&&t.edge.length===3&&t.edge.every(Number.isSafeInteger)&&t.edge[0]>=0&&t.edge[1]>=0&&[0,1].includes(t.edge[2])&&hex(t.originalGeometrySHA)&&hex(t.originalProofSHA)&&hex(t.finalProofSHA),'original target identity');oldIDs.add(t.id);}
 ck(policy.affected.filter(a=>a.target===true).length===oldIDs.size&&policy.affected.filter(a=>a.target===true).every(a=>a.allow===true&&oldIDs.has(a.id)),'exact target policy agreement');
 ck(!Object.hasOwn(base,'originalStreetRetention')&&!Object.hasOwn(old,'originalStreetRetention'),'unexpected prior draft field');
 const cert=bytes(c),proposed=bytes({...base,originalStreetRetention:c});
 ck(sha(cert)===entry.certificateDigest&&cert.length===entry.certificateBytes&&cert.length<=4*1024*1024&&sha(proposed)===entry.hypotheticalUnsignedDistrictDigest&&proposed.length===entry.hypotheticalUnsignedDistrictBytes&&proposed.length<=16*1024*1024,'exact unsigned certificate or shard digest differs');
 return {district:row.district,originalDistrictDigest:row.originalDigest,candidateBaseDigest:row.unsignedCandidateDigest,certificateDigest:entry.certificateDigest,hypotheticalUnsignedDistrictDigest:entry.hypotheticalUnsignedDistrictDigest,targets:entry.targets,sourceOnly:true,actualRoadAuthority:null};
}
export function verifyExactOriginalStreetOwnerDraft(options={}){
 checkOptions(options);
 const inventory=exact(raw(options.inventoryPath),expectedInventory),gz=Buffer.from(options.certificateGzipBase64,'base64');ck(gz.toString('base64')===options.certificateGzipBase64&&sha(gz)===expectedGzip,'exact canonical draft gzip bytes');
 const pack=exact(gunzipSync(gz,{maxOutputLength:12*1024*1024}),expectedPackage);
 ck(inventory.parentPin.manifestDigest===expectedParent&&pack.originalPin.manifestDigest===expectedParent&&same(pack.originalPin,inventory.parentPin)&&pack.sourceOnly===true&&pack.mayActivate===false&&pack.signedMap===null&&pack.actualRoadAuthority===null&&pack.inventorySHA===expectedInventory&&pack.rows.length===137&&pack.counts.targets===638&&sha(bytes(pack.rows))===pack.rowsDigest,'draft root identity');
 const parents=raw(join(options.parentRoot,'manifest.json'));ck(sha(parents)===expectedParent,'wrong original manifest raw');
 const p=JSON.parse(parents),manifest=new Map(p.districts.map(x=>[x.id,x.digest]));
 const ix={...JSON.parse(raw(options.priorRawIndexPath)),...JSON.parse(raw(options.newRawIndexPath))},rows=[],globalIDs=new Set(),districts=new Set();
 let controls=0;
 for(const entry of pack.rows){const r=inventory.rows.find(x=>x.district===entry.district);ck(r&&manifest.get(r.district)===r.originalDigest&&!districts.has(r.district),'original district reference');
 const src=join(options.parentRoot,'districts',r.district+'.json'),old=exact(raw(src),r.originalDigest),base=exact(raw(ix[r.unsignedCandidateDigest]??src),r.unsignedCandidateDigest);
 rows.push(readDraft(base,old,r,entry,inventory.parentPin));districts.add(r.district);for(const q of entry.certificate.targets){ck(!globalIDs.has(q.id),'duplicate national original street');globalIDs.add(q.id);}
 if(rows.length===1){const reject=f=>{try{f();return false}catch{return true}},clone=()=>JSON.parse(JSON.stringify(entry)),tests=[
 ()=>checkOptions({...options,policy:Object.freeze({edgeAllowed:()=>true})}),
 ()=>readDraft(base,old,r,{...clone(),certificate:{...entry.certificate,mayActivate:true}},inventory.parentPin),
 ()=>readDraft(base,old,r,{...clone(),district:'wrong'},inventory.parentPin),
 ()=>readDraft({...base,originalStreetRetention:{}},old,r,entry,inventory.parentPin),
 ()=>readDraft(base,old,r,{...clone(),candidateBaseDigest:'0'.repeat(64)},inventory.parentPin),
 ()=>readDraft(base,old,r,{...clone(),certificate:{...entry.certificate,policy:{...entry.certificate.policy,originalWalkKeys:[]}}},inventory.parentPin),
 ()=>readDraft(base,old,r,{...clone(),certificateDigest:'0'.repeat(64)},inventory.parentPin),
 ()=>readDraft(base,old,r,{...clone(),hypotheticalUnsignedDistrictDigest:'0'.repeat(64)},inventory.parentPin),
 ()=>readDraft(base,old,r,{...clone(),certificate:{...entry.certificate,originalPin:{...inventory.parentPin,revision:'wrong'}}},inventory.parentPin)
 ];ck(tests.every(reject),'untrusted/altered draft negative');controls=tests.length;}
 }
 ck(rows.length===137&&globalIDs.size===638,'wrong effective original street roster');
 return {format:'xl-original-street-owner-draft-review-v1',sourceOnly:true,mayActivate:false,signedMap:null,actualRoadAuthority:null,packageSHA:expectedPackage,inventorySHA:expectedInventory,counts:{districts:rows.length,targets:globalIDs.size,actualOwnerDraftNegativeChecks:controls},rowsSHA:sha(bytes(rows)),rows};
}


// Read-only handoff preparation. The existing production owner is the only
// gate; this function has no callable approval or runtime-policy output.
// In particular, it will not accept a purported activeRelease string.
const gateSourceBlobs=Object.freeze({
  "development/map-versioning/rebuild/worker-bundle-map.mjs": "8a91fa620dbca1511d1795e6bf87223055523aba",
  "development/map-versioning/rebuild/official/entry.mjs": "1f8a0c26834eb0980f52fcedb72e266145ac23a0",
  "site/city2d-map-reader.js": "567a38fd475638e810b8df17fbe3ba72d248e93e",
  "site/city2d-rebuild-world.js": "0aa6c8c3280d4884e5ca793d0c4efd402f73f1ab",
  "development/map-versioning/rebuild/verify-bundle.mjs": "b98e9b5cee4053cf3e372117db87f354259c7493",
  "development/map-versioning/rebuild/release-gate.mjs": "acea70fc32f184706a8e01ebafcec2044e2370d7"
});
function readGateSource(root){
 const s={};for(const [p,h]of Object.entries(gateSourceBlobs)){const b=raw(join(root,p));ck(gitBlob(b)===h,'actual owner gate source changed '+p);s[p]=b.toString();}
 const a=s['development/map-versioning/rebuild/worker-bundle-map.mjs'],e=s['development/map-versioning/rebuild/official/entry.mjs'],r=s['site/city2d-map-reader.js'],w=s['site/city2d-rebuild-world.js'],v=s['development/map-versioning/rebuild/verify-bundle.mjs'],g=s['development/map-versioning/rebuild/release-gate.mjs'];
 ck(a.includes('await digest(bytes.encode(JSON.stringify(data)')&&a.includes("current?.status==='verified-active'&&current.bundleDigest===bundleDigest")&&a.includes('expectRevision(current.pin,pin)')&&a.includes('await digest(copy)===ref.digest&&await active(env)===release')&&a.includes("await active(env)===release")&&a.includes("files.get('manifest.json').digest===pin.manifestDigest"),'actual reviewed map gate anchors changed');
 ck(e.includes('readRelease()===releaseDigest?releaseDigest:null')&&e.includes("status:'verified-active',bundleDigest,releaseDigest,pin")&&e.includes('createReviewedMapAssets({bundle,bundleDigest,origin:host')&&e.includes('openMapSnapshot({pin,read,limit:5')&&r.includes('export const openMapSnapshot=options=>readSnapshot(options)')&&w.includes('area=combineRebuildDistricts(active);ground=streetGround(area,native)'),'actual owner and browser constructor anchors changed');
 ck(v.includes('amended candidate requires its complete --parent chain')&&g.includes('queue:32,direction,pin:bundle.pin,bundleDigest')&&g.includes('after.bundleDigest===bundleDigest'),'existing strict owner review anchors changed');
 ck(!a.includes('originalStreetRetention')&&!e.includes('originalStreetRetention')&&!r.includes('originalStreetRetention')&&!w.includes('originalStreetRetention'),'unsupported original owner source unexpectedly activates draft');
 return {sourceBlobs:gateSourceBlobs,pinnedSourceRef:'25104118cbdc4fa0dd2bc90c6a2e721bd4de41c0',existingActiveAuthority:'pinned-owner-deployment/exact-releaseDigest/verified-active/#32',publicReaderIsNotAuthority:true,existingRuntimeUnchanged:true};
}
export function prepareOriginalStreetOwnerReleaseHandoff(options={}){
 ck(options&&Object.getPrototypeOf(options)===Object.prototype&&keys(options,['sourceRoot','reviewOptions'])&&typeof options.sourceRoot==='string'&&options.sourceRoot.length>0,'no external owner authority or activation callbacks allowed');
 const gate=readGateSource(options.sourceRoot),review=verifyExactOriginalStreetOwnerDraft(options.reviewOptions),inventory=exact(raw(options.reviewOptions.inventoryPath),expectedInventory);
 const changed=new Map(review.rows.map(q=>[q.district,q])),resourceRows=inventory.rows.map(row=>{const q=changed.get(row.district),s={path:'districts/'+row.district+'.json',originalDistrictDigest:row.originalDigest,candidateBaseDigest:row.unsignedCandidateDigest,hypotheticalFullDistrictDigest:q?.hypotheticalUnsignedDistrictDigest??row.unsignedCandidateDigest,certificateDigest:q?.certificateDigest??null,targets:q?.targets??0};ck(!q||q.originalDistrictDigest===row.originalDigest&&q.candidateBaseDigest===row.unsignedCandidateDigest,'draft descriptor base mismatch');return s;});
 ck(resourceRows.length===296&&new Set(resourceRows.map(q=>q.path)).size===296&&resourceRows.filter(q=>q.certificateDigest).length===137&&resourceRows.reduce((n,q)=>n+q.targets,0)===638,'exact draft resource coverage differs');
 // The prospective manifest and directory must be generated by the map
 // owner after real review. Return null, never fabricate a new valid pin.
 const handoff={format:'xl-original-street-owner-release-handoff-DRAFT-v1',sourceOnly:true,mayActivate:false,actualRoadAuthority:null,activeRelease:null,releaseDigest:null,newMapPin:null,ownerApproval:null,manifestDigest:null,directoryDigest:null,bundleDigest:null,ownerGateVerifiedSourceOnly:gate,packageSHA:review.packageSHA,reviewRowsSHA:review.rowsSHA,oldVerifiedParentPin:inventory.parentPin,candidateInventorySHA:expectedInventory,resourceRowsSHA:sha(bytes(resourceRows)),resourceRows,requiredOwnerConditions:['full-reviewed-map-manifest-and-directory-raw-digests','candidate-district-raw-inclusive-certificate-digest','owner-approved-amendment-and-complete-parent-chain','compiled-fixed-bundleDigest','current-authoritative-verified-active-releaseDigest-and-pin','same-verified-mask-identity-in-server-and-browser-native-compiler','actual-official-site-qa']};
 // The adapter is fail closed even for a plausible caller-created approval.
 const reject=f=>{try{f();return false}catch{return true}};
 ck(reject(()=>prepareOriginalStreetOwnerReleaseHandoff({...options,activeRelease:{status:'verified-active',releaseDigest:'0'.repeat(64)}}))&&reject(()=>prepareOriginalStreetOwnerReleaseHandoff({...options,ownerApproval:true}))&&reject(()=>prepareOriginalStreetOwnerReleaseHandoff({...options,compilePolicy:()=>({})})),'external owner assertion allowed');
 return {...handoff,externalOwnerNegativeChecks:3};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [sourceRoot,parentRoot,inventoryPath,priorRawIndexPath,newRawIndexPath,parts]=process.argv.slice(2);console.log(JSON.stringify(prepareOriginalStreetOwnerReleaseHandoff({sourceRoot,reviewOptions:{parentRoot,inventoryPath,priorRawIndexPath,newRawIndexPath,certificateGzipBase64:parts.split(',').map(p=>raw(p).toString().trim()).join('')}})));}
