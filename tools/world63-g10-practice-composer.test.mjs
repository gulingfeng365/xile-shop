import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {composePinnedPractice,restorePinnedPractice} from './world63-g10-practice-composer.mjs';

const sha=s=>createHash('sha256').update(s).digest('hex');
const practice='/city2d-aim-practice.js',ui='/city2d-armory-ui.js',map='/city2d.js',page='/open-world.html';
const modules=['./city2d-aim-gesture.js','./city2d-combat-controls.js'];
const pins=['?v=w63-r311','?v=w63owner2-r149-pr71'];
const imports="import {gesture} from '"+modules[0]+"';\nimport {virtualControl} from '"+modules[1]+"';\n";
const reviewedOld=imports+'// Old interface fixture\nexport const flags = ["open"];\n';
const reviewedNew=imports+'// Reviewed accessible fixture\nexport const flags = ["open", "keyboard"];\n';
const relabel=(source)=>modules.reduce((s,k,i)=>s.replace(k,k+pins[i]),source);
const exactLive=relabel(reviewedOld);
const originalSources={
 [practice]:exactLive,
 [ui]:"const activePanel='keep original stock display';\nasync function load(){return import('./city2d-aim-practice.js?v=w63-r311')}\n",
 [map]:"import {armoryUI} from './city2d-armory-ui.js?v=w63owner2-r149-pr71';\nconst old='keep map controls';\n",
 [page]:'<main>不改布局</main><script type="module" src="/world63-assets/city2d.js?v=w63-live"></script>',
};
function original({override={},versionId='fixture-one',prior=reviewedOld,next=reviewedNew}={}){
 const sources={...originalSources,...override};
 const encoded=Object.fromEntries(Object.entries(sources).map(([name,text])=>[name,gzipSync(text).toString('base64')]));
 const main='const assets='+JSON.stringify(encoded)+';\n/* worker logic unchanged */';
 const pin={deploymentId:'fixture-deployment',versionId,workerSha:sha(main),moduleCount:2,
  originalPracticeSha:sha(prior),reviewedPracticeSha:sha(next),
  assets:Object.fromEntries(Object.entries(sources).map(([name,text])=>[name,sha(text)]))};
 const base={deploymentId:'fixture-deployment',activeVersionId:versionId,latestVersionId:versionId,trafficPercent:100,
  modules:new Map([['worker.js',main],['neighbor.mjs','unrelated ß bytes']])};
 return {base,pin,sources,main};
}
function read(s){
 const raw=JSON.parse(s.slice('const assets='.length,s.indexOf(';\n')));
 return Object.fromEntries(Object.entries(raw).map(([name,text])=>[name,gunzipSync(Buffer.from(text,'base64')).toString('utf8')]));
}
test('the only business change is the pinned practice asset; three parent assets change a single cache link each',async()=>{
 const {base,pin,main,sources}=original();
 const c=await composePinnedPractice(base,reviewedOld,reviewedNew,pin);
 const remote=c.modules.get('worker.js'),a=read(remote),label='g10-practice-'+sha(relabel(reviewedNew)).slice(0,12);
 assert.equal(a[practice],relabel(reviewedNew));
 assert.equal(a[ui],sources[ui].replace("w63-r311'","w63-r311-"+label+"'"));
 assert.equal(a[map],sources[map].replace("w63owner2-r149-pr71'","w63owner2-r149-pr71-"+label+"'"));
 assert.equal(a[page],sources[page].replace('w63-live"','w63-live-'+label+'"'));
 assert.equal(c.modules.get('neighbor.mjs'),'unrelated ß bytes');
 assert.equal(base.modules.get('worker.js'),main);
 assert.equal(c.edited.length,4);
 assert.equal(await restorePinnedPractice(remote,c),main);
 await assert.rejects(()=>restorePinnedPractice(remote+'\n',c),/drifted/);
});
test('an independently re-pinned later #1083-style controller keeps its own changes and current cache labels',async()=>{
 const old=original();
 const additions="const confirmedOnly='newly approved display logic stays';\n";
 const after=original({versionId:'fixture-after-other-approved-release',override:{
  [ui]:additions+originalSources[ui],
  [map]:originalSources[map].replace("w63owner2-r149-pr71","verified-armor-parent"),
  [page]:originalSources[page].replace("w63-live","verified-armor-map")
 }});
 await assert.rejects(()=>composePinnedPractice(after.base,reviewedOld,reviewedNew,old.pin),/Unpinned/);
 const c=await composePinnedPractice(after.base,reviewedOld,reviewedNew,after.pin),a=read(c.modules.get('worker.js'));
 const strip=s=>s.replace(/-g10-practice-[a-f0-9]{12}/g,'');
 for(const k of [ui,map,page])assert.equal(strip(a[k]),after.sources[k]);
 assert.ok(a[ui].includes(additions));
 assert.equal(await restorePinnedPractice(c.modules.get('worker.js'),c),after.main);
});
test('business drift, cache drift, duplicate links, unsafe version and changed PR source fail closed',async()=>{
 const anchorBefore=original();
 await assert.rejects(()=>composePinnedPractice({...anchorBefore.base,latestVersionId:'staged-other'},reviewedOld,reviewedNew,anchorBefore.pin),/Unpinned/);
 await assert.rejects(()=>composePinnedPractice(anchorBefore.base,reviewedOld,reviewedNew+' ',anchorBefore.pin),/not pinned/);
 const drift=original({override:{[practice]:exactLive+'// Added unreconciled behavior\n'}});
 await assert.rejects(()=>composePinnedPractice(drift.base,reviewedOld,reviewedNew,drift.pin),/business content differs/);
 const cache=original({override:{[practice]:exactLive.replace(pins[0],'?v=unreviewed')}});
 await assert.rejects(()=>composePinnedPractice(cache.base,reviewedOld,reviewedNew,cache.pin),/Unexpected practice import tag/);
 for(const path of [ui,map,page]){
  const double=original({override:{[path]:originalSources[path].repeat(2)}});
  await assert.rejects(()=>composePinnedPractice(double.base,reviewedOld,reviewedNew,double.pin),/Unexpected cache reference/);
 }
});
