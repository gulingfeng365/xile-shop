// Inventory a private visibility index. Require two independent approvals:
// the physical service table, and the index built specifically for it.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {windowKey} from './windows.mjs';
import {busWindowFormat} from './bus-window.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
export function windowAssets(read,pin,table,anchor){
  const objects=[],seen=new Set(),urban=anchor.key==='links/bus-window/manifest.json';
  function check(r){
    const key=windowKey(pin,table,anchor,r.key);
    assert.ok(!seen.has(key));seen.add(key);
    const b=read(r.key);
    assert.ok(b.length===r.bytes&&r.bytes>0&&r.bytes<=1_000_000);assert.equal(sha(b),r.digest);
    objects.push({source:r.key,key,bytes:b.length,digest:r.digest});
    return JSON.parse(b);
  }
  const m=check(anchor);
  assert.deepEqual(m.pin,pin);assert.equal(m.tableDigest,table.digest);
  assert.equal(m.format,urban?busWindowFormat:'world63-rural-views-v1');
  const refs=urban?m.cities:m.districts;
  assert.ok(refs.length>0&&refs.length<=(urban?63:296));
  assert.equal(new Set(refs.map(q=>urban?q.city:q.id)).size,refs.length);
  for(const r of refs){
    const row=check(r);
    if(urban){
      assert.equal(row.city,r.city);assert.equal(row.groups.length,r.groups);
      assert.equal(row.tableDigest,table.digest);
    }else{
      assert.equal(row.district,r.id);assert.equal(row.format,m.format);
    }
  }
  const name=urban?'busWindowPin':'ruralWindowPin';
  return {pin,tableDigest:table.digest,linkTables:{[name]:anchor},files:objects.length,
    bytes:objects.reduce((n,r)=>n+r.bytes,0),largest:Math.max(...objects.map(q=>q.bytes)),
    objectDigest:sha(JSON.stringify(objects)),objects};
}
if(import.meta.main){
  const [root,file,fileSha,tableFile,tableSha,...extra]=process.argv.slice(2);
  assert.ok(root&&file&&fileSha&&tableFile&&tableSha&&!extra.length,
    'window-assets.mjs ROOT INDEX_RECEIPT INDEX_SHA TABLE_RECEIPT TABLE_SHA');
  const approved=(file,digest)=>{const data=readFileSync(file);assert.equal(sha(data),digest);return JSON.parse(data)};
  const proposal=approved(file,fileSha),prior=approved(tableFile,tableSha);
  const index=proposal.busWindowPin??proposal.ruralWindowPin??proposal;
  const table=prior.busTablePin??prior.ruralTablePin??prior;
  const pin=JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url)));
  console.log(JSON.stringify(windowAssets(key=>readFileSync(join(root,key)),pin,table,index)));
}
