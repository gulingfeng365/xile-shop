import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {streetPack}=await import('./national-street-pack.mjs');
const {prepareConstruction}=await import('./national-construction-pack.mjs');
const {default:data}=await import('./national-snapshot.mjs');
const {createCitySupply}=await import('../development/society/national-life/housing-source.mjs');
const {inspectSupplyHome}=await import('../development/society/national-life/housing-geometry.mjs');
const {constructionMap}=await import('../development/society/national-life/construction-supply.js');
const {simulate,region}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const dir='development/society/national-life/index';
const {streets}=streetPack(data,dir);
const prepare=c=>prepareConstruction(c,streets[c.city],dir);
test('All districts and strata count whole and split units once and roundtrip in the original plan',async()=>{
 const totals=[[0,0],[0,0],[0,0],[0,0]];
 let districts=0;
 for(const c of data.cities){
   const p=prepare(c),supply=await createCitySupply(c,p);
   let cityTotal=0;
   for(const {district} of c.homes.districts){
     districts++;
     const view=supply.select({district});
     cityTotal+=view.total;
     let counted=0;
     for(const beds of [1,2,3,4])for(const [index,tenure] of ['owned','rental'].entries()){
       const selected=supply.select({district,beds,tenure});
       counted+=selected.total;totals[beds-1][index]+=selected.total;
       if(selected.total===0){assert.deepEqual(selected.page().rows,[]);continue}
       for(const n of [0,Math.floor(selected.total/2),selected.total-1]){
         const u=selected.at(n);
         assert.equal(u.beds,beds);
         assert.equal(u.tenure,tenure);
         assert.equal(u.tenureIsPlan,true);
         assert.equal(u.district,district);
         assert.deepEqual(selected.resolve(u.homeId),u);
         assert.equal(p.model.at(u.ordinal).homeId,u.homeId);
         assert.ok(u.estimate.monthlyRent>0&&u.estimate.salePrice>0);
         assert.equal(u.estimate.binding,false);
         assert.equal(u.actualOccupants,null);
         assert.equal(u.actualVacancy,null);
         for(const k of ['mayAllocate','mayEnter','mayRegister','maySignLease','verified','currentLayoutPersisted',
                         'liveGeometryVerified','authorizesWrite','authorizesPayment'])assert.equal(u[k],false);
       }
     }
     assert.equal(counted,view.total);
   }
   assert.equal(cityTotal,supply.total);
   assert.equal(cityTotal,p.model.stats.units);
 }
 assert.equal(districts,296);
 assert.deepEqual(totals,[[2948694,409986],[3126203,454062],[531971,49928],[551926,81296]]);
});
test('Bounded pages preserve the exact selected sequence, price and city revision',async()=>{
 const c=data.cities[0],p=prepare(c),s=await createCitySupply(c,p);
 const district=c.homes.districts[0].district;
 const all=s.select({district}),example=all.at(0);
 const q={district,locality:example.locality,tenure:example.tenure,settlementId:example.settlementId};
 const view=s.select(q),a=view.page({limit:17});
 assert.ok(a.next);
 const b=view.page({cursor:a.next,limit:21});
 const direct=[];
 for(let i=0;i<all.total&&direct.length<38;i++){
   const u=all.at(i);
   if(u.locality===q.locality&&u.tenure===q.tenure&&u.settlementId===q.settlementId)direct.push(u.homeId);
 }
 assert.deepEqual([...a.rows,...b.rows].map(u=>u.homeId),direct);
 assert.equal(view.at(view.total),null);
 assert.equal(view.at(-1),null);
 assert.throws(()=>view.page({limit:129}));
 assert.throws(()=>view.page({limit:0}));
 for(const options of [{district:'unknown'},{district,beds:5},{district,tenure:'leased'},{district,person:'a'},
   {district,settlementId:'other'},{district,layoutKind:'pair'},{district,quality:'fake'}])assert.throws(()=>s.select(options));
 assert.throws(()=>s.select({...q,quality:'premium'}).page({cursor:a.next}));
 assert.throws(()=>view.page({cursor:{...a.next,offset:-1}}));
 assert.throws(()=>s.select({district:c.homes.districts[1].district}).page({cursor:a.next}));
 assert.equal(s.select({district:c.homes.districts[1].district}).resolve(example.homeId),null);
 const high=s.select({...q,quality:'premium'}).resolve(example.homeId);
 assert.ok(high.estimate.monthlyRent>example.estimate.monthlyRent);
 assert.equal(s.select({...q,tenure:q.tenure==='rental'?'owned':'rental'}).resolve(example.homeId),null);
 const revised=await createCitySupply(c,{...p,shard:{...p.shard,sha256:'9'.repeat(64)}});
 assert.throws(()=>revised.select(q).page({cursor:a.next}));
});
test('Only a realized connected map passes frontage, entrance and mutually exclusive geometry checks',async()=>{
 const c=data.cities[0],p=prepare(c),s=await createCitySupply(c,p);
 const district=c.homes.districts[0].district;
 const base=expand(region(simulate(0)),0,()=>{}),map=constructionMap(base,[p.model]);
 for(const beds of [1,2,3,4]){
   const view=s.select({district,beds}),u=view.at(0);
   assert.ok(u);
   assert.equal(await inspectSupplyHome(view,base,u.homeId),null,'cannot install a missing block');
   const r=await inspectSupplyHome(view,map,u.homeId);
   assert.ok(r?.geometryChecked,u.homeId);
   assert.equal(r.supportedByFloorReader,beds!==1);
   assert.equal(r.currentLayoutPersisted,false);
   assert.match(r.geometrySha,/^[a-f0-9]{64}$/);
   assert.deepEqual(r.path[0],r.front);
   assert.equal((await inspectSupplyHome(view,map,u.homeId)).geometrySha,r.geometrySha);
   const t=map.at(...r.front),orig=t.stops[r.door];
   t.stops[r.door]=[orig[0]+18,orig[1]];
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'moved door');
   t.stops[r.door]=orig;
   const lot=t.lots.find(l=>l.plotId===u.door);
   assert.equal(r.building.scope,'candidate-building');
   assert.equal(r.building.footprintM2,232*208/24**2);
   assert.equal(r.building.grossM2,r.building.footprintM2*u.levels);
   assert.notEqual(r.building.footprintM2,orig[4][2]*orig[4][3]/24**2);
   t.stops[r.door]=[...orig.slice(0,4),[...orig[4].slice(0,3),1]];
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'mismatched collision rectangle');
   t.stops[r.door]=orig;
   const stock=lot.initialStock;
   lot.initialStock={...stock,index:stock.index+1};
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'wrong building in stock');
   const floors=stock.floors.slice();
   floors[u.floor-1]={...floors[u.floor-1],slots:beds===1?1:2};
   lot.initialStock={...stock,floors};
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'changed room split');
   lot.initialStock=stock;
   const approach=lot.verifiedApproach;
   lot.verifiedApproach=[approach[0]+1,approach[1]];
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'displaced approach');
   lot.verifiedApproach=approach;
   const route=t.initialHousing.find(item=>t.lots[item.slot]===lot);
   const box=t.boxes.find(item=>item===route.box);
   lot.u++;route.u++;box[0]++;orig[4][0]++;
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'building moved with both collision boxes');
   lot.u--;route.u--;box[0]--;orig[4][0]--;
   assert.equal((await inspectSupplyHome(view,map,u.homeId)).geometrySha,r.geometrySha);
   lot.closed=true;
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'closed');
   lot.closed=false;
   const old=t.initialRoad;
   t.initialRoad={...old,to:[0,0]};
   assert.equal(await inspectSupplyHome(view,map,u.homeId),null,'detached road');
   t.initialRoad=old;
   if(beds===1){
     const second=await inspectSupplyHome(view,map,view.at(1).homeId);
     assert.equal(second.floorKey,r.floorKey);
     assert.equal(second.layoutSha,r.layoutSha);
     assert.notEqual(second.geometrySha,r.geometrySha);
   }
 }
});
test('Single-city integration load reproduces the nationwide shard without initializing the world',async()=>{
 const {loadCitySupply}=await import('./national-city-supply.mjs');
 for(const c of [data.cities[0],data.cities[31],data.cities[62]]){
   const direct=await loadCitySupply(c.city),all=await createCitySupply(c,prepare(c));
   assert.equal(direct.revision,all.revision);
   const options={district:c.homes.districts[0].district};
   assert.deepEqual(direct.select(options).page(),all.select(options).page());
 }
 await assert.rejects(()=>loadCitySupply(63));
 await assert.rejects(()=>loadCitySupply('../'));
});
