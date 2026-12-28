import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {verifyJourneys} from './national-coverage.mjs';

const read=name=>readFileSync(new URL('./national-coverage/'+name,import.meta.url),'utf8');
function rows(name){
 const [header,...lines]=read(name).trimEnd().split(/\r?\n/);
 const keys=header.split(',');
 assert.equal(new Set(keys).size,keys.length);
 return lines.map(line=>{
  const cells=line.split(',');
  // The checked-in place and territory names contain no CSV delimiters.
  assert.equal(cells.length,keys.length);
  return Object.fromEntries(keys.map((k,i)=>[k,/^\d+$/.test(cells[i])?Number(cells[i]):cells[i]]));
 });
}

test('published settlement evidence covers each source and contiguous slot exactly once',()=>{
 const summary=JSON.parse(read('summary.json')),index=populationIndexInfo().districts;
 assert.equal(summary.formal,false);assert.equal(summary.day,30);
 const districts=rows('districts.csv'),expected=new Map(settlements.map(p=>[p.id,p]));
 assert.equal(districts.length,296);assert.equal(index.length,296);
 assert.equal(expected.size,18138);
 let next=1;
 for(let n=0;n<8;n++){
  const detail=rows('places-0'+(n+1)+'.csv');
  let pos=0;
  for(let i=n*37;i<(n+1)*37;i++){
   const d=districts[i],source=index[i];
   assert.deepEqual([d.区代码,d.首槽,d.末槽,d.人口],[source.district,source.ordinalFirst,source.ordinalLast,source.population]);
   assert.equal(next,d.首槽);
   const local=detail.slice(pos,pos+d.聚居点);pos+=d.聚居点;
   assert.equal(local.length,d.聚居点);
   for(const p of local){
    const base=expected.get(p.聚居点代码);
    assert.ok(base&&expected.delete(base.id));
    assert.deepEqual([p.聚居点,p.区代码,p.开局在职,p.岗位容量,p.人口],[base.name,d.区代码,base.employed,base.jobs,base.population]);
    assert.equal(p.区代码,base.districtId);
    assert.equal(p.首槽,next);next+=p.人口;assert.equal(p.末槽,next-1);
    assert.equal(p.人口,p.工作龄+p.未成年+p.退休龄);
    assert.equal(p.工作龄,p.当日在职+p.代班+p.求职+p.学生+p.未参与);
    assert.equal(p.当日在职+p.代班,p.出勤+p.轮休+p.欠资停工+p.无路停工);
    assert.equal(p.出勤,p.全程步行+p.公交乘客);
    assert.equal(p.往返通勤段,2*p.出勤);
    assert.equal(!!p.通勤组,!!p.出勤);assert.equal(!!p.采购组,!!p.采购人);
    assert.equal(p.人口,p.零餐人数+p.有餐人数);
    assert.equal(p.缺餐份,p.缺货份+p.买不起份);
    assert.equal(2*p.人口-p.未成年,p.进食份+p.缺餐份);
   }
   for(const key of Object.keys(local[0]).slice(7))assert.equal(local.reduce((a,p)=>a+p[key],0),d[key],key);
   for(const [key,field] of Object.entries({无当日在职:'当日在职',无通勤:'出勤',无消费:'消费',无采购人:'采购人',
    无进食:'进食份',无开局在职:'开局在职'}))assert.equal(d[key],local.filter(p=>!p[field]).length);
   assert.equal(d.无出行,local.filter(p=>!p.出勤&&!p.采购人).length);
  }
  assert.equal(pos,detail.length);
 }
 assert.equal(next,25000001);assert.equal(expected.size,0);
 for(const [key,column] of Object.entries({population:'人口',households:'家庭',units:'单位',settlements:'聚居点',
  employed:'开局在职',employedNow:'当日在职',worked:'出勤',temporary:'代班',resting:'轮休',jobseekers:'求职',
  flowsCount:'通勤组',ridesCount:'公交组',visitsCount:'采购组',spent:'消费',hungry:'零餐人数',unmet:'缺餐份',
  noTravel:'无出行',noCurrent:'无当日在职',noSpending:'无消费'}))
  assert.equal(summary[key],districts.reduce((a,d)=>a+d[column],0),column);
 assert.equal(summary.audit.counts.people,25000000);
 assert.equal(summary.audit.counts.employed,summary.employedNow);
 assert.equal(summary.audit.verifiedBefore,false);
});

test('a substitute uses the incumbent shift and shops only after returning',()=>{
 const p={id:'near',kind:'rural',cityId:'city',districtId:'district',name:'near',population:2,jobs:1,employed:1};
 const d={population:2,places:[p]};
 const b={capacity:1,posts:1,assignment:[0,-1],flags:[4,0],sector:[0],sites:[0],unit:[0],families:[0,2],places:[{first:0,home:0,end:1}],
  commute:{plan(k,s,u,shift){assert.equal(shift,0);return {start:660,end:900,walkMinutes:10,depart:650,arrive:910,reachable:true,destination:p.id}}}};
 const row={...p,worked:1,shoppers:1,crossSettlement:0,commuteLegs:2,flows:[[660,1140,10,1,p.id]],commuteMinutes:20,
  rides:undefined,busRiders:0,busLegs:0,busDenied:0,walkOnly:1,visits:[[1150,1]]};
 const state={careers:{holders:[1],relief:[2]},report:{places:[row]},events:[32,8|16],flags:[4,8],receipts:{joint:[0]}};
 verifyJourneys(d,b,state);
 row.visits[0][0]--;
 assert.throws(()=>verifyJourneys(d,b,state),/shopping visits/);
 row.visits[0][0]++;
 row.flows[0][1]--;
 assert.throws(()=>verifyJourneys(d,b,state),/street flows/);
 row.flows[0][1]++;
 b.assignment[1]=0;
 assert.throws(()=>verifyJourneys(d,b,state),/duplicate opening post/);
});
