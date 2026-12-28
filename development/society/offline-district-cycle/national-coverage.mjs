// Offline, closing-day evidence only. Never opens a writable checkpoint.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import territories from '../../../design/world/territories.json' with {type:'json'};
import {markets} from '../../../site/city2d-employment.js';
import {industries} from '../../../site/city2d-jobs.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openNationalWorkday} from './national-workday.mjs';
import {censusStore} from './national-store.mjs';
import {editionOf} from './national-editions.mjs';
import {auditDistrict,summarizeAudits} from './national-household-audit.mjs';
import {openingRoster,workedFlag,employedFlag,sum} from './national-roster.mjs';
import {planWorksites,routeFor} from './national-worksites.mjs';
import {dailyBusCapacity} from './national-ridership.mjs';
import {closeJourneys,shoppingVisits} from './national-day-travel.mjs';

const names=new Map(territories.map(t=>[t.id,t.name]));
const metrics={population:'人口',households:'家庭',minor:'未成年',workingAge:'工作龄',retired:'退休龄',jobs:'岗位容量',
 employed:'开局在职',employedNow:'当日在职',resting:'轮休',temporary:'代班',jobseekers:'求职',students:'学生',inactive:'未参与',
 newHires:'新聘',promotions:'晋升',transfers:'转岗',separations:'离岗',underfunded:'欠资停工',unreachable:'无路停工',
 worked:'出勤',paidShifts:'获薪班次',earned:'工资',walkOnly:'全程步行',busRiders:'公交乘客',crossSettlement:'跨聚居点通勤',
 commuteLegs:'往返通勤段',flowsCount:'通勤组',ridesCount:'公交组',visitsCount:'采购组',shoppers:'采购人',bought:'购入包',spent:'消费',
 jointPacks:'合购包',sharedPortions:'分享份',portions:'进食份',fedPeople:'有餐人数',hungry:'零餐人数',
 unmet:'缺餐份',stockGap:'缺货份',unaffordable:'买不起份'};
const gaps={noOpening:r=>!r.employed,noCurrent:r=>!r.employedNow,noCommute:r=>!r.worked,
 noShopping:r=>!r.shoppers,noSpending:r=>!r.spent,noTravel:r=>!r.worked&&!r.shoppers,noFood:r=>!r.portions};
const labels={noOpening:'无开局在职',noCurrent:'无当日在职',noCommute:'无通勤',noShopping:'无采购人',noSpending:'无消费',noTravel:'无出行',noFood:'无进食'};
const buyer=8,second=16;

// Rebuild each street cohort from the individual occupying the work seat
// today. A substitute uses the absent holder's start, not their own.
export function verifyJourneys(d,b,state){
 const {careers,report,flags,events,receipts}=state;
 const rank=new Int32Array(d.population).fill(-1),opening=new Uint8Array(b.posts);
 for(let j=0;j<b.capacity;j++){
  const i=(careers.relief[j]||careers.holders[j])-1;
  if(i<0)continue;
  assert.ok(i<rank.length&&rank[i]===-1,'duplicate daily assignment');
  rank[i]=j;
 }
 const homeAt=new Uint16Array(d.population),buyers=new Uint8Array(d.population);
 const rows=report.places.map((p,k)=>{
  const source=d.places[k],{first,end}=b.places[k];
  assert.deepEqual(p.center,source.center);
  assert.equal(p.cityId,d.places[0].cityId);
  for(const key of ['id','name','cityId','districtId','jobs','population','employed'])assert.equal(p[key],source[key],key);
  const r={id:p.id,cityId:p.cityId,districtId:p.districtId,center:p.center,day:p.day,worked:p.worked,shoppers:p.shoppers,flows:[],commuteMinutes:0};
  const groups=new Map(),queue=source.kind==='main'?new Map():null;
  let employed=0,cross=0;
  for(let i=first;i<b.families[end];i++){
   const post=b.assignment[i];
   if(post>=0){
    assert.ok(post<b.posts&&!opening[post]&&(b.flags[i]&employedFlag),'duplicate opening post');
    opening[post]=1;employed++;
   }
   buyers[i]=events[i]&buyer;
   if(!(flags[i]&workedFlag))continue;
   const j=rank[i],holder=careers.holders[j]-1;
   assert.ok(holder>=0,'worker without seat');
   const trip=routeFor(b,k,j,holder,!!(events[i]&second));
   assert.ok(trip.reachable&&trip.depart>=0&&trip.arrive<=1440&&trip.walkMinutes>0,'invalid commute');
   const {start,end,walkMinutes:walk,destination}=trip;
   const key=[start,end,walk,destination].join('/');
   let group=groups.get(key);
   if(!group){
    group=[start,end,walk,0,destination];groups.set(key,group);r.flows.push(group);
    if(queue)queue.set(group,[]);
   }
   if(queue&&group[3]<dailyBusCapacity)queue.get(group).push(i);
   group[3]++;
   if(destination!==p.id)cross++;
   homeAt[i]=trip.arrive;
   r.commuteMinutes+=2*walk;
  }
  assert.equal(employed,p.employed);
  assert.equal(cross,p.crossSettlement);
  assert.equal(p.commuteLegs,2*p.worked);
  assert.deepEqual(r.flows,p.flows,'street flows');
  closeJourneys(r,queue,homeAt);
  for(const key of ['rides','busRiders','busLegs','busDenied','walkOnly','commuteMinutes'])
   assert.deepEqual(r[key],p[key],key);
  return r;
 });
 assert.ok(opening.every(x=>x===1),'missing opening post');
 shoppingVisits(b,rows,homeAt,buyers,receipts.joint);
 for(const [k,r] of rows.entries())assert.deepEqual(r.visits,report.places[k].visits,'shopping visits');
}

