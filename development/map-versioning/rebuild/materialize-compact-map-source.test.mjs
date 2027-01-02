import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {materializeCompactMapSource} from './materialize-compact-map-source.mjs';
const {COMPACT_BASE,COMPACT_PROSPECTIVE,COMPACT_PACKAGE,COMPACT_MATERIALIZED}=process.env;
const actual=!!(COMPACT_BASE&&COMPACT_PROSPECTIVE&&COMPACT_PACKAGE&&COMPACT_MATERIALIZED);
const sha=b=>createHash('sha256').update(b).digest('hex');
test('actual source materialization equals all 296 independently pinned bytes', {skip:!actual},()=>{
  const p=JSON.parse(readFileSync(COMPACT_PROSPECTIVE));
  const i=JSON.parse(readFileSync(join(COMPACT_MATERIALIZED,'unsigned-compact-source-inventory.json')));
  assert.equal(i.rawCandidateBytes,95914398);assert.equal(i.rows.length,296);
  assert.equal(i.withDraftMask,137);assert.equal(i.unchanged,159);
  for(const [n,r] of i.rows.entries()){
    assert.equal(r.district,p.resources[n].district);
    assert.equal(r.rawCandidateSHA,p.resources[n].hypotheticalFullDigest);
    const raw=readFileSync(join(COMPACT_MATERIALIZED,r.path));
    assert.equal(raw.length,r.rawCandidateBytes);assert.equal(sha(raw),r.rawCandidateSHA);
  }
  assert.equal(sha(readFileSync(join(COMPACT_MATERIALIZED,'original-address-directory.raw.json'))),i.originalAddressDirectorySHA);
  assert.equal(i.mayActivate,false);assert.equal(i.signedMap,false);
  assert.equal(i.actualRoadAuthority,null);assert.equal(i.pin,null);
  assert(!existsSync(join(COMPACT_MATERIALIZED,'manifest.json')));
  assert(!existsSync(join(COMPACT_MATERIALIZED,'pin.json')));
});
test('tampered inputs fail closed before creating any output', {skip:!actual},()=>{
  const t=mkdtempSync(join(tmpdir(),'compact-source-contract-'));
  const x={baseDirectory:COMPACT_BASE,prospectiveBytes:readFileSync(COMPACT_PROSPECTIVE),compactBytes:readFileSync(COMPACT_PACKAGE)};
  const flip=b=>{const c=Buffer.from(b);c[32]^=1;return c};
  try{
    for(const [n,patch] of [
      ['changed-review',{prospectiveBytes:flip(x.prospectiveBytes)}],
      ['changed-mask',{compactBytes:flip(x.compactBytes)}],
      ['forged-authority',{prospectiveBytes:Buffer.from(JSON.stringify({...JSON.parse(x.prospectiveBytes),mayActivate:true}))}],
    ]){
      const output=join(t,n);
      assert.throws(()=>materializeCompactMapSource({...x,...patch,output}),/wrong exact/);
      assert(!existsSync(output));
    }
    const fake=join(t,'base');mkdirSync(fake);
    const original=readFileSync(join(COMPACT_BASE,'unsigned-resource-inventory.json'));
    writeFileSync(join(fake,'unsigned-resource-inventory.json'),flip(original));
    let output=join(t,'wrong-base');
    assert.throws(()=>materializeCompactMapSource({...x,baseDirectory:fake,output}),/wrong exact base/);
    assert(!existsSync(output));
    writeFileSync(join(fake,'unsigned-resource-inventory.json'),original);
    writeFileSync(join(fake,'original-address-directory.raw.json'),readFileSync(join(COMPACT_BASE,'original-address-directory.raw.json')));
    mkdirSync(join(fake,'raw-districts'));
    const first=JSON.parse(original).rows[0].path;
    writeFileSync(join(fake,first),flip(readFileSync(join(COMPACT_BASE,first))));
    output=join(t,'wrong-district');
    assert.throws(()=>materializeCompactMapSource({...x,baseDirectory:fake,output}),/wrong exact district/);
    assert(!existsSync(output));
    assert.throws(()=>materializeCompactMapSource({...x,output:COMPACT_MATERIALIZED}),/output already exists/);
  }finally{rmSync(t,{recursive:true,force:true})}
});
