// Spatial acceleration is separate from passenger authority. A visibility
// index can narrow the search, never select a different fare or timetable.
import {expectRevision} from '../../../../site/city2d-map-contract.js';

const check=ok=>{if(!ok)throw Error('unverified street timetable')};
const roots={
  bus:{prefix:'links/bus-window/',file:/^(manifest|c-\d{2})\.json$/},
  rural:{prefix:'links/rural-window/',file:/^(manifest|d-\d{4})\.json$/}
};
export function windowKey(pin,table,anchor,key){
  expectRevision(anchor?.pin,pin);expectRevision(table?.pin,pin);
  check(typeof key==='string'&&/^[a-f0-9]{64}$/.test(table.digest)&&table.digest===anchor.tableDigest&&
    /^[a-f0-9]{64}$/.test(anchor.digest)&&Number.isSafeInteger(anchor.bytes)&&anchor.bytes>0&&anchor.bytes<=1_000_000);
  const kind=Object.keys(roots).find(name=>table.key==='links/'+name+'-map/manifest.json');
  const source=roots[kind];
  check(source&&anchor.key===source.prefix+'manifest.json'&&key.startsWith(source.prefix));
  const name=key.slice(source.prefix.length);
  check(source.file.test(name));
  return source.prefix+'v-'+anchor.digest+'/'+name;
}
export function windowReader({pin,view,read,linkTables},kind){
  check(Object.hasOwn(roots,kind));
  const table=linkTables?.[kind+'TablePin'],anchor=linkTables?.[kind+'WindowPin'];
  if(!table||!anchor)return null;
  check(typeof read==='function');
  expectRevision(view.pin,pin);
  windowKey(pin,table,anchor,anchor.key);
  return {view,pin,[kind+'TablePin']:table,[kind+'WindowPin']:anchor,
    read:key=>read(windowKey(pin,table,anchor,key))};
}
