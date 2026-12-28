import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {composeG10ArmorPanel} from './world63-g10-armor-panel-compose.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),base='0e5e97363dc881b5111777e546f5bc9f1a7e62c5';
const read=name=>readFileSync(resolve(root,'site',name),'utf8');
const prior=name=>process.env.G10_ARMOR_BASE_DIR?readFileSync(resolve(process.env.G10_ARMOR_BASE_DIR,name),'utf8'):execFileSync('git',['show',base+':site/'+name],{cwd:root,encoding:'utf8'});
const hash=s=>createHash('sha256').update(s).digest('hex'),zip=s=>gzipSync(s).toString('base64');
const direct={panel:read('city2d-equipment-panel.js'),armory:read('city2d-armory-ui.js')};
const version=src=>src.replace(/(\bfrom\s+['"]\.\/[A-Za-z0-9._-]+\.js)(?=['"])/g,'$1?v=fixture-r149');
function fixture({panel=version(prior('city2d-equipment-panel.js')),armory=version(prior('city2d-armory-ui.js')),city="import {armoryUI} from './city2d-armory-ui.js?v=fixture-r149';\n// other team's code",html='<html data-world63-owner-play><script src="/world63-assets/city2d.js?v=fixture-r149"></script></html>'}={}){
 const assets={'/city2d-equipment-panel.js':panel,'/city2d-armory-ui.js':armory,'/city2d.js':city,'/open-world.html':html,'/other.js':'unrelated bytes'};
 return 'const otherPath="/open-world.html";const assets='+JSON.stringify(Object.fromEntries(Object.entries(assets).map(([k,v])=>[k,zip(v)])))+';/* unchanged worker */';
}
function decoded(main){const json=main.slice(main.indexOf('const assets=')+13,main.lastIndexOf(';/* unchanged worker */'));return Object.fromEntries(Object.entries(JSON.parse(json)).map(([k,v])=>[k,gunzipSync(Buffer.from(v,'base64')).toString('utf8')]))}
test('exact reviewed #1083 four slots, all other assets preserved and bit-exact rollback',async()=>{
 const src=fixture();const out=await composeG10ArmorPanel(src,{...direct,parentSHA:hash(src)}),a=decoded(out.main),b=decoded(src);
 assert.equal(out.report.assets.length,4);assert.equal(a['/other.js'],b['/other.js']);
 assert.ok(a['/city2d-equipment-panel.js'].includes('armorPanelState'));
 assert.match(a['/city2d-armory-ui.js'],/city2d-equipment-panel\.js\?v=fixture-r149-g10armor-[a-f0-9]{12}/);
 assert.match(a['/city2d.js'],/city2d-armory-ui\.js\?v=fixture-r149-g10armor-[a-f0-9]{12}/);
 assert.match(a['/open-world.html'],/city2d\.js\?v=fixture-r149-g10armor-[a-f0-9]{12}/);
 assert.equal(out.rollback(out.main),src);assert.throws(()=>out.rollback(out.main+'changed'),/refuse/);
});
test('wrong parent, altered candidate, changed source, duplicate asset, invalid shell or ambiguous refs are denied',async()=>{
 const src=fixture();
 await assert.rejects(composeG10ArmorPanel(src,{...direct,parentSHA:'x'}),/wrong/);
 await assert.rejects(composeG10ArmorPanel(src,{...direct,panel:direct.panel+'x',parentSHA:hash(src)}),/unreviewed/);
 for(const [bad,reason] of [
  [fixture({panel:version(prior('city2d-equipment-panel.js'))+'// foreign change'}),/unexpected source/],
  [src+';const duplicates={"/city2d-equipment-panel.js":"'+zip('dup')+'"}',/duplicate encoded/],
  [fixture({html:'<script src="/world63-assets/city2d.js?v=foo"></script>'}),/wrong player shell/],
  [fixture({city:"import './city2d-armory-ui.js?v=a';import './city2d-armory-ui.js?v=b';"}),/duplicate loader/]
 ])await assert.rejects(composeG10ArmorPanel(bad,{...direct,parentSHA:hash(bad)}),reason);
});

test('retains an already-applied approved practice-only dynamic cache reference; rejects other altered dynamic imports',async()=>{
 const old=version(prior('city2d-armory-ui.js')),ref='city2d-aim-practice.js?v=w63-r311';
 const marker='-g10-practice-0123456789ab';
 const parent=fixture({armory:old.replace(ref,ref+marker)}),x=await composeG10ArmorPanel(parent,{...direct,parentSHA:hash(parent)});
 assert.ok(decoded(x.main)['/city2d-armory-ui.js'].includes(ref+marker));assert.equal(x.rollback(x.main),parent);
 const unrelated=fixture({armory:old.replace(ref,ref+'-unknown')});
 await assert.rejects(composeG10ArmorPanel(unrelated,{...direct,parentSHA:hash(unrelated)}),/unexpected dynamic/);
});
