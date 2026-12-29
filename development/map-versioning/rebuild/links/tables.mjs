// Stable object names on the private, map-pinned binding. Keys below are
// internal catalogue keys, never URL paths supplied by a player. Keep the
// timetable's complete SHA-256 in the physical object name so old tickets
// can finish against the exact dispatch that issued them.
import {expectRevision} from '../../../../site/city2d-map-contract.js';

const check=ok=>{if(!ok)throw Error('invalid physical timetable')};
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const families={
  busTablePin:{root:'links/bus-map/',name:/^(manifest|c-\d{2}|r-\d{4})\.json$/},
  ruralTablePin:{root:'links/rural-map/',name:/^(manifest|c-\d{2}|g-[a-f0-9]{16})\.json$/}
};
const family=id=>typeof id!=='string'?null:
  id.startsWith('regional:')?'busTablePin':id.startsWith('rural:')?'ruralTablePin':null;
export function physicalTableKey(pin,anchor,key){
  expectRevision(anchor?.pin,pin);
  const source=Object.values(families).find(s=>anchor.key===s.root+'manifest.json');
  check(source&&typeof key==='string'&&key.startsWith(source.root)&&digest(anchor.digest));
  const name=key.slice(source.root.length);
  check(source.name.test(name));
  return source.root+'v-'+anchor.digest+'/'+name;
}

function open(options,set){
  const {pin,read}=options;
  const selected={};
  for(const [kind,source] of Object.entries(families)){
    const table=set[kind]??null;
    if(table){
      check(typeof read==='function'&&table.key===source.root+'manifest.json'&&
        Number.isSafeInteger(table.bytes)&&table.bytes>0&&table.bytes<=1_000_000);
      physicalTableKey(pin,table,table.key);
    }
    selected[kind]=table;
  }
  return {...options,...selected,read:key=>{
    const kind=Object.keys(families).find(k=>key.startsWith(families[k].root));
    check(kind&&selected[kind]);
    return read(physicalTableKey(pin,selected[kind],key));
  }};
}
export function tableContext(options,trip){
  // The existing unversioned offline harness keeps its direct reader. A
  // production activation explicitly supplies linkTables and the binding.
  const active=options.linkTables;
  if(!active)return trip?.tableDigest?null:{options,archived:false};
  const key=trip?.legacy?null:family(trip?.siteId);
  if(!key||!trip?.tableDigest||active[key]?.digest===trip.tableDigest)
    return {options:open(options,active),archived:false};
  check(digest(trip.tableDigest));
  const matching=active.priorBusTables?.find(s=>s?.[key]?.digest===trip.tableDigest);
  if(!matching)return null;
  return {options:open(options,{[key]:matching[key]}),archived:true};
}

export function heldTable(options,siteId){
  const key=family(siteId);
  if(!key||!options.linkTables)return {};
  const table=options.linkTables[key];
  check(digest(table?.digest));
  return {tableDigest:table.digest};
}
