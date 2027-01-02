// Source-only canonical preflight per DISTINCT signed v1 housing spec, not ordinary movement or live admission.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex'),norm=s=>s.replace(/\?v=[^'"]+(?=['"])/g,'');
export const sourcePins=Object.freeze({originalHead:'3f8337f05e92cbd448813c92dc3ef54f8463a970',entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',housingDesign:'ee911e39a571b07b005232a9ee2e88243eb2a323a74942dbf59fca7dd852c19c',housingNative:'d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d',areaNative:'0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e',contractNative:'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14'});
const actualDeps=Object.freeze({'city2d-grid.js':'cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e','city2d-nation-data.js':'f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604','city2d-rebuild-block.js':'ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4','city2d-map-contract.js':sourcePins.contractNative});
const authority=()=>({actualOccupancy:null,actualHousingRights:null,actualOfficialRegistration:null,actualPublisherCAS:null,formalWriteAuthorized:false,mayActivate:false,sourceOnly:true});
function immutableRoot(input){
 const root=fs.realpathSync(input),git=(...a)=>execFileSync('git',a,{cwd:root}).toString().trim();
 assert.equal(fs.realpathSync(git('rev-parse','--show-toplevel')),root);assert.equal(git('rev-parse','HEAD'),sourcePins.originalHead);assert.equal(git('status','--porcelain=v1','--untracked-files=no','--','site','development/map-versioning','design/world'),'');assert.equal(sha(fs.readFileSync(root+'/development/map-versioning/rebuild/housing-design.mjs')),sourcePins.housingDesign);
 return root;
}
const leaf=(entry,n)=>{const p=JSON.stringify('/'+n)+':"',i=entry.indexOf(p),z=i+p.length;assert.ok(i>=0&&entry.indexOf(p,i+1)===-1);return gunzipSync(Buffer.from(entry.slice(z,entry.indexOf('"',z)),'base64')).toString('utf8');};
export async function openActualV1HousingHeaderReview({sourceRoot,actualEntry,nativeDir}){
 assert.equal(process.env.CITY_NATIONAL,'1');const root=immutableRoot(sourceRoot),dir=fs.realpathSync(nativeDir);assert.equal(typeof actualEntry,'string');assert.equal(sha(actualEntry),sourcePins.entry);
 for(const [n,p] of Object.entries(actualDeps)){const x=dir+'/'+n;assert.equal(fs.realpathSync(x),x);assert.equal(sha(fs.readFileSync(x)),p);}
 const raw={};for(const[n,k]of [['city2d-rebuild-housing.js','housingNative'],['city2d-rebuild-area.js','areaNative'],['city2d-map-contract.js','contractNative']]){raw[n]=leaf(actualEntry,n);assert.equal(sha(raw[n]),sourcePins[k]);if(k!=='contractNative'){assert.equal(norm(raw[n]),norm(fs.readFileSync(root+'/site/'+n,'utf8')),'actual native source vs original builder');}else assert.equal(sha(fs.readFileSync(dir+'/'+n)),sourcePins[k]);}
 const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64'),rewrite=(s,known)=>s.replace(/from\s*'([^']+)'/g,(m,p)=>{if(!p.startsWith('./'))return m;const n=p.split('?')[0].slice(2);return "from '"+(known[n]||pathToFileURL(dir+'/'+n).href)+"'";});
 const areaURI=uri(rewrite(raw['city2d-rebuild-area.js'],{})),housingURI=uri(rewrite(raw['city2d-rebuild-housing.js'],{'city2d-rebuild-area.js':areaURI}));
 const [native,oldHeader,{housingDesign},{openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin}]=await Promise.all([import(housingURI),import(pathToFileURL(dir+'/city2d-map-contract.js').href),import(pathToFileURL(root+'/development/map-versioning/rebuild/housing-design.mjs').href),import(pathToFileURL(root+'/development/map-versioning/rebuild/school-campus-site-review.mjs').href)]);
 assert.equal(immutableRoot(root),root);
 const validate=spec=>{
  // Same original builder policy including grade, 1..999 levels, legal type,
  // detached masks, perFloor, slot mask, design bed capacity and measured area.
  oldHeader.verifySpec(spec);assert.equal(spec.kind,'housing');const canonical=housingDesign(spec);assert.deepEqual(spec,canonical,'noncanonical actual v1 housing header or measured area');return canonical;
 };
 const ctx=openVerifiedSchoolBoundaryContext(root+'/development/map-versioning/rebuild/rail-map');
 const audit=()=>{
  const patterns=new Map(),byType={},mismatches={depth:0,frontage:0,units:0,people:0,unitArea:0,footprint:0,slotMasks:0,grade:0,unknownType:0};let entries=0;
  for(const d of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(d.id);for(const sp of sh.specs)if(sp.kind==='housing'){entries++;patterns.set(sha(JSON.stringify(sp)),sp);}}
  let originalByteIdentical=0,actualFloorReads=0,oldHeaderWrongAccepts=0,physicalUnits=0,physicalDesignBeds=0,physicalHeaderBedCapacityNotHousehold=0;
  for(const s of patterns.values()){const exact=validate(s);assert.equal(JSON.stringify(s),JSON.stringify(exact));originalByteIdentical++;byType[s.type]=(byType[s.type]??0)+1;
   let seats=0,slots=0;for(let level=1;level<=s.levels;level++){const n=native.housingSlots(s,level);slots+=n.length;seats+=n.reduce((n,r)=>n+r.people,0);native.housingFloor(s,level);actualFloorReads++;}
   assert.equal(slots,s.units,'actual original dwelling number count');assert.equal(seats,s.people,'actual original capacity, not household occupancy');physicalUnits+=slots;physicalDesignBeds+=seats;if(s.people!==s.units*s.householdSize)physicalHeaderBedCapacityNotHousehold++;
   const mutated={depth:{...s,depth:s.depth+120,grossM2:s.frontage*(s.depth+120)*s.levels/576},frontage:{...s,frontage:s.frontage+24,grossM2:(s.frontage+24)*s.depth*s.levels/576},units:{...s,units:s.units+1},people:{...s,people:s.people+1},unitArea:{...s,unitM2:s.unitM2+20},footprint:{...s,footprintM2:s.footprintM2+20},slotMasks:{...s,slotMasks:new Array(s.levels).fill(1<<s.perFloor)},grade:{...s,grade:6},unknownType:{...s,type:'unrecognised-housing-type'}};
   for(const[k,m]of Object.entries(mutated)){assert.equal(oldHeader.verifySpec(m),m,'actual old header acceptance evidence');oldHeaderWrongAccepts++;assert.throws(()=>validate(m));mismatches[k]++;}
  }
  return {sourcePin:expectedSchoolSourcePin,sourcePins,nativeDependencies:actualDeps,distinctHousingSpecs:patterns.size,districtHousingSpecEntries:entries,originalByteIdentical,actualFloorReads,byType,oldHeaderWrongAccepts,rejectedByCanonicalSource:mismatches,patternOnlyPhysicalUnits:physicalUnits,patternOnlyPhysicalDesignBeds:physicalDesignBeds,physicalHeaderBedCapacityNotHousehold,distinctSpecPublisherOnly:true,reconstructInOrdinaryMovement:false,...authority()};
 };
 return Object.freeze({audit,validate});
}
