// Source-only canonical service review per distinct signed specification; no live frame or formal permission.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import {execFileSync} from 'node:child_process';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex'),close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-6;
export const sourcePins=Object.freeze({originalHead:'3f8337f05e92cbd448813c92dc3ef54f8463a970',entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',currentBuilder:'28e462c5083ba250aec043a458f8f233e0bed12d48d3bc45da8324cd3af825d1',currentBuilderNative:'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',actualServices:'647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9',actualArea:'0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e',actualContract:'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14'});
const deps=Object.freeze({'city2d-grid.js':'cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e','city2d-nation-data.js':'f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604','city2d-rebuild-block.js':'ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4','city2d-map-contract.js':sourcePins.actualContract});
const authority=()=>({actualOccupancy:null,actualServiceCapacity:null,actualOperations:null,actualRights:null,actualPublisherCAS:null,formalWriteAuthorized:false,mayActivate:false,sourceOnly:true});
function originalRoot(input){const root=fs.realpathSync(input),git=(...a)=>execFileSync('git',a,{cwd:root}).toString().trim();assert.equal(fs.realpathSync(git('rev-parse','--show-toplevel')),root);assert.equal(git('rev-parse','HEAD'),sourcePins.originalHead);assert.equal(git('status','--porcelain=v1','--untracked-files=no','--','site','development/map-versioning','design/world'),'');assert.equal(sha(fs.readFileSync(root+'/site/city2d-rebuild-services.js')),sourcePins.currentBuilderNative);return root;}
const leaf=(entry,n)=>{const p=JSON.stringify('/'+n)+':"',i=entry.indexOf(p),z=i+p.length;assert.ok(i>=0&&entry.indexOf(p,i+1)===-1);return gunzipSync(Buffer.from(entry.slice(z,entry.indexOf('"',z)),'base64')).toString('utf8');};
export async function openActualV1ServiceCanonicalReview({sourceRoot,actualEntry,nativeDir,currentBuilderBytes,currentBuilderNativeBytes}){
 assert.equal(process.env.CITY_NATIONAL,'1');const root=originalRoot(sourceRoot),dir=fs.realpathSync(nativeDir);assert.equal(typeof actualEntry,'string');assert.equal(sha(actualEntry),sourcePins.entry);
 assert.ok(Buffer.isBuffer(currentBuilderBytes)&&Buffer.isBuffer(currentBuilderNativeBytes));assert.equal(sha(currentBuilderBytes),sourcePins.currentBuilder);assert.equal(sha(currentBuilderNativeBytes),sourcePins.currentBuilderNative);
 assert.deepEqual(currentBuilderNativeBytes,fs.readFileSync(root+'/site/city2d-rebuild-services.js'));
 for(const [n,p] of Object.entries(deps)){const f=dir+'/'+n;assert.equal(fs.realpathSync(f),f);assert.equal(sha(fs.readFileSync(f)),p);}
 const raw={};for(const[n,p]of [['city2d-rebuild-services.js',sourcePins.actualServices],['city2d-rebuild-area.js',sourcePins.actualArea],['city2d-map-contract.js',sourcePins.actualContract]]){raw[n]=leaf(actualEntry,n);assert.equal(sha(raw[n]),p);}
 const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64'),rewrite=(s,base,known={})=>s.replace(/from\s*'([^']+)'/g,(m,p)=>p.startsWith('.')?"from '"+(known[p]||new URL(p,base).href)+"'":m);
 const nativeBase=pathToFileURL(dir+'/'),builderSite=pathToFileURL(root+'/site/'),builderBase=pathToFileURL(root+'/development/map-versioning/rebuild/');
 const currentNativeUri=uri(rewrite(currentBuilderNativeBytes.toString('utf8'),builderSite)),builder=rewrite(currentBuilderBytes.toString('utf8'),builderBase,{'../../../site/city2d-rebuild-services.js':currentNativeUri});
 const nativeS=await import(uri(rewrite(raw['city2d-rebuild-services.js'],nativeBase))),nativeA=await import(uri(rewrite(raw['city2d-rebuild-area.js'],nativeBase))),header=await import(pathToFileURL(dir+'/city2d-map-contract.js').href);
 const [a,b,{openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin}]=await Promise.all([import(uri(builder+'\n// old then expanded')),import(uri(builder+'\n// expanded then old')),import(pathToFileURL(root+'/development/map-versioning/rebuild/school-campus-site-review.mjs').href)]);
 assert.equal(originalRoot(root),root);
 const cacheReuse=[];for(const type of ['hospital-outpatient-and-ward','multi-tenant-shopping-centre']){
  const x=a.designService(type,{levels:8}),y=a.designService(type,{levels:8,institutionalEnvelope:'v1-expanded'}),y2=b.designService(type,{levels:8,institutionalEnvelope:'v1-expanded'}),x2=b.designService(type,{levels:8});
  assert.deepEqual(x,x2);assert.deepEqual(y,y2);assert.notEqual(x,y);assert.ok(y.grossM2>x.grossM2);cacheReuse.push({type,old:[x.frontage,x.depth,x.grossM2],expanded:[y.frontage,y.depth,y.grossM2]});
 }
 const validate=spec=>{header.verifySpec(spec);assert.equal(spec.kind,'service');assert.equal(spec.institutionalEnvelope,undefined,'future envelope not signed v1 original');const canonical=a.designService(spec.type,spec);assert.deepEqual(spec,canonical,'noncanonical v1 service area or design capacity');return canonical;};
 const ctx=openVerifiedSchoolBoundaryContext(root+'/development/map-versioning/rebuild/rail-map');
 function audit(){
  const patterns=new Map();let entries=0;for(const d of ctx.artifact.manifest.districts)for(const s of ctx.artifact.district(d.id).specs)if(s.kind==='service'){patterns.set(sha(JSON.stringify(s)),s);entries++;}
  let originalByteIdentical=0,officialNativePatternFloorsMeasured=0,oldHeaderWrongAccepts=0;const rejects={usable:0,free:0,walkable:0,capacityAmount:0,capacityUnit:0,capacityLabel:0,workstations:0,beds:0,operatingCapacity:0};
  for(const s of patterns.values()){const exact=validate(s);assert.equal(JSON.stringify(s),JSON.stringify(exact));originalByteIdentical++;
   const measured={grossM2:0,usableM2:0,freeM2:0,walkableM2:0};let capacity=0,work=0;
   for(let level=1;level<=s.levels;level++){const p=nativeS.serviceFloor(s,level),a=nativeA.measureFloor(s,p);for(const k of Object.keys(measured))measured[k]+=a[k];for(const room of p.rooms){capacity+=room.capacity??0;if(['production','handling','counter'].includes(room.kind))work+=room.capacity??0;}work+=p.fixtures.filter(f=>f.kind==='workstation').length;officialNativePatternFloorsMeasured++;}
   for(const k of Object.keys(measured))assert.ok(close(measured[k],s[k]),'actual native source measured '+k);
   assert.equal(capacity,s.capacity.amount);assert.equal(work||null,s.workstations);assert.equal(s.beds,['beds','guest-beds'].includes(s.capacity.unit)?capacity:null);assert.equal(s.operatingCapacity,null);
   const mutations={usable:{...s,usableM2:0},free:{...s,freeM2:s.grossM2},walkable:{...s,walkableM2:0},capacityAmount:{...s,capacity:{...s.capacity,amount:s.capacity.amount+1}},capacityUnit:{...s,capacity:{...s.capacity,unit:'unrecognised-native-design-unit'}},capacityLabel:{...s,capacity:{...s.capacity,label:'unrecognised native label'}},workstations:{...s,workstations:(s.workstations??0)+1},beds:{...s,beds:(s.beds??0)+1},operatingCapacity:{...s,operatingCapacity:s.capacity.amount}};
   for(const[k,m]of Object.entries(mutations)){assert.equal(header.verifySpec(m),m,'original actual header accepted');oldHeaderWrongAccepts++;assert.throws(()=>validate(m));rejects[k]++;}
  }
  return {sourcePin:expectedSchoolSourcePin,sourcePins,nativeDependencies:deps,distinctServiceSpecs:patterns.size,districtServiceSpecEntries:entries,originalByteIdentical,officialNativePatternFloorsMeasured,oldHeaderWrongAccepts,rejectedCanonicalMetrics:rejects,currentBuilderCacheAlreadyFixed:true,cacheReuse,distinctPublisherOnly:true,reconstructInOrdinaryMovement:false,...authority()};
 }
 return Object.freeze({validate,audit});
}
