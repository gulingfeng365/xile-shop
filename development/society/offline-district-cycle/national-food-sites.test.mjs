import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {foodSites}=await import('./national-food-sites.mjs');
const {markets,establishment}=await import('../../../site/city2d-employment.js');
const {employedFlag,workedFlag,child}=await import('./national-roster.mjs');

// Use the actual market catalogue, not a mock sector-wide job label.
// Slots in this fixture are zero-based; holders and relief are one-based.
function day({posts,students=[],split=40}){
 const rows=markets.slice(0,12),firstUnit=[];
 let units=0;
 for(const row of rows){firstUnit.push(units);units+=row.units}
 const unitSector=new Uint8Array(units);
 const flags=new Uint8Array(80),events=new Uint8Array(80);
 const book={places:[{first:0},{first:split}],rows,firstUnit,units,unitSector,
  sector:[],role:[],sites:[],unit:[]};
 const careers={holders:new Uint32Array(posts.length),relief:new Uint32Array(posts.length)};
 for(const [rank,[person,form,role,k=0,overtime=true,sub=null,absence=0]] of posts.entries()){
  let unit=null;
  for(const row of rows){
   for(let j=0;j<Math.min(row.units,5);j++){
    const f=establishment(row.key,j);
    if(f.form!==form)continue;
    unit=firstUnit[row.sector]+j;
    unitSector[unit]=row.sector;
   }
  }
  assert.notEqual(unit,null);
  book.unit.push(unit);book.sites.push(k);book.sector.push(unitSector[unit]);book.role.push(role);
  if(person===null)continue;
  careers.holders[rank]=person+1;
  flags[person]=employedFlag;
  events[person]=absence;
  if(absence)continue;
  if(sub!==null){careers.relief[rank]=sub+1;events[person]=32}
  const i=sub??person;
  flags[i]|=workedFlag;
  if(overtime)events[i]=16;
 }
 for(const student of students)flags[student]=child;
 return [book,careers,flags,events];
}

test('only actual meal workers, local couriers and the exact paid hours count at each job site',()=>{
 const args=day({posts:[
  [3,'餐馆',0],[2,'餐馆',3],[7,'餐馆',1],[11,'餐馆',2],[15,'餐馆',4],
  [19,'便利店',0],[23,'配送点',2],[27,'配送点',1],[31,'货运站',2],[35,'货运站',1],
  [39,'客运站',0],[43,'餐馆',3,1,false],[47,'配送点',2,1,false],
  [null,'餐馆',0],[51,'餐馆',0,1,true,null,64],[55,'餐馆',0,1,true,null,128],
  [59,'餐馆',0,1,true,null,32]
 ]});
 const before=structuredClone(args),[a,b]=foodSites(...args);
 assert.deepEqual(args,before);
 assert.deepEqual(a.windows,[{restaurant:12,delivery:2,fresh:0,community:0},{restaurant:6,delivery:2,fresh:0,community:0}]);
 assert.equal(a.restaurant,18);assert.equal(a.delivery,4);
 assert.equal(a.staff.restaurant,2);assert.equal(a.staff.delivery,1);
 assert.equal(b.restaurant,0);assert.equal(b.delivery,0);
 assert.equal(b.staff.restaurant,1);assert.equal(b.staff.delivery,1);
 assert.equal(b.staff.present,2);
 assert.deepEqual(foodSites(...args),[a,b]);
});

test('a replacement works at the original start and site without a second holder or wage',()=>{
 const args=day({posts:[[3,'餐馆',0,1,true,0],[4,'配送点',2,1,true,7]]});
 const [a,b]=foodSites(...args);
 assert.equal(a.staff.present,0);assert.equal(a.restaurant,0);
 assert.equal(b.staff.present,2);assert.equal(b.staff.shifts,4);assert.equal(b.staff.relief,2);
 assert.equal(b.restaurant,12);assert.equal(b.delivery,0);
 const [,careers,flags,events]=args;
 flags[3]|=workedFlag;
 assert.throws(()=>foodSites(...args),/attendance/);
 flags[3]=employedFlag;
 careers.relief[1]=1;
 assert.throws(()=>foodSites(...args),/attendance/);
 careers.relief[1]=8;events[7]|=64;
 assert.throws(()=>foodSites(...args),/attendance/);
});

