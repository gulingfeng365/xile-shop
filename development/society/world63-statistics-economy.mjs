// Owner-side statistical read model. Only verified aggregates are returned.
// The caller supplies its authenticated, persisted world/epoch coordinates;
// clock extrapolation and client-provided coordinates are not evidence.
import {addLivingQueries,projectLiving} from './world63-statistics-living.mjs';
import catalogue from './housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
import {scaleOf} from '../../site/city2d-employment.js';
import {badges,fleet} from '../../site/city2d-fleet.js';
import {byDoor} from '../../site/city2d-development.js';
import {mapCities} from '../../site/city2d-cities.js';
import {licences} from '../../site/city2d-enterprise.js';
import {readIncomeAggregate} from './world63-c38-income-read-runtime.mjs';
import {pickIncomeProjection} from './world63-c38-income-distribution.mjs';
import {tablesSQL,headSQL,employmentSQL,onlineSQL} from './world63-statistics-economy-sql.mjs';

const listings=catalogue.cities.flatMap(c=>c.listings);
const listedUnits=JSON.stringify(listings);
const parcels=JSON.stringify(Object.fromEntries([...byDoor].map(([door,p])=>[door,mapCities[p.city]?.id])));
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ratio=(numerator,denominator)=>nat(numerator)&&nat(denominator)&&denominator>0&&numerator<=denominator?numerator/denominator:null;
const unavailable=(scope,unit,reason)=>({scope,unit,value:null,numerator:null,denominator:null,reason});
const overLimit='明细超过单次核验上限，等待分区汇总。';
const missing='当前世界缺少可核验的记录。';
const bad=reason=>({ok:false,reason,writes:0});

function modelEmployment(head){
 const scope='全国就业模型失业率，分母为模型就业人数与求职人数之和。';
 const unknown={...unavailable(scope,'ratio','缺少同一时点的就业和求职模拟账，或地区人数不守恒。'),
  model:true,employed:null,seeking:null,unclassified:null,population:null};
 if(!head.labour||!head.seeking)return unknown;
 const labour=JSON.parse(head.labour),search=JSON.parse(head.seeking);
 let population=0,employed=0,seeking=0,changes=0,areas=0;
 // Same conservation rule as world63-pop-generated-index. A sparse ledger
 // is meaningful only when BOTH saved objects are present.
 for(const [id,,people,sectors] of populationBaselineV1){
  let baseline=0,current=0;
  for(const [sector,[key,workers,slots,units]] of sectors.entries()){
   if(Object.hasOwn(labour,key)){
    const d=labour[key];
    if(!Array.isArray(d)||d.length!==2||!d.every(Number.isSafeInteger))return unknown;
    changes++;
   }
   const row=scaleOf({sector,key,workers,slots,units},labour);
   if(![row.workers,row.slots,row.units].every(nat)||row.workers>row.slots)return unknown;
   baseline+=workers;
   current+=row.workers;
  }
  const has=Object.hasOwn(search,id),looking=has?search[id]:0;
  if(has)areas++;
  if(!nat(looking)||current+looking!==baseline||baseline>people)return unknown;
  population+=people;
  employed+=current;
  seeking+=looking;
 }
 if(population!==25000000||Object.keys(labour).length!==changes||Object.keys(search).length!==areas)return unknown;
 const denominator=employed+seeking;
 return {scope,model:true,unit:'ratio',value:ratio(seeking,denominator),numerator:seeking,denominator,
  population,employed,seeking,unclassified:population-denominator,reason:null};
}

