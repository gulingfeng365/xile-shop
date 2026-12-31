// Verify real city geometry, an explicit floor alternative and stable IDs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
process.env.CITY_NATIONAL='1';
const {default:data}=await import('./national-snapshot.mjs');
const {expand}=await import('../site/city2d-roam.js');
const {simulate,region}=await import('../site/city2d-region.js');
const {decodeBuildings,openStreetCity}=await import('../development/society/national-life/city2d-national-streets.js');
const {findRemodelFloor,reviewRemodel,remodeledStreet}=await import('../development/society/national-life/remodel-street.js');
const {resolveUrbanApartmentAddress,urbanApartmentCatalogueAuthority}=await import('../site/city2d-urban-apartment-catalogue.js');
const map=expand(region(simulate(0)),0,()=>{});
const counters={cities:0,splits:0,joins:0,rearrangements:0,checked:0};
for(const city of data.cities){
 const g=JSON.parse(readFileSync('development/society/national-life/index/urban/city-'+city.city+'.json'));
 const urban=city.homes.urban;
 const base=openStreetCity(decodeBuildings(g,gunzipSync(Buffer.from(g.rows,'base64'))),urban);
 const s=base.summary;
 const projects=[];
 for(const mode of ['split','join','rearrange']){
   const found=await findRemodelFloor(base,map,mode,{omit:new Set(projects.map(x=>x.floorKey))});
   assert.ok(found,'Missing '+mode+' in city '+city.city);
   const {floor:original,beds}=found,u=original.old[0];
   const request={city:city.city,tenure:projects.length===1?'owned':'rental',beds,homeId:u.homeId,proof:original.proof};
   const p=await reviewRemodel(base,map,request);
   assert.equal(p.before[0].floorKey,p.after[0].floorKey);
   assert.equal(p.before[0].homeId,p.after[0].homeId);
   for(const v of p.after){
     const result=await resolveUrbanApartmentAddress(map,v,urbanApartmentCatalogueAuthority,{includeGeometry:true});
     assert.equal(result.verifiedIndependentBeds,v.beds);
     assert.equal(v.verified,false);assert.equal(v.mayEnter,false);assert.equal(v.mayAllocate,false);
     assert.equal(v.mayRegister,false);assert.equal(v.maySignLease,false);assert.equal(v.actualTenancy,null);
   }
   assert.deepEqual(p,await reviewRemodel(base,map,JSON.parse(JSON.stringify(p.request))));
   for(const bad of [{proof:'stale'},{city:city.city+1},{beds:5},{tenure:'landlord'},{verified:true}])
     await assert.rejects(reviewRemodel(base,map,{...request,...bad}));
   const mask=fn=>({at(x,y){const t=map.at(x,y);return t?.key===p.access.key?fn(t):t}});
   for(const changed of [
     mask(t=>({...t,roadWorks:true})),mask(t=>({...t,stops:{}})),
     mask(t=>({...t,lots:t.lots.map(l=>l.plotId!==p.door?l:{...l,levels:0,closed:true})})),
     mask(t=>({...t,lots:t.lots.map(l=>l.plotId!==p.door?l:{...l,facing:l.facing==='S'?'N':'S'})})),
     mask(t=>({...t,boxes:[...t.boxes,[p.access.entry[0]-t.x-6,p.access.entry[1]-t.y-6,12,12]]}))
   ])await assert.rejects(reviewRemodel(base,changed,request));
   const v=remodeledStreet(base,urban,[p]),second=u.door+'#'+(u.floor*100+2);
   assert.equal(v.summary.units,s.units+p.after.length-p.before.length);
   assert.equal(v.summary.rental,s.rental+p.after.filter(x=>x.tenure==='rental').length-p.before.filter(x=>x.tenure==='rental').length);
   assert.equal(!!v.resolve(second),p.after.length===2);
   assert.equal(!!base.resolve(second),p.before.length===2);
   assert.throws(()=>remodeledStreet(base,urban,[p,p]));
   assert.throws(()=>remodeledStreet(base,urban,[JSON.parse(JSON.stringify(p))]));
   if(p.before.length<p.after.length)counters.splits++;
   else if(p.before.length>p.after.length)counters.joins++;
   else counters.rearrangements++;
   projects.push(p);
 }
 assert.equal(projects.length,3,'Missing layout in city '+city.city);
 const overlay=remodeledStreet(base,urban,projects.slice().reverse());
 assert.equal(overlay.summary.units,s.units);
 assert.equal(overlay.summary.rental+overlay.summary.owned,s.units);
 assert.equal(overlay.summary.remodeled,3);
 assert.equal(overlay.at(-1),null);
 assert.equal(overlay.at(s.units),null);
 const nearby=new Set();
 for(const p of projects){
   const k=p.before[0].buildingIndex;
   for(let i=Math.max(0,k-2);i<Math.min(s.eligibleBuildings,k+4);i++)nearby.add(i);
 }
 for(const i of nearby)for(const v of overlay.building(i)){
   const n=v.ordinal;
   assert.deepEqual(overlay.resolve(v.homeId),v);
   assert.deepEqual(overlay.at(n),v);
   if(!v.source)assert.equal(v.tenure,base.resolve(v.homeId).tenure);
   counters.checked++;
 }
 assert.deepEqual(overlay.at(s.units-1),base.at(s.units-1));
 assert.deepEqual(remodeledStreet(base,urban,[]).at(0),base.at(0));
 counters.cities++;
}
console.log('Old parcel checks, floor exclusivity and address round trips passed',counters);
