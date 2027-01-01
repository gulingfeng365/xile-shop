// Independent regional source for the original owner economy page.
// This returns verified observed samples, not #1410 settled-month input.
import {periodBounds,regionalReceiptQuery,regionalManufacturingQuery,xl5RegionalBusinessSQL} from './world63-economy-regional-ledger-read.mjs';
import {xl5BusinessPeriodView} from './world63-economy-business-period-read.mjs';
export const regionalEconomyAuthority=Symbol('existing national statistics owner');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const cents=n=>nat(n)&&nat(n*100)?n*100:null;
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const windows=['current','closed'];
const add=(x,y)=>{const n=x+y;if(!Number.isSafeInteger(n))throw Error('regional sum overflow');return n};
function geography(territories){
 if(!Array.isArray(territories)||territories.length!==372||territories.some(t=>!t||typeof t.id!=='string'||!t.id))return null;
 const all=new Map(territories.map(t=>[t.id,t])),cities=territories.filter(t=>t.tier==='city');
 if(all.size!==372||cities.length!==63||territories.filter(t=>t.tier==='district').length!==296||
 territories.filter(t=>t.tier==='state').length!==12||territories.filter(t=>t.tier==='federal').length!==1)return null;
 for(const r of territories){
  const target={district:'city',city:'state',state:'federal'}[r.tier];
  if(target&&all.get(r.parentId)?.tier!==target||r.tier==='federal'&&r.parentId!=null)return null;
 }
 return {all,cities,federal:territories.find(t=>t.tier==='federal').id};
}
const amounts=['revenueCents','costsCents','wagesCents','profitCents','amountCents','quantity','feeCents','output','rawUsed','rawPurchaseCents','shipped','salesCents'];
function aggregate(rows,reg,records){
 const g=new Map(rows.map(r=>[r.id,new Map()]));
 for(const record of records){
  const {cityIndex,cityId,district,window,metric,product,entries}=record;
  if(!windows.includes(window)||typeof metric!=='string'||!nat(entries)||entries<1)throw Error('invalid records');
  if(cityIndex!=null&&cityId!=null)throw Error('ambiguous city');
  const city=cityIndex!=null?reg.cities[cityIndex]?.id:cityId;
  if((cityIndex!=null||cityId!=null)&&reg.all.get(city)?.tier!=='city')throw Error('unknown city');
  if(district!=null&&(reg.all.get(district)?.tier!=='district'||reg.all.get(district).parentId!==city))throw Error('district city mismatch');
  const origin=district??city??reg.federal;
  const key=JSON.stringify([window,metric,product??null]);
  let node=reg.all.get(origin);
  while(node){
   const map=g.get(node.id),prior=map.get(key)??{window,metric,product:product??null,entries:0,geographyUnresolvedEntries:0};
   prior.entries=add(prior.entries,entries);
   // A city or federal entry has no district assignment; do not distribute
   // it over districts or pretend its absence is zero.
   if(district==null)prior.geographyUnresolvedEntries=add(prior.geographyUnresolvedEntries,entries);
   for(const k of amounts)if(record[k]!=null)prior[k]=add(prior[k]??0,record[k]);
   map.set(key,prior);node=reg.all.get(node.parentId);
  }
 }
 return rows.map(({id,parentId,tier})=>({id,parentId,tier,observations:[...g.get(id).values()].map(r=>({
  ...r,...(r.product!=null&&r.quantity>0&&r.amountCents!=null?{observedUnitPriceCents:r.amountCents/r.quantity}:{}),
  status:'verified-recorded-sample'})),gdpCents:null,productTaxCents:null,productSubsidyCents:null,
  formalHouseholdIncomeCents:null,formalHouseholdConsumptionCents:null,formalMonthSettled:false}));
}
function businessRows(head,raw,limits){
 const view=xl5BusinessPeriodView(head,raw,limits);
 if(!view||view.status!=='recorded-sample-verified')return [];
 const groups=parse(raw.bookRegionalGroups);
 if(!Array.isArray(groups)||groups.length>256)return null;
 const sums=new Map(),seen=new Set(),result=[];
 for(const g of groups){
  const key=[g.window,g.storage,g.cityIndex,g.cityId].join('|');
  if(seen.has(key)||!windows.includes(g.window)||!['posted-closed','book-open'].includes(g.storage)||!nat(g.entries)||g.entries<1||
   !nat(g.units)||g.units<1||g.units>g.entries)return null;
  seen.add(key);
  const revenueCents=cents(g.revenue),costsCents=cents(g.costs),wagesCents=cents(g.wages);
  if([revenueCents,costsCents,wagesCents].includes(null))return null;
  const profitCents=revenueCents-costsCents-wagesCents;
  if(!Number.isSafeInteger(profitCents))return null;
  const k=g.window+'/'+g.storage,old=sums.get(k)??{entries:0,units:0,revenueCents:0,costsCents:0,wagesCents:0,netProfitCents:0};
  for(const [field,val] of Object.entries({entries:g.entries,units:g.units,revenueCents,costsCents,wagesCents,netProfitCents:profitCents}))old[field]=add(old[field],val);
  sums.set(k,old);
  result.push({window:g.window,cityIndex:g.cityIndex,cityId:g.cityId,metric:g.storage==='posted-closed'?'business-closed-shift':'business-open-book',entries:g.entries,
   revenueCents,costsCents,wagesCents,profitCents});
 }
 for(const window of windows)for(const [storage,field] of [['posted-closed','closedShifts'],['book-open','openBooks']]){
  const expected=view[window]?.[field]??null,actual=sums.get(window+'/'+storage)??null;
  if((expected===null)!==(actual===null)||expected&&Object.keys(expected).some(k=>expected[k]!==actual[k]))return null;
 }
 return result;
}
export function buildRegionalEvidence(head,{business,receipts,manufacturing,limits,territories}){
 try{
 const reg=geography(territories),period=periodBounds(head);
 if(!reg||!period||receipts?.ready!==1||manufacturing?.ready!==1||!nat(receipts.scanned)||!nat(manufacturing.scanned)||
 !nat(receipts.intervalMonetaryReceipts)||receipts.intervalMonetaryReceipts>receipts.scanned||
 !nat(manufacturing.observed)||!nat(manufacturing.verified)||manufacturing.verified>manufacturing.observed)return null;
 const rawReceipt=parse(receipts.groups),rawManufacturing=parse(manufacturing.groups),books=businessRows(head,business,limits);
 if(!Array.isArray(rawReceipt)||rawReceipt.length>16384||!Array.isArray(rawManufacturing)||rawManufacturing.length>256||books===null)return null;
 const records=[...books],receiptKeys=new Set(),manufacturingKeys=new Set();
 let receiptEntries=0;
 for(const r of rawReceipt){
  if(!r||!windows.includes(r.window)||r.window==='closed'&&period.closedStart===null||
   !['npc-wage','npc-rent','player-housing-rent','farm-buyback','farm-seed-purchase'].includes(r.metric)||
   !nat(r.entries)||r.entries<1||!nat(r.quantity)||r.quantity<r.entries||cents(r.amount)===null||r.amount<r.entries)return null;
  const housing=r.metric==='player-housing-rent',farm=r.metric.startsWith('farm-');
  if(housing?r.cityIndex!=null:!nat(r.cityIndex)||r.cityIndex>=63)return null;
  if(farm?(typeof r.product!=='string'||!r.product||r.product.length>80):r.product!=null)return null;
  if(r.metric!=='npc-rent'&&r.district!=null||r.metric!=='farm-buyback'&&r.quantity!==r.entries)return null;
  const key=JSON.stringify([r.window,r.metric,r.cityIndex??null,r.district??null,r.product??null]);
  if(receiptKeys.has(key))return null;
  receiptKeys.add(key);receiptEntries=add(receiptEntries,r.entries);
  // Keep only the explicit SQL projection. Do not accumulate untyped cost,
  // tax or manufacturing fields attached to a receipt row.
  records.push({window:r.window,metric:r.metric,cityIndex:r.cityIndex,district:r.district,product:r.product,
    entries:r.entries,quantity:r.quantity,amountCents:cents(r.amount)});
 }
 if(receiptEntries>receipts.intervalMonetaryReceipts)return null;
 let verified=0;
 for(const m of rawManufacturing){
  if(!m||!windows.includes(m.window)||m.window==='closed'&&period.closedStart===null||
   !nat(m.cityIndex)||m.cityIndex>=63||!['production','shipment'].includes(m.kind)||
   ![m.output,m.rawUsed,m.shipped,m.entries].every(nat)||m.entries<1||
   [m.fee,m.rawPurchase,m.sales].map(cents).includes(null))return null;
  const key=JSON.stringify([m.window,m.cityIndex,m.kind]);
  if(manufacturingKeys.has(key)||m.fee!==m.entries*2)return null;
  manufacturingKeys.add(key);
  verified=add(verified,m.entries);
  records.push({window:m.window,metric:'manufacturing-'+m.kind,cityIndex:m.cityIndex,entries:m.entries,
   feeCents:cents(m.fee),output:m.output,rawUsed:m.rawUsed,rawPurchaseCents:cents(m.rawPurchase),
   shipped:m.shipped,salesCents:cents(m.sales)});
 }
 if(verified!==manufacturing.verified)return null;
 return {schema:'xl5-regional-observed-ledger-v1',readOnly:true,visibility:'owner',worldVersion:head.worldVersion,worldMs:head.worldMs,
  epochId:head.epochId,epochAt:head.epochAt,basis:'recorded-world-ms-30-day-window',elapsedClockVerified:false,period,calendarMonth:null,
  sources:{business:books.length?'recorded-sample':'unknown',receipts:'recorded-sample',manufacturing:'bounded-recent-records',
   manufacturingObserved:manufacturing.observed,manufacturingVerified:manufacturing.verified},
  regions:aggregate(territories,reg,records),formalMacroObservation:null,formalMonthSettled:false,gdpCents:null,
  coverage:'交易、班次账簿、制造记录分别列示，不相加为GDP。按原账簿时间字段归组，未核独立累计时钟；未知区级不分摊，未观测不补零。'}}catch{return null}
}
// The existing owner performs access control and supplies same-head SQL
// parameters. No new HTTP route; all statements in this D1 batch are reads.
export async function readRegionalEconomyEvidence(db,head,{businessSQL,businessParams,limits,territories},authority){
 if(authority!==regionalEconomyAuthority||!db?.batch)return null;
 try{
 // Capture the actual owner-provided scope before the D1 await. A shared
 // request state may advance while those original pinned reads are pending.
 head={epochId:head?.epochId,epochAt:head?.epochAt,worldVersion:head?.worldVersion,worldMs:head?.worldMs,tick:head?.tick};
 businessParams=Array.isArray(businessParams)?[...businessParams]:null;
 limits={firms:limits?.firms,enterprises:limits?.enterprises,ledger:limits?.ledger};
 territories=Array.isArray(territories)?territories.map(t=>t&&({id:t.id,parentId:t.parentId,tier:t.tier})):null;
 const b=xl5RegionalBusinessSQL(businessSQL),r=regionalReceiptQuery(head),m=regionalManufacturingQuery(head);
 if(!b||!r||!m||!Array.isArray(businessParams)||businessParams.length!==7||
 ![head.epochId,head.epochAt,head.worldVersion,head.worldMs,head.tick].every((v,i)=>businessParams[i]===v))return null;
 const pin=db.prepare("SELECT 1 ok FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?").bind(head.worldVersion,head.worldMs);
  const rows=await db.batch([pin,db.prepare(b).bind(...businessParams),db.prepare(r.sql).bind(...r.params),db.prepare(m.sql).bind(...m.params),pin]);
  if(rows[0]?.results?.[0]?.ok!==1||rows[4]?.results?.[0]?.ok!==1)return null;
  return buildRegionalEvidence(head,{business:rows[1]?.results?.[0],receipts:rows[2]?.results?.[0],manufacturing:rows[3]?.results?.[0],limits,territories});
 }catch{return null}
}
// XL-RT-01 keeps the original HTTP business owner as sole writer. Consume
// the *already authenticated and reconciled* receipt result, not a client
// message or a broadcast. Never mark payment complete from a pose or queue.
export function economicReceiptStatus(request,result,currentWorldVersion,authority){
 if(authority!==regionalEconomyAuthority||typeof request!=='string'||!/^[-a-zA-Z0-9]{8,64}$/.test(request))return {state:'denied'};
 if(result?.state==='denied'||result?.state==='conflict')return {state:result.state};
 if(result?.state!=='settled'||result.actionId!==request||!nat(result.version)||result.version<1||
 !nat(result.worldMs)||!nat(result.asOf)||result.asOf<result.version||result.asOf!==currentWorldVersion)return {state:'pending'};
 return {state:'settled',actionId:request,version:result.version,worldMs:result.worldMs};
}
