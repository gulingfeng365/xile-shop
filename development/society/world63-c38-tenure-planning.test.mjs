import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {planResidentialTenure} from './world63-c38-tenure-planning.mjs';
const file=process.env.INCOME_PROJECTION||new URL('./world63-c38-income-projection.json.gz.b64',import.meta.url);
const data=JSON.parse(gunzipSync(Buffer.from(readFileSync(file,'utf8'),'base64')));
const p=planResidentialTenure(data),sum=(rows,k)=>rows.reduce((s,c)=>s+c[k],0);
assert.equal(p.cells.length,296*2*6*2);assert.equal(sum(p.cells,'households'),13227834);
assert.equal(sum(p.cells,'tenantTarget'),Math.round(13227834*.13));
assert.equal(sum(p.cells,'ownerTarget')+sum(p.cells,'tenantTarget'),p.households);
assert.ok(p.cells.every(c=>c.tenantTarget>=0&&c.tenantTarget<=c.households&&c.actualTenancy===null&&c.actualTitle===null&&c.actualMoveIn===null&&c.paidRentalTarget===null));
assert.equal(p.authorizesWrite,false);assert.equal(p.actualTenantHouseholds,null);
for(const share of [0,1,.99]){const t=planResidentialTenure(data,{tenantShare:share});assert.equal(sum(t.cells,'tenantTarget'),Math.round(p.households*share))}
assert.deepEqual(planResidentialTenure({...data,districts:[...data.districts].reverse()}).cells.sort((a,b)=>a.key.localeCompare(b.key)),p.cells.slice().sort((a,b)=>a.key.localeCompare(b.key)));
const bad=structuredClone(data);bad.districts[0].urban.groups[0].singleHouseholds++;
assert.throws(()=>planResidentialTenure(bad));
const by=(key)=>Object.fromEntries([...new Set(p.cells.map(c=>c[key]))].map(k=>{const rows=p.cells.filter(c=>c[key]===k);return[k,{households:sum(rows,'households'),tenantTarget:sum(rows,'tenantTarget')}]}));
const byLocality=by('locality'),byFamily=by('family');assert.ok(byLocality.urban.tenantTarget/byLocality.urban.households>byLocality.rural.tenantTarget/byLocality.rural.households);
console.log(JSON.stringify({ok:true,actualHistoricalProjectionRows:data.districts.length,households:p.households,tenantOrRentFreeTarget:p.tenantOrRentFreeHouseholdTarget,ownerTarget:p.ownerHouseholdTarget,byLocality,byFamily,byIncome:by('income'),noActualRights:true}));
