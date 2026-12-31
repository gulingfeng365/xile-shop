// Explicit owner queries only. An HTTP part is never a national total.
// All partitions are computed here from the same verified cohort as the
// normal report. Nothing from the caller specifies an ordinal or SQL limit.
import {readStatisticsCohort,statisticsCohortTables} from './world63-statistics-cohort.mjs';
import {checkedWindows,eventReadLimit,readBatchShiftKeys,readStatisticsEventGroups,readStatisticsSchema,
  sameStatisticsHead,statisticsEventTables,statisticsHeadSQL,statisticsPeriods,sumStatisticsEvents}
  from './world63-statistics-events.mjs';
import {regionalEvents,reportArea,reportSchema,statisticsAudience,statisticsStamp,validStatisticsSelection} from './world63-statistics-report.mjs';

export const batchSize=131072;
export const maxBatches=Math.ceil(25000000/batchSize);
const maxReads=24;
const watched=[...statisticsCohortTables,...statisticsEventTables,
  'society_pop_append_tranche_revocations','world63_c38_allocation_revocations'];
const discover=`SELECT name FROM sqlite_master WHERE type='table' AND name IN (${watched.map(()=>'?').join(',')})`;
const failure=code=>({ok:false,code});
const isNat=n=>Number.isSafeInteger(n)&&n>=0;

// Receipts can be appended without advancing the game clock. Guard their
// high-water marks as well. Updates to a motion head or member are backed by
// an immutable receipt. Other live entity changes advance the world version.
// Only server-owned identifiers are interpolated into these point reads.
async function boundary(db) {
  const names=await db.prepare(discover).bind(...watched).all();
  if (!names?.success)throw Error('table metadata unavailable');
  const existing=new Set(names.results.map(x=>x.name));
  const keys=watched.filter(n=>existing.has(n));
  const latest=keys.map(n=>'(SELECT max(rowid) FROM '+n+')');
  const marker=latest.length?'json_array('+latest.join(',')+')':"'[]'";
  const row=await db.prepare('SELECT h.*, '+marker+' frontier FROM ('+statisticsHeadSQL+') h').first();
  if (!sameStatisticsHead(row,row) || typeof row.frontier!=='string')throw Error('world unavailable');
  const {epochId,epochAt,worldMs,worldVersion,tick}=row;
  return {head:{epochId,epochAt,worldMs,worldVersion,tick},frontier:[keys,row.frontier]};
}

async function tagOf(snapshot,area,population,period,windows) {
  const text=JSON.stringify([reportSchema,'owner-count-v1',batchSize,snapshot,area,population,period,windows]);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return '"'+Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')+'"';
}

const lengthOf=windows=>windows.reduce((total,[lo,hi])=>total+hi-lo+1,0);
function slice(windows,start,length) {
  const result=[];
  for(const [lo,hi,area] of windows){
    const width=hi-lo+1;
    if(start>=width){start-=width;continue}
    const n=Math.min(length,width-start);
    result.push([lo+start,lo+start+n-1,area]);
    length-=n;
    if(!length)break;
    start=0;
  }
  if(length)throw Error('incomplete interval');
  return result;
}

