// Enumerate local files for a private release. This command does not copy,
// upload or activate them and does not alter the map or release catalogue.
// Supply the independently trusted digest of links-bus-pin.json or the
// approved rural survey. Only manifest-referenced objects are returned.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {physicalTableKey} from './tables.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
export function tableAssets(read,pin,anchor){
  const urban=anchor.key==='links/bus-map/manifest.json';
  const format=urban?'world63-bus-table-v1':'world63-rural-table-v1';
  const name=urban?'busTablePin':'ruralTablePin';
  const objects=[],seen=new Set();
  function check(r){
    const path=physicalTableKey(pin,anchor,r.key);
    assert.ok(!seen.has(path));seen.add(path);
    const data=read(r.key);
    assert.ok(data.length===r.bytes&&r.bytes>=1&&r.bytes<=1_000_000);
    assert.equal(hash(data),r.digest);
    objects.push({source:r.key,key:path,bytes:r.bytes,digest:r.digest});
    return data;
  }
  const m=JSON.parse(check(anchor));
  assert.equal(m.format,format);assert.deepEqual(m.pin,pin);
  assert.equal(m.routes.length,m.stats.groups);
  assert.equal(new Set(m.routes.map(q=>q.group)).size,m.stats.groups);
  assert.ok(m.cities.length>0&&m.cities.length<=63&&new Set(m.cities.map(r=>r.city)).size===m.cities.length);
  const stops=new Map(m.cities.map(c=>[c.city,c.stops]));
  for(const c of m.cities){
    assert.ok(Number.isSafeInteger(c.city)&&c.city>=0&&c.city<63);
    assert.ok(c.key.endsWith('/c-'+String(c.city).padStart(2,'0')+'.json'));
    const city=JSON.parse(check(c));
    assert.equal(city.city,c.city);assert.equal(city.stops.length,c.stops);
  }
  for(const r of m.routes){
    assert.ok(stops.has(r.city)&&Number.isSafeInteger(r.raw)&&r.raw>0&&r.raw<=6_000_000);
    assert.ok(urban?/\/r-\d{4}\.json$/.test(r.key):r.key.endsWith('/g-'+r.group.slice(1)+'.json'));
    check(r);
  }
  assert.equal([...stops.values()].reduce((n,q)=>n+q,0),m.stats.stops);
  objects.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
  const bytes=objects.reduce((n,r)=>n+r.bytes,0);
  return {pin,linkTables:{[name]:anchor},stats:m.stats,files:objects.length,bytes,
    largest:Math.max(...objects.map(r=>r.bytes)),objectDigest:hash(JSON.stringify(objects)),objects};
}
if(import.meta.main){
  const [root,approval,sha,...extra]=process.argv.slice(2);
  assert.ok(root&&approval&&sha&&!extra.length,'table-assets.mjs DIRECTORY APPROVAL_FILE APPROVAL_SHA');
  const bytes=readFileSync(approval);
  assert.equal(hash(bytes),sha);
  const q=JSON.parse(bytes),anchor=q.ruralTablePin??q;
  const pin=JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url)));
  console.log(JSON.stringify(tableAssets(key=>readFileSync(join(root,key)),pin,anchor)));
}
