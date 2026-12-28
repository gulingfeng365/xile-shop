import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {runInNewContext} from 'node:vm';
import {reference as ref} from './fixtures/g10-r768-economic-meal-quote-reference.mjs';
import {candidate,patchEconomicMealQuoteRuntime} from './world63-g10-economic-meal-quote-compose.mjs';
const N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const supplyValid=r=>N(r.city,0,62)&&N(r.sector,0,11)&&N(r.units)&&N(r.openUnits,0,r.units)&&N(r.hiringUnits,0,r.openUnits)&&N(r.openStock)&&N(r.formalStaffRows)&&N(r.branches)&&N(r.version,1);
const ctx={n:N,supplyValid,DOMAIN:'world63-economic-pressure-v1',zero:{writes:0,formalChange:false}};
const normalize=runInNewContext(candidate.helper+'\n'+candidate.norm+'\nnormalizeEconomicCapacityRows',ctx),quote=runInNewContext(candidate.helper+'\ng10AggregateMealQuote'),shopPrice=runInNewContext(ref.actualPrice+'\ny3');
const epoch='national-initial-world.formal.v2',scope={scope:'world63-economic-pressure-v1',epochId:epoch,epochAt:100,worldVersion:2,window:1};
function db(){const d=new DatabaseSync(':memory:');d.exec("create table society_world(singleton integer primary key,version integer,body text);create table society_receipts(actor text,command text,delta integer,request_id text,world_ms integer,version integer);create table society_entities(kind text,entity_id text primary key,body text);");d.prepare('insert into society_world values(1,2,?)').run(JSON.stringify({format:2,now:150}));d.prepare('insert into society_receipts values(?,?,?,?,?,?)').run('','initial-national-world',0,epoch,100,2);return d}
const firm=(city,sector,extra={})=>({city,sector,open:true,sealed:false,hiring:false,stock:2,staff:[],branches:1,cash:1000,...extra});
const put=(d,id,f)=>d.prepare('insert or replace into society_entities values(?,?,?)').run('firms',id,JSON.stringify(f));
const raw=(d,sql=candidate.sql,args=[2,epoch,100])=>d.prepare(sql).all(...args);
function seed(d){d.exec('begin');for(let i=0;i<63;i++)for(let j=0;j<12;j++)put(d,i+':'+j,firm(i,j));d.exec('commit')}
test('same exact committed current buy/shopPrice formula: actual SQLite on hundreds of truthiness/stock/cash combinations',()=>{
 const d=db();try{let cases=0;for(const owner of [undefined,null,false,true,0,-1,'','0',[],{},'\u0000'])for(const freight of [false,true,'',[]])for(const stock of [0,2,3,14,20])for(const cash of [6200,6201]){
  const f=firm(0,6,{owner,freight,received:false,stock,cash});put(d,'one',f);const row=raw(d)[0],expected=shopPrice(f);assert.equal(row.mealPostedMin,expected);assert.equal(row.mealPostedMax,expected);assert.equal(row.mealInStockMin,stock?expected:null);assert.equal(quote([row],2),null);cases++;
 }assert.equal(cases,440)}finally{d.close()}
});
test('756 capacity rows and original stock fields unchanged; acquired snapshot and exact-version fallback price aggregates identical',()=>{
 const d=db();try{seed(d);put(d,'0:extra',firm(0,6,{owner:'synthetic-firm-holder',stock:3,freight:true})); // two outlets, redact city range
 for(let i=0;i<3;i++)put(d,i===0?'1:6':'1:extra'+i,firm(1,6,{stock:0,owner:!!i}));
 put(d,'2:a',firm(2,6,{stock:16,cash:6201}));put(d,'2:b',firm(2,6,{stock:4,owner:true,received:true}));
 put(d,'2:closed',firm(2,6,{open:false,cash:null,stock:40}));put(d,'2:sealed',firm(2,6,{sealed:true,cash:null,stock:40}));
 const old=raw(d,ref.sql),next=raw(d),derived=raw(d,candidate.sql.replace(' AND head.version=?',''),[epoch,100]);
 assert.equal(old.length,756);assert.equal(next.length,756);assert.deepEqual(next,derived);
 const stripped=next.map((r,i)=>Object.fromEntries(Object.keys(old[i]).map(k=>[k,r[k]])));assert.deepEqual(stripped,old.map(x=>({...x})));
 const v=normalize(next,scope);assert.equal(v.rows[6].mealQuote,null);
 const sold=v.rows[18].mealQuote;assert.ok(sold);assert.equal(sold.availability,'sold-out-reference');assert.equal(sold.quoteUnits,3);assert.equal(sold.openStock,0);
 const q=v.rows[30].mealQuote;assert.equal(q.minimum,15);assert.equal(q.maximum,30);assert.equal(q.quoteUnits,3);assert.equal(q.openStock,22);
 assert.equal(q.availability,'in-stock');assert.equal(v.nationalMealQuote.availability,'in-stock');assert.ok(v.nationalMealQuote.quoteUnits>=63);
 assert.equal(v.rows[7].mealQuote,undefined);assert.ok(!JSON.stringify(v).includes('synthetic-firm-holder'));assert.ok(!JSON.stringify(v).includes('6201'));assert.equal(raw(d,candidate.sql,[3,epoch,100]).length,0);assert.equal(normalize(next,{...scope,worldVersion:3}),null);
 }finally{d.close()}
});
test('closed, sealed, malformed price fields and low samples do not fabricate or expose prices',()=>{
 const d=db();try{seed(d);put(d,'0:6',firm(0,6,{open:false}));put(d,'0:one',firm(0,6,{sealed:true,owner:true,stock:200}));put(d,'1:bad',firm(1,6,{cash:'6201'}));put(d,'1:good',firm(1,6,{stock:4}));let x=normalize(raw(d),scope);
 assert.equal(x.rows[6].mealQuote,null);assert.equal(x.rows[18].mealQuote,null);assert.equal(x.nationalMealQuote,null);assert.ok(x.rows[18].openStock>0);
 const r=raw(d)[18];assert.equal(quote([{...r,mealQuoteValidUnits:r.openUnits,mealInStockMin:999}],2),null);assert.equal(quote([{...r,mealQuoteValidUnits:r.openUnits}],3),null);
 }finally{d.close()}
});
test('actual pressure UI only presents verified same-version aggregate and distinguishes sold-out and insufficient/invalid',()=>{
 const lines=[];const make=(p,t,x)=>lines.push(x),line=(p,t,n)=>lines.push(t+':'+n),fmt=x=>String(x);
 const run=(q,nq)=>{lines.length=0;const v={worldVersion:2,selectedCity:{actualUnits:[...Array(6).fill({}),{sector:6,openStock:6,openUnits:3,mealQuote:q}]},actualIndustryCapacity:[...Array(6).fill({}),{sector:6,openStock:0,openUnits:3}],nationalMealQuote:nq},c={mealStockFloor:6},report={};runInNewContext(candidate.ui,{v,c,report,make,line,fmt});return lines.join('|')};
 const q={basis:'same-committed-shop-price-aggregate-v1',currency:'联邦币',unit:'whole-nutrition-meal',worldVersion:2,quoteUnits:3,openUnits:3,openStock:6,availability:'in-stock',minimum:15,maximum:27,writes:0};
 let s=run(q,{...q,openStock:0,availability:'sold-out-reference'});assert.match(s,/15–27/);assert.match(s,/全部缺货，仅挂牌参考、不可成交/);
 s=run({...q,quoteUnits:1},{...q,worldVersion:1,openStock:0,availability:'sold-out-reference'});assert.doesNotMatch(s,/15–27/);assert.match(s,/暂不可核实/);
 assert.doesNotMatch(run({...q,minimum:99},null),/99/);
});
test('runtime composer touches exactly three known anchors, restores original and refuses stale/duplicate anchors',()=>{
 const x=[ref.cap,ref.norm,ref.responseAnchor].join('\n'),a=patchEconomicMealQuoteRuntime(x);assert.equal(a.rollback(a.runtime),x);assert.throws(()=>a.rollback(a.runtime+'\n'));assert.throws(()=>patchEconomicMealQuoteRuntime(x+ref.cap));assert.throws(()=>patchEconomicMealQuoteRuntime(x.replace(ref.responseAnchor,'')));
});
