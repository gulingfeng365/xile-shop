import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {businessCriteria,businessTitle,businessCentres,businessAt} from '../../../../site/city2d-rebuild-place-centres.js';
import {civicEntrances,civicService} from '../../../../site/city2d-rebuild-place-civic.js';
import {searchPlaces,describePlace} from '../../../../site/city2d-rebuild-place-directory.js';
const root=process.env.PLACES_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url));
const pin=JSON.parse(readFileSync(process.env.PLACES_PIN??new URL('../review/stations/evidence/pin.json',import.meta.url)));
const getSnapshot=()=>openMapSnapshot({pin,acceptCandidate:true,read:name=>readFileSync(join(root,name))});
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const wrong=Object.freeze({...pin,manifestDigest:'0'.repeat(64)});

test('city labels describe the physical inventory and are scoped to a single pin',()=>{
  const cs=businessCentres(pin),rs=civicEntrances(pin);
  assert.equal(cs.length,63);
  assert.equal(new Set(cs.map(c=>c.city)).size,63);
  assert.equal(rs.filter(r=>r.kind==='municipal').length,63);
  assert.equal(new Set(rs.filter(r=>r.kind==='reception').map(r=>r.district)).size,296);
  assert.equal(new Set(rs.map(r=>r.id)).size,rs.length);
  assert.equal(businessAt(pin,[0,0]),null);
  assert.deepEqual(businessCentres(wrong),[]);
  assert.deepEqual(civicEntrances(wrong),[]);
  const {central,urban,local}=businessCriteria;
  for(const b of cs){
    assert.equal(businessAt(pin,b.point),b);
    assert.equal(businessAt(wrong,b.point),null);
    assert(b.stats.offices>0&&b.stats.workplaces>0&&b.stats.workstations>0&&b.stats.retail+b.stats.banks>0);
    assert.equal(b.title,businessTitle(b.stats));
    assert.equal(b.radiusM,500);
    assert(b.stats.jobSectors&&b.status.includes('工位按建筑配置'));
    assert(Object.isFrozen(b)&&Object.isFrozen(b.stats)&&Object.isFrozen(b.point));
  }
  assert.equal(businessTitle(central),central.title);
  assert.equal(businessTitle({...central,offices:central.offices-1}),urban.title);
  assert.equal(businessTitle({...central,workstations:central.workstations-1}),urban.title);
  assert.equal(businessTitle(urban),urban.title);
  assert.equal(businessTitle({...urban,offices:urban.offices-1}),local.title);
  assert.equal(businessTitle({...urban,workstations:urban.workstations-1}),local.title);
});

test('real municipal and office points retain original doors, routes, and explicit administrative scope',async()=>{
  const view=await getSnapshot(),{point}=await view.locate('home');
  const here=businessCentres(pin).find(c=>c.cityName==='喜乐城');
  const office=(await searchPlaces(view,'商务中心',{point}))[0];
  assert.equal(office.id,here.id);
  assert.deepEqual(office.point,here.point);
  for(const q of ['ＣＢＤ','cbd','中央商务区','喜乐 CBD','喜乐城商务中心',here.label]){
    const rows=await searchPlaces(view,q,{point});
    assert.equal(rows[0].id,here.id);
    assert.equal(rows[0].place.kind,'business');
    assert(rows.every(r=>r.district===here.district&&dist(r.point,here.point)<=here.radiusM*24));
    assert(rows.every(r=>r.place.areaLabel===here.label));
  }
  const other=(await searchPlaces(view,'海棠市商务区',{point}))[0];
  assert.equal(other.place.cityName,'海棠市');
  assert.equal(other.place.label,businessAt(pin,other.point).label);
  for(const q of ['选举服务','选举','投票站','投票','银杏区选举服务','石桥区选举','市政厅','喜乐城选举服务入口']){
    const rows=await searchPlaces(view,q,{point});
    assert.equal(rows.length,1);
    const [r]=rows;
    assert.equal(r.id,'district-0-0');
    assert.equal(r.type,'municipal-service');
    assert.equal(r.place.kind,'municipal');
    assert.deepEqual(r.place.links.map(q=>q.href),['/elections','/city-hall']);
    assert(r.place.status.includes('正式选举页面核验'));
    assert(!JSON.stringify(r).includes('投票站'));
  }
  const publicRows=await searchPlaces(view,'政务服务',{point});
  assert(publicRows.length>1);
  assert(publicRows.every((r,k)=>r.district===here.district&&(!k||dist(publicRows[k-1].point,point)<=dist(r.point,point))));
  const reception=publicRows.find(r=>r.place.kind==='reception');
  assert(reception&&reception.type==='civic');
  assert.equal(describePlace(await view.locate(reception.id),pin).detail,reception.place.detail);
  const hall=await view.locate('district-0-0');
  assert.equal(civicService({...hall,point:[0,0]},pin),null);
  assert.equal(civicService({...hall,spec:{...hall.spec,type:'office'}},pin),null);
  assert.equal(civicService(hall,wrong),null);
  assert.equal(describePlace(hall,wrong).links,undefined);
  const wrongView={...view,pin:wrong};
  assert.deepEqual(await searchPlaces(wrongView,'选举服务',{point}),[]);
  assert.deepEqual(await searchPlaces(wrongView,'CBD',{point}),[]);
  assert.deepEqual(await searchPlaces(view,'海棠市银杏区选举服务',{point}),[]);
  assert.deepEqual(await searchPlaces(view,'CBD#1201',{point}),[]);
  await assert.rejects(searchPlaces({...view,locate:async()=>({...hall,point:[0,0]})},'选举服务',{point}),/unverified/);
});
