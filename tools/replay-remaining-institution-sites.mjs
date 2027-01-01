// Source-only read-only replay of a previously captured compact source report.
// CITY_NATIONAL=1 node tools/replay-remaining-institution-sites.mjs SOURCE_ROOT PARENT_ROOT COMPACT_REPORT DISTRICT
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [sourceRoot,parentRoot,compact,district]=process.argv.slice(2);
if(process.argv.length!==6||process.env.CITY_NATIONAL!=='1')throw Error('original static source, parent, compact report, district required');
const path=resolve(sourceRoot),src=readFileSync(new URL('../development/map-versioning/rebuild/institutional-site-uncapped-report.mjs',import.meta.url),'utf8');
const base=pathToFileURL(join(path,'development/map-versioning/rebuild/institutional-site-uncapped-report.mjs')).href;
const shifted=src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href));
const {replayRemainingInstitutionDistrict}=await import('data:text/javascript;base64,'+Buffer.from(shifted).toString('base64'));
const report=JSON.parse(readFileSync(compact,'utf8')),row=report.districts.find(d=>d.district===district);
if(!row)throw Error('district absent from compact source result');
console.log(JSON.stringify(replayRemainingInstitutionDistrict({previousBytes:readFileSync(join(parentRoot,'districts',district+'.json')),parentManifestBytes:readFileSync(join(parentRoot,'manifest.json')),districtPlan:row})));
