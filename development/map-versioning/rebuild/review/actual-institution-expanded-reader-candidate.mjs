// Exact source-only bridge for the existing reviewed institutional envelope source.
// Do not use this to publish a map or grant rights. Two leaf candidate only.
import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
export const institutionReaderPins=Object.freeze({entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',oldContract:'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14',oldServices:'647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9',reviewedMapNativeServices:'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',districtNative:'9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29',areaNative:'0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e'});
export const originalNativeDependencies=Object.freeze({'city2d-grid.js':'cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e','city2d-nation-data.js':'f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604','city2d-rebuild-block.js':'ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4'});
const once=(s,old,next)=>{const i=s.indexOf(old);assert.ok(i>=0&&s.indexOf(old,i+1)===-1,'exact original source span missing/ambiguous');return s.slice(0,i)+next+s.slice(i+old.length);};
const existingNativeFloor=`export function serviceFloor(spec,level) {
  if (spec?.kind!=='service' || !Object.hasOwn(profiles,spec.type) ||
      ![spec.levels,spec.programLevels,level].every(n=>Number.isSafeInteger(n) && n>=1 && n<=99) ||
      spec.programLevels>spec.levels || level>spec.levels) throw Error('invalid service floor');
  verifyInstitutionalEnvelopeShape(spec);
  const p=geometryProfile(spec.type,spec.institutionalEnvelope,spec.cityHall), {frontage:w,depth:h}=spec;
  const front=w/2, corridor=h/2, aisle=4*metre, d=p.roomDepth;
  if (2*(outer+p.bay+partition)+aisle!==w || 2*(outer+d+partition)+p.hall!==h)
    throw Error('inconsistent service dimensions');
`;
const sharedNativeFloor=`// Exact same v1 reconstructible profile gate for signed headers and floors.
// Explicit institutional envelope remains a separate measured-source contract.
function nativeServiceHeaderProfile(spec) {
  if (spec?.kind!=='service' || !Object.hasOwn(profiles,spec.type) ||
      ![spec.levels,spec.programLevels].every(n=>Number.isSafeInteger(n) && n>=1 && n<=99) ||
      spec.programLevels>spec.levels) throw Error('invalid service floor');
  verifyInstitutionalEnvelopeShape(spec);
  const p=geometryProfile(spec.type,spec.institutionalEnvelope,spec.cityHall), {frontage:w,depth:h}=spec;
  if (2*(outer+p.bay+partition)+4*metre!==w || 2*(outer+p.roomDepth+partition)+p.hall!==h)
    throw Error('inconsistent service dimensions');
  return p;
}
export function verifyNativeServiceHeaderShape(spec){
  nativeServiceHeaderProfile(spec);
  return spec;
}
export function serviceFloor(spec,level) {
  if (!Number.isSafeInteger(level) || level<1 || level>99 || level>spec?.levels) throw Error('invalid service floor');
  const p=nativeServiceHeaderProfile(spec), {frontage:w,depth:h}=spec;
  const front=w/2, corridor=h/2, aisle=4*metre, d=p.roomDepth;
`;
const oldGridImport=`import {metre,pixelsPerKm} from './city2d-grid.js?v=w63owner3-nation296';`;
const newGridImport=oldGridImport+'\n'+`import {verifyNativeServiceHeaderShape,verifyInstitutionalEnvelope} from './city2d-rebuild-services.js?v=w63owner3-nation296';`;
const oldContractEnd=`  if(s.kind==='service' && (!identifier(s.capacity?.unit)||!Number.isSafeInteger(s.capacity.amount)||s.capacity.amount<0))
    throw Error('invalid design capacity');
  return s;
}
export function verifyLot(b) {`;
const newContractEnd=`  if(s.kind==='service' && (!identifier(s.capacity?.unit)||!Number.isSafeInteger(s.capacity.amount)||s.capacity.amount<0))
    throw Error('invalid design capacity');
  if(s.kind==='service')verifyNativeServiceHeaderShape(s);
  verifyInstitutionalEnvelope(s);
  return s;
}
export function verifyLot(b) {`;
export function prepareActualInstitutionReaderCandidate({oldContract,oldServices,reviewedMapNativeServices}){
 assert.equal(typeof oldContract,'string');assert.equal(typeof oldServices,'string');assert.equal(typeof reviewedMapNativeServices,'string');
 assert.equal(sha(oldContract),institutionReaderPins.oldContract);assert.equal(sha(oldServices),institutionReaderPins.oldServices);assert.equal(sha(reviewedMapNativeServices),institutionReaderPins.reviewedMapNativeServices);
 // Use only exact independently reviewed current map native source, not a new profile generator.
 let services=once(reviewedMapNativeServices,"import {metre} from './city2d-grid.js';","import {metre} from './city2d-grid.js?v=w63owner3-nation296';");
 services=once(services,"import {measureFloor} from './city2d-rebuild-area.js';","import {measureFloor} from './city2d-rebuild-area.js?v=w63owner3-nation296';");
 services=once(services,existingNativeFloor,sharedNativeFloor);
 const contract=once(once(oldContract,oldGridImport,newGridImport),oldContractEnd,newContractEnd);
 return {contract,services,contractSHA256:sha(contract),servicesSHA256:sha(services),sourceOnly:true,actualMapSigning:null,actualReleaseCAS:null,formalWriteAuthorized:false,mayActivate:false};
}
