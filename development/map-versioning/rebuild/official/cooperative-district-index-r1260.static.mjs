// Reader cache/authority ordering, source only (no owner calls).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../../../../site/',import.meta.url);
const district=readFileSync(new URL('city2d-rebuild-district.js',root),'utf8'),reader=readFileSync(new URL('city2d-reviewed-map-reader-core.js',root),'utf8');
assert(district.includes('function* indexDistrict(shard,'));
assert(district.includes('if(++indexed%32===0)yield;'));
assert(district.includes('for(let step=index.next();;step=index.next())if(step.done)return step.value;'));
assert(district.includes('if(performance.now()>=until){await nextTurn();until=performance.now()+6;}'));
assert(reader.includes("import {openDistrict,openDistrictAsync} from './city2d-rebuild-district.js';"));
const a=reader.indexOf('const sealed=ui?await sealDownloaded(raw):immutable(raw);'),b=reader.indexOf('const view=ui?await openDistrictAsync(sealed,{...indexOptions,nextTurn}):openDistrict(sealed,indexOptions);',a),c=reader.indexOf('if(reviewedOwner)viewRetention.set(view,{lease:ownerLease',b),d=reader.indexOf('return store(id,view);',c),e=reader.indexOf('}).finally(()=>pending.delete(id));',d);
assert(a>=0&&b>a&&c>b&&d>c&&e>d);
assert(reader.includes('const result=await pending.get(id);\n    expectRevision(pin,expected);'));
console.log('original browser index cache/owner source ordering 6/6');