// A part consists of disjoint complete people, never batches of raw steps.
// If one SQL budget fills, bisect its people and discard the parent result.
// A single oversized history or a failed child invalidates the count.
async function countPart(db,head,ranges,period,branch,signal) {
  const tables=await readStatisticsSchema(db);
  const rows=[],byBranch=new Map();
  let reads=0,shiftKeys;
  async function count(windows,size,exact=true){
    if(signal?.aborted || exact && ++reads>maxReads)return 'too-dense';
    const groups=await readStatisticsEventGroups(db,{...head,windows},period,{exact,tables,shiftKeys});
    if(!groups)return 'source-unavailable';
    const list=[...groups.values()];
    const dense=list.some(x=>x.limited?.some(l=>l!=='shifts'));
    if(shiftKeys===undefined && list.some(x=>x.limited?.includes('shifts'))){
      // The extra schedule check is optional. Keep the explicit unknown
      // and the other verified fields if its index read is unavailable.
      shiftKeys=await readBatchShiftKeys(db,head,ranges,tables).catch(()=>null);
      if(shiftKeys && !dense)return count(windows,size,exact);
    }
    if(dense){
      // Only dense pages pay for explicit ordinal probes. A sparse 25M
      // index should visit its populated ranges, never generate 25M keys.
      if(!exact){
        for(let start=0;start<size;start+=eventReadLimit){
          const n=Math.min(eventReadLimit,size-start);
          const issue=await count(slice(windows,start,n),n);
          if(issue)return issue;
        }
        return;
      }
      if(size<2)return 'too-dense';
      const left=Math.floor(size/2);
      return await count(slice(windows,0,left),left) ||
        await count(slice(windows,left,size-left),size-left);
    }
    for (const [area,values] of groups){
      if (!branch.has(area))return 'source-unavailable';
      rows.push(values);
      const child=branch.get(area);
      if (child){
        if(!byBranch.has(child))byBranch.set(child,[]);
        byBranch.get(child).push(values);
      }
    }
  }
  const width=lengthOf(ranges);
  const issue=await count(ranges,width,false);
  if(issue)return failure(issue);
  const events=sumStatisticsEvents(rows,period);
  if(events.covered!==width)return failure('source-unavailable');
  const byArea={};
  for(const [id,parts] of byBranch){
    byArea[id]=regionalEvents(sumStatisticsEvents(parts,period));
  }
  return {ok:true,events,byArea};
}

export async function readStatisticsBatch(db,selection,{clock,match,signal}={}) {
  const {area='YD',population='scheduled',period='hour',batch}=selection;
  const number=Number(batch);
  if(!validStatisticsSelection(selection) || (selection.section??'population')!=='population' ||
     !isNat(number) || !number || number>maxBatches || String(number)!==batch)return failure('selection');
  if (number===1 ? match!=null : !/^"[0-9a-f]{64}"$/.test(match??''))return failure('precondition');
  try {
    const before=await boundary(db),{head}=before;
    if (!isNat(clock?.worldMs) || clock.worldMs<head.worldMs)return failure('world-changed');
    const {ranges,branch}=statisticsAudience(area);
    const scheduled=population==='scheduled';
    // Index continuations do not re-read 1,322 cohort partitions. The
    // boundary still includes the compact receipt and revocation logs.
    const cohort=scheduled||number===1 ? await readStatisticsCohort(db,area,true) : null;
    if(cohort?.scope && !sameStatisticsHead(head,cohort.scope))return failure('world-changed');
    const windows=scheduled?cohort.scope?.windows:ranges;
    if(!checkedWindows(windows))return failure('source-unavailable');
    const size=lengthOf(windows);
    if (cohort && size!==(scheduled?cohort.summary.admitted:cohort.summary.modelPopulation))
      return failure('source-unavailable');
    const tag=await tagOf(before,area,population,period,windows);
    if(number!==1 && tag!==match)return failure('world-changed');
    const total=Math.ceil(size/batchSize),offset=(number-1)*batchSize;
    if(number>total)return failure('selection');
    const part=await countPart(db,head,slice(windows,offset,Math.min(batchSize,size-offset)),period,branch,signal);
    if(cohort?.stillCurrent && !await cohort.stillCurrent())return failure('world-changed');
    if(JSON.stringify(before)!==JSON.stringify(await boundary(db)))return failure('world-changed');
    if(!part.ok)return part;
    const basis=number===1 ? {...reportArea(cohort.summary),schema:reportSchema,
      asOf:statisticsStamp(head,clock),fromWorldMs:Math.max(head.epochAt,head.worldMs-statisticsPeriods[period])} : undefined;
    return {ok:true,tag,body:{ok:true,readOnly:true,section:'population-part',area,population,period,
      number,total,size,basis,part:{events:part.events,byArea:part.byArea}}};
  } catch {
    return failure('source-unavailable');
  }
}
