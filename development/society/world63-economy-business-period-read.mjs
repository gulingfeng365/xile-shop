// Closed accounting-shift observations from original commercial PNL books.
// Existing business SQL already validates registration, all closed postings and current vs lifetime totals.
// This wrapper does not reclassify receipts as national GDP, nor create a firm or a new ledger.
const xl5BookShiftMs=14400000; // site/city2d-jobs.js shiftMs=4h
const xl5BookWindowMs=2592000000; // epoch-relative 30 days, not an official settled calendar month
function xl5BusinessPeriodSQL(original) {
 const start="\n  SELECT (SELECT count(*) FROM firms) firms,";
 const last="total(revenue) revenue,total(costs) costs,total(wages) wages,total(netProfit) netProfit FROM summary";
 if(typeof original!=="string"||original.split(start).length!==2||original.split(last).length!==2||
   !original.includes("summary AS (SELECT u.id")||!original.includes("FROM ordered GROUP BY id"))return original;
 const extra=`, intervals AS MATERIALIZED (
  SELECT s.*,s.epochAt+CAST((s.worldMs-s.epochAt)/${xl5BookWindowMs} AS INTEGER)*${xl5BookWindowMs} currentStart
  FROM s WHERE s.worldMs>=s.epochAt AND s.tick BETWEEN 0 AND CAST(s.worldMs/${xl5BookShiftMs} AS INTEGER)),
 book_period_rows AS MATERIALIZED (
  SELECT o.id,'posted-closed' storage,json_extract(o.posting,'$.period') tick,
    json_extract(o.posting,'$.revenue') revenue,json_extract(o.posting,'$.wages') wages,json_extract(o.posting,'$.costs') costs
  FROM ordered o CROSS JOIN summary b WHERE b.id=o.id
  UNION ALL
  SELECT u.id,'book-open' storage,json_extract(u.b,'$.period') tick,
    json_extract(u.b,'$.current.revenue') revenue,json_extract(u.b,'$.current.wages') wages,json_extract(u.b,'$.current.costs') costs
  FROM books u CROSS JOIN summary b WHERE b.id=u.id AND json_type(u.b,'$.current')='object' AND json_type(u.b,'$.period')='integer'),
 book_period_scope AS MATERIALIZED (
  SELECT r.*,CASE
   WHEN r.tick*${xl5BookShiftMs}>=i.currentStart AND r.tick<=i.tick
    AND (r.storage='book-open' OR (r.tick+1)*${xl5BookShiftMs}<=i.worldMs AND r.tick<i.tick) THEN 'current'
   WHEN i.currentStart-i.epochAt>=${xl5BookWindowMs}
    AND r.tick*${xl5BookShiftMs}>=i.currentStart-${xl5BookWindowMs}
    AND (r.tick+1)*${xl5BookShiftMs}<=i.currentStart THEN 'closed'
   ELSE NULL END window
  FROM book_period_rows r CROSS JOIN intervals i WHERE typeof(r.tick)='integer' AND r.tick>=0),
 book_period_groups AS (
  SELECT window,storage,count(*) entries,count(DISTINCT id) units,total(revenue) revenue,total(wages) wages,total(costs) costs
  FROM book_period_scope WHERE window IS NOT NULL GROUP BY window,storage)
`;
 const output=last.replace(" FROM summary",`,
  (SELECT count(*) FROM intervals) validBasis,
  (SELECT count(*) FROM book_period_scope WHERE window IS NULL) omittedEntries,
  (SELECT json_group_array(json_object('window',g.window,'storage',g.storage,'entries',g.entries,'units',g.units,'revenue',g.revenue,'wages',g.wages,'costs',g.costs)) FROM book_period_groups g) bookPeriodGroups
  FROM summary`);
 return original.replace(start,extra+start).replace(last,output);
}
function xl5BusinessPeriodView(head,row,limits){
 const safe=x=>Number.isSafeInteger(x)&&x>=0;
 const cents=x=>safe(x)&&Number.isSafeInteger(x*100)?x*100:null;
 if(!head||!["national-initial-world.formal.v1","national-initial-world.formal.v2"].includes(head.epochId)||
    ![head.epochAt,head.worldMs,head.worldVersion,head.tick].every(safe)||head.worldVersion<1||head.worldMs<head.epochAt||
    head.tick>Math.floor(head.worldMs/xl5BookShiftMs))return null;
 const currentIndex=Math.floor((head.worldMs-head.epochAt)/xl5BookWindowMs),start=head.epochAt+currentIndex*xl5BookWindowMs;
 const x={schema:"xl5_business_period_v1",readOnly:true,basis:"formal-epoch-relative-30-game-days",unit:"cent-view-v1",
    worldVersion:head.worldVersion,worldMs:head.worldMs,coverage:"只统计原商业账簿核验且可定位到同一记账时间区间的记录，不推断未记录单位、未入账业务或GDP。",
    status:"recorded-sample-unknown",eligibleUnits:null,verifiedUnits:null,migratedUnits:null,omittedEntries:null,
    current:{index:currentIndex,startWorldMs:start,closedShifts:null,openBooks:null},
    closed:currentIndex>0?{index:currentIndex-1,startWorldMs:start-xl5BookWindowMs,endExclusiveWorldMs:start,closedShifts:null,openBooks:null}:null,
    formalNationalRevenue:null,formalMonthSettled:false,gdpCents:null};
 if(!row||row.validBasis!==1||![limits?.firms,limits?.enterprises,limits?.ledger,row.firms,row.enterprises,row.periods,row.eligible,row.verified,row.migrated,row.omittedEntries].every(safe)||
   row.firms>limits.firms||row.enterprises>limits.enterprises||row.periods>limits.ledger||row.verified>row.eligible||row.migrated>row.verified||row.verified===0)return x;
 let groups;try{groups=JSON.parse(row.bookPeriodGroups)}catch{return x}
 if(!Array.isArray(groups)||groups.length>4)return x;
 const seen=new Set(),valid=[];
 for(const g of groups){
  if(!g||!["current","closed"].includes(g.window)||!["posted-closed","book-open"].includes(g.storage)||
    g.window==="closed"&&x.closed===null||seen.has(g.window+"/"+g.storage)||
    ![g.entries,g.units].every(safe)||g.entries<1||g.units<1||g.units>g.entries||g.units>row.verified||
    g.entries>(g.storage==="posted-closed"?row.periods:row.verified))return x;
  seen.add(g.window+"/"+g.storage);
  const revenue=cents(g.revenue),wages=cents(g.wages),costs=cents(g.costs);
  if([revenue,wages,costs].some(v=>v===null)||!Number.isSafeInteger(wages+costs)||!Number.isSafeInteger(revenue-wages-costs))return x;
  valid.push([g.window,g.storage,{entries:g.entries,units:g.units,revenueCents:revenue,wagesCents:wages,costsCents:costs,netProfitCents:revenue-wages-costs}]);
 }
 for(const [window,storage,data] of valid)x[window][storage==="posted-closed"?"closedShifts":"openBooks"]=data;
 return {...x,status:valid.length?"recorded-sample-verified":"no-recorded-period-sample",eligibleUnits:row.eligible,verifiedUnits:row.verified,migratedUnits:row.migrated,omittedEntries:row.omittedEntries};
}

export {xl5BookShiftMs,xl5BookWindowMs,xl5BusinessPeriodSQL,xl5BusinessPeriodView};
