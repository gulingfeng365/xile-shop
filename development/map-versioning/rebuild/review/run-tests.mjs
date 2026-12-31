// Full isolated replay from the same external pins and candidate used for
// the review. Run serially so the source reader and whole-map scans do not
// duplicate their large caches. No server, deployment or private data.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readArtifact,sha} from '../artifact.mjs';

const [survey,bundle,workerReceipt]=process.argv.slice(2);
assert.ok(survey&&bundle,'node review/run-tests.mjs SURVEY WORKER_BUNDLE');
const root=resolve(import.meta.dirname,'..'),repo=resolve(root,'../../..');
const evidence=name=>join(import.meta.dirname,'evidence',name+'.json');
const get=name=>JSON.parse(readFileSync(evidence(name)));
const source=join(root,'candidate'),pin=get('pin'),expected=evidence('pin');
const receipt=workerReceipt?JSON.parse(readFileSync(workerReceipt)):get('worker');
assert.deepEqual(receipt.pin,pin,'worker does not carry the baseline map');
const {bundleDigest}=receipt;
readArtifact(source,pin);
readArtifact(resolve(survey),get('survey-pin'));
assert.equal(sha(readFileSync(join(bundle,'handoff.json'))),bundleDigest);
const env={...process.env,CITY_NATIONAL:'1',CITY_CANVAS_TEST:'1',CITY_REBUILD_ROOT:source,
  COVERAGE_BUNDLE:source,DOOR_SEARCH_FULL:'1',REGIONAL_BASE:resolve(survey),
  REGIONAL_TARGET:source,REGIONAL_PIN:expected,REPLAY_RURAL_SHARDS:'1',
  REVISE_ROOT:source,REVISE_PIN:expected,VERIFY_BUNDLE_FULL:'1',VERIFY_BUNDLE_PIN:expected,
  VERIFY_BUNDLE_ROOT:source,WORKER_BUNDLE:resolve(bundle),WORKER_PIN:expected,WORKER_DIGEST:bundleDigest,
  WORKER_GEOMETRY:evidence('geometry'),WORKER_COMPAT:evidence('compatibility')};
delete env.VERIFY_BUNDLE_PARENT;
delete env.CITY_REBUILD_START;
delete env.CITY_REBUILD_BUNDLE;
const core=readdirSync(root).filter(n=>n.endsWith('.test.mjs')).sort();
const prior=['a-manifest','b-access','c-residential','d-survey','e-district-capacity'];
const city=['ambient-motion','building-orientation','door-alignment','flight-authorization',
  'nearby-zebra-recovery','npc-zebra-yield','official-airport-gate','planned-foot-linear-sweep',
  'r829-boulevard-zebra','region','residential-door-footway','residential-units','world63-home-walk',
  'zebra-egress','zebra-opposite-egress','zebra-range'];
const integration=[...prior.map(n=>'development/map-versioning/xl-map-02-'+n+'.test.mjs'),
  ...city.map(n=>'tools/city2d-'+n+'.test.mjs'),'tools/national-map.test.mjs'];
function run(path){
  console.error('running',path);
  const child=spawnSync(process.execPath,['--test-reporter=tap',path],{
    cwd:repo,env,maxBuffer:8*1024*1024,encoding:'utf8'});
  if(child.error)throw child.error;
  const fields=Object.fromEntries(Array.from(child.stdout.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm),
    ([,k,v])=>[k,Number(v)]));
  if(child.status!==0||!fields.tests||fields.pass!==fields.tests||
      ['fail','cancelled','skipped','todo'].some(k=>fields[k]!==0)){
    console.error(child.stdout.slice(-3000),child.stderr.slice(-1800));
    throw Error('failed or incomplete replay '+path);
  }
  return {path,passed:fields.pass};
}
function group(files){
  const results=files.map(run);
  return {files:files.length,passed:results.reduce((n,x)=>n+x.passed,0),failed:0,skipped:0,results};
}
const rebuild=group(core.map(n=>relative(repo,join(root,n))));
const shared=group(integration);
readArtifact(source,pin);
assert.equal(sha(readFileSync(join(bundle,'handoff.json'))),bundleDigest);
console.log(JSON.stringify({pin,bundleDigest,rebuild,shared,writesToProduction:0},null,2));
