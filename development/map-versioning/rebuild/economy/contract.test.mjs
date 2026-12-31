import test from 'node:test';
import assert from 'node:assert/strict';
import {occupationRole} from '../../../society/world63-occupation-roster.mjs';
import {additionalOccupationCatalog} from '../../../../site/city2d-occupation-catalog.js';
import {baseRoles,occupationList,roleRecord} from './catalog.mjs';
import {earned,evaluateOpening,referenceMs,workInterval} from './contract.mjs';
import {crewRates,carrierOpenings} from '../mobility/crew-pay.mjs';
import {airWorkforce} from '../air/workforce.mjs';
import {firmFor} from '../mobility/economy.mjs';

const firm=city=>({id:firmFor(city),name:'交通局',sector:8,city,owner:null,open:1,hiring:1,
 cash:999999,spendable:999999,revision:'r1',verified:true});
test('all occupations resolve by sector and key in the original roster, with independent wage authority',()=>{
 assert.equal(referenceMs,14400000);
 assert.equal(baseRoles.length,60);assert.equal(additionalOccupationCatalog.length,144);
 assert.equal(occupationList.length,204);
 const roles=[...additionalOccupationCatalog,...airWorkforce],universe=[...occupationList,...airWorkforce];
 assert.equal(new Set(universe.map(r=>r.sector+'@'+r.key)).size,208);
 for(const role of universe){
  const {sector,key,title,duty,original}=role;
  const a=occupationRole({sector},key,roles);
  assert.deepEqual([a.key,a.title,a.duty,a.modelRole],[key,title,duty,!!original]);
  if(original)assert.equal(role.baseRate,a.modeledPay);
  else assert.equal(role.baseRate??null,null);
  if(!role.role)assert.equal(roleRecord(sector,key),role);
  const result=evaluateOpening({role,extra:role,employer:{...firm(0),sector}});
  assert.deepEqual([result.state,result.vacancies,result.rate],['unpriced',0,null]);
 }
 assert.equal(roleRecord(1,'base:7'),null);
 assert.equal(roleRecord('0','base:1'),null);
});
test('no fallback for stale, unfunded, unverified or mismatched terms',()=>{
 const employer=firm(0),role=airWorkforce[0];
 const terms={employerId:employer.id,authority:'duty roster',revision:'r1',roleKey:role.key,sector:8,
   currency:'联邦币',verifiedIncumbents:true,capacity:4,filled:1,wagePerShift:140,shiftMs:referenceMs};
 const open=(e={},t={})=>evaluateOpening({role,extra:role,employer:{...employer,...e},terms:{...terms,...t}});
 assert.equal(open().vacancies,3);
 assert.equal(open({spendable:280}).vacancies,2);
 assert.equal(open({spendable:139}).state,'unfunded');
 assert.equal(open({}, {filled:4}).state,'full');
 for(const e of [{sealed:1},{open:false},{hiring:false},{verified:false},{sector:9},{id:1},{revision:'r2'}])
  assert.equal(open(e).vacancies,0);
 for(const t of [{roleKey:'base:0'},{authority:''},{wagePerShift:-1},{wagePerShift:2.5},{capacity:0},
   {verifiedIncumbents:false},{filled:5},{shiftMs:1},{currency:'PLN'}])assert.equal(open({},t).vacancies,0);
});
test('only the scheduled 20 origin cities can offer all four crew occupations',()=>{
 let active=0;
 for(let city=0;city<63;city++){
  const f=firm(city),got=carrierOpenings(f,city,[]);
  if(Object.keys(got.wages).length){
   active++;assert.deepEqual(got.wages,crewRates(city));
   const filled=Object.entries(got.vacancies).map(([role,v])=>({role,n:v.capacity}));
   assert.deepEqual(carrierOpenings(f,city,filled).wages,{});
   for(const flags of [{owner:'other'},{cash:0},{hiring:0},{open:0},{privateOwner:true}])
    assert.deepEqual(carrierOpenings({...f,...flags},city,[]).wages,{});
   assert.deepEqual(carrierOpenings(f,city,null).wages,{});
  }
 }
 assert.equal(active,20);
});
test('settlement is independent of how a duty is split, including the fractional remainder',()=>{
 for(const rate of Object.values(crewRates(0))){
  let carry=0,total=0;
  const chunks=[1,17777,11,30001,1,referenceMs-47791];
  for(const workedMs of chunks){
   const a=earned({rate,workedMs,priorCarry:carry});
   total+=a.amount;carry=a.carry;
  }
  assert.deepEqual([total,carry],[rate,0]);
 }
 assert.throws(()=>earned({rate:1,workedMs:0,priorCarry:referenceMs}));
 assert.throws(()=>earned({rate:Number.MAX_SAFE_INTEGER,workedMs:referenceMs*2}));
});
test('world clock, not wall time, measures completed duties',()=>{
 const start={worldMs:300,motionMs:100},end={motionMs:200,worldMs:450};
 assert.equal(workInterval(start,end,1000),150);
 assert.equal(workInterval(start,{...end,worldMs:5300},200),5000);
 for(const wrong of [{motionMs:100},{worldMs:300},{worldMs:449},{worldMs:5302},{motionMs:201}])
  assert.throws(()=>workInterval(start,{...end,...wrong},200));
 assert.throws(()=>workInterval(start,end,199));
});
