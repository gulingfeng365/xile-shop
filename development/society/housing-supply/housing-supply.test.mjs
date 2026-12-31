import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
import {fetchFormalHouseholdEconomy as fetcher,formalHouseholdPath as api,readFormalHousingSupply} from '../world63-formal-household-economy.mjs';
import {fixture,catalog,city0,city1,chosen} from './housing-supply-fixture.mjs';
const query=city=>api+'?view=housing-supply&city='+city;
test('actual native SQLite city supply, one legal listing per building, 63 city scope, current rights not physical residency',async t=>{
 const f=fixture();t.after(()=>f.db.close());const before=f.changes(),q=await readFormalHousingSupply(f.binding,'self',0);
 assert.equal(q.ok,true);assert.equal(q.city.name,city0.name);assert.equal(q.cities.length,63);
 assert.deepEqual(q.stock,{listed:30,heldByRent:1,heldByTitle:1,independentlyReservedBirthAddress:1,closedProviderUnavailable:0,offerableToEligibleUnhousedRole:27,providerOpen:true,verifiedActualCurrentResidents:null,verifiedActualVacantPhysicalRooms:null});
 assert.equal(q.viewer.meetsNoCurrentHousingQuoteCondition,true);assert.equal(q.physical.staticModelRooms,city0.physicalModelRooms);assert.equal(q.physical.mapOnlyRegisteredRooms,0);
 assert.equal(q.planning.historicalHouseholds,city0.planningHouseholds);assert.equal(q.planning.people,city0.planningPeople);assert.equal(q.planning.actualLegalDeficit,null);
 const closed=await readFormalHousingSupply(f.binding,'self',1);assert.equal(closed.stock.offerableToEligibleUnhousedRole,0);assert.equal(closed.stock.closedProviderUnavailable,30);
 const last=await readFormalHousingSupply(f.binding,'self',62);assert.equal(last.city.city,62);assert.equal(last.stock.listed,30);
 const mine=await readFormalHousingSupply(f.binding,'peer1',0);assert.equal(mine.viewer.meetsNoCurrentHousingQuoteCondition,false);assert.equal(mine.stock.offerableToEligibleUnhousedRole,27);
 for(const p of [q,closed,last,mine]){const wire=JSON.stringify(p);for(const secret of ['private-peer','self-role-id',chosen(city0,0).door,'9999','birthHome'])assert.ok(!wire.includes(secret),secret);assert.deepEqual(p.permissions,{mutations:false,transactions:false,personDetails:false,allocation:false})}
 assert.equal(f.changes(),before);
});
test('plan mismatch/revocation and dynamic construction do not claim live capacity or current allocation',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 f.db.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:2,tick:62,now:2000000,development:{[chosen(city0,0).door]:{model:'changed'}}}));
 let q=await readFormalHousingSupply(f.binding,'self',0);assert.equal(q.physical.liveGeometryTouchedListingCount,1);assert.equal(q.physical.currentPhysicalCapacity,null);
 f.db.exec("INSERT INTO world63_c38_allocation_revocations VALUES('m')");q=await readFormalHousingSupply(f.binding,'self',0);assert.equal(q.planning,null);
 assert.equal(q.planningStatus,'scope-not-verified-refresh-required');assert.equal(q.stock.offerableToEligibleUnhousedRole,27);
 f.db.exec("DELETE FROM world63_c38_allocation_revocations;UPDATE society_pop_generated_policy SET generated_count=19000000");
 assert.equal((await readFormalHousingSupply(f.binding,'self',0)).planning,null);
});
test('fail closed for conflicting holdings, malformed titles and dead/missing actor',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 f.put('conflict',{...f.person,lease:{...chosen(city0,0),until:99}});assert.equal(await readFormalHousingSupply(f.binding,'self',0),null);
 f.put('conflict',{...f.person,homeTitle:{unit:'3'}});assert.equal(await readFormalHousingSupply(f.binding,'self',0),null);
 f.put('conflict',f.person);f.put('self',{...f.person,deceased:true});assert.equal(await readFormalHousingSupply(f.binding,'self',0),null);
 assert.equal(await readFormalHousingSupply(f.binding,'missing',0),null);
});
test('GET exact city query only and authenticated life, existing household view preserved, no mutations',async t=>{
 const f=fixture();t.after(()=>f.db.close());const before=f.changes(),auth=()=> 'self';
 for(const path of [api+'?actor=peer',api+'?view=housing-supply',query(63),query(-1),api+'?view=housing-supply&city=01',query(0)+'&actor=peer',query(0)+'&city=1',api+'/page?view=housing-supply&city=0']){
  assert.equal((await fetcher(f.request(path),f.env,auth)).status,404,path);
 }
 assert.equal((await fetcher(f.request(query(0),{method:'POST'}),f.env,auth)).status,405);
 assert.equal((await fetcher(f.request(query(0),{headers:{origin:'https://foreign.invalid'}}),f.env,auth)).status,404);
 assert.equal((await fetcher(f.request(query(0),{headers:{'X-Xile-Map-Mode':'preview'}}),f.env,auth)).status,404);
 assert.equal((await fetcher(f.request(query(0)),f.env,()=>null)).status,404);
 let n=0;assert.equal((await fetcher(f.request(query(0)),f.env,()=>++n===1?'self':'peer1')).status,404);
 const response=await fetcher(f.request(query(0)),f.env,auth);assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'private, no-store');
 assert.equal((await response.json()).stock.offerableToEligibleUnhousedRole,27);const self=await fetcher(f.request(),f.env,auth);assert.equal(self.status,200);assert.equal((await self.json()).own.deposit,76);
 const page=await fetcher(f.request(api+'/page'),f.env,auth);assert.equal(page.status,200);assert.match(await page.text(),/id="housing-supply"/);
 const script=await fetcher(f.request(api+'/panel.js'),f.env,auth);assert.equal(script.status,200);const code=await script.text();assert.doesNotThrow(()=>new vm.Script(code));assert.match(code,/住房供给城市/);
 assert.equal(f.changes(),before);
});
test('query-free exact-route city headers, strict legacy query compatibility and ambiguous-input rejection',async t=>{
 const f=fixture();t.after(()=>f.db.close());const before=f.changes(),auth=()=> 'self';
 const heads=(city,view='supply-v1')=>({'X-Xile-Housing-View':view,'X-Xile-Housing-City':String(city)});
 for(const [city,offer] of [[0,27],[1,0],[62,30]]){
  const r=await fetcher(f.request(api,{headers:heads(city)}),f.env,auth);assert.equal(r.status,200);assert.match(r.headers.get('Vary'),/X-Xile-Housing-City/i);const p=await r.json();assert.equal(p.city.city,city);assert.equal(p.stock.offerableToEligibleUnhousedRole,offer);
 }
 const legacy=await fetcher(f.request(query(0)),f.env,auth);assert.equal(legacy.status,200);assert.equal((await legacy.json()).stock.offerableToEligibleUnhousedRole,27);
 const self=await fetcher(f.request(),f.env,auth);assert.equal(self.status,200);assert.equal((await self.json()).own.deposit,76);
 for(const [path,headers] of [[api,heads(63)],[api,heads(-1)],[api,heads('01')],[api,heads('0,1')],[api,heads(0,'other')],[api,{'X-Xile-Housing-City':'0'}],[api,{'X-Xile-Housing-View':'supply-v1'}],[query(0),heads(0)],[query(1),heads(0)],[api+'?actor=peer',heads(0)],[api+'/page',heads(0)],[api+'/panel.js',heads(0)]]){
  assert.equal((await fetcher(f.request(path,{headers}),f.env,auth)).status,404,JSON.stringify([path,headers]));
 }
 assert.equal((await fetcher(f.request(api,{headers:heads(0),method:'POST'}),f.env,auth)).status,405);
 assert.equal((await fetcher(f.request(api,{headers:heads(0)}),f.env,()=>null)).status,404);
 assert.equal((await fetcher(f.request(api,{headers:{...heads(0),origin:'https://foreign.invalid'}}),f.env,auth)).status,404);
 let calls=0;assert.equal((await fetcher(f.request(api,{headers:heads(0)}),f.env,()=>++calls===1?'self':'peer1')).status,404);
 assert.equal(f.changes(),before);
});