// Verified historical alias + the canonical compressed initial snapshot.
// readIncomeAggregate caches the first successful decode per isolate. Verify
// this input independently so a later mismatched caller cannot reuse it.
let verifiedEncoding;
async function modelIncome(head,{incomeEncoded,c38Summary:p}){
 const scope='全国初始模型，每游戏月家庭等价可支配收入中位数，分组按人数。';
 const unknown={...unavailable(scope,'联邦币','历史人口映射或初始收入快照未通过核验。'),
  model:true,people:null,households:null,groups:null};
 if(p?.epochId!==head.epochId||p.epochAt!==head.epochAt||p.aliasOnly!==true||
    p.authorizesAssets!==false||p.authorizesEmployment!==false||p.population!==25000000||
    p.manifestId!=='abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde'||
    p.sourceCatalogManifest!=='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e'||
    p.sourceIdentityRoot!=='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274'||
    p.allocationHash!==catalogue.planningAllocationHash||
    typeof incomeEncoded!=='string'||incomeEncoded.length!==363080)return unknown;
 if(incomeEncoded!==verifiedEncoding){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(incomeEncoded));
  const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(hex!=='3adf246aa155018bd42983914aff57b341661bef325e4cb521a3e2d9c25a12eb')return unknown;
  verifiedEncoding=incomeEncoded;
 }
 const data=await readIncomeAggregate(incomeEncoded),view=pickIncomeProjection(data);
 if(view?.people!==p.population||!nat(data.calibration.median))return unknown;
 return {scope,model:true,unit:'联邦币',value:data.calibration.median,numerator:null,denominator:view.people,
  people:view.people,households:view.households,groups:view.groups.map(g=>({name:g.name,count:g.people})),reason:null};
}

function employmentPanel(e,c,limit){
 const scope='正式成年 NPC 中，近 7 游戏日提交申请且仍未任职的人数，除以这些人和已任职者的总人数。仅核对当前档案版本的申请，含被拒申请，按人去重。';
 const employed=nat(e?.expected)&&nat(e.scanned)&&e.scanned<=limit&&(e.scanned===e.expected||e.recovered===1)?e.employed:null;
 const seeking=nat(c?.scanned)&&(c.scanned<=limit||c.recovered===1)?c.seeking:null;
 const denominator=nat(employed)&&nat(seeking)?employed+seeking:null;
 const value=ratio(seeking,denominator);
 return {scope,unit:'ratio',value,numerator:seeking,denominator,employed,seeking,nationalUnemploymentRate:null,
  reason:(e?.expected>limit&&employed===null)||(c?.scanned>limit&&seeking===null)?overLimit:
   denominator===null?'任职事件或求职回执不足，无法核验两类人数。':
   denominator===0?'尚无符合条件的任职或求职样本。':'申请记录不能证明仍在主动求职，全国实际失业率待核实。'};
}

function incomePanel(r,limit){
 const scope='近 7 游戏日正式 NPC 领薪账户的平均实领工资。按账户合并到账回执，仅含与雇主扣款相符的正额工资。';
 const capped=r?.scanned>limit&&r.recovered!==1;
 const unknown={...unavailable(scope,'联邦币',capped?overLimit:missing),
  recipients:null,payments:null,total:null,groups:null};
 if(!r||capped||![r.amount,r.payments,r.recipients].every(nat))return unknown;
 const groups=['1–11','12–23','24–47','48–95','96–191','192 及以上'].map((name,i)=>({name,count:r['tier'+i]}));
 return {scope,unit:'联邦币',value:r.recipients?r.amount/r.recipients:null,numerator:r.amount,denominator:r.recipients,
  recipients:r.recipients,payments:r.payments,total:r.amount,groups,reason:r.recipients?null:'期间没有核验通过的领薪账户。'};
}

function housingPanel(r,typed,limit){
 const scope='63 城挂牌登记空置率，每幢仅计挂牌的一套。扣除产权、有效租约和出生住房保留，未核验实际居住或可出租状态。';
 const capped=r?.players>limit||r?.npcHousing>limit;
 const unknown={...unavailable(scope,'ratio',capped?overLimit:missing),listed:listings.length,owned:null,rented:null,
  birthReserved:null,npcHousingIncluded:typed&&!!r,actualVacancyRate:null};
 if(!r||capped||r.listed!==listings.length||r.listed!==1890)return unknown;
 const {listed,owned,rented,birthReserved,invalid}=r;
 const occupied=owned+rented+birthReserved;
 const vacant=!invalid&&occupied<=listed?listed-occupied:null;
 return {...unknown,value:ratio(vacant,listed),numerator:vacant,denominator:listed,owned,rented,birthReserved,invalid,
  reason:vacant===null?'房源权利记录冲突或缺失，暂停计算登记空置率。':null};
}

