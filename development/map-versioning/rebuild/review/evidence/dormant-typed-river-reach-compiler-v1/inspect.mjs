// node inspect.mjs <exact original archive root> <exact XLC signed district raw>
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewReach} from './review.mjs';
const [root,districtPath]=process.argv.slice(2);
assert(root&&districtPath,'exact original archive and district raw required');
const e=JSON.parse(readFileSync(new URL('./proof.json',import.meta.url),'utf8')),profile=JSON.parse(readFileSync(new URL('./profile.json',import.meta.url),'utf8'));
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function source(path){const bytes=readFileSync(join(root,path));assert.equal(git(bytes),e.pins.files[path],path);return bytes.toString('utf8')}
const bytes=readFileSync(districtPath);assert.equal(git(bytes),e.pins.districtGitBlob);
const raw=JSON.parse(bytes),hydrology=JSON.parse(source('design/world/hydrology.json'));
assert.equal(profile.source.hydrologyGitBlob,e.pins.files['design/world/hydrology.json']);

const m={};
function mod(k,s,n){const imports=[...s.matchAll(/^import \{([\s\S]*?)\} from ['"]\.\/city2d-([^?'"]+)\.js(?:\?[^'"]*)?['"];\s*$/gm)],env={document:{documentElement:{dataset:{nation:'63'}}}};for(const q of imports){const o=m[q[2]]??{};for(const p of q[1].split(',')){const [n,as]=p.trim().split(/\s+as\s+/);if(n in o)env[as??n]=o[n]}}for(const q of imports)s=s.replace(q[0],'');s=s.replace(/^export\s+/gm,'');return m[k]=new Function(...Object.keys(env),s+'\nreturn {'+n.split(' ').join(',')+'}')(...Object.values(env))}
mod('nation-data',source("site/city2d-nation-data.js"),'seats land');const grid=mod('grid',source("site/city2d-grid.js"),'national across deep metre pixelsPerKm streetRow blockCoords blockKey coreI coreJ anchors placeBlock coreX coreY streetMotionMs localLane streetTop streetInset');
const block=mod('rebuild-block',source("site/city2d-rebuild-block.js"),'streetX streetY streetRect contains overlaps directions lane parkingDepth parkingLength walkLine verge pavement frontSetback layoutBlock fromFloor toFloor crossingWidth');
mod('map-contract',source("site/city2d-map-contract.js"),'mapFormat buildingPrefix requireId verifySpec segmentId rectangle streetSegment routeMetres');
const d=mod('rebuild-district',source("site/city2d-rebuild-district.js"),'openDistrict readBlock').openDistrict(raw);

mod('rebuild-physics',source('site/city2d-rebuild-physics.js'),'clip terrainClear');
mod('rebuild-streets',source('site/city2d-rebuild-streets.js'),'streetId createStreetNetwork shortestPath');
const links=mod('rebuild-links',source('site/city2d-rebuild-links.js'),'settlementStreets crossesWater bridgeDeckRect bridgeRails');
const legacy=links.settlementStreets(raw.footways);
const result=reviewReach({raw,grid,block,legacy,hydrology,profile});
assert.deepEqual(result,e.proof);
console.log(JSON.stringify(result));
