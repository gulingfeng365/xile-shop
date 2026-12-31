import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {metroBook} from '../site/city2d-rebuild-metro-book.js';
import {metre} from '../site/city2d-grid.js';
const dir=process.env.XILE_METRO_SIGNED_DIR;
const cases=[
 {district:'YD-XL-02-D01',digest:'f379714d84ab89117ab3f042de09366ca94c4aa67ed89e4be1a5f4cf68e38c08',
 name:'望江区田园村23中心站',line:'xlr-through-2983976d397b33b3dc08',station:'xlr-yd-xl-02-village-0014-from',
 oldWrong:1790.2304320952653,formatQuery:' 望江区·田园村23号 中心站 '},
 {district:'YD-XL-02-D02',digest:'1940a83832998deadff7fef969fbab1ba60360a198baf960e15a9e70afabdc76',
 name:'栖林区田园村85中心站',line:'xlr-through-6bb9e609db979a56748c',station:'xlr-yd-xl-02-village-0094-from',
 oldWrong:2158.7111895758544,formatQuery:' 栖林区·田园村85号 中心站 '}
];
const format=s=>String(s).normalize('NFKC').toLowerCase().replace(/[·\s号]+/g,'');
const exits=s=>[s,...s.exits??[]],distance=(s,p)=>Math.min(...exits(s).map(e=>Math.hypot(e.point[0]-p[0],e.point[1]-p[1])/metre));
const nearbyOrder=(a,b)=>a.distance-b.distance||b.stops-a.stops||a.id.localeCompare(b.id,'en');
const at=(raw,p)=>raw.stations.reduce((a,b)=>distance(a,p)<=distance(b,p)?a:b);
// Reference to the original non-search and other filter behavior. Keep
// every existing row field, filter membership, tie and first name match.
function oldRoster(metro,point){
 return metro.lines.map(raw=>{
  const gates=raw.stations.flatMap(exits),near=at(raw,point);
  return {id:raw.id,name:raw.name,raw,nearest:near.id,distance:distance(near,point),stops:raw.stations.length,
   mouths:gates.length,changes:raw.stations.filter(s=>s.transfers?.length).length,text:[raw.name,...gates.map(g=>g.name)].map(format).join('/')};
 }).sort(nearbyOrder);
}
function originalFind(metro,p,q,filter='near'){
 const term=format(q),matches=oldRoster(metro,p).filter(r=>r.text.includes(term));
 const rows=filter==='change'?matches.filter(r=>r.changes>0):filter==='trunk'?matches.filter(r=>r.stops>2).sort((a,b)=>b.stops-a.stops||a.distance-b.distance):matches;
 return rows.map(r=>{
  const s=term&&r.raw.stations.find(s=>exits(s).some(g=>format(g.name).includes(term)));
  return s?{...r,nearest:s.id,distance:distance(s,p)}:r;
 });
}
const verified=[];
if(dir)for(const q of cases){
 const bytes=await readFile(join(dir,'districts',q.district+'.json'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),q.digest);
 const data=JSON.parse(bytes),line=data.metro.lines.find(l=>l.id===q.line),origin=line?.stations.find(s=>s.id===q.station);
 assert.ok(origin&&origin.name===q.name,'exact signed original physical station');
 verified.push({q,data,origin,line});
}
for(const c of cases){
 test('existing physical station is nearest matching row '+c.district,{skip:!dir},t=>{
  const {q,data,origin}=verified.find(v=>v.q===c),p=origin.point,book=metroBook(data.metro,p),old=originalFind(data.metro,p,'中心站'),rows=book.find('中心站','near');
  const oldRow=old.find(r=>r.id===q.line);
  assert.equal(oldRow.distance,q.oldWrong);
  assert.notEqual(oldRow.nearest,q.station);
  assert.equal(rows[0].id,q.line);assert.equal(rows[0].nearest,q.station);assert.equal(rows[0].distance,0);
  const selected=book.lookup(rows[0].id,rows[0].nearest);
  assert.equal(selected.station.id,q.station);assert.equal(selected.station.name,q.name);
  assert.equal(selected.entrances[0].distance,0);assert.deepEqual(selected.entrances[0].point,origin.point);
  assert.equal(selected.positions.length,rows[0].stops);
  assert.equal(selected.sections.length,rows[0].stops-1);
  t.diagnostic(JSON.stringify({oldDistance:oldRow.distance,newDistance:rows[0].distance,rows:rows.slice(0,3).map(r=>({nearest:r.nearest,distance:r.distance}))}));
 });
 test('near search reorders actual matches with original eligibility and stable tie breaker '+c.district,{skip:!dir},t=>{
  const {q,data,origin,line}=verified.find(v=>v.q===c),book=metroBook(data.metro,origin.point);
  const queries=['中心站','站','商贸','田园','散居组',q.name,q.formatQuery,line.name];
  let count=0,ties=0;
  for(const term of queries){
   const expected=oldRoster(data.metro,origin.point).filter(r=>r.text.includes(format(term))).map(r=>{
    const matches=r.raw.stations.filter(s=>exits(s).some(g=>format(g.name).includes(format(term))));
    if(!matches.length)return r;
    const nearest=matches.reduce((a,b)=>distance(a,origin.point)<=distance(b,origin.point)?a:b);
    return {...r,nearest:nearest.id,distance:distance(nearest,origin.point)};
   }).sort(nearbyOrder);
   const rows=book.find(term,'near');
   assert.deepEqual(rows,expected,term);
   for(let i=1;i<rows.length;i++){
    assert.ok(nearbyOrder(rows[i-1],rows[i])<=0);
    if(rows[i-1].distance===rows[i].distance)ties++;
   }
   count+=rows.length;
  }
  assert.ok(count>5);
  t.diagnostic(JSON.stringify({queries:queries.length,count,ties}));
 });
 test('other filters and exact/normalized searches retain old view behavior '+c.district,{skip:!dir},()=>{
  const {q,data,origin,line}=verified.find(v=>v.q===c),p=origin.point,book=metroBook(data.metro,p);
  const queries=['','中心站','站','商贸',q.name,q.formatQuery,line.name,'找不到的唯一测试词M7S'];
  for(const filter of ['trunk','change'])for(const term of queries)assert.deepEqual(book.find(term,filter),originalFind(data.metro,p,term,filter));
  // Empty nearby and exact station/line-only query retain the existing
  // original correct station, route list, and all row fields.
  for(const term of ['',q.name,q.formatQuery,line.name,'找不到的唯一测试词M7S'])assert.deepEqual(book.find(term,'near'),originalFind(data.metro,p,term,'near'));
 });
 test('actual extra station mouth names still select the same station and its nearest existing entrance '+c.district,{skip:!dir},t=>{
  const {data}=verified.find(v=>v.q===c);
  const found=data.metro.lines.flatMap(line=>line.stations.map(s=>({line,s}))).find(({s})=>s.exits?.length);
  assert.ok(found);const {line,s}=found,g=s.exits[0],book=metroBook(data.metro,g.point);
  const row=book.find(g.name,'near').find(r=>r.id===line.id);
  assert.ok(row);assert.equal(row.nearest,s.id);assert.equal(row.distance,0);
  const detail=book.lookup(row.id,row.nearest);
  assert.equal(detail.station.id,s.id);assert.equal(detail.entrances[0].distance,0);
  assert.equal(detail.entrances[0].id,g.id);
  assert.deepEqual(detail.entrances[0].point,g.point);
  t.diagnostic(JSON.stringify({line:line.id,station:s.id,mouth:g.id,distance:row.distance}));
 });
}
test('two actual signed transfer entrances at equal geometric distance retain original tie order',{skip:!dir},()=>{
 const {data}=verified.find(v=>v.q.district==='YD-XL-02-D02');
 const pair=data.metro.lines.flatMap(line=>line.stations.filter(s=>s.transfers?.length).map(s=>({line,s})));
 assert.equal(pair.length,2);
 const [a,b]=pair;
 // Mathematical midpoint of two existing signed entrances, not a
 // claimed character position or a new walking/boarding permission.
 const p=a.s.point.map((v,i)=>(v+b.s.point[i])/2);
 const book=metroBook(data.metro,p),rows=book.find('田园村25商贸','near').filter(r=>pair.some(q=>q.line.id===r.id));
 assert.equal(rows.length,2);assert.equal(rows[0].distance,rows[1].distance);
 const expected=[a,b].sort((a,b)=>b.line.stations.length-a.line.stations.length||a.line.id.localeCompare(b.line.id,'en')).map(q=>q.line.id);
 assert.deepEqual(rows.map(r=>r.id),expected);
});
