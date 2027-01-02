import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import test from 'node:test';
import {prepareActualV1ServiceHeaderShapeCandidate,originalServiceHeaderPins,nativeDependencies} from './actual-v1-service-header-shape-candidate.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const originalRoot=process.env.XL_ORIGINAL_SOURCE_ROOT,nativeDir=process.env.XL_ACTUAL_NATIVE_DIR,actualEntry=process.env.XL_ACTUAL_ENTRY;
test('actual native v1 service source and all signed distinct original specs',{skip:!(originalRoot&&nativeDir&&actualEntry)},async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');const root=fs.realpathSync(originalRoot),dir=fs.realpathSync(nativeDir);
 const git=(...a)=>execFileSync('git',a,{cwd:root}).toString().trim();assert.equal(git('rev-parse','HEAD'),'3f8337f05e92cbd448813c92dc3ef54f8463a970');assert.equal(git('status','--porcelain=v1','--untracked-files=no','--','site','development/map-versioning','design/world'),'');
 const entry=fs.readFileSync(actualEntry,'utf8');assert.equal(sha(entry),originalServiceHeaderPins.entry);
 for(const [n,p] of Object.entries(nativeDependencies)){assert.equal(fs.realpathSync(dir+'/'+n),dir+'/'+n);assert.equal(sha(fs.readFileSync(dir+'/'+n)),p);}
 const nameS='city2d-rebuild-services.js',nameC='city2d-map-contract.js',raw={};
 for(const n of [nameS,nameC]){const p=JSON.stringify('/'+n)+':"',i=entry.indexOf(p),z=i+p.length;assert.ok(i>=0&&entry.indexOf(p,i+1)<0);raw[n]=gunzipSync(Buffer.from(entry.slice(z,entry.indexOf('"',z)),'base64')).toString();assert.equal(sha(raw[n]),sha(fs.readFileSync(dir+'/'+n)));}
 const nativeS=await import(pathToFileURL(dir+'/'+nameS).href),nativeC=await import(pathToFileURL(dir+'/'+nameC).href);
 const candidate=prepareActualV1ServiceHeaderShapeCandidate({contract:raw[nameC],services:raw[nameS]});
 const rewrite=(s,imports)=>s.replace(/from\s*'([^']+)'/g,(m,x)=>{if(!x.startsWith('./'))return m;const n=x.split('?')[0].slice(2);return "from '"+(imports[n]||pathToFileURL(dir+'/'+n).href)+"'";});
 const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64'),sURI=uri(rewrite(candidate.services,{}));
 const newS=await import(sURI),newC=await import(uri(rewrite(candidate.contract,{[nameS]:sURI})));
 const {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin}=await import(pathToFileURL(root+'/development/map-versioning/rebuild/school-campus-site-review.mjs').href),ctx=openVerifiedSchoolBoundaryContext(root+'/development/map-versioning/rebuild/rail-map'),specs=new Map();let instances=0;
 for(const d of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(d.id);for(const spec of sh.specs){specs.set(sha(JSON.stringify(spec)),spec);instances++;}}
 const accepted=fn=>{try{fn();return true}catch{return false}};let services=0,headers=0,actualFloors=0,mutantRejections={unknownType:0,programLevels:0,tooManyLevels:0,depth:0,programAboveLevels:0,frontage:0},baselineAccepted=0;
 for(const sp of specs.values()){assert.equal(nativeC.verifySpec(sp),sp);assert.equal(newC.verifySpec(sp),sp);headers++;if(sp.kind!=='service')continue;services++;for(let f=1;f<=sp.levels;f++){assert.equal(JSON.stringify(nativeS.serviceFloor(sp,f)),JSON.stringify(newS.serviceFloor(sp,f)));actualFloors++;}
  const ms={unknownType:{...sp,type:'unsupported-native-type'},programLevels:{...sp,programLevels:0},tooManyLevels:{...sp,levels:100,grossM2:sp.frontage*sp.depth*100/576},depth:{...sp,depth:sp.depth+120,grossM2:sp.frontage*(sp.depth+120)*sp.levels/576},programAboveLevels:{...sp,programLevels:sp.levels+1},frontage:{...sp,frontage:sp.frontage+24,grossM2:(sp.frontage+24)*sp.depth*sp.levels/576}};
  for(const [k,m]of Object.entries(ms)){assert.ok(accepted(()=>nativeC.verifySpec(m)));assert.ok(!accepted(()=>nativeS.serviceFloor(m,1)));baselineAccepted++;assert.ok(!accepted(()=>newC.verifySpec(m)));assert.ok(!accepted(()=>newS.serviceFloor(m,1)));mutantRejections[k]++;}
 }
 assert.throws(()=>prepareActualV1ServiceHeaderShapeCandidate({contract:raw[nameC]+' ',services:raw[nameS]}));assert.throws(()=>prepareActualV1ServiceHeaderShapeCandidate({contract:raw[nameC],services:raw[nameS]+' '}));
 const report={sourcePin:expectedSchoolSourcePin,allDistinctOriginalSpecs:specs.size,sourceSpecEntries:instances,validHeaders:headers,validServiceSpecs:services,actualDistinctServicePatternFloorsByteIdentical:actualFloors,baselineIncorrectHeaderAccepts:baselineAccepted,mutantRejections,sourcePins:originalServiceHeaderPins,nativeDependencies,candidatePins:{contract:candidate.contractSHA256,services:candidate.servicesSHA256},sourceOnly:true,formalWriteAuthorized:false,mayActivate:false,actualReleaseCAS:null};
 assert.equal(sha(JSON.stringify(report)),'bf897e14c38a464cac6ee1d5d226a8b9d642467df026e08de7a687152208c1f5');
 const saved=JSON.parse(fs.readFileSync(new URL('./evidence/actual-v1-service-header-shape-candidate-v1.json',import.meta.url),'utf8'));assert.deepEqual(report,saved);
});
