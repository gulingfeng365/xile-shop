// Static read-only artifact audit, never a game executable. Explicit pinned original source root.
// CITY_NATIONAL=1 node tools/audit-signed-residential-industrial-scale.mjs /path/to/9c6c221 checkout [district ...]
// Omit district list to audit all 296, emitting JSON lines; no new map artefacts or production writes.
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {auditSignedDistrictScale} from '../development/map-versioning/residential-industrial-scale-candidate.mjs';
const e=JSON.parse(await readFile(new URL('../development/evidence/signed-residential-industrial-scale-evidence.json',import.meta.url),'utf8'));
const root=process.argv[2];
if(!root||process.env.CITY_NATIONAL!=='1')throw Error('exact original national artifact root required');
const digest=b=>createHash('sha256').update(b).digest('hex');
const read=async(path,sha)=>{const b=await readFile(join(resolve(root),path));if(digest(b)!==sha)throw Error('native source pin mismatch '+path);return b};
for(const [path,p] of Object.entries(e.officialModuleProof)) await read(path,p.sha256);
const load=path=>import(pathToFileURL(join(resolve(root),'site',path)).href);
const [g,b,c,d,h,s]=await Promise.all(['city2d-grid.js','city2d-rebuild-block.js','city2d-map-contract.js','city2d-rebuild-district.js','city2d-rebuild-housing.js','city2d-rebuild-services.js'].map(load));
if(!g.national||g.metre!==24)throw Error('wrong national geometry');
const native={...b,...c,...d,readFloor:(spec,level)=>spec.kind==='housing'?h.housingFloor(spec,level):s.serviceFloor(spec,level)};
const manifest=JSON.parse(await read(e.manifestPath,e.manifestSHA256));
if(manifest.revision!==e.manifestRevision||manifest.format.unitsPerMetre!==24||manifest.districts.length!==296)throw Error('signed map manifest mismatch');
const scope=process.argv.slice(3);
if(new Set(scope).size!==scope.length||scope.some(id=>!manifest.districts.some(x=>x.id===id)))throw Error('invalid duplicate or unknown district');
const selected=manifest.districts.filter(x=>!scope.length||scope.includes(x.id));
let reconciled=0;
const national={};const integerKeys=['buildings','curbBays','housingBuildings','units','residentialCurbBays','onePerUnitShort','offStreetDrawings','offStreetDrawingStalls','heavyBuildings','heavySiteEnvelopeFits','heavySiteEnvelopeMissing'];
const expectedDistricts=new Map(e.fullNational.districts.map(q=>[q.district,q]));
for(const row of selected){
  const raw=await read('development/map-versioning/rebuild/rail-map/districts/'+row.id+'.json',row.digest);
  if(raw.byteLength!==row.bytes)throw Error('signed district byte length mismatch');
  const actual=auditSignedDistrictScale(JSON.parse(raw),row,native);
  if(!actual.physicalSummaryParity)throw Error('native/manifest housing area or parking mismatch '+row.id);
  const sample=e.samples.find(x=>x.district===row.id)?.expectedSummary;
  if(sample){
    const keys=['buildings','curbBays','housingBuildings','units','residentialCurbBays','onePerUnitShort','offStreetDrawings','offStreetDrawingStalls','heavyBuildings','heavySiteEnvelopeFits','heavySiteEnvelopeMissing'];
    for(const k of keys)if(actual[k]!==sample[k])throw Error('signed sample regression '+row.id+' '+k);
  }
  const expected=expectedDistricts.get(row.id);
  if(!expected||expected.buildings!==actual.buildings||expected.units!==actual.units||expected.heavy!==actual.heavyBuildings||expected.heavyFit!==actual.heavySiteEnvelopeFits||expected.scenarioShort!==actual.onePerUnitShort||expected.drawStalls!==actual.offStreetDrawingStalls||!expected.areaParity||!expected.parkingParity)throw Error('national V2 district regression '+row.id);
  for(const k of integerKeys)national[k]=(national[k]??0)+actual[k];
  console.log(JSON.stringify(actual));reconciled++;
}
if(reconciled===296)for(const k of integerKeys)if(national[k]!==e.fullNational.summary[k])throw Error('national V2 tally regression '+k);
console.log(JSON.stringify({districts:reconciled,fullCoverage:reconciled===296,national,actualGameAcceptance:false,writes:0}));
