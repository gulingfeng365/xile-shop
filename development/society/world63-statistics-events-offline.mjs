// This reader is only used inside the local exporter's single read-only
// transaction. Split the full ordinal space into approved and complementary
// windows. Each person contributes once to the index, at most once to the
// approved population, and at most once per time window.
import {transportMetrics} from './world63-statistics-transport.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {checkedWindows,readStatisticsEventGroups,sameStatisticsHead,sumStatisticsEvents}
  from './world63-statistics-events.mjs';

const index=populationIndexInfo();
export const pageSize=131072;

function splitWindows(scope) {
  const approved=scope?.windows??[];
  if (scope && (!Array.isArray(scope.windows) || approved.length && !checkedWindows(approved)))
    throw Error('准入范围无法核验。');
  const sorted=approved.slice().sort((a,b)=>a[0]-b[0]);
  let i=0;
  const rest=[];
  for(const {district,ordinalFirst,ordinalLast} of index.districts) {
    let cursor=ordinalFirst;
    while(i<sorted.length && sorted[i][0]<=ordinalLast) {
      const [first,last,id]=sorted[i++];
      if (id!==district || first<cursor || last>ordinalLast) throw Error('准入范围跨区或重叠。');
      if (first>cursor) rest.push([cursor,first-1,id]);
      cursor=last+1;
    }
    if (cursor<=ordinalLast) rest.push([cursor,ordinalLast,district]);
  }
  if (i!==sorted.length) throw Error('准入编号越界。');
  return [sorted,rest];
}

function* pages(windows) {
  let page=[],remaining=pageSize;
  for (const [lo,hi,id] of windows) {
    for(let first=lo; first<=hi;) {
      const last=Math.min(first+remaining-1,hi);
      page.push([first,last,id]);
      remaining-=last-first+1;
      first=last+1;
      if (!remaining || page.length===1024) {
        yield page;
        page=[];
        remaining=pageSize;
      }
    }
  }
  if (page.length)yield page;
}

function add(groups,area,row) {
  const prior=groups.get(area);
  groups.set(area,prior?sumStatisticsEvents([prior,row],row.period):row);
}

// Held by the caller's immutable SQLite snapshot. Never use a client-supplied
// partial page, a different save, or a truncated count to complete a report.
export async function readOfflineEventMatrix(db,head,scope) {
  if(!sameStatisticsHead(head,head) || scope && !sameStatisticsHead(head,scope))
    throw Error('统计时点不符。');
  const result={scheduled:{hour:new Map(),day:new Map()},index:{hour:new Map(),day:new Map()}};
  const [approved,rest]=splitWindows(scope);
  let total=0;
  for (const group of [approved,rest]) {
    for (const windows of pages(group)) {
      const data=await readStatisticsEventGroups(db,{...head,windows},'day',{offline:true,both:true});
      if (!data) throw Error('分批核验失败，未生成不完整的报告。');
      for (const [area,row] of data) {
        const {travelledHour=null,commutedHour=null,...day}=row;
        if (row.limited || travelledHour>row.travelled || commutedHour>row.commuted || commutedHour>travelledHour)
          throw Error('出行统计无法核对。');
        const hour={...day,period:'hour',travelled:travelledHour,commuted:commutedHour};
        if(Object.hasOwn(day,'walked')){
          for(const k of transportMetrics){
            hour[k]=day[k+'Hour']??null;
            if(hour[k]>day[k])throw Error('交通方式统计无法核对。');
            delete day[k+'Hour'];
            delete hour[k+'Hour'];
          }
        }
        total+=day.covered;
        add(result.index.day,area,day);
        add(result.index.hour,area,hour);
        if(group===approved) {
          add(result.scheduled.day,area,day);
          add(result.scheduled.hour,area,hour);
        }
      }
    }
  }
  if(total!==index.population)throw Error('统计编号范围不完整。');
  return result;
}
