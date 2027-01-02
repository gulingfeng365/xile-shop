// Read-only schema artifact comparison against original reviewed migration plan,
// not a migration runner, database reader, signer or authorization issuer.
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x,'utf8').digest('hex');
const sourcePins=Object.freeze({plan:'ea7d109fbacc62ef664b8013bc9ce8dc8d14858539f0dbadedc09c65570339ff',proof:'88b60de170706213ce09b73af74c366190c8c45641a68628743378e706b19356',inventory:'b35a2e1e0992266b5ed040567417fa0ba054e3491215a42b52e71ed1685f5106'});
const original='a14d2118a2e9ae417c233129de75c6da2fdfe52a8fca25ab8c6550f253ac5e7d',current='b728308addd4e543d3bb461cb8a2277cb0d9800d29f0666918b0b23c88172bd0';
const shared='world63_formal_motion_guard',a="(NEW.subject_kind='generated-npc' AND NEW.kind='hold' AND NEW.expected_seq=0 AND NEW.source_receipt='static-npc-reverify-v1:'||NEW.request_id) AND NOT ",b=" OR (NEW.subject_kind='generated-npc' AND NEW.kind='hold' AND NEW.expected_seq=0 AND NEW.source_receipt='static-npc-reverify-v1:'||NEW.request_id)";
const fail=()=>{throw Error('exact reviewed schema or source inventory mismatch')};
const ordered=m=>[...m.keys()].sort().map(k=>[k,m.get(k)]);
const digest=m=>sha(JSON.stringify(ordered(m)));
function readPinned(raw,pin){if(typeof raw!=='string'||sha(raw)!==pin)fail();return JSON.parse(raw)}
export function compareR1260FamilyInstallationSource(planRaw,proofRaw,inventoryRaw){
 const p=readPinned(planRaw,sourcePins.plan),r=readPinned(proofRaw,sourcePins.proof),iv=readPinned(inventoryRaw,sourcePins.inventory);
 if(p.expected?.objects!==225||p.expected.sha256!==original||p.statements.length!==242||r.orderedSHA256!==current||r.objects.length!==225||r.meta.rows_written!==0||r.formalInstallationApproval!==null||r.mountAuthorized!==false)fail();
 const old=new Map();
 // Rebuild only the original reviewed schema definitions, never execute DDL.
 for(const v of p.statements){const s=v[0];if(v.length===4&&s.startsWith("INSERT INTO world63_family_base_check_v1"))old.set(v[1],v[3]);const create=s.match(/^CREATE (?:UNIQUE )?(?:TRIGGER|INDEX|TABLE) (\w+)/),drop=s.match(/^DROP (?:TRIGGER|INDEX|TABLE) (\w+)/);if(drop)old.delete(drop[1]);if(create)old.set(create[1],s)}
 if(old.size!==225||digest(old)!==original)fail();
 const o=old.get(shared);if(o.length!==12444||sha(o)!=='eca81934b187335fe6e99325ab0f76131d306883181c0ebcb34d23311232a0d3')fail();
 const n=o.slice(0,5475)+a+o.slice(5475,9553)+b+o.slice(9553);
 if(n.length!==12741||sha(n)!=='0cf29462c855a29ec5d59a8ff143a879490d2d3187810272e148b3981c925b1b'||n.replace(a,'').replace(b,'')!==o)fail();
 const expectedCurrent=new Map(old);expectedCurrent.set(shared,n);
 if(digest(expectedCurrent)!==current)fail();
 const seen=new Set(),changed=[];for(const item of r.objects){if(seen.has(item.name)||!expectedCurrent.has(item.name)||sha(JSON.stringify(expectedCurrent.get(item.name)))!==item.sqlJsonSha256)fail();seen.add(item.name);if(old.get(item.name)!==expectedCurrent.get(item.name))changed.push(item.name)}
 if(seen.size!==225||changed.length!==1||changed[0]!==shared||r.objects.filter(x=>x.name.startsWith('world63_family_')).length!==185)fail();
 const bank=sha(JSON.stringify(ordered(expectedCurrent).filter(([k])=>k.startsWith('bank_'))));if(bank!==r.bankSHA256||bank!=='dd6759c736052ccc95e2a6581dcbe6faaf8d3cbf31776dc11337b87adb66a298')fail();
 const ids=new Set(iv.files.map(v=>v.path)),missing=iv.files.filter(v=>!v.currentIntegrationGitBlob),changedSource=iv.files.filter(v=>v.currentIntegrationGitBlob&&v.currentIntegrationGitBlob!==v.latest1413GitBlob);
 if(iv.latestReviewedSourceCommit!=='dc2e5d024a8225940d45b8c043148e8f011938c7'||iv.files.length!==54||ids.size!==54||missing.length!==52||changedSource.length!==2||iv.canMount!==false||iv.actualRuntimeAuthority!==null)fail();
 for(const f of iv.files){if(!/^[0-9a-f]{40}$/.test(f.latest1413GitBlob)||f.familyImports.some(n=>!ids.has(n)))fail()}
 return Object.freeze({originalTechnicalDigest:original,observedTechnicalDigest:current,exactSourceCompatibility:true,sourceReadOnly:true,formalSchemaObjects:225,familyObjectsUnchanged:185,sharedObjectsUnchanged:39,changedSharedObject:shared,sourceFiles:54,missingSourceFiles:52,existingChangedSourceFiles:2,formalInstallationApproval:null,mountAuthorized:false,approvedInstallation:null,requiresActualStationInstallationAuthority:true});
}
