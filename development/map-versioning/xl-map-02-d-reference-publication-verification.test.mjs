import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createReferencePublicationVerification,verifyReferencePublicationVerification} from './xl-map-02-d-reference-publication-verification.mjs';
const f=JSON.parse(process.env.XL_MAP_D_REFERENCE_PUBLICATION_FIXTURE??'null');
test('actual current official NHS/DfE PDFs and exact printed table rows, not a substitute link',{skip:!f},()=>{
 const hbnPdf=readFileSync(f.hbn),bbPdf=readFileSync(f.bb),extract=(p,a,b)=>execFileSync('pdftotext',['-layout','-f',String(a),'-l',String(b),p,'-'],{encoding:'utf8'}),hbnTableText=extract(f.hbn,12,13),bbSchoolText=extract(f.bb,15,20);
 const input={hbnPdf,bbPdf,hbnTableText,bbSchoolText},p=createReferencePublicationVerification(input);
 assert.ok(verifyReferencePublicationVerification(p,p.verificationDigest));assert.equal(verifyReferencePublicationVerification({...p,hbnAdultWard:{...p.hbnAdultWard,canonicalDocumentUrl:'not-owner'}},p.verificationDigest),false);
 assert.throws(()=>createReferencePublicationVerification({...input,hbnPdf:Buffer.from('bad')}),/pin/);
 assert.throws(()=>createReferencePublicationVerification({...input,hbnTableText:'23.5'}),/table/);
 assert.match(execFileSync('pdfinfo',[f.hbn],{encoding:'utf8'}),/^Pages:\s+37$/m);assert.match(execFileSync('pdfinfo',[f.bb],{encoding:'utf8'}),/^Pages:\s+45$/m);
 if(f.output)writeFileSync(f.output,JSON.stringify(p));
 console.log(JSON.stringify({digest:p.verificationDigest,referenceDigest:p.calibrationReferenceDigest,hbn:p.hbnAdultWard.pdfSha256,bb:p.bb103.pdfSha256}));
});
