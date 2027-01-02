// Narrow source-only candidate; patch exact native v1 leaves. No deployment, network, state or player code.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const originalServiceHeaderPins=Object.freeze({entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',contract:'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14',services:'647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9'});
export const nativeDependencies=Object.freeze({'city2d-grid.js':'cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e','city2d-nation-data.js':'f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604','city2d-rebuild-block.js':'ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4'});
const once=(source,old,next)=>{const i=source.indexOf(old);assert.ok(i>=0&&source.indexOf(old,i+1)===-1,'exact source span required');return source.slice(0,i)+next+source.slice(i+old.length);};
const originalFloor=`export function serviceFloor(spec,level) {
  if (spec?.kind!=='service' || !Object.hasOwn(profiles,spec.type) ||
      ![spec.levels,spec.programLevels,level].every(n=>Number.isSafeInteger(n) && n>=1 && n<=99) ||
      spec.programLevels>spec.levels || level>spec.levels) throw Error('invalid service floor');
  const p=profiles[spec.type], {frontage:w,depth:h}=spec;
  const front=w/2, corridor=h/2, aisle=4*metre, d=p.roomDepth;
  if (2*(outer+p.bay+partition)+aisle!==w || 2*(outer+d+partition)+p.hall!==h)
    throw Error('inconsistent service dimensions');
`;
const nextFloor=`// A v1 header must describe a native reconstructible service footprint.
// The exact same constant-time profile gate is used by the header and floor.
function nativeServiceHeaderProfile(spec) {
  if (spec?.kind!=='service' || !Object.hasOwn(profiles,spec.type) ||
      ![spec.levels,spec.programLevels].every(n=>Number.isSafeInteger(n) && n>=1 && n<=99) ||
      spec.programLevels>spec.levels) throw Error('invalid service floor');
  const p=profiles[spec.type], {frontage:w,depth:h}=spec;
  if (2*(outer+p.bay+partition)+4*metre!==w || 2*(outer+p.roomDepth+partition)+p.hall!==h)
    throw Error('inconsistent service dimensions');
  return p;
}
export function verifyNativeServiceHeaderShape(spec) {
  nativeServiceHeaderProfile(spec);
  return spec;
}
export function serviceFloor(spec,level) {
  if (!Number.isSafeInteger(level) || level<1 || level>99 || level>spec?.levels) throw Error('invalid service floor');
  const p=nativeServiceHeaderProfile(spec), {frontage:w,depth:h}=spec;
  const front=w/2, corridor=h/2, aisle=4*metre, d=p.roomDepth;
`;
const originalContractImport=`import {metre,pixelsPerKm} from './city2d-grid.js?v=w63owner3-nation296';`;
const nextContractImport=originalContractImport+'\n'+`import {verifyNativeServiceHeaderShape} from './city2d-rebuild-services.js?v=w63owner3-nation296';`;
const oldContractEnd=`  if(s.kind==='service' && (!identifier(s.capacity?.unit)||!Number.isSafeInteger(s.capacity.amount)||s.capacity.amount<0))
    throw Error('invalid design capacity');
  return s;
}
export function verifyLot(b) {`;
const newContractEnd=`  if(s.kind==='service' && (!identifier(s.capacity?.unit)||!Number.isSafeInteger(s.capacity.amount)||s.capacity.amount<0))
    throw Error('invalid design capacity');
  if(s.kind==='service')verifyNativeServiceHeaderShape(s);
  return s;
}
export function verifyLot(b) {`;
export function prepareActualV1ServiceHeaderShapeCandidate({contract,services}){
 assert.equal(typeof contract,'string');assert.equal(typeof services,'string');
 assert.equal(sha(contract),originalServiceHeaderPins.contract,'exact original v1 contract bytes');assert.equal(sha(services),originalServiceHeaderPins.services,'exact original v1 service native bytes');
 const candidateServices=once(services,originalFloor,nextFloor),candidateContract=once(once(contract,originalContractImport,nextContractImport),oldContractEnd,newContractEnd);
 // These two returned source leaves are not hooked to an actual publisher or site by this module.
 return {contract:candidateContract,services:candidateServices,contractSHA256:sha(candidateContract),servicesSHA256:sha(candidateServices),sourceOnly:true,formalWriteAuthorized:false,mayActivate:false,actualReleaseCAS:null};
}
