// This module also runs against an isolated, read-only D1 snapshot. All
// intervals and geographic names originate in the server's frozen index.
import {territories} from '../../site/city2d-territories.js';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
import {readStatisticsEvents,emptyStatisticsEvents,statisticsPeriods,statisticsHeadSQL,sameStatisticsHead} from './world63-statistics-events.mjs';

export const reportSchema = 'world63-statistics-v1';
const geography = new Map(territories.map(({id,name,tier,parentId})=>[id,{id,name,tier,parentId}]));
const index = populationIndexInfo();
const failure = code => ({ok:false,readOnly:true,code});

function lineage(id) {
  const list=[];
  while (id) {
    const {name,tier,parentId}=geography.get(id);
    list.unshift({id,name,tier});
    id=parentId;
  }
  return list;
}
const windows = new Map();
for (const {district,ordinalFirst,ordinalLast} of index.districts) {
  for (const {id} of lineage(district)) {
    if (!windows.has(id)) windows.set(id,[]);
    windows.get(id).push([ordinalFirst,ordinalLast,district]);
  }
}

export function validStatisticsSelection({section='population',area='YD',population='scheduled',period='hour'}={}) {
  if (section==='economy') return area==='YD' && population==='scheduled' && period==='hour';
  return section==='population' && windows.has(area) && ['scheduled','index'].includes(population)
    && Object.hasOwn(statisticsPeriods,period);
}

async function populationReport(db,head,{area='YD',population='scheduled',period='hour'}) {
  const {summary,scope}=await readStatisticsCohort(db,area);
  if (scope && !sameStatisticsHead(scope,head)) return failure('world-changed');
  const indexed=population==='index';
  const expected=indexed ? summary.modelPopulation : summary.admitted;
  const audience=indexed ? {...head,windows:windows.get(area)} : scope;
  let events=emptyStatisticsEvents(period);
  if (expected>0 && audience) {
    const counts=await readStatisticsEvents(db,audience,period);
    if (counts.covered===expected) events=counts;
  } else if (audience && expected===0) events.covered=0;
  const {children,...cohort}=summary;
  return {
    ok:true,section:'population',area,population,period,
    nationalModelPopulation:index.population,trail:lineage(area),
    cohort,children:children.map(c=>({...c,name:geography.get(c.territoryId).name})),
    events,fromWorldMs:Math.max(head.epochAt,head.worldMs-statisticsPeriods[period])
  };
}

// The world cursor is the actual save boundary. Never fast-forward it from
// the clock. Check it on both sides of the receipt batches. No job, shard,
// identity, member reference, private clock handle or token is serialized.
export async function readStatisticsReport(db,selection={}, {clock,readIncome}={}) {
  if (!validStatisticsSelection(selection)) return failure('selection');
  const readHead=()=>db.prepare(statisticsHeadSQL).first();
  try {
    const head=await readHead();
    if (!sameStatisticsHead(head,head)) return failure('uninitialized');
    if (clock && (!Number.isSafeInteger(clock.worldMs) || clock.worldMs<head.worldMs)) return failure('clock');
    let part;
    if (selection.section==='economy') {
      const {readStatisticsEconomy}=await import('./world63-statistics-economy.mjs');
      let sources;
      // Optional historical model verification must not block other panels.
      if (readIncome) try {sources=await readIncome()} catch {}
      const economy=await readStatisticsEconomy(db,head,sources??{});
      part=economy.ok ? {ok:true,section:'economy',economy} : failure('economy');
    } else part=await populationReport(db,head,selection);
    const after=await readHead();
    if (!sameStatisticsHead(head,after) || head.tick!==after.tick) return failure('world-changed');
    if (!part.ok) return part;
    const lagMs=clock ? clock.worldMs-head.worldMs : null;
    const local=clock?.calendar?.displayInstantMs;
    const localMs=Number.isSafeInteger(local) ? local-lagMs+28800000 : null;
    const stamp=Number.isSafeInteger(localMs) && Math.abs(localMs)<=8640000000000000
      ? new Date(localMs).toISOString().slice(0,19).replace('T',' ') : null;
    return {schema:reportSchema,readOnly:true,
      asOf:{version:head.worldVersion,worldMs:head.worldMs,elapsedMs:head.worldMs-head.epochAt,
        local:stamp,lagMs,paused:clock?.paused??null}, ...part};
  } catch {
    return failure('source-unavailable');
  }
}
