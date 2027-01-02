// Pure source/native-geometry audit; no web, game loop, account, storage,
// signature, owner activation, deployment or alternate game environment.
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual as same} from 'node:util';
const check=(v,m)=>{if(!v)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex');
export async function reviewReviewedNativeStreetWiring(candidateRoot,originalRoot,signedRoot,compactRoot){
 check(execFileSync('git',['-C',originalRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim()==='0aa2aa5ea4ee1c5f0192d77ca75ccc0f35b245c4','original source commit changed');
 try{execFileSync('git',['-C',originalRoot,'diff','--no-ext-diff','--quiet','HEAD','--'],{stdio:'ignore'});}catch{throw Error('original tracked source bytes changed');}
 const actualIndex=readFileSync(join(compactRoot,'unsigned-compact-source-inventory.json'));
 check(sha(actualIndex)==='a53eab9caac3b94c5e83107f31fd537658ab8c16722c1bac17d804a9eab1e188','actual unsigned compact index changed');
 const paths={gate:'city2d-reviewed-map-gate.js',contract:'city2d-reviewed-retention-contract.js',reader:'city2d-reviewed-map-reader-core.js',streets:'city2d-rebuild-streets.js',ground:'city2d-rebuild-ground.js'},src=Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,readFileSync(join(candidateRoot,'site',p)).toString()]));
 const base=pathToFileURL(join(originalRoot,'site')+'/').href,mk=(s,replacements={})=>'data:text/javascript;base64,'+Buffer.from(s.replace(new RegExp("from '[.]/([^']+)'",'g'),(_,p)=>'from '+JSON.stringify(replacements[p]??base+p))).toString('base64');
 const su=mk(src.streets),gu=mk(src.gate),cu=mk(src.contract,{'city2d-rebuild-streets.js':su}),ru=mk(src.reader,{'city2d-reviewed-map-gate.js':gu,'city2d-reviewed-retention-contract.js':cu}),gnu=mk(src.ground,{'city2d-rebuild-streets.js?v=mixed-walkway-v3':su,'city2d-reviewed-map-reader-core.js':ru});
 const gate=await import(gu),contract=await import(cu),reader=await import(ru),candidate=await import(gnu),old=await import(base+'city2d-rebuild-ground.js'),
  {readArtifact}=await import(pathToFileURL(join(originalRoot,'development/map-versioning/rebuild/artifact.mjs')).href),
  {retainedWorld,surveyTiles}=await import(pathToFileURL(join(originalRoot,'development/map-versioning/rebuild/settlement-audit.mjs')).href);
 const pin=JSON.parse(readFileSync(join(signedRoot,'pin.json'))),art=readArtifact(signedRoot,pin),native=surveyTiles(retainedWorld(art));
 check(pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','original signed map pin differs');
 const actual=await reader.openMapSnapshot({pin,read:p=>readFileSync(join(signedRoot,p)),acceptCandidate:true,limit:4});
 const counts={ordinarySegments:0,ordinaryWalkPairs:0,forgedHookIgnored:0,threeArgTurns:0,unbrandedViews:0,negative:0},rows=[];
 const readCompact=id=>JSON.parse(readFileSync(join(compactRoot,'raw-districts',id+'.json')));
 for(const district of ['YD-CG-05-D04','YD-HT-01-D05','YD-XL2-04-D03','YD-SY-05-D01']){
  const d=await actual.district(district,pin),mask=readCompact(district).originalStreetRetentionCompact,g=old.streetGround(d,native),n=candidate.streetGround(d,native);
  check(reader.reviewedStreetMasksForView(d)===null,'ordinary view branded');counts.unbrandedViews++;
  const argsOld=[],argsNew=[],v1=Object.freeze({...d,turnAllowed:(...a)=>{argsOld.push(a.length);return true}}),v2=Object.freeze({...d,turnAllowed:(...a)=>{argsNew.push(a.length);return true},edgeAllowed:()=>false,crossingAllowed:()=>false,sourceTurnAllowed:()=>false,walkTransitionAllowed:()=>false,walkTransitionPath:()=>[[0,0],[1,1]]}),og=old.streetGround(v1,native),ng=candidate.streetGround(v2,native,Object.freeze({edges:[[0,0,0]]}));
  let targets=0;for(const [id,e] of mask.targets){const a=g.segment(...e),b=n.segment(...e);check(same(a,b)&&same(og.segment(...e),ng.segment(...e)),'ordinary segment or forged hook differs '+id);counts.ordinarySegments++;counts.forgedHookIgnored++;targets++;
    if(a?.sidewalks?.length){const [x,y,w,h]=a.sidewalks[0],p=w>h?[[x+8,y+h/2],[x+w-8,y+h/2]]:[[x+w/2,y+8],[x+w/2,y+h-8]];for(const [x,y]of [p,[...p].reverse()]){check(same(g.walk(x,y,{limit:6000}),n.walk(x,y,{limit:6000})),'ordinary sidewalk differs '+id);counts.ordinaryWalkPairs++;}}
  }
  check(argsOld.length&&same(argsOld,argsNew)&&argsNew.every(n=>n===3),'original 3-argument turn callback changed '+district);counts.threeArgTurns+=argsNew.length;rows.push({district,targets});
 }
 const fake=Object.freeze({pin,read:()=>new Uint8Array(),active:true}),reject=async f=>{try{await f();return false}catch{return true}};
 check(gate.retentionDeploymentConfigured()===false&&gate.configuredRetentionManifest()===null&&gate.reviewedBrowserRetentionLease()===null&&await gate.reviewedServerRetentionLease(fake,{})===null&&gate.reviewedRetentionLeaseRecord(fake)===null&&reader.createReviewedNationalMap()===null,'default owner gate activated');check(gate.retentionRuntimeFenceConfigured()===false&&gate.reviewedRetentionLeaseFingerprint(fake)===null,'atomic route fence activated or fake fingerprint accepted');counts.negative+=8;
 for(const fn of [()=>gate.readReviewedRetentionBytes(fake,'manifest.json',pin),()=>reader.openReviewedOwnerMapSnapshot(fake),()=>reader.openReviewedArtifactSnapshot({pin,read:()=>new Uint8Array()})]){check(await reject(fn),'fake source owner accepted');counts.negative++;}
 const draftShape={districts:0,draftsRejected:0,hypotheticalReviewedShapeOnlyValidated:0,targets:0,affectedArms:0,deterministicInvalidations:0,duplicateInvalidations:0},ids=new Set();
 for(const f of readdirSync(join(compactRoot,'raw-districts'))){const j=JSON.parse(readFileSync(join(compactRoot,'raw-districts',f))),a=j.originalStreetRetentionCompact;if(!a)continue;
  draftShape.districts++;const ref={id:j.district},row={id:j.district,originalDistrictDigest:a.originalDistrictDigest,baseDigest:a.candidateBaseDigest,fullCertificateDigest:a.fullCertificateDigest};
  check(await reject(()=>contract.reviewedCompactMask(j,ref,row,a.originalPin)),'unsigned draft accepted');draftShape.draftsRejected++;
  // This is only a hypothetical data-shape test; no manifest or lease,
  // new signed pin, approval, runtime view or auth receipt is generated.
  const {sourceOnly,mayActivate,...fields}=a,mask={...fields,format:'xl-original-street-compact-mask-owner-reviewed-v1'};
  contract.reviewedCompactMask({...j,originalStreetRetentionCompact:mask},ref,row,a.originalPin);
  draftShape.hypotheticalReviewedShapeOnlyValidated++;draftShape.targets+=mask.targets.length;draftShape.affectedArms+=mask.affectedEdges.length;
  for(const c of contract.reviewedRetentionInvalidations(mask)){check(!ids.has(c.id),'duplicate original street invalidation');ids.add(c.id);draftShape.deterministicInvalidations++;}
 }
 return {sourceOnly:true,mayActivate:false,ordinary:{counts,rows},draftShape};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await reviewReviewedNativeStreetWiring(...process.argv.slice(2))));
