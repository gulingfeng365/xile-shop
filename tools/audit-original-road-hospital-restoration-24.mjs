// Source-only static raw candidate audit, no game/session or publication.
import {readFileSync} from 'node:fs';
import {restore24OriginalHospitalRoadBlocks} from '../development/map-versioning/rebuild/restore-original-road-hospital-blocks-24.mjs';
const [sourceRoot,parentRoot,priorV3Root,overlayInventory,index,roadReport,impactSource,kind='proof',district]=process.argv.slice(2);
if(!sourceRoot||!parentRoot||!priorV3Root||!overlayInventory||!index||!roadReport||!impactSource)throw Error('required exact #2500 inventory, V3 source root, signed parent, original raw 28 index, original road report, original native V3 impact source');
const v=await restore24OriginalHospitalRoadBlocks({sourceRoot,parentRoot,priorV3Root,overlayInventoryBytes:readFileSync(overlayInventory),indexBytes:readFileSync(index),roadReportBytes:readFileSync(roadReport),impactSourceText:readFileSync(impactSource,'utf8')});
if(kind==='proof'||kind==='inventory')console.log(JSON.stringify(v[kind]));else{const d=v.districts.find(x=>x.district===district);if(!d)throw Error('unbound exact child district');if(kind==='gzip')console.log(d.packed.toString('base64'));else if(kind==='review-gzip')console.log(d.reviewPacked.toString('base64'));else throw Error('unknown output');}
