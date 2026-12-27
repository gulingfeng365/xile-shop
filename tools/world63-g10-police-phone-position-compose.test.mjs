import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {composeG10PolicePhonePosition,composeG10PolicePhoneHandover} from './world63-g10-police-phone-position-compose.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),base='0e5e97363dc881b5111777e546f5bc9f1a7e62c5';
// This compiler must reproduce the originally reviewed #1096 hunk,
// independently of later changes to the same phone component.
const current=execFileSync('git',['show','a4a7a9760bb3b4377baa569cfe51db031d9251a9:site/city2d-pocket.js'],{cwd:root,encoding:'utf8'});
const old=execFileSync('git',['show',base+':site/city2d-pocket.js'],{cwd:root,encoding:'utf8'});
const gzip=s=>gzipSync(s).toString('base64'),sha=s=>createHash('sha256').update(s).digest('hex');
const cityJS="import {pocket,renderItem,installCompactMapTools,installWorld63Phone} from './city2d-pocket.js?v=other-release';\n// unrelated team";
const html='<html><script type="module" src="/world63-assets/city2d.js?v=other-release"></script><body data-world63-owner-play data-world63-map-loading></body></html>';
const fromJS=s=>Object.fromEntries(Object.entries(JSON.parse(s.slice(s.indexOf('const parts=')+12,s.length-1))).map(([p,b])=>[p,gunzipSync(Buffer.from(b,'base64')).toString('utf8')]));
function fixture({pocket=old,city=cityJS,owner=html}={}){
 const entries={'/city2d-pocket.js':pocket,'/city2d.js':city,'/open-world.html':owner,'/city2d.css':'untouched'};
 return '/* unrelated Worker bytes */ const routes={"/open-world.html":"ui","/city2d-pocket.js":"module"};const parts='+JSON.stringify(Object.fromEntries(Object.entries(entries).map(([p,s])=>[p,gzip(s)])))+';'
}
const build=s=>composeG10PolicePhonePosition(s,{parentSHA:sha(s)});
test('exact reviewed source hunk, only two chain references and bit-exact rollback',async()=>{
 const imported=old.replace(/(from ['"]\.\/[^'" ]+\.js)(?=['"])/g,'$1?v=other-release');
 const versioned=current.replace(/(from ['"]\.\/[^'" ]+\.js)(?=['"])/g,'$1?v=other-release');
 const src=fixture({pocket:imported+"\n// unrelated pocket change\n"}),out=await build(src),result=fromJS(out.main),r=out.report;
 assert.deepEqual(r.assets.map(x=>x.path),['/city2d-pocket.js','/city2d.js','/open-world.html']);
 assert.equal(r.otherAssets,1);assert.equal(result['/city2d.css'],'untouched');
 assert.equal(result['/city2d-pocket.js'],versioned+"\n// unrelated pocket change\n");
 assert.equal(result['/city2d.js'],cityJS.replace('other-release','other-release-g10policepos-'+sha(result['/city2d-pocket.js']).slice(0,12)));
 assert.equal(result['/open-world.html'],html.replace('other-release','other-release-g10policepos-'+sha(result['/city2d.js']).slice(0,12)));
 assert.equal(out.rollback(out.main),src);assert.throws(()=>out.rollback(out.main+'\n'),/refuse/);
 assert.equal(r.rollbackSHA,sha(src));assert.equal(r.candidateSHA,sha(out.main))
});
test('mismatched parent, unreviewed or duplicate source hunk, duplicate slot and incompatible shell refuse',async()=>{
 const src=fixture();
 await assert.rejects(composeG10PolicePhonePosition(src,{parentSHA:'0'.repeat(64)}),/wrong/);
 await assert.rejects(build(fixture({pocket:current})),/already applied/);
 await assert.rejects(build(fixture({pocket:old+old})),/unrecognized/);
 await assert.rejects(build(fixture({pocket:old.replace('const n=sequence;\n  try{','const n=sequence; // changed by another release\n  try{')})),/unrecognized/);
 await assert.rejects(build(src+';const dup={"/city2d-pocket.js":"'+gzip('dup')+'"}'),/duplicate encoded asset/);
 await assert.rejects(build(src.replace(/H4sI/,'not-a-gzip-header')),/missing or duplicate encoded/);
 await assert.rejects(build(fixture({city:cityJS+cityJS})),/ambiguous/);
 await assert.rejects(build(fixture({city:cityJS.replace('import {pocket,renderItem,installCompactMapTools,installWorld63Phone}','import {pocket}')})),/ambiguous/);
 await assert.rejects(build(fixture({owner:html.replace('data-world63-owner-play','data-world63-fixture-play')})),/not the official/);
 await assert.rejects(build(fixture({owner:html.replace('other-release','other-release-g10policepos-existing')})),/ambiguous/)
});


test('handover is an independent exact increment after #1096, with three slots and exact reverse only',async()=>{
 const source=fixture({pocket:old+'\n// Another team keeps its phone edit.\n'});
 const oldGate=await build(source);
 const out=await composeG10PolicePhoneHandover(oldGate.main,{parentSHA:sha(oldGate.main)});
 const after=fromJS(out.main),before=fromJS(oldGate.main),changed=Object.keys(after).filter(k=>after[k]!==before[k]);
 assert.deepEqual(changed,['/city2d-pocket.js','/city2d.js','/open-world.html']);
 const expected=execFileSync('git',['show','0898bf3d98317f5c2b10c714511fedaebc4a4d9c:site/city2d-pocket.js'],{cwd:root,encoding:'utf8'});
 assert.equal(after['/city2d-pocket.js'],expected+'\n// Another team keeps its phone edit.\n');
 assert.equal(after['/city2d.js'],before['/city2d.js'].replace("';",'-g10policehandover-'+sha(after['/city2d-pocket.js']).slice(0,12)+"';"));
 assert.equal(after['/open-world.html'],before['/open-world.html'].replace('"></script>','-g10policehandover-'+sha(after['/city2d.js']).slice(0,12)+'"></script>'));
 assert.equal(out.report.otherAssets,1);
 assert.equal(out.rollback(out.main),oldGate.main,'rolling back handover preserves #1096');
 assert.throws(()=>out.rollback(out.main+'/* another deployment */'),/refuse/);
 assert.equal(oldGate.rollback(oldGate.main),source);
 await assert.rejects(composeG10PolicePhoneHandover(source,{parentSHA:sha(source)}),/unrecognized/);
 const foreign=fixture({pocket:current.replace('position!==true','position===false')});
 await assert.rejects(composeG10PolicePhoneHandover(foreign,{parentSHA:sha(foreign)}),/unrecognized/);
 await assert.rejects(composeG10PolicePhoneHandover(out.main,{parentSHA:sha(out.main)}),/already applied/);
 await assert.rejects(composeG10PolicePhoneHandover(oldGate.main,{parentSHA:sha(source)}),/wrong verified parent digest/)
});
