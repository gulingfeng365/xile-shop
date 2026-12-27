import assert from 'node:assert/strict';
import test from 'node:test';

process.env.CITY_NATIONAL='1';
const {create,advance}=await import('./model.mjs');
const {pilotCities}=await import('./world63-city-business.mjs');
const {signedCityLife}=await import('./world63-city-runtime.mjs');
const {day,second}=await import('../../site/city2d-routine.js');
const {shiftMs}=await import('../../site/city2d-jobs.js');

// Run separately from the quick appointment cases. This covers changing
// prices, new businesses and repeated reads at every shift for eight days.
test('national NPC shifts sustain all four districts without double billing or counting visitors as movers',t=>{
 const s=create(72*second);
 const advanceTo=at=>advance(s,at,new Map(),{cityLife:signedCityLife});
 const cash=()=>s.treasury+s.npcs.reduce((sum,n)=>sum+n.funds,0)+s.firms.reduce((sum,f)=>sum+f.cash,0);
 const books=()=>({
  treasury:s.treasury,companies:s.firms.map(f=>[f.cash,f.stock]),wallets:s.npcs.map(n=>n.funds),
  cityLife:structuredClone(s.cityLife)
 });
 const initial=cash(),arrivals=new Map(),visited=new Set(),purposes=new Set();
 const net=new Map(pilotCities.map(city=>[city,0]));
 let moves=0;
 for(let tick=0;tick<=8*day/shiftMs;tick++){
  const at=Math.max(tick*shiftMs,s.now);
  advanceTo(at);
  const {districts,trips}=s.cityLife;
  // Founders can start companies in the base simulation. Each company
  // hires its own roster. Household migration is a separate flow.
  assert.equal(s.npcs.length,s.firms.length*5);
  assert.ok(s.npcs.every(n=>Number.isSafeInteger(n.funds)&&n.funds>=0&&(n.phone?.messages.length??0)<=6));
  assert.equal(cash(),initial);
  for(const city of pilotCities){
   const move=districts[city].lastDeparture;
   if(move?.tick!==tick)continue;
   assert.equal(move.fromCity,city);
   assert.notEqual(move.toCity,city);
   net.set(city,net.get(city)-1);
   net.set(move.toCity,net.get(move.toCity)+1);
   moves++;
  }
  for(const city of pilotCities){
   const d=districts[city];
   assert.equal(d.net,net.get(city));
   assert.ok(d.justice<=d.spent&&d.spent<=d.budget);
   const guests=trips.filter(r=>r.to===city&&r.arrives<=tick&&tick<r.leaves);
   assert.equal(d.visitors,guests.length);
   assert.equal(d.away,trips.filter(r=>r.from===city&&tick<r.returns).length);
   for(const r of guests)purposes.add(r.purpose);
   assert.equal(d.venues.length,6);
   for(const v of d.venues){
    assert.equal(v.visits%2,0);
    assert.ok(v.visits>=(arrivals.get(v.plot)??0));
    arrivals.set(v.plot,v.visits);
    if(v.visits)visited.add(v.plot);
    if(v.kind==='公园'||v.fee)assert.equal(v.sales,v.visits*v.fee);
   }
  }
  const before=books();
  advanceTo(at);
  assert.deepEqual(books(),before);
 }
 assert.equal(visited.size,24);
 assert.deepEqual(purposes,new Set(['出差','旅游']));
 assert.ok(moves>0);
 assert.equal([...net.values()].reduce((sum,n)=>sum+n,0),0);
 const visits=[...arrivals.values()].reduce((sum,n)=>sum+n,0);
 t.diagnostic(JSON.stringify({visits,venues:visited.size,moves,net:Object.fromEntries(net)}));
});