function publicHousingPanel(r,hasAssignments,limit){
 const scope='公共初始住房登记未分配率。每份有效家庭分配占一套，分配记录不能证明实际入住。';
 const capped=r?.scanned>limit||r?.claims>limit;
 const unknown={...unavailable(scope,'ratio',capped?overLimit:missing),registered:null,assigned:null,unassigned:null,actualVacancyRate:null};
 if(!r||capped)return unknown;
 const {registered,assigned}=r;
 if(!hasAssignments)return {...unknown,registered,reason:'缺少家庭分配登记。'};
 if(registered!==r.scanned||assigned!==r.claims)return {...unknown,registered,assigned,reason:'登记和分配凭证无法逐套核对。'};
 const unassigned=registered-assigned;
 return {...unknown,registered,assigned,unassigned,value:ratio(unassigned,registered),numerator:unassigned,denominator:registered,
  reason:registered?null:'当前世界没有登记的公共初始住房。'};
}

function vehiclePanel(r,limit){
 const scope='关联账号的存活玩家角色中，自有车辆已登记的角色占比。按角色去重，租车不计入持车。缺失或重复车牌、车辆编号的记录排除。';
 const capped=r?.players>limit||r?.lots>limit;
 const unknown={...unavailable(scope,'ratio',capped?overLimit:missing),owned:null,rented:null,unverified:null,
  npcOwners:null,npcOwnershipRate:null};
 if(!r||capped)return unknown;
 const denominator=r.owned+r.rented+r.expired+r.none;
 return {...unknown,value:ratio(r.owned,denominator),numerator:r.owned,denominator,owned:r.owned,rented:r.rented,
  unverified:r.active-denominator,reason:denominator?'缺少正式 NPC 车辆产权登记，无法核验全国持车率。':'没有可核验的持车样本。'};
}

function businessPanel(r,limits){
 const scope='经营单位及已登记企业自建账起的累计已记净盈亏。仅计有收支且账目平衡的单位，机关和事业单位除外，迁移账从迁移时起算。';
 const capped=r?.firms>limits.firms||r?.enterprises>limits.enterprises||r?.periods>limits.ledger;
 const unknown={...unavailable(scope,'联邦币',capped?overLimit:missing),profitCount:null,lossCount:null,evenCount:null,
  revenue:null,costs:null,wages:null,unverified:null,migrated:null};
 if(!r||capped||![r.revenue,r.costs,r.wages,r.wages+r.costs].every(nat)||r.netProfit!==r.revenue-r.costs-r.wages)return unknown;
 const unverified=r.eligible-r.verified;
 if(!r.verified)return {...unknown,denominator:0,unverified,reason:'没有收支可核验的企业账簿。'};
 const {profitCount,lossCount,evenCount,revenue,costs,wages,migrated}=r;
 return {scope,unit:'联邦币',value:r.netProfit,numerator:r.netProfit,denominator:r.verified,
  profitCount,lossCount,evenCount,revenue,costs,wages,migrated,unverified,reason:'覆盖已入账收支，未入账业务及空账簿不计。'};
}

