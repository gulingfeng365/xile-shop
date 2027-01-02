// Pure exact-source artifact review: node inspect.mjs <old manifest raw> <old XLC district raw>
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewLegacyGuard} from './review.mjs';
const [manifestPath,districtPath]=process.argv.slice(2);assert(manifestPath&&districtPath,'exact original manifest and district required');
const e=JSON.parse(readFileSync(new URL('./proof.json',import.meta.url),'utf8')),pins=e.pins,root=new URL('../../../../../../',import.meta.url);
const git=b=>{b=Buffer.isBuffer(b)?b:Buffer.from(b);return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
function source(path,expected){const b=readFileSync(new URL(path,root));assert.equal(git(b),expected,path);return b.toString('utf8')}
const newSource=source('development/map-versioning/rebuild/artifact.mjs',pins.newArtifactGitBlob);
source('development/map-versioning/rebuild/river-reach-format-guard.mjs',pins.guardGitBlob);
const contractSource=source('site/city2d-map-contract.js',pins.mapContractGitBlob);
let oldSource=newSource;
for(const [a,b]of [...e.spans].reverse()){assert.equal(oldSource.split(b).length,2);oldSource=oldSource.replace(b,a)}
assert.equal(git(oldSource),pins.oldArtifactGitBlob,'old source inverse mismatch');
const manifestBytes=readFileSync(manifestPath),districtBytes=readFileSync(districtPath);
assert.equal(git(manifestBytes),pins.originalManifestGitBlob);assert.equal(git(districtBytes),pins.originalDistrictGitBlob);
assert.equal(manifestBytes.length,pins.originalManifestBytes);assert.equal(districtBytes.length,pins.originalDistrictBytes);
const result=reviewLegacyGuard({oldSource,newSource,contractSource,manifestBytes,districtBytes});
assert.deepEqual(result,e.proof);
console.log(JSON.stringify(result));
