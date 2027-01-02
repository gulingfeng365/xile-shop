// Source-only raw audit; no game execution or deployment.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {restoreOriginalRoadHospitalBlocks} from '../development/map-versioning/rebuild/restore-original-road-hospital-blocks.mjs';
const [sourceRoot,parentRoot,supplementRoot,candidateRoot,impactSource,roadReport,kind='proof',district]=process.argv.slice(2);
if(!sourceRoot||!parentRoot||!supplementRoot||!candidateRoot||!impactSource||!roadReport)throw Error('required source root, original signed bundle, #2461 V2 source, #2496 candidate directory, exact native impact source, exact #2485 evidence');
const v=await restoreOriginalRoadHospitalBlocks({sourceRoot,parentRoot,supplementRoot,candidateRoot,overlayInventoryBytes:readFileSync(join(candidateRoot,'national-overlay-inventory.json')),hostProofBytes:readFileSync(join(candidateRoot,'host-proof.json')),impactSourceText:readFileSync(impactSource,'utf8'),roadReportBytes:readFileSync(roadReport)});
if(kind==='proof'||kind==='inventory')console.log(JSON.stringify(v[kind]));else{
 const d=v.districts.find(x=>x.district===district);if(!d)throw Error('only recovered exact source districts');
 if(kind==='gzip')console.log(d.packed.toString('base64'));else if(kind==='review-gzip')console.log(d.reviewPacked.toString('base64'));else throw Error('unknown output');
}
