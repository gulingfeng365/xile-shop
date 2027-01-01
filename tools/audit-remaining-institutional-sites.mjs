// Read-only source artifact runner. No game/server, writes, signing or release.
// CITY_NATIONAL=1 node tools/audit-remaining-institutional-sites.mjs SOURCE_ROOT PARENT_ROOT MATERIALIZED_ROOT INSTITUTION_REPORT SCHOOL_V3 JOINT_V3 SCHOOL_V2 JOINT_V2 SCHOOL_V4 JOINT_V4 AIRPORT_SOURCE
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [sourceRoot,parentRoot,materializedRoot,institutionReport,schoolReport,jointReport,schoolMaterializedReport,jointMaterializedReport,schoolLatestReport,jointLatestReport,airport]=process.argv.slice(2);
if(process.argv.length!==13||process.env.CITY_NATIONAL!=='1'||!airport)throw Error('exact original artifact paths and national mode required');
const source=readFileSync(new URL('../development/map-versioning/rebuild/institutional-site-uncapped-continuation.mjs',import.meta.url),'utf8');
const root=resolve(sourceRoot),base=pathToFileURL(join(root,'development/map-versioning/rebuild/institutional-site-uncapped-continuation.mjs')).href;
// The same branch-independent source file imports the exact pinned original
// #1651/#2440/native source checkout. Only import locations change; the
// algorithm body is identical. No source or artifact is written locally.
const shifted=source.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href));
const {continueRealInstitutionSites}=await import('data:text/javascript;base64,'+Buffer.from(shifted).toString('base64'));
const r=await continueRealInstitutionSites({sourceRoot:root,parentRoot,materializedRoot,institutionReport,schoolReport,jointReport,schoolMaterializedReport,jointMaterializedReport,schoolLatestReport,jointLatestReport,airportSourceText:readFileSync(airport,'utf8'),progress:(...p)=>console.error('progress',...p)});
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const compact={scope:r.scope,pin:r.pin,sourceInputs:r.sourceInputs,fixedProof:r.fixedProof,targets:r.targets,stationExcluded:r.stationExcluded,selectedBlocks:r.selectedBlocks,selectedInstitutions:r.selectedInstitutions,districts:r.districts.map(d=>({district:d.district,sourceDigest:d.sourceDigest,plans:d.plans.map(({prospectiveAddressAndParking,localSignedDependencyLocators,...p})=>({...p,addressCount:prospectiveAddressAndParking?.length??null,addressSHA:prospectiveAddressAndParking?h(prospectiveAddressAndParking):null,localDependencyCount:localSignedDependencyLocators?.length??null}))}))};
console.log(JSON.stringify(compact));