export function validEconomyScope(scope){
 const {epochId,epochAt,worldVersion,worldMs,tick}=scope??{};
 return ['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(epochId)
  &&[epochAt,worldVersion,worldMs,tick].every(nat)&&worldMs>=epochAt&&worldVersion>0;
}

export function matchesEconomyHead(scope,head){
 return ['epochId','epochAt','worldVersion','worldMs','tick'].every(key=>scope[key]===head?.[key]);
}

export function economyReadPlan(scope,tables,sql=onlineSQL){
 const {epochId,epochAt,worldVersion,worldMs,tick}=scope;
 const {seekingSQL,incomeSQL,housingSQL,publicHousingSQL,vehiclesSQL,businessSQL}=sql;
 const has=(...keys)=>keys.every(k=>tables.has(k));
 const queries={head:{sql:headSQL,args:[]}};
 const add=(name,sql,...args)=>{queries[name]={sql,args:[epochId,epochAt,worldVersion,worldMs,tick,...args]}};
 const typed=has('society_npc_economic_principals');
 const hasAssignments=has('world63_residential_family_assignment_v1');
 if(has('world63_residential_unit_registration_v1'))add('publicHousing',publicHousingSQL(hasAssignments));
 if(has('society_entities')){
  if(!typed||has('society_npc_economic_housing'))add('housing',housingSQL(typed),listedUnits);
  if(has('users'))add('vehicles',vehiclesSQL,JSON.stringify(badges),fleet.length-1);
  add('business',businessSQL,parcels,JSON.stringify(licences));
 }
 if(has('society_pop_members','society_pop_events','society_pop_authority_proofs',
   'society_pop_legacy_identity','society_entities','society_pop_source_cid_idx')){
  if(has('society_pop_registry_meta'))add('employment',employmentSQL);
  if(has('world63_formal_job_choice_receipts'))
   add('seeking',has('society_pop_registry_meta')&&sql.boundedSeekingSQL?sql.boundedSeekingSQL:seekingSQL);
 }
 if(typed&&has('bank_accounts','bank_npc_principal_unique','society_npc_economic_authorizations'))
  add('income',has('society_bank_history')&&sql.bankIncomeSQL?sql.bankIncomeSQL:incomeSQL);
 addLivingQueries(add,has,sql.limits.ledger);
 return {queries,typed,hasAssignments,limits:sql.limits};
}

export async function projectStatisticsEconomy(scope,sources,{typed,hasAssignments,limits},rows){
 const {head}=rows;
 const limit=limits.ledger;
 if(!matchesEconomyHead(scope,head))return bad('世界时点已变化，请重新读取。');
 const employment=employmentPanel(rows.employment,rows.seeking,limit),income=incomePanel(rows.income,limit);
 const units=publicHousingPanel(rows.publicHousing,hasAssignments,limit);
 return {ok:true,worldVersion:head.worldVersion,worldMs:head.worldMs,writes:0,employment,income,
  observed:projectLiving(rows,employment,income,units.registered,limit),
  housing:{...housingPanel(rows.housing,typed,limit),public:units},
  vehicles:vehiclePanel(rows.vehicles,limit),business:businessPanel(rows.business,limits),
  model:{employment:modelEmployment(head),income:await modelIncome(head,sources)}};
}

// A staged migration can expose the right table name with older columns.
// Only schema errors can remove a panel. Never reinterpret a failed read,
// a malformed value or a changed world as an empty ledger.
export function missingEconomySchema(error){
 return [error,error?.cause].some(e=>/no such (?:table|column|index):/i.test(e?.message??e?.error??e));
}

function statement(db,{sql,args},probe=false){
 const stmt=db.prepare(probe?'SELECT * FROM ('+sql+') LIMIT 0':sql);
 return args.length?stmt.bind(...args):stmt;
}

async function batchRows(db,queries){
 const keys=Object.keys(queries);
 const batch=await db.batch(keys.map(k=>statement(db,queries[k])));
 return Object.fromEntries(keys.map((key,i)=>{
  const row=batch[i];
  if(row?.success===false)throw Error(row.error??'economy read failed');
  return [key,row?.results?.[0]];
 }));
}

async function onlineRows(db,queries){
 try{return await batchRows(db,queries)}
 catch(error){
  if(!missingEconomySchema(error))throw error;
  // D1 may report a preparation error only when executing the whole batch.
  // Probe dependencies without reading data, then rerun one complete batch
  // with the mandatory head. Never mix rows from different transactions.
  const usable={head:queries.head};
  for(const [name,q] of Object.entries(queries)){
   if(name==='head')continue;
   try{
    const probe=await statement(db,q,true).all();
    if(probe.success===false)throw Error(probe.error??'economy schema probe failed');
    usable[name]=q;
   }catch(e){if(!missingEconomySchema(e))throw e}
  }
  if(Object.keys(usable).length===Object.keys(queries).length)throw error;
  return batchRows(db,usable);
 }
}

// The schema probe discovers optional additive migrations. Every data query
// including the source head executes in one read-only D1 transaction.
export async function readStatisticsEconomy(db,scope={},sources={}){
 if(!db?.prepare||!db.batch||!validEconomyScope(scope))return bad('经济统计缺少有效的世界时点。');
 try{
  const tables=new Set((await db.prepare(tablesSQL).all()).results.map(r=>r.name));
  const plan=economyReadPlan(scope,tables);
  const rows=await onlineRows(db,plan.queries);
  return await projectStatisticsEconomy(scope,sources,plan,rows);
 }catch{return bad('经济统计暂时无法核验。')}
}
