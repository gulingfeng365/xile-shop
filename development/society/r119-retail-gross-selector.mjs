// Candidate: callers must inject the matching reviewed SQL as a server constant.
const defaultMaxOrders=1000;
const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&
 Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
export function makeBoundedRetailGrossSelect(sql,maxOrders=defaultMaxOrders){
 if(typeof sql!=='string'||!sql||!Number.isSafeInteger(maxOrders)||maxOrders<1||maxOrders>5000)
  throw new TypeError('invalid server report configuration');
 return async function selectGross(db,{from_iso,until_iso}){
  if(!iso(from_iso)||!iso(until_iso)||Date.parse(until_iso)-Date.parse(from_iso)!==7*86400000)
   throw new RangeError('invalid report window');
  const {results}=await db.prepare(sql).bind(from_iso,until_iso,maxOrders).all();
  if(!Array.isArray(results)||!results.length||results[0]?.kind!==0)
   throw new Error('missing report status');
  if(results[0].status==='over-budget')return {status:'over-budget'};
  if(results[0].status!=='ok'||results.slice(1).some(p=>p?.kind!==1))
   throw new Error('invalid report rows');
  return {status:'ok',results:results.slice(1)};
 };
}
