// Separate current public-document verification. Original archive reference
// catalogue/digest remains unchanged; this adds canonical link and exact bytes.
import {createHash} from 'node:crypto';
import {referenceCatalog} from './xl-map-02-d-reference-calibration.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),hash=x=>sha(JSON.stringify(x));
const HBN_SHA='50e735c3fd48f72455429952019221926ec5ff7c133da281b977ffa0ab5e417f',BB_SHA='7202e761f0f91afc4cba17d7f16b7dab64f190fd7c934cf88ac42ba0add22ce1';
const core=Object.freeze({
 scope:'public-design-reference-document-verification-v1',
 calibrationReferenceDigest:hash(referenceCatalog()),
 hbnAdultWard:{legacyDocumentUrl:referenceCatalog().hbnAdultWard.documentUrl,legacyLinkHttpStatusAtCheck:404,canonicalDocumentUrl:'https://www.england.nhs.uk/wp-content/uploads/2009/12/HBN_04-01_Final.pdf',officialPublicationUrl:referenceCatalog().hbnAdultWard.officialPublicationUrl,publishedDate:'2009-12-01',officialPageUpdatedDate:'2025-07-28',pdfCopyrightYear:2013,pdfSha256:HBN_SHA,pdfPages:37,checkedPdfPages:[12,13],printedPages:[3,4],singleBedroomSupportM2:19,singleEnsuiteM2:4.5,singleSuiteM2:23.5,fourBedRoomM2:64,fourBedAssistedShowerM2:6.5,fourBedWcM2:2,fourBedSuiteM2:72.5,referenceOnly:true},
 bb103:{canonicalDocumentUrl:referenceCatalog().bb103.documentUrl,officialPublicationUrl:referenceCatalog().bb103.officialPublicationUrl,edition:'June 2014',pdfSha256:BB_SHA,pdfPages:45,checkedPdfPages:[15,16,17,18,19,20],primaryStandardClassroomRangeM2:[55,62],primaryExtensiveClassroomRangeM2:[62,69],secondaryGeneralClassroomM2:55,secondaryExtensiveClassroomM2:62,generalScienceLabM2:83,specialistScienceLabM2:90,examplePupils:30,referenceOnly:true},
 actualLegalCompliance:null,actualOperatingCapacity:null,formalWriteAuthorized:false
});
export function createReferencePublicationVerification({hbnPdf,bbPdf,hbnTableText,bbSchoolText}={}){
 if(!Buffer.isBuffer(hbnPdf)||sha(hbnPdf)!==HBN_SHA||!Buffer.isBuffer(bbPdf)||sha(bbPdf)!==BB_SHA||typeof hbnTableText!=='string'||typeof bbSchoolText!=='string')throw Error('official document byte pin mismatch');
 // The text is extracted from the verified PDFs by the caller; narrow
 // line/table checks bind example numbers to the named space, not random
 // occurrences elsewhere in the document.
 if(!/Sub-total\s+16\.5\s+19\.0\s+\+2\.5\s+19\.0\s+19\.0/.test(hbnTableText)||!/En-suite shower\s+4\.5\s+4\.5/.test(hbnTableText)||!/Total single-bed\s+21\.0\s+23\.5\s+\+2\.5\s+23\.5\s+23\.5/.test(hbnTableText)||!/4-bed room[^\n]*64\.0/.test(hbnTableText)||!/Assisted shower\s+not included\s+not included\s+not included\s+6\.5/.test(hbnTableText)||!/WC without\s+not included\s+not included\s+not included\s+2\.0/.test(hbnTableText)||!/Total 4-bed\s+60\.0\s+70\.0\s+\+10\.0\s+70\.0\s+72\.5/.test(hbnTableText))throw Error('HBN exact table text verification unavailable');
 if(!/standard classrooms in zone C \(55m2 to 62m2 for 30 pupils\)/.test(bbSchoolText)||!/extensive classrooms in zone D \(62m2 to 69m2 for 30 pupils\)/.test(bbSchoolText)||!/CLA13[^\n]*62m2 for 30/.test(bbSchoolText)||!/SCI05[^\n]*83m2 for 30/.test(bbSchoolText)||!/SCI11[^\n]*90m2 for 30/.test(bbSchoolText))throw Error('BB103 exact examples not found');
 return {...structuredClone(core),verificationDigest:hash(core)};
}
export function verifyReferencePublicationVerification(proof,expectedDigest){
 const {verificationDigest,...body}=proof??{};
 return typeof expectedDigest==='string'&&expectedDigest===verificationDigest&&hash(body)===verificationDigest&&hash(core)===verificationDigest;
}
