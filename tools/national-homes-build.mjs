// Run from Node. Only district & settlement aggregates enter the client snapshot.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {planResidentialTenure} from '../development/society/world63-c38-tenure-planning.mjs';
import {seats} from '../site/city2d-nation-data.js';
import {settlements} from '../development/society/national-life/city2d-national-homes.js';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const packed = path => JSON.parse(gunzipSync(Buffer.from(read('development/society/'+path+'.json.gz.b64'),'base64')));
const kinds=['main','satellite','town','village','hamlet','dispersed'];
const sum = (rows,fn) => rows.reduce((n,r) => n+fn(r),0);
const stats = ['people','households','singleHouseholds','multiHouseholds','tenantTarget','ownerTarget',
  'baseUnits','addedUnits','units','buildings','addedBuildings','floors','beds','spare','shortage'];
export function summarizeHomes(rows) {
  const result = Object.fromEntries(stats.map(k=>[k,sum(rows,r=>r[k])]));
  result.bySize = [0,1,2,3].map(i=>sum(rows,r=>r.bySize[i]));
  return result;
}

// Distribute whole counts with deterministic ties. Data products fit safely
// in integer double precision (largest city has 3 million people).
function distribute(n,rows,weight) {
  const total = sum(rows,weight);
  assert.ok(n>=0 && n<=total);
  if (!total) return rows.map(()=>0);
  const out = rows.map(r => Math.floor(n*weight(r)/total));
  const order = rows.map((r,i) => ({i,fraction:n*weight(r)%total}))
    .sort((a,b)=>b.fraction-a.fraction || a.i-b.i);
  const left = n-sum(out,x=>x);
  for (let i=0;i<left;i++) out[order[i].i]++;
  return out;
}

function splitClass(c,rows) {
  assert.equal(sum(rows,r=>r.population),c.people);
  assert.equal(sum(c.bySize,n=>n),c.households);
  const bins = c.bySize.slice(1).map(n=>distribute(n,rows,r=>r.population));
  // Use singles for the last person-level remainder. This preserves both the
  // 4 exact quota bins for the class and each settlement's exact population.
  for (const [i,row] of rows.entries()) {
    const [two,three,four] = bins.map(b=>b[i]);
    const one = row.population-2*two-3*three-4*four;
    assert.ok(one>=0,'Infeasible household split in '+row.id);
    row.bySize = [one,two,three,four];
  }
  assert.equal(sum(rows,r=>r.bySize[0]),c.bySize[0]);
}

// Use the source occupancy cushion, without treating a design vacancy as a
// listing. Preserve local building mix by rounding apartment counts to whole
// buildings; any residual demand uses one-home buildings in the same locality.
function extend(row) {
  const {homes,floors,perFloor,housingUnits,occupancy,bySize} = row;
  const widths = [1, floors[1]*perFloor[1], floors[2]*perFloor[2]];
  assert.equal(sum(homes,n=>n),row.residentialBuildings);
  assert.equal(homes[0]+homes[1]*widths[1]+homes[2]*widths[2],housingUnits);
  const percent = Math.round(100*occupancy);
  assert.equal(occupancy,percent/100);
  const extra = Math.max(0,Math.ceil(sum(bySize,n=>n)*100/percent)-housingUnits);
  const added = [0,0,0];
  let missing = extra;
  for (const t of [2,1]) {
    added[t]=Math.min(Math.floor(missing/widths[t]),Math.round(extra*homes[t]/housingUnits));
    missing -= added[t]*widths[t];
  }
  added[0] = missing;
  return added;
}

export function buildNationalHomes() {
  const design = JSON.parse(read('design/world/settlements.json'));
  const quota = packed('residential-registration/evidence/urban-quota-plan');
  const income = packed('world63-c38-income-projection');
  const tenure = planResidentialTenure(income);
  const classes = Map.groupBy(design,r=>r.districtId+'/'+r.kind);
  const targets = Map.groupBy(tenure.cells,c=>c.district+'/'+c.locality);
  const profiles = new Map(income.districts.map(d=>[d.district,d]));
  const snapshots = seats.map(({id},city)=>({
    city,cityId:id,designOnly:true,mayAllocate:false,districts:[],rows:[]
  }));
  const seen = new Set();
  for (const d of quota.districts) {
    const profile = profiles.get(d.district);
    const snapshot = snapshots[profile.city];
    assert.equal(snapshot.cityId,d.city);
    const districtIndex = snapshot.districts.length;
    const district = {district:d.district,name:d.name};
    snapshot.districts.push(district);
    for (const locality of ['urban','rural']) {
      const rows = [];
      for (const c of d.classes) {
        const k = kinds.indexOf(c.kind);
        assert.ok(k>=0);
        if ((k<3)!==(locality==='urban')) continue;
        const group = classes.get(d.district+'/'+c.kind)??[];
        splitClass(c,group);
        rows.push(...group);
      }
      const cells = targets.get(d.district+'/'+locality);
      const target = family => sum(cells,c=>c.family===family?c.tenantTarget:0);
      const singles = distribute(target('single'),rows,r=>r.bySize[0]);
      const families = distribute(target('multi'),rows,r=>r.bySize[1]+r.bySize[2]+r.bySize[3]);
      district[locality] = {tenantTarget:target('single')+target('multi')};
      for (const [i,r] of rows.entries()) {
        assert.ok(!seen.has(r.id));
        seen.add(r.id);
        const added = extend(r);
        const serial = Number(r.id.split('/').at(-1));
        assert.equal(r.id,snapshot.cityId+'/'+r.kind+'/'+String(serial).padStart(4,'0'));
        snapshot.rows.push([snapshot.end??0,districtIndex,kinds.indexOf(r.kind),serial,r.name,r.center,
          r.homes,added,r.floors,r.perFloor,r.bySize,singles[i],families[i],Math.round(100*r.occupancy)]);
        snapshot.end = (snapshot.end??0) + r.housingUnits + added[0] +
          added[1]*r.floors[1]*r.perFloor[1] + added[2]*r.floors[2]*r.perFloor[2];
      }
    }
  }
  assert.equal(seen.size,design.length);
  assert.equal(seen.size,quota.settlementCount);
  for (const city of snapshots) {
    const rows = settlements(city);
    city.summary = summarizeHomes(rows);
    assert.equal(city.summary.units,city.end);
    delete city.end;
    for (const area of ['urban','rural']) {
      const local = rows.filter(r=>r.locality===area);
      city[area] = summarizeHomes(local);
      for (const d of city.districts) {
        const stats = summarizeHomes(local.filter(r=>r.district===d.district));
        const p = profiles.get(d.district)[area];
        for (const k of ['people','households','singleHouseholds','multiHouseholds'])
          assert.equal(stats[k],p[k],d.district+'/'+area+'/'+k);
        assert.equal(stats.tenantTarget,d[area].tenantTarget);
        d[area] = stats;
      }
    }
  }
  const total = summarizeHomes(snapshots.map(s=>s.summary));
  assert.equal(total.people,25000000);
  assert.equal(total.households,13227834);
  assert.equal(total.tenantTarget,tenure.tenantOrRentFreeHouseholdTarget);
  assert.equal(total.shortage,0);
  return snapshots;
}
