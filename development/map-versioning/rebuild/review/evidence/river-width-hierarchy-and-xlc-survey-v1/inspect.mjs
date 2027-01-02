// Read-only exact archived source replay: node inspect.mjs <archive checkout> <exact original district raw>
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {evaluateSurvey} from './survey.mjs';
const [root,districtPath]=process.argv.slice(2);
assert(root&&districtPath,'exact immutable archive and raw district required');
const evidence=JSON.parse(readFileSync(new URL('./geometry.json',import.meta.url),'utf8'));
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function source(path){const bytes=readFileSync(join(root,path));assert.equal(git(bytes),evidence.pins[path],path);return bytes.toString('utf8')}
const bytes=readFileSync(districtPath);assert.equal(git(bytes),evidence.parent.districtGitBlob);
const raw=JSON.parse(bytes);
const hydrology=JSON.parse(source('design/world/hydrology.json')),transport=JSON.parse(source('design/world/transport-network.json'));
assert(source('site/city2d-rebuild-links.js').includes('export const channelHalf=2*metre;'));
assert(source('development/map-versioning/rebuild/land.mjs').includes('for(const {path} of hydrology.rivers)keepPath(path,10);'));

const m={};
function mod(k,s,n){const imports=[...s.matchAll(/^import \{([\s\S]*?)\} from ['"]\.\/city2d-([^?'"]+)\.js(?:\?[^'"]*)?['"];\s*$/gm)],env={document:{documentElement:{dataset:{nation:'63'}}}};for(const q of imports){const o=m[q[2]]??{};for(const p of q[1].split(',')){const [n,as]=p.trim().split(/\s+as\s+/);if(n in o)env[as??n]=o[n]}}for(const q of imports)s=s.replace(q[0],'');s=s.replace(/^export\s+/gm,'');return m[k]=new Function(...Object.keys(env),s+'\nreturn {'+n.split(' ').join(',')+'}')(...Object.values(env))}
mod('nation-data',source("site/city2d-nation-data.js"),'seats land');const grid=mod('grid',source("site/city2d-grid.js"),'national across deep metre pixelsPerKm streetRow blockCoords blockKey coreI coreJ anchors placeBlock coreX coreY streetMotionMs localLane streetTop streetInset');
const block=mod('rebuild-block',source("site/city2d-rebuild-block.js"),'streetX streetY streetRect contains overlaps directions lane parkingDepth parkingLength walkLine verge pavement frontSetback layoutBlock fromFloor toFloor crossingWidth');
mod('map-contract',source("site/city2d-map-contract.js"),'mapFormat buildingPrefix requireId verifySpec segmentId rectangle streetSegment routeMetres');
const d=mod('rebuild-district',source("site/city2d-rebuild-district.js"),'openDistrict readBlock').openDistrict(raw);

const actual=evaluateSurvey(raw,hydrology,transport,grid,block,d);
assert.deepEqual(actual,evidence.evaluation);
assert(actual.local.results.find(x=>x.widthM===30&&x.offsetM===0).counts.building===undefined);
assert.equal(actual.local.results.find(x=>x.widthM===40&&x.offsetM===0).counts.roads,2);
assert.equal(actual.local.results.find(x=>x.widthM===60&&x.offsetM===0).counts.bay,9);
assert.equal(actual.formalWriteAuthorized,false);assert.equal(actual.mayActivate,false);
console.log(JSON.stringify({nationalRiverCount:actual.national.riverCount,majorCount:actual.national.majorCount,tributaryCount:actual.national.tributaryCount,sourceLengthKm:actual.national.totalLengthKm,localSourceFeatures:actual.local.features,scenarios:actual.local.results.length,actual,evidenceOnly:true}));