test('school and workplace share the reserved lunch trays but students stay local and workers follow duty assignments',()=>{
 const args=day({posts:[
  [3,'餐馆',0,1,false],[0,'职业学院',1,1,false],
  ...Array.from({length:10},(_,i)=>[4+i,'医院',0,1,false]),
  [16,'面包房',0,0,false],[17,'培训中心',1,0,false]
 ],students:[20,21,...Array.from({length:11},(_,i)=>40+i)]});
 args[3][51]=6; // One adult studying in addition to eleven local minors.
 const [a,b]=foodSites(...args);
 assert.equal(a.staff.students,2);assert.equal(a.school,0);assert.equal(a.work,2);
 assert.equal(b.staff.students,12);assert.equal(b.staff.present,12);assert.equal(b.staff.teachers,1);
 assert.equal(b.staff.lunchLimit,18);
 assert.equal(b.school,9);assert.equal(b.work,9);
 assert.equal(b.community,0);assert.equal(b.restaurant,0);
 assert.equal(a.community,0); // A daytime baker alone cannot cover dinner.
 const [onlyTeachers]=foodSites(...day({posts:[[3,'学校',0]],students:[5]}));
 assert.equal(onlyTeachers.school+onlyTeachers.work,0);
});

test('fresh pickup needs prepared boxes and active local counters, without duplicating stock across windows',()=>{
 const sites=foodSites(...day({posts:[
  [0,'生鲜行',0,0,false],[1,'超市',0,0,false],[4,'超市',0,0,false],[3,'配送点',0],
  [7,'超市',1,1],[11,'生鲜行',1,1]
 ]}));
 assert.equal(sites[0].staff.boxes,33);
 assert.deepEqual(sites[0].staff.pickupSlots,[30,30]);
 assert.deepEqual(sites[0].windows.map(w=>w.fresh),[150,15]);
 assert.equal(sites[0].fresh,165);
 assert.equal(sites[1].fresh,0);
 const [none]=foodSites(...day({posts:[[7,'超市',0],[3,'生鲜行',1,0,false]]}));
 assert.equal(none.fresh,0);
});

test('community pickup requires a working bakery counter and does not reuse lunch or restaurant service',()=>{
 const [a,b]=foodSites(...day({posts:[[3,'面包房',0],[2,'面包房',0,1],[7,'餐馆',3,1]]}));
 assert.equal(a.staff.lunchLimit,18);assert.equal(a.work,1);
 assert.equal(a.staff.packedMeals,31*6); // 11:50 through 17:00 only.
 assert.deepEqual(a.windows.map(w=>w.community),[36,36]);
 assert.equal(a.restaurant,0);
 assert.deepEqual(b.windows.map(w=>w.community),[36,0]);
 assert.deepEqual(b.windows.map(w=>w.restaurant),[6,6]);
});

// Optional full-day reproducibility check. The path is never selected by
// the module and the census adapter opens only a verified, read-only save.
if(process.env.NATIONAL_FOOD_SITES_DB)test('every district reconciles with the complete saved day',async t=>{
 const {nationalLayout}=await import('./national-layout.mjs');
 const {industries}=await import('../../../site/city2d-jobs.js');
 const {openingRoster}=await import('./national-roster.mjs');
 const {planWorksites}=await import('./national-worksites.mjs');
 const {censusStore}=await import('./national-store.mjs');
 const layout=await nationalLayout();
 const db=censusStore(process.env.NATIONAL_FOOD_SITES_DB,layout,markets,industries,{readOnly:true});
 t.after(()=>db.close());
 const totals={districts:0,points:0,population:0,school:0,work:0,restaurant:0,delivery:0,fresh:0,community:0,matchedOrders:0};
 const revision=db.revision();
 let observed;
 for(const d of layout){
  const book=openingRoster(d,{legacyRoles:db.legacyRoles});
  Object.assign(book,planWorksites(d,book));
  const {day,careers,events,flags,report}=db.read(d,book);
  observed??=day;
  assert.equal(day,observed);
  const sites=foodSites(book,careers,flags,events);
  for(const [key,reported] of [['present','worked'],['shifts','paidShifts'],['relief','temporary']])
   assert.equal(sites.reduce((sum,r)=>sum+r.staff[key],0),report[reported]);
  totals.districts++;totals.points+=sites.length;totals.population+=flags.length;
  for(const r of sites){
   assert.ok(r.school<=r.staff.students&&r.work<=r.staff.present&&r.school+r.work<=r.staff.lunchLimit);
   assert.ok(r.fresh<=5*r.staff.boxes&&r.community<=r.staff.packedMeals);
   for(const key of ['restaurant','delivery','fresh','community']){
    assert.equal(r.windows[0][key]+r.windows[1][key],r[key]);totals[key]+=r[key];
   }
   totals.school+=r.school;totals.work+=r.work;
   for(const w of r.windows)totals.matchedOrders+=Math.min(w.restaurant,w.delivery);
  }
 }
 assert.equal(db.revision(),revision);
 assert.deepEqual([totals.districts,totals.points,totals.population],[296,18138,25000000]);
 t.diagnostic(JSON.stringify({day:observed,...totals}));
});
