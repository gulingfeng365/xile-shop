import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crc32,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {generate,delta,restore} from '../site/city2d-build-model.js';
import {pack,unpack,archive,extract} from './build-codec.mjs';

function fixture(type,n){
  const unit='home:1:'+(100001+n);
  const plan=generate(unit);
  plan.floor=2;
  if(type!=='light'){
    plan.paper=1;
    plan.ceiling=3;
    plan.items[0].x=380;
    plan.items[2].x=640;
    plan.walls[0].door=275;
    plan.labels={'30_90':'书房'};
    for(let i=0;i<(type==='deep'?1:48);i++){
      const h=createHash('sha256').update(unit+'/'+i).digest('hex');
      const id=h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
      plan.items.push({id,kind:'chair',x:345+i%8*50,y:340+Math.floor(i/8)*50,r:i%4,stored:i>=8});
    }
  }
  const change=delta(unit,plan);
  if(n<9)assert.deepEqual(restore(unit,change),plan);
  return change;
}
for(const type of ['light','deep','assets']){
  test(type+' × 1000',()=>{
    const rows=Array.from({length:1000},(_,n)=>fixture(type,n));
    const json=Buffer.from(JSON.stringify(rows));
    const binary=pack(rows);
    const gzip=archive(rows);
    assert.deepEqual(extract(gzip),rows);
    console.log({type,json:json.length,jsonGzip:gzipSync(json,{level:6}).length,
      binary:binary.length,binaryGzip:gzip.length});
  });
}
test('null, tombstones, UTF-8, fixed-point boundaries, wall without opening',()=>{
  const rows=[null,{v:1,labels:{'10_20':'\uFEFF窗🪟'},items:[['a'],['b','tv',-2147483648,2147483647,3,true]],
    walls:[['w1'],['c',10,20,85,false,null]]}];
  assert.deepEqual(unpack(pack(rows)),rows);
});
test('reject invalid schema and lossy inputs',()=>{
  for(const d of [{v:2},{v:1,x:1},{v:1,floor:4},{v:1,items:[['a'],['a']]},
    {v:1,labels:{'30_90':'\ud800'}},{v:1,walls:[['w',0,0,85,true,2]]},
    ...[['bad',1,1,0,false],['tv',1.1,1,0,false],['tv',0,0,1,1],['tv',2**31,0,0,true]]
      .map(fields=>({v:1,items:[['a',...fields]]}))])assert.throws(()=>pack([d]));
  assert.throws(()=>pack(Array(1001).fill(null)));
});
test('reject corrupt or noncanonical streams even with recomputed checksums',()=>{
  const values=[{v:1,floor:1}];
  const good=pack(values);
  for(let n=0;n<good.length;n++)assert.throws(()=>unpack(good.subarray(0,n)));
  const bad=Buffer.from(good);
  bad[5]^=1;
  assert.throws(()=>unpack(bad));
  assert.throws(()=>extract(archive(values).subarray(0,-1)));
  for(const payload of [[1,65,1],[129,0,1,1],[233,7],[1,1,1,0],[1,16,1,1,97,8,0,0],[1,8,1,1,255,0]]){
    const b=Buffer.from([66,68,1,...payload,0,0,0,0]);
    b.writeUInt32LE(crc32(b.subarray(0,-4)),b.length-4);
    assert.throws(()=>unpack(b));
  }
});
