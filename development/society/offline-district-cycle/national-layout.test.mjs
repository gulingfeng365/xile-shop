import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {nationalLayout} from './national-layout.mjs';

function projection(path){
 const base64=readFileSync(new URL(path,import.meta.url),'utf8');
 const data=JSON.parse(gunzipSync(Buffer.from(base64,'base64')));
 return new Map(data.districts.map(d=>[d.district,d]));
}
const sum=(rows,key)=>rows.reduce((n,p)=>n+p[key],0);
const sizes=rows=>[0,1,2,3].map(i=>rows.reduce((n,p)=>n+p.sizes[i],0));

test('all settlement residents belong to complete households and exclusive age groups',async()=>{
 const layout=await nationalLayout(),all=layout.flatMap(d=>d.places);
 const index=populationIndexInfo().districts;
 assert.deepEqual(layout.map(({district,city,population})=>[district,city,population]),
  index.map(d=>[d.district,d.city,d.population]));
 assert.equal(layout.length,296);
 assert.equal(new Set(layout.map(d=>d.city)).size,63);
 assert.equal(all.length,18138);
 assert.equal(new Set(all.map(p=>p.id)).size,settlements.length);
 assert.equal(sum(all,'population'),25000000);
 assert.deepEqual(sizes(all),[5463382,4476014,2569162,719276]);
 assert.deepEqual(['adults','minor','retired'].map(k=>sum(all,k)),[16414576,5823567,2761857]);
 const original=new Map(settlements.map(p=>[p.id,p]));
 for(const {sizes,adults,minor,retired,...p} of all){
  assert.deepEqual(p,original.get(p.id));
  assert.ok([...sizes,adults,minor,retired].every(n=>Number.isSafeInteger(n)&&n>=0),p.id);
  assert.equal(sizes.reduce((n,count,i)=>n+count*(i+1),0),p.population,p.id);
  assert.equal(adults+minor+retired,p.population,p.id);
  assert.ok(adults>=p.employed,p.id);
 }
});

test('each C38 district keeps all six household histograms and both age pools',async()=>{
 const homes=projection('../residential-registration/evidence/urban-quota-plan.json.gz.b64');
 const ages=projection('../world63-c38-income-projection.json.gz.b64');
 for(const {district,places,population} of await nationalLayout()){
  assert.equal(sum(places,'population'),population);
  assert.ok(places.every(p=>p.districtId===district));
  for(const c of homes.get(district).classes){
   const rows=places.filter(p=>p.kind===c.kind);
   assert.deepEqual(sizes(rows),c.bySize);
   assert.equal(sum(rows,'population'),c.people);
  }
  for(const type of ['urban','rural']){
   const rows=places.filter(p=>['main','satellite','town'].includes(p.kind)===(type==='urban'));
   const source=ages.get(district)[type];
   assert.deepEqual([sum(rows,'adults'),sum(rows,'minor'),sum(rows,'retired')],
    [source.workingAge,source.minor,source.retired]);
  }
 }
});
