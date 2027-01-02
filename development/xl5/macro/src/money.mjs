// Isolated quote/migration formats, never a second wallet. External monetary
// amounts are checked integers. Use bigint for all intermediate products.
const units=new Set([1,10,100]);
export function requireInt(n,min=0){
  if(!Number.isSafeInteger(n)||n<min)throw RangeError('unsafe integer amount');
  return n;
}
export const checked=b=>requireInt(Number(b),Number.MIN_SAFE_INTEGER);
export const add=(...args)=>checked(args.reduce((n,v)=>n+BigInt(requireInt(v,Number.MIN_SAFE_INTEGER)),0n));
export function prorate(amount,numerator,denominator){
  const t=BigInt(requireInt(amount))*BigInt(requireInt(numerator)),d=BigInt(requireInt(denominator,1));
  return checked((2n*t+d)/(2n*d));
}
export function cents(decimal){
  if(typeof decimal!=='string'||decimal.length>40||!/^(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(decimal))
    throw TypeError('nonnegative decimal string required');
  const [whole,part='']=decimal.split('.');
  return checked(100n*BigInt(whole)+BigInt((part+'00').slice(0,2))+(part[2]>='5'?1n:0n));
}
export function formatCents(n){
  requireInt(n,Number.MIN_SAFE_INTEGER);
  const digits=String(Math.abs(n)).padStart(3,'0');
  return (n<0?'-':'')+digits.slice(0,-2)+'.'+digits.slice(-2);
}
// No negative quote or re-computation at today's price on a refund.
// The original total includes all discounts. A caller applies each distinct
// return receipt once and persists the cumulative unit count.
export function reversal({paidCents,quantity},alreadyReturned,unitsReturned){
  requireInt(quantity,1);requireInt(alreadyReturned);requireInt(unitsReturned,1);
  const through=add(alreadyReturned,unitsReturned);
  if(through>quantity)throw RangeError('excess refund');
  return prorate(paidCents,alreadyReturned,quantity)-prorate(paidCents,through,quantity);
}
export function shiftPay(monthlyCents,paidShifts,from=0){
  requireInt(paidShifts);requireInt(from);
  return prorate(monthlyCents,add(from,paidShifts),44)-prorate(monthlyCents,from,44);
}
export function priceForDays(quotedCents,contractDays,calendarDays){
  return prorate(quotedCents,calendarDays,contractDays);
}

// Closed schema for an impact assessment, not permission to write assets.
// Lines use a business key and immutable archived content. Only quantities
// tagged monetary change with the denomination.
export const monetary=Object.freeze(['balance','deposit','debt','instalment','homeValue','rent','wages','price',
  'tax','taxThreshold','contract','equityQuote','order','history','inventoryValue','cash','receivable','costs']);
const physical=Object.freeze(['shares','units','rateBps','periodDays']);
const signed=new Set(['history']);
const keys=new Set([...monetary,...physical]);
const validKey=k=>typeof k==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,70}$/.test(k);
function validate(record){
  if(!record||Object.getPrototypeOf(record)!==Object.prototype||!validKey(record.businessId)||
     Object.keys(record).sort().join()!=='businessId,denomination,fields,unit'||
     !units.has(record.denomination)||!['major-v1','cent-v2'].includes(record.unit)||
     record.unit==='major-v1'&&record.denomination!==1||
     !record.fields||Object.getPrototypeOf(record.fields)!==Object.prototype||!Object.keys(record.fields).length)
    throw TypeError('unknown money format');
  for(const [key,n] of Object.entries(record.fields)){
    if(!keys.has(key))throw TypeError('unregistered field '+key);
    requireInt(n,signed.has(key)?Number.MIN_SAFE_INTEGER:0);
    if(key==='rateBps'&&n>10000)throw RangeError('rate');
  }
}
function rebase(record,unit,denomination){
  validate(record);
  if(!units.has(denomination))throw RangeError('denomination');
  const divisor=BigInt(record.denomination)*(record.unit==='major-v1'?1n:100n);
  const factor=BigInt(denomination)*(unit==='major-v1'?1n:100n);
  const fields={};
  for(const key of Object.keys(record.fields).sort()){
    const v=record.fields[key];
    if(physical.includes(key)){fields[key]=v;continue}
    const scaled=BigInt(v)*factor;
    if(scaled%divisor!==0n)throw RangeError('cannot represent exactly on legacy reader');
    fields[key]=checked(scaled/divisor);
  }
  return {businessId:record.businessId,unit,denomination,fields};
}
export const legacyView=record=>rebase(record,'major-v1',1);
export const inCents=(record,denomination=1)=>rebase(record,'cent-v2',denomination);
export function previewUpgrade(records,denomination=1){
  if(!Array.isArray(records)||!units.has(denomination))throw TypeError('preview format');
  const seen=new Map();
  for(const record of records){
    const entry=inCents(record,denomination);
    const prior=seen.get(entry.businessId);
    if(prior&&JSON.stringify(prior)!==JSON.stringify(entry))throw Error('conflicting business receipt');
    seen.set(entry.businessId,entry);
  }
  return [...seen.values()];
}