function aggregate(rows){
 const values={};
 for(const key of Object.keys(metrics)){
  assert.ok(rows.every(r=>Number.isSafeInteger(r[key])&&r[key]>=0),key);
  values[key]=sum(rows,key);
 }
 for(const [key,test] of Object.entries(gaps))values[key]=rows.filter(test).length;
 return values;
}

export async function coverage(file,day){
 const index=populationIndexInfo().districts,layout=await nationalLayout();
 const store=censusStore(file,layout,markets,industries,{readOnly:true});
 const hashes=createHash('sha256'),audits=[],districts=[],places=[],ids=new Set();
 try{
  const rev=store.revision(),run=await openNationalWorkday(file,{readOnly:true});
  let snapshot;
  try{snapshot=run.snapshot(day)}finally{run.close()}
  const {totals,reports}=snapshot;
  assert.ok(totals.complete&&totals.districts===296&&totals.settlements===18138&&totals.population===25000000);
  const byDistrict=new Map(reports.map(r=>[r.district,r])),policy=reports[0].policy;
  assert.ok(editionOf(policy)>=10,'v10 or newer required');
  let next=1;
  for(const [i,d] of layout.entries()){
   const {ordinalFirst:first,ordinalLast:last,district}=index[i];
   assert.ok(first===next&&last===first+d.population-1&&district===d.district,'district slot range');
   const b=openingRoster(d);Object.assign(b,planWorksites(d,b));
   const state=store.read(d,b),r=state.report;
   assert.ok(r.day===day&&r.policy===policy&&r.city===d.city&&r.places.length===d.places.length,'day or version mismatch');
   assert.deepEqual(r,byDistrict.get(district),'snapshot changed');
   hashes.update(state.digest);
   // Exactly the household and workplace checks used by run.audit(day).
   audits.push(auditDistrict(d,b,state));
   verifyJourneys(d,b,state);
   const local=r.places.map((p,k)=>{
    assert.ok(!ids.has(p.id)&&next===first+b.places[k].first,'settlement slot range');
    ids.add(p.id);
    const start=next;next+=p.population;
    return {...p,first:start,last:next-1,flowsCount:p.flows.length,ridesCount:p.rides?.length??0,visitsCount:p.visits.length};
   });
   assert.equal(next,last+1);
   const counts=aggregate(local);
   for(const [key,n] of Object.entries(counts))if(key in r)assert.equal(r[key],n,key);
   places.push(...local);
   const {cityId,districtId}=local[0];
   districts.push({cityId,districtId,first,last,settlements:local.length,units:r.units,...counts});
  }
  assert.ok(store.revision()===rev&&next===25000001&&ids.size===18138,'incomplete or changed census');
  const audit=summarizeAudits(audits),counts=aggregate(places);
  for(const [key,n] of Object.entries({...counts,units:sum(districts,'units')}))if(key in totals)assert.equal(totals[key],n,key);
  for(const [key,n] of Object.entries(audit.counts))if(key in totals&&key!=='employed')assert.equal(totals[key],n,key);
  assert.equal(audit.counts.employed,totals.employedNow);
  assert.equal(audit.counts.people,totals.population);
  const exceptions={};
  for(const [key,test] of Object.entries(gaps)){
   const rows=places.filter(test);
   exceptions[key]={settlements:rows.length,population:sum(rows,'population'),
    maxPopulation:rows.length?Math.max(...rows.map(r=>r.population)):null};
  }
  const summary={formal:false,policy,day,headsSha256:hashes.digest('hex'),cities:totals.cities,districts:districts.length,
   settlements:places.length,units:totals.units,...counts,exceptions,audit};
  return {summary,districts,places};
 }finally{store.close()}
}

const csv=(rows,cols)=>{
 const escape=x=>{
  assert.ok(typeof x==='string'&&x.length>0||Number.isSafeInteger(x));
  return /[",\r\n]/.test(x)?'"'+x.replaceAll('"','""')+'"':x;
 };
 return [Object.values(cols),...rows.map(row=>Object.keys(cols).map(k=>row[k]))].map(a=>a.map(escape).join(',')+'\n').join('');
};
const identity={city:'市',district:'区',districtId:'区代码'};
const range={first:'首槽',last:'末槽'};
const named=r=>({...r,city:names.get(r.cityId),district:names.get(r.districtId)});
export function artifacts({summary,districts,places}){
 const out={'summary.json':JSON.stringify(summary,null,2)+'\n',
  'districts.csv':csv(districts.map(named),{...identity,...range,settlements:'聚居点',units:'单位',...metrics,...labels})};
 for(let n=0;n<8;n++){
  const from=districts[n*37].first,to=districts[n*37+36].last;
  const rows=places.filter(r=>r.first>=from&&r.last<=to);
  out['places-0'+(n+1)+'.csv']=csv(rows.map(named),{...identity,name:'聚居点',id:'聚居点代码',...range,...metrics});
 }
 return out;
}

if(import.meta.main){
 const [file,day,target,option]=process.argv.slice(2);
 if(!file||!day||!target||option&&option!=='--check')throw Error('national-coverage.mjs <isolated.db> <day> <directory> [--check]');
 const data=await coverage(file,Number(day)),files=artifacts(data);
 if(!option)mkdirSync(target);
 for(const [key,body] of Object.entries(files)){
  const path=join(target,key);
  if(option)assert.ok(readFileSync(path,'utf8')===body,'evidence mismatch: '+key);
  else writeFileSync(path,body,{flag:'wx'});
 }
 console.log(JSON.stringify(data.summary));
}
