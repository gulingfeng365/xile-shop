'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require.resolve('../development/society/national-life/city2d-national-care.js');
const {step} = require(path);
process.env.CITY_NATIONAL = '1';

test('63 cities resolve their own map schools and sector 4 address', async () => {
  const {schools} = await import('../site/city2d-schools.js');
  const {seats} = await import('../site/city2d-nation-data.js');
  const {address} = await import('../site/city2d-jobs.js');
  const firms = [], people = [];
  seats.forEach(({id}, city) => {
    firms[12 * city + 4] = {city, sector: 4, stock: 1, open: true};
    people.push({cid:id, baselineCity:id, ageAtAuthoritativeWorldMs:10, needsCare:true});
  });
  const s = step({day:0, people, schools, seats, firms});
  assert.equal(s.enrolled.length, 63);
  assert.equal(s.treated.length, 63);
  assert.equal(s.facilities.length, 1134 + 63);
  for (const r of s.enrolled) assert.ok(schools.some(q => q.id === r.facilityId && q.stage === 0 && q.city === r.city));
  for (const r of s.treated) {
    const f = firms[r.facilityId];
    assert.equal(f.city, r.city);
    assert.equal(address(f.city, f.sector).id, 'district-' + r.city + '-4');
    assert.equal(f.stock, 1);
  }
});

const child = (id, age=8) => ({city:0, id, age, needsCare:false});
test('school seats survive refresh, transfers and stage transitions free places', () => {
  const schools = [{city:0, stage:0, capacity:1, id:'a'}, {city:0, stage:1, id:'b'}, {city:1, stage:0, id:'c'}];
  const first = step({day:1, schools, people:[child('d'),child('c')]});
  const second = step({day:2, schools, people:[child('d'),child('a'),child('c')]}, JSON.parse(JSON.stringify(first)));
  assert.equal(second.enrolled[0].personId, 'c');
  assert.equal(second.waiting[0].since, 1);
  const third = step({day:3, schools, people:[child('a'),child('c',12),child('d')]}, second);
  assert.deepEqual(third.enrolled.map(r => [r.personId,r.facilityId]), [['d','a'],['c','b']]);
  assert.equal(third.waiting.length, 1);
  const fourth = step({day:4, schools, people:[{...child('d'),city:1},child('a'),child('c',18)]}, third);
  assert.equal(fourth.enrolled.find(r => r.personId === 'd').facilityId,'c');
  assert.equal(fourth.summary.schoolDemand,2);
});

test('closed, sealed, unrelated firms and stock shortage; urgent then FIFO; no mutation', () => {
  const firms = [{sector:4, city:0, open:false, stock:2}, {sector:4, city:0, open:true, sealed:true, stock:3},
    {sector:6, city:0, open:true, stock:5},{sector:4, city:0, open:true, stock:1}];
  const people = ['b','c'].map(id => ({id, age:80, city:0, needsCare:true}));
  const first = step({day:1, people, firms});
  assert.equal(first.treated[0].facilityId,3);
  const second = step({day:2, people:[...people,{id:'z',city:0,age:25,health:5}], firms},first);
  assert.equal(second.treated[0].personId,'z');
  const third = step({day:3, people, firms},second);
  assert.equal(third.treated[0].personId,'c');
  assert.equal(third.treated[0].since,1);
  assert.equal(step({day:3, people, firms},third), third);
  assert.throws(() => step({day:5,people,firms},third));
  assert.equal(firms[3].stock,1);
  assert.equal(first.waiting.length,1);
});

test('age, unknowns, deterministic demand, duplicate rejection and browser API', () => {
  const browser = {};
  vm.runInNewContext(fs.readFileSync(path,'utf8'),browser);
  const people = Array.from({length:10000},(_,id) => ({id,age:70,city:0}));
  const a = step({day:1,people});
  const b = browser.XileCare.step({day:1,people:[...people].reverse()});
  assert.equal(JSON.stringify(b.waiting),JSON.stringify(a.waiting));
  assert.ok(a.summary.medicalDemand > step({day:1,people:people.map(p => ({...p,age:20}))}).summary.medicalDemand);
  assert.throws(() => step({day:1,people:[people[0],people[0]]}));
  assert.throws(() => step({day:1,people:[],hospitals:[{id:'h',city:1,capacity:-1}]}));
  const sample = step({day:1,people:[{cid:'p',baselineCity:0,simulationState:{age:null}},child('z',5),child('x',17)]});
  assert.equal(sample.summary.unresolved,1);
  assert.equal(sample.waiting.length,1);
  assert.equal(sample.waiting[0].stage,2);
});
