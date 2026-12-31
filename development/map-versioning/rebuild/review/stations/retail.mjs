// Count real store doors with the same predicate as pedestrian routing. Keep
// malls whole and count one planned shopping destination for each residential
// building. Neither measure is an operating-business or customer count.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,sha,hash} from '../../artifact.mjs';
import {parentPin} from '../../station-scan.mjs';
import {readBlock} from '../../../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../../../site/city2d-rebuild-services.js';
import {territories} from '../../../../../site/city2d-territories.js';
import {national,metre} from '../../../../../site/city2d-grid.js';

const json=path=>JSON.parse(readFileSync(path));
const [root,pinFile,doors,receiptFile,output]=process.argv.slice(2);
assert(root&&pinFile&&doors&&receiptFile&&output&&national&&metre===24);
const pin=json(pinFile),receipt=json(receiptFile),current=readArtifact(root,pin);
assert(receipt.ok&&!receipt.stats.pending);
assert.deepEqual(receipt.pin,pin);
const previous=readArtifact(join(import.meta.dirname,'../../candidate'),parentPin);
const receipts=new Map(receipt.districts.map(r=>[r.id,r]));
const names=new Map(territories.map(r=>[r.id,r.name]));
const rows=[],seen=new Set(),totals={},excluded={};
const measure=()=>({stores:0,places:0,stalls:0,assigned:0,walk:0,direct:0,change:0});
const catalog=(shard,excluded)=>{
 const records=new Map();
 for(const p of shard.places)for(const block of p.blocks){
  let matches=0;
  for(const side of [block[5],block[6]])for(const raw of side){
   const spec=shard.specs[raw<0?shard.legacy[-raw-1][1]:raw];
   if(spec.use!=='retail')continue;
   if(!isRetailStore(spec)){if(excluded)excluded[spec.type]=(excluded[spec.type]??0)+1;continue}
   matches++;
  }
  if(!matches)continue;
  for(const l of readBlock(shard,p,block).lots){
   if(!isRetailStore(l.spec))continue;
   const {type,label,capacity:c,usableM2,levels}=l.spec;
   assert(!records.has(l.id)&&Number.isSafeInteger(c.amount)&&c.amount>0);
   assert.equal(c.unit,type==='produce-market-agricultural-service'?'stalls':'visitor-places');
   const row={id:l.id,name:l.name,place:p.name,settlement:p.id,type,label,levels,
    usableM2,places:c.unit==='visitor-places'?c.amount:0,stalls:c.unit==='stalls'?c.amount:0,point:l.point};
   records.set(l.id,row);matches--;
  }
  assert.equal(matches,0);
 }
 return records;
};
for(const ref of current.manifest.districts){
 const s=current.district(ref.id);
 const records=catalog(s,excluded);
 const before=catalog(previous.district(ref.id));
 assert.deepEqual(records,before,'retail doors or capacity changed in '+ref.id);
 const area=[ref.state,ref.city,ref.id].map(id=>names.get(id));
 assert(area.every(Boolean));
 const bytes=readFileSync(join(doors,ref.id+'.json'));
 const proof=receipts.get(ref.id);
 assert.equal(sha(bytes),proof.proofDigest);
 const rural=new Map(s.metro.regional.filter(q=>q.kind==='rural').map(q=>[q.settlement,q.targetDoor]));
 const entries=[];
 for(const store of records.values()){
  assert(!seen.has(store.id));seen.add(store.id);
  Object.assign(store,{walk:0,direct:0,change:0});
  entries.push(store);
 }
 for(const p of JSON.parse(bytes)){
  assert(p.district===ref.id&&!p.pending.length);
  for(const [,goal] of p.walk)records.get(goal).walk++;
  for(const [,slot] of p.rail)records.get(slot===-1?rural.get(p.place):s.shopping.routes[slot][3]).direct++;
  for(const [,goal] of p.transfers)records.get(goal).change++;
 }
 for(const q of entries){
  const t=totals[q.type]??={label:q.label,...measure()};
  assert.equal(t.label,q.label);
  t.stores++;t.places+=q.places;t.stalls+=q.stalls;t.walk+=q.walk;t.direct+=q.direct;t.change+=q.change;
  if(q.walk+q.direct+q.change)t.assigned++;
  rows.push([...area,ref.id,q.place,q.label,q.name,q.id,q.levels,Math.round(q.usableM2*100)/100,q.places,
   q.walk+q.direct+q.change,q.walk,q.direct,q.change,...q.point,q.stalls]);
 }
}
const sum=key=>Object.values(totals).reduce((n,row)=>n+row[key],0);
const total=Object.fromEntries(Object.keys(measure()).map(k=>[k,sum(k)]));
assert.equal(total.stores,rows.length);
assert.equal(total.walk,receipt.stats.walk);
assert.equal(total.change,receipt.stats.transfer);
assert.equal(total.direct+total.change,receipt.stats.rail);
assert.equal(total.walk+total.direct+total.change,receipt.stats.homes);
const cities=new Set(rows.map(a=>a[1])),districts=new Set(rows.map(a=>a[3]));
const summary={pin,parent:parentPin,matchingAddresses:true,scope:'store-buildings-and-residential-door-assignments',
 cities:cities.size,districts:districts.size,total,totals,excluded,rowsDigest:hash(rows)};
writeFileSync(output,JSON.stringify({...summary,rows})+'\n',{flag:'wx'});
console.log(JSON.stringify(summary,null,2));
