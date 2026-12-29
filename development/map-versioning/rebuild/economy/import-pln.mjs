// Read-only bridge to the original #1410 parameter generator and archived
// ledgers. No person-level replay, model advancement, worker or database.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {baseRoles} from './catalog.mjs';

const revision='829fe9fdc6c264bdc4420e03abcdff18470307c0';
const archive='e2079f301b1678af46aedee978b15cb51c2a7fe7';
const checks={
 'evidence/paid-month.json':'3f10e7f5c15a7b6387a38cf7379b67588d5529121aaaa57083c75b8c2f05f76f',
 'evidence/operating/households.csv.gz':'f8c516d2da9392051aedf196350d00289697d69b0c1d00169bab90859ecdce46',
 'fixtures/poland.json':'b779a8ffc3153485b58acfbb102330fffcc1b56bb1abab003f641cb07acdcdbc',
 'src/shift-wages.mjs':'89b8584f82a4868ddbabe977862afcde8dcacaac730b2f7f836cfa82a4524c7b'
};
const sum=(list,key)=>list.reduce((n,v)=>n+v[key],0);
const groups=['agriculture','manufacturing','services','construction'];
const money=s=>{
 assert.match(s,/^\d+\.\d{2}$/);
 const n=Number(s.replace('.',''));assert.ok(Number.isSafeInteger(n));return n;
};
function households(bytes){
 // The pinned source has unquoted cells. Reject any schema change.
 const [fields,...data]=gunzipSync(bytes).toString().trim().split(/\r?\n/);
 const names=fields.split(',');
 const profiles=new Map();
 for(const line of data){
  const cells=line.split(',');
  if(cells[0]!=='2026-01')continue;
  assert.equal(cells.length,names.length);
  const r=Object.fromEntries(cells.map((v,i)=>[names[i],i<4?v:Number(v)]));
  assert.equal(r.reason,'');assert.equal(r.net-r.essentials,r.remaining);
  assert.equal(r.rent+r.utilities+r.food+r.commute+r.goods+r.broadband,r.essentials);
  const a=profiles.get(r.city)??{};
  assert.ok(['single','parents','rural','low','upper'].includes(r.profile)&&!a[r.profile]);
  const {period,city,reason,profile,essentialShare,rentShare,netFoodBaskets,...totals}=r;
  assert.ok(Object.values(totals).every(Number.isSafeInteger));
  a[profile]=totals;profiles.set(city,a);
 }
 assert.equal(profiles.size,63);
 for(const p of profiles.values())assert.equal(Object.keys(p).length,5);
 return profiles;
}
export async function readReference(root){
 const git=(...a)=>execFileSync('git',['-C',root,'--no-replace-objects',...a],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 assert.equal(git('rev-parse','HEAD'),revision,'use the pinned #1410 checkout');
 assert.equal(git('status','--porcelain','--untracked-files=all','--','development/xl5/macro','development/society','design/world'),'','local source changes');
 const path=s=>resolve(root,'development/xl5/macro',s);
 const files=Object.fromEntries(Object.entries(checks).map(([name,hash])=>{
  const bytes=readFileSync(path(name));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,name);
  return [name,bytes];
 }));
 const source=m=>import(pathToFileURL(path('src/'+m+'.mjs')));
 const {withEngine,pin}=await source('engine'),{calibration}=await source('calibration');
 const {rules,grouping,districtRates,shiftSlice}=await source('shift-wages');
 const pl=JSON.parse(files['fixtures/poland.json']);
 const prices={single:money(pl.retail.prices.oneWay),
  pass30:money(pl.commute.pln)};
 assert.equal(money(pl.grossWages.minimum.pln),rules.minimumGrossCents);
 assert.equal(money(pl.grossWages.median.pln),rules.nationalMedianGrossCents);
 const personal=JSON.parse(files['evidence/paid-month.json']);
 assert.equal(personal.reference,archive);assert.equal(personal.calibration,pin);
 assert.equal(personal.formal,false);assert.equal(personal.unit,'cent-v2');
 const {rows,...receipt}=personal.receipt;
 assert.deepEqual([receipt.formal,receipt.unit,receipt.shiftsPerMonth,receipt.hoursPerShift,receipt.sourceDays],
  [false,personal.unit,rules.shifts,rules.hoursPerShift,30]);
 assert.equal(personal.days.length,receipt.sourceDays);assert.equal(rows.length,296);
 assert.equal(receipt.digest,personal.days.at(-1).digest);
 assert.equal(sum(personal.days,'paidShifts'),receipt.shifts);assert.equal(sum(personal.days,'gross'),receipt.gross);
 for(const k of ['active','population','payees','shifts','gross'])assert.equal(sum(rows,k),receipt[k]);
 const byDistrict=new Map(rows.map(r=>[r.district,r]));
 const profiles=households(files['evidence/operating/households.csv.gz']);
 const plan=await withEngine(({source})=>calibration(source));
 const table=districtRates(plan);
 assert.equal(table.size,296);assert.equal(plan.rows.length,1184);
 assert.equal(plan.medianSalary,rules.nationalMedianGrossCents);
 const cities=plan.cities.map(({id,name,population,quotes})=>{
  assert.ok(profiles.has(id));
  return {id,name,population,commute:quotes.transport,profiles:profiles.get(id)};
 });
 assert.equal(sum(cities,'population'),receipt.population);
 const districts=plan.districts.map(({id,name,city})=>{
  assert.equal(byDistrict.get(id)?.city,city);
  const bands=groups.map(group=>plan.rows.find(x=>x.district===id&&x.industry===group).salaries);
  const schedule=table.get(id);
  // Verify every one of the 17,760 original job references. Exclude the
  // proposals and aviation roles; their keys carry no implied base grade.
  for(const [j,r] of baseRoles.entries()){
   const i=Number(r.key.slice(5));assert.equal(j,5*r.sector+i);
   const m=bands[groups.indexOf(grouping[r.sector])][i];
   assert.equal(schedule[j],m);assert.equal(shiftSlice(m,1).gross,Math.floor((m+22)/44));
  }
  return {id,name,city,bands};
 });
 return {formal:false,unit:personal.unit,period:'2026-01',revision,archive,pin,checks,prices,
  shifts:rules.shifts,hoursPerShift:rules.hoursPerShift,minimum:rules.minimumGrossCents,median:rules.nationalMedianGrossCents,
  statistics:personal.statistics,receipt,groups,grouping,cities,districts};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 assert.ok(process.argv[2],'pass the root of a clean, pinned #1410 source checkout');
 console.log(JSON.stringify(await readReference(resolve(process.argv[2]))));
}
