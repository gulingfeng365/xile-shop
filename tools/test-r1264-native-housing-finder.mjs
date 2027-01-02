import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {composeR1264NativeHousingFinder,housingFinderEdits} from './compose-r1264-native-housing-finder.mjs';
const H=s=>createHash('sha256').update(s).digest('hex');
const p=JSON.parse(readFileSync(new URL('../development/evidence/r1264-native-housing-finder-proof.json',import.meta.url),'utf8'));
const [city,nativeDir]=process.argv.slice(2);assert.ok(city&&nativeDir,'actual immutable city raw and native source directory');
process.env.CITY_NATIONAL='1';
for(const [name,pin] of Object.entries(p.nativeSourcePins)){
 if(name==='city2d-nation-seats-line'){const line=readFileSync(join(nativeDir,'city2d-nation-data.js'),'utf8').split('\n').find(x=>x.startsWith('export const seats='));assert.equal(H(line),pin)}
 else assert.equal(H(readFileSync(join(nativeDir,name),'utf8')),pin);
}
const {readBlock}=await import(pathToFileURL(resolve(nativeDir,'city2d-rebuild-district.js'))),{housingSlots}=await import(pathToFileURL(resolve(nativeDir,'city2d-rebuild-housing.js')));
const rows=p.nativeBlockInputs.map(q=>{const b=readBlock(q.shard,q.place,q.record),lot=q.id?b.lots.find(l=>l.id===q.id):b.lots.find(l=>l.spec.kind==='housing');return lot});
const helper=housingFinderEdits[0][1].split('\nfunction officialResidenceLandmark')[0];
const {parseNativeResidenceQuery,readNativeResidenceGeometry}=new Function(helper+';return {parseNativeResidenceQuery,readNativeResidenceGeometry}')();
const pin={revision:'rev',manifestDigest:'digest',minor:0};let now=pin,active=true,override=null,late=false;
const view={districtFor:id=>rows.find(q=>q.id===id)?.district??null},session={pin,map:{view:()=>view,pin:()=>now},destination:async id=>{if(late)active=false;return override??rows.find(q=>q.id===id)}};
const read=value=>readNativeResidenceGeometry(session,parseNativeResidenceQuery(value),()=>active,async()=>({housingSlots}));
for(let i=0;i<rows.length;i++)assert.deepEqual(await read(rows[i].id),p.good[i]);
assert.deepEqual(await read('plot-ginkgo-003#204'),p.exactSecondFloor);
for(const v of [rows[0].id+'#104',rows[0].id+':2','home#101','xlb-not-registered-1',rows[0].id+'#0101','https://other.example/'])assert.equal(await read(v),null);
override={...rows[0],district:'wrong-district'};assert.equal(await read(rows[0].id),null);
override={...rows[0],spec:{...rows[0].spec,use:'retail'}};assert.equal(await read(rows[0].id),null);override=null;
now={...pin,minor:1};assert.equal(await read(rows[0].id),null);now=pin;active=false;assert.equal(await read(rows[0].id),null);active=true;late=true;assert.equal(await read(rows[0].id),null);
const source=readFileSync(city,'utf8'),candidate=composeR1264NativeHousingFinder(source);assert.throws(()=>composeR1264NativeHousingFinder(source+' '));
const file=join(mkdtempSync(join(tmpdir(),'r1264-physical-residence-')),'city2d.mjs');writeFileSync(file,candidate);assert.equal(spawnSync(process.execPath,['--check',file],{stdio:'inherit'}).status,0);
console.log('Original native readBlock, exact housingSlots, source-only helper, inverse and syntax checks PASS. No gameplay.');
