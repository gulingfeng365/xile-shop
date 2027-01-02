// Pure exact-source replay: node inspect.mjs <archive c8fab364...> <old manifest raw> <old XLC district raw>
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewSidecar} from './review.mjs';
const [archive,manifestPath,districtPath]=process.argv.slice(2);
assert(archive&&manifestPath&&districtPath,'exact archive, original manifest and district required');
const e=JSON.parse(readFileSync(new URL('./proof.json',import.meta.url),'utf8')),pins=e.pins,root=new URL('../../../../../../',import.meta.url);
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha=b=>createHash('sha256').update(b).digest('hex');
function source(path){const b=readFileSync(join(archive,path));assert.equal(git(b),pins.sourceFiles[path],path);return b.toString('utf8')}
function current(path,expected){const b=readFileSync(new URL(path,root));assert.equal(git(b),expected,path);return b.toString('utf8')}
for(const [path,expected]of Object.entries(pins.currentPublisherFiles))current(path,expected);
for(const [path,expected]of Object.entries(pins.priorCompilerAndAssemblyFiles))current(path,expected);
const profile=JSON.parse(current('development/map-versioning/rebuild/review/evidence/dormant-typed-river-reach-compiler-v1/profile.json',pins.priorCompilerAndAssemblyFiles['development/map-versioning/rebuild/review/evidence/dormant-typed-river-reach-compiler-v1/profile.json']));
const mb=readFileSync(manifestPath),db=readFileSync(districtPath);
assert.equal(git(mb),pins.originalManifestGitBlob);assert.equal(git(db),pins.originalDistrictGitBlob);
assert.equal(mb.length,pins.originalManifestBytes);assert.equal(db.length,pins.originalDistrictBytes);
const manifestText=mb.toString('utf8'),m=JSON.parse(manifestText),parentPin={...m.format,revision:m.revision,manifestDigest:sha(mb)};
const src=source('development/map-versioning/xl-map-02-a-manifest.mjs').replace(/^import .*;\s*$/gm,'').replace(/^export\s+/gm,'');
const createMapManifest=new Function('createHash','metre',src+'\nreturn createMapManifest')(createHash,24);
const ruralIndex=new Function(source('site/city2d-rural-shard-index.js').replace(/^export\s+/gm,'')+'\nreturn ruralDistrictShards')();
const adminIndex=createMapManifest({regions:JSON.parse(source('design/world/regions.json')),boundaries:JSON.parse(source('design/world/administrative-boundaries.geojson')),spatialIndex:JSON.parse(source('design/world/spatial-index.json')),ruralIndex,revision:m.sourceRevision});
const block=source('site/city2d-rebuild-block.js'),overlapSource=block.slice(block.indexOf('export function overlaps'),block.indexOf('export function contains')).replace('export ','');
const overlaps=new Function(overlapSource+'\nreturn overlaps')();
const land=source('development/map-versioning/rebuild/land.mjs'),surfaceSource=land.slice(land.indexOf('const worldPoint'),land.indexOf('function protectedJunctions')).replace(/export /g,'');
const surface=new Function('pixelsPerKm','overlaps',surfaceSource+'\nreturn surface')(24000,overlaps);
const ctx={parentPin,manifestText,hydrologyText:source('design/world/hydrology.json'),adminIndex,districtTextById:new Map([[profile.scope.district,db.toString('utf8')]]),surface};
const result=reviewSidecar(ctx,profile),{sidecar,...summary}=result;
assert.deepEqual(summary,e.proof);
const frozen=readFileSync(new URL('./sidecar.review.json',import.meta.url),'utf8');
assert.equal(JSON.stringify(sidecar)+'\n',frozen);assert.equal(sha(frozen),summary.reference.digest);
console.log(JSON.stringify(summary));
