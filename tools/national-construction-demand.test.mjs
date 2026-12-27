import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import snapshot from './national-snapshot.mjs';
import {streetPack} from './national-street-pack.mjs';
import {settlements} from '../development/society/national-life/city2d-national-homes.js';
import {constructionDemand} from '../development/society/national-life/construction-demand.js';

const geo=streetPack(snapshot,(import.meta.main&&!process.execArgv.includes('--test')?process.argv[2]:null)??'development/society/national-life/index');
const unpack=r=>JSON.parse(gunzipSync(Buffer.from(r.rows,'base64')));
const sum=a=>a.reduce((n,x)=>n+x,0);
const zero=()=>[0,0,0,0];
const bins=rows=>zero().map((_,i)=>sum(rows.map(r=>r.bySize[i])));

// Independent cumulative feasibility bound: after expansion, homes with
// capacity >= k must cover all households of size >= k, for each k.
function verify(demand,supply,added) {
  let bound=0;
  for(let k=3;k>=0;k--) {
    const diff=sum(demand.slice(k))-sum(supply.slice(k));
    bound=Math.max(bound,diff);
    assert.equal(sum(added.slice(k)),bound);
  }
}

test('63 cities, 296 districts and 18,138 settlements reconcile across all four size thresholds',()=>{
  const districts=new Set(),settlementIds=new Set(),cities=new Set();
  const results=[];
  let unknown=0,known=0;
  for(const c of snapshot.cities) {
    const {mix,rural}=geo.streets[c.city];
    const ruralRows=unpack(rural);
    const result=constructionDemand(c,mix,ruralRows);
    assert.equal(result.city,c.city);
    cities.add(result.city);
    results.push(result);
    const keyed=new Map(result.rows.map(r=>[r.district+'/'+r.locality,r]));
    assert.equal(keyed.size,result.rows.length);
    const places=settlements(c.homes);
    const siteMap=new Map(places.map(p=>[p.settlementId,p]));
    const stock=Map.groupBy(ruralRows,r=>r[1]);
    const fills=new Map();
    for(const d of c.homes.districts) {
      assert.ok(!districts.has(d.district));
      districts.add(d.district);
      for(const locality of ['urban','rural']) {
        const key=d.district+'/'+locality;
        const row=keyed.get(key);
        if(!row)continue;
        keyed.delete(key);
        const target=d[locality];
        assert.ok(row.units>0);
        assert.equal(row.units,sum(row.bySize));
        assert.deepEqual(row.bySize,bins(row.sites));
        assert.equal(row.rental+row.owned,row.units);
        assert.equal(row.rental,Math.round(row.units*target.tenantTarget/target.households));
        assert.equal(row.mayAllocate,false);
        assert.equal(row.tenureIsPlan,true);
        for(const site of row.sites) {
          const place=siteMap.get(site.settlementId);
          assert.equal(place.district,d.district);
          assert.equal(place.locality,locality);
          assert.deepEqual(place.center,site.center);
          assert.equal(site.units,sum(site.bySize));
          assert.ok(site.bySize.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=place.bySize[i]));
          assert.ok(!fills.has(site.settlementId));
          fills.set(site.settlementId,site.bySize);
        }
      }
    }
    assert.equal(keyed.size,0);
    for (const p of places) {
      assert.ok(!settlementIds.has(p.settlementId));
      settlementIds.add(p.settlementId);
      if(p.locality!=='rural')continue;
      const supply=zero();
      for(const [,,beds] of stock.get(p.settlementId)??[]) {
        if(beds===null) {unknown++; continue;}
        supply[Math.min(beds,4)-1]++;
        known++;
      }
      verify(p.bySize,supply,fills.get(p.settlementId)??zero());
    }
    for(const area of ['urban','rural'])
      assert.deepEqual(result[area],bins(result.rows.filter(r=>r.locality===area)));
    verify(c.homes.urban.bySize,mix.byBeds,result.urban);
    assert.equal(sum(result.urban),mix.minimumShortage);
    assert.equal(result.units,sum(result.urban)+sum(result.rural));
  }
  assert.equal(cities.size,63);
  assert.equal(districts.size,296);
  assert.equal(settlementIds.size,18138);
  assert.equal(known,43220);
  assert.equal(unknown,362);
  const rows=results.flatMap(r=>r.rows);
  assert.deepEqual(bins(rows.filter(r=>r.locality==='urban')),[2131447,2558808,0,470645]);
  assert.deepEqual(bins(rows.filter(r=>r.locality==='rural')),[1236209,1012481,581899,162577]);
  const units=sum(results.map(r=>r.units));
  assert.equal(units,8154066);
  console.log({units,urban:geo.summary.minimumShortage,rural:units-geo.summary.minimumShortage,
    rental:sum(rows.map(r=>r.rental)),owned:sum(rows.map(r=>r.owned)),rows:rows.length});
});

test('Four-bed shortage survives excess small homes; large units substitute downwards',()=>{
  const city=snapshot.cities[0];
  const [s,t,h,f]=city.homes.urban.bySize;
  const full={byBeds:[0,0,0,s+t+h+f],minimumShortage:0};
  assert.deepEqual(constructionDemand(city,full,[]).urban,zero());
  const fewLarge={byBeds:[s+100,t,h,f-1],minimumShortage:1};
  const demand=constructionDemand(city,fewLarge,[]);
  assert.deepEqual(demand.urban,[0,0,0,1]);
  assert.deepEqual(demand,constructionDemand(city,fewLarge,[]));
  assert.deepEqual(demand.rural,city.homes.rural.bySize);
  const empty={byBeds:zero(),minimumShortage:city.homes.urban.households};
  assert.equal(constructionDemand(city,empty,[]).units,city.homes.summary.households);
});

test('No rural cross-settlement pooling, duplicate doors or unknown-bed credit',()=>{
  const c=snapshot.cities[0],mix=geo.streets[0].mix;
  const site=settlements(c.homes).find(p=>p.locality==='rural');
  const {settlementId:id,households}=site;
  const unknown=[[1,id,null,null,0,0]];
  assert.deepEqual(constructionDemand(c,mix,unknown).rural,c.homes.rural.bySize);
  const excess=Array.from({length:households+5},(_,j)=>[j+1,id,6,6,0,0]);
  const filled=constructionDemand(c,mix,excess);
  assert.deepEqual(filled.rural,c.homes.rural.bySize.map((n,i)=>n-site.bySize[i]));
  assert.throws(()=>constructionDemand(c,mix,[...unknown,...excess]),/独立门牌/);
  assert.throws(()=>constructionDemand(c,mix,[[2,'alien',2]]),/门牌归属/);
  assert.throws(()=>constructionDemand(c,mix,[[3,id,-1]]),/床位/);
  assert.throws(()=>constructionDemand(c,{...mix,minimumShortage:1+mix.minimumShortage},[]),/最小缺口/);
  assert.throws(()=>constructionDemand(c,{...mix,byBeds:[1,2,3,0.1]},[]),/存量/);
});
