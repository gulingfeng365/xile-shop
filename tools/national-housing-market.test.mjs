import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import snapshot from './national-snapshot.mjs';
import {streetPack} from './national-street-pack.mjs';
import {constructionDemand} from '../development/society/national-life/construction-demand.js';
import {housingMarket,quoteHome} from '../development/society/national-life/housing-market.js';

const {streets}=streetPack(snapshot,(import.meta.main&&!process.execArgv.includes('--test')?process.argv[2]:null)??'development/society/national-life/index');
const all=[],expanded=[];
function verify(row) {
  for(const k of ['households','shortage','rentalDemand','listings','leased','renewals','newLeases',
    'vacant','unmet','unaffordable','monthlyRent','saleSupply','saleDemand'])
    assert(Number.isSafeInteger(row[k])&&row[k]>=0,k);
  assert.equal(row.households,row.rentalDemand+row.saleDemand);
  assert.equal(row.households-row.shortage,row.listings+row.saleSupply);
  assert.equal(row.listings,row.leased+row.vacant);
  assert.equal(row.leased,row.renewals+row.newLeases);
  assert.equal(row.rentalDemand,row.leased+row.unmet);
  assert(row.unaffordable<=row.unmet);
  if(!row.bySize)return;
  assert.equal(row.rent,row.bySize[1].rent);
  assert.equal(row.price,row.bySize[1].price);
  for(const size of row.bySize) {
    verify(size);
    const {basic,standard,premium}=size.tiers;
    assert(basic.rent<standard.rent&&standard.rent<premium.rent);
    assert(size.premiumPrice>size.price);
    for(const k of ['listings','leased','vacant','renewals','newLeases','monthlyRent'])
      assert.equal(size[k],basic[k]+standard[k]+premium[k]);
  }
}
const total=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
for(const city of snapshot.cities) {
  const {mix,rural}=streets[city.city];
  const rows=JSON.parse(gunzipSync(Buffer.from(rural.rows,'base64')));
  const demand=constructionDemand(city,mix,rows);
  const start=housingMarket(city,demand),built=housingMarket(city,demand,true);
  assert.equal(start.rows.length,city.districts.length*2);
  assert.equal(start.totals.households,city.homes.summary.households);
  assert.equal(start.totals.rentalDemand,city.homes.summary.tenantTarget);
  assert.equal(start.totals.shortage,demand.units);
  assert.equal(built.totals.shortage,0);
  assert.equal(built.totals.listings-start.totals.listings,total(demand.rows,'rental'));
  assert.equal(built.totals.saleSupply-start.totals.saleSupply,total(demand.rows,'owned'));
  assert.equal(start.writes,0);
  assert(!start.maySignLease&&!start.formal&&!start.mayAllocate);
  for(const r of [...start.rows,...built.rows,start.totals,built.totals]) verify(r);
  for(const [i,r] of start.rows.entries()) {
    const b=built.rows[i];
    assert(b.rent<=r.rent&&b.price<=r.price);
    assert.equal(b.rentalDemand,r.rentalDemand);
    assert(b.leased>=r.leased);
  }
  all.push(...start.rows);
  expanded.push(...built.rows);
}
assert.equal(total(all,'households'),13227834);
assert.equal(total(all,'shortage'),8154066);
assert.equal(total(all,'rentalDemand'),snapshot.summary.tenantTarget);
assert(total(expanded,'leased')>total(all,'leased'));
assert(total(expanded,'unaffordable')>0);
const rich=expanded.filter(r=>r.affluent);
const normal=expanded.filter(r=>!r.affluent&&r.locality==='urban');
assert(rich.length&&normal.length);
assert(total(rich,'price')/rich.length>total(normal,'price')/normal.length);
assert(total(rich,'rent')/rich.length>total(normal,'rent')/normal.length);
const prime=rich[0];
const offer=quoteHome(prime,{beds:2,areaM2:60,monthlyIncome:100});
assert.equal(offer.affordable,false);
assert.equal(quoteHome(prime,{beds:2,monthlyIncome:10000}).affordable,true);
assert.equal(quoteHome(prime,{beds:2}).affordable,null);
assert(quoteHome(prime,{beds:2,areaM2:80}).price>offer.price);
assert(quoteHome(prime,{beds:2,floor:15,levels:15}).rent>offer.rent);
assert.throws(()=>quoteHome(prime,{beds:2,floor:5,levels:4}));

const c=snapshot.cities[0];
const demand=constructionDemand(c,{byBeds:[0,0,0,0],minimumShortage:c.homes.urban.households},[]);
const start=housingMarket(c,demand);
const saved=structuredClone(start);
const next=housingMarket(c,demand,true,{previous:start});
assert.deepEqual(next,housingMarket(c,demand,true,{previous:saved}));
assert.deepEqual(start,saved);
assert.equal(next.month,2);
assert.equal(next.totals.newLeases,next.totals.leased);
assert.equal(housingMarket(c,demand,true,{incomePct:0}).totals.leased,0);
let prev=next;
for(let i=0;i<120;i++) {
  const result=housingMarket(c,demand,true,{previous:prev});
  assert(result.totals.renewals>0);
  for(const [j,r] of result.rows.entries()) {
    verify(r);
    assert(Math.abs(r.rent-prev.rows[j].rent)<=0.05*prev.rows[j].rent+0.5);
    assert(r.rent>0.4*start.rows[j].rent&&r.rent<1.5*start.rows[j].rent);
  }
  prev=result;
}
assert(prev.rows.some((r,j)=>r.rent<next.rows[j].rent));
assert.throws(()=>housingMarket(c,demand,true,{incomePct:-10}));
assert.throws(()=>housingMarket(c,demand,false,{previous:{...prev,city:1}}));
assert.throws(()=>housingMarket(c,{...demand,rows:[...demand.rows,demand.rows[0]]}));
console.log({areas:all.length,affluent:rich.length,tenantTarget:total(all,'rentalDemand'),
  before:total(all,'leased'),after:total(expanded,'leased'),vacant:total(expanded,'vacant'),
  unaffordable:total(expanded,'unaffordable'),replayedMonths:120});
