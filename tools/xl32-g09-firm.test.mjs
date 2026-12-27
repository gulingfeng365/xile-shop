import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import {cityAssetPatch,sha} from './xl32-g09-host.mjs';
import {firmReturnEdits,installFirmReturn,removeFirmReturn} from './xl32-g09-firm.mjs';
import {deskAnchor,deskInsert,patchPoliceDeskAsset} from './world63-police-desk-exact-overlay.mjs';

const file=process.env.XILE_CITY_ASSET??new URL('../site/city2d.js',import.meta.url);
const src=readFileSync(file,'utf8');
// For local Git trees predating #429, also exercise its exact composition.
const city=process.env.XILE_CITY_ASSET||src.includes(deskInsert)?src:patchPoliceDeskAsset(src);
test('the police desk and all unrelated bytes survive one reversible installation',()=>{
  const after=installFirmReturn(city);
  assert.equal(city.split(deskInsert+deskAnchor).length,2);
  assert.equal(after.split(deskInsert+deskAnchor).length,2);
  assert.equal(removeFirmReturn(after),city);
  assert.throws(()=>installFirmReturn(after));
  assert.throws(()=>removeFirmReturn(city));
  for(const [before,patch] of firmReturnEdits()){
    assert.throws(()=>installFirmReturn(city.replace(before,'')));
    assert.throws(()=>installFirmReturn(city+before));
    assert.throws(()=>removeFirmReturn(after.replace(patch,'')));
  }
  assert.throws(()=>installFirmReturn(city.replace('if(!up||office&&n===2)','if(!up)')));
});

test('a stale session cannot fall through to an already warm venue',()=>{
  // Execute only the generated call site, never the external client.
  const gate=firmReturnEdits()[1][1]+'\nworkplaceLot;';
  const context=Object.fromEntries(('world companyList width originY frontage products cityNames blocker walkable '+
    'pedestrianRoadPlace schools workplacePost byDoor builds development workplaceDoorApproach').split(' ').map(k=>[k,null]));
  const scope='a'.repeat(64);
  const run=(changes={},session={})=>runInNewContext(gate,{...context,national:true,world63OwnerPlay:true,
    saved:{locationId:'front-0-1'},visualScope:scope,
    society:{live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>scope,...session},
    resumeFirmVisit:()=>42,workplaceContinuity:{restore:()=>17},...changes});
  assert.equal(run(),42);
  assert.equal(run({visualScope:null}),null);
  assert.equal(run({},{live:()=>false}),null);
  assert.equal(run({},{sessionRejected:()=>true}),null);
  assert.equal(run({},{visualReturnScope:()=>'b'.repeat(64)}),null);
  assert.equal(run({resumeFirmVisit:()=>null}),null);
  for(const change of [{national:false},{world63OwnerPlay:false},{saved:{locationId:'district-0-1'}}])
    assert.equal(run(change),17);
});

test('the archive requires all three old hashes and one cache target',()=>{
  const js='/city2d.js',html='/open-world.html',mark='/world63-assets/city2d.js?v=previous';
  const encode=s=>gzipSync(s).toString('base64'),decode=v=>gunzipSync(Buffer.from(v,'base64')).toString();
  const pack=page=>{
    const assets={[js]:encode(city),[html]:encode(page),'/other.js':encode('untouched'),
      '/city2d-roam.js':encode("import {post} from './city2d-service.js';"),'/city2d-service.js':encode('export const post=1;')};
    const body=JSON.stringify(assets);
    const hashes={main:sha(body),city:sha(city),page:sha(page)};
    return {assets,hashes,build:(changes={})=>cityAssetPatch(body,{...hashes,...changes},'firm',installFirmReturn)};
  };
  const fixture=pack(mark),{body,report}=fixture.build(),next=JSON.parse(body);
  assert.equal(report.unchanged,3);
  assert.equal(report.restored,fixture.hashes.main);
  assert.equal(next['/other.js'],fixture.assets['/other.js']);
  assert.equal(removeFirmReturn(decode(next[js])),city);
  assert.equal(decode(next[html]),mark+'-firm-'+sha(decode(next[js])).slice(0,12));
  for(const k of ['main','city','page'])assert.throws(()=>fixture.build({[k]:'0'.repeat(64)}));
  assert.throws(()=>pack(mark+'\n'+mark).build());
  assert.throws(()=>pack('missing').build());
});
