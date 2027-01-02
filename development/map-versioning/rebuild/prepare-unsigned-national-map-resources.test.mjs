import assert from 'node:assert/strict';import {readFileSync,readdirSync,existsSync} from'node:fs';import {join} from'node:path';import{createHash}from'node:crypto';
import{prepareUnsignedNationalMapSourceResources}from'./prepare-unsigned-national-map-resources.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),flip=x=>{const b=Buffer.from(x);b[0]^=1;return b};
export function verifyActualUnsignedSourceResourcePackage({stagedRoot,unusedOutput,inputs}){
 const raw=readFileSync(join(stagedRoot,'unsigned-resource-inventory.json')),p=JSON.parse(raw);assert.equal(sha(raw),'53278610b6835e4f11baf17dac7d458520d32084d5c0d5e002f1305869aecb48');assert.equal(p.rawDistrictResources,296);assert.equal(p.rawDistrictResourceBytes,90233381);assert.equal(p.exactOriginalBytesReused,3);
 assert.deepEqual(readdirSync(stagedRoot).sort(),['original-address-directory.raw.json','raw-districts','unsigned-resource-inventory.json']);assert.deepEqual(readdirSync(join(stagedRoot,'raw-districts')).sort(),p.rows.map(x=>x.district+'.json').sort());
 const ids=new Set();let bytes=0;for(const r of p.rows){assert(!ids.has(r.district));ids.add(r.district);const b=readFileSync(join(stagedRoot,r.path));assert.equal(sha(b),r.rawCandidateSHA);assert.equal(b.length,r.rawCandidateBytes);const x=JSON.parse(b);assert.equal(x.district,r.district);bytes+=b.length;}
 assert.equal(bytes,90233381);assert.equal(sha(readFileSync(join(stagedRoot,'original-address-directory.raw.json'))),p.originalAddressDirectorySHA);assert(p.noGameManifestOrPinWritten&&p.sourceOnly&&p.mayActivate===false&&p.signedMap===false&&p.formalWriteAuthorized===false&&p.authorizesWrite===false);
 assert.equal(p.blocking.signedStreetRetentionIntegration,null);assert.equal(p.blocking.signedIndoorProfileIntegration,null);assert.equal(p.blocking.actualOwnerRightsAndSaveMigration,null);assert.equal(p.blocking.formalMapApproval,null);assert.equal(p.blocking.officialWebsiteAcceptance,null);
 assert(!existsSync(unusedOutput));const neg=[];
 for(const k of ['inventoryBytes','ownerManifestBytes','physicalGeometryBytes','signedManifestBytes','signedDirectoryBytes']){assert.throws(()=>prepareUnsignedNationalMapSourceResources({...inputs,output:unusedOutput,[k]:flip(inputs[k])}));assert(!existsSync(unusedOutput));neg.push(k);}
 for(const k of ['readCandidate','readNativeReview']){assert.throws(()=>prepareUnsignedNationalMapSourceResources({...inputs,output:unusedOutput,[k]:(...a)=>flip(inputs[k](...a))}));assert(!existsSync(unusedOutput));neg.push(k);}
 assert.throws(()=>prepareUnsignedNationalMapSourceResources({...inputs,output:stagedRoot}),/already exists/);neg.push('existingOutput');
 return {indexSHA:sha(raw),sourceOnly:true,mayActivate:false,signedMap:false,formalWriteAuthorized:false,rawDistrictReadbacks:296,rawDistrictResourceBytes:bytes,originalDirectoryReadback:true,noGamePinOrManifest:true,wrongInputNoOutputChecks:neg};
}
