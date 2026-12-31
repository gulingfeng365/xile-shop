// This module also runs against an isolated, read-only D1 snapshot. All
// intervals and geographic names originate in the server's frozen index.
import {territories} from '../../site/city2d-territories.js';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {readStatisticsCohort} from './world63-statistics-cohort.mjs';
import {readStatisticsEventGroups,sumStatisticsEvents,emptyStatisticsEvents,statisticsPeriods,statisticsHeadSQL,sameStatisticsHead} from './world63-statistics-events.mjs';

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

// Only full, frozen origin ranges leave this module for the authenticated
// count reader. Return copies so a batch cannot mutate a future audience.
export function statisticsAudience(area) {
  const ranges=windows.get(area);
  if (!ranges) return null;
  const branch=new Map();
  const list=ranges.map(([lo,hi,id])=>{
    const path=lineage(id);
    branch.set(id,path[path.findIndex(x=>x.id===area)+1]?.id??null);
    return [lo,hi,id];
  });
  return {ranges:list,branch};
}

export function validStatisticsSelection({section='population',area='YD',population='scheduled',period='hour'}={}) {
  if (section==='economy') return area==='YD' && population==='scheduled' && period==='hour';
  return section==='population' && windows.has(area) && ['scheduled','index'].includes(population)
    && Object.hasOwn(statisticsPeriods,period);
}

export function reportArea(summary) {
  const {children,territoryId:area,...other}=summary;
  return {area,nationalModelPopulation:index.population,trail:lineage(area),cohort:{...other,territoryId:area},
    children:children.map(c=>({...c,name:geography.get(c.territoryId).name}))};
}

// Reusable over a read-only offline transaction as well as an online
// summary. Each child is a disjoint union of origin districts.
export async function readEventBreakdown(db,head,scope,area,population,period) {
  const indexed=population==='index';
  const audience=indexed ? {...head,windows:windows.get(area)} : scope;
  const groups=await readStatisticsEventGroups(db,audience,period);
  return projectEventBreakdown(head,scope,population,period,groups);
}

export function regionalEvents({covered,housed,onDuty,commuted,travelled,commuting,moving}) {
  return {covered,housed,onDuty,commuted,travelled,commuting,moving};
}

export function projectEventBreakdown(head,scope,population,period,groups) {
  const indexed=population==='index';
  function total(c) {
    const expected=indexed ? c.modelPopulation : c.admitted;
    const empty=emptyStatisticsEvents(period);
    if ((indexed || scope) && expected===0) empty.covered=0;
    if (!groups || !expected) return empty;
    const rows=windows.get(c.territoryId).map(([, ,id])=>groups.get(id)).filter(Boolean);
    const counts=sumStatisticsEvents(rows,period);
    return counts.covered===expected ? counts : empty;
  }
  return function breakdown(summary) {
    const events=total(summary);
    const byArea={};
    for (const c of summary.children) {
      byArea[c.territoryId]=regionalEvents(total(c));
    }
    return {events,byArea,fromWorldMs:Math.max(head.epochAt,head.worldMs-statisticsPeriods[period])};
  };
}

async function populationReport(db,head,{area='YD',population='scheduled',period='hour'}) {
  const {summary,scope,stillCurrent}=await readStatisticsCohort(db,area,true);
  if (scope && !sameStatisticsHead(scope,head)) return failure('world-changed');
  const breakdown=await readEventBreakdown(db,head,scope,area,population,period);
  if (stillCurrent && !await stillCurrent()) return failure('world-changed');
  return {ok:true,section:'population',population,period,...reportArea(summary),...breakdown(summary)};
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
    if (!sameStatisticsHead(head,after)) return failure('world-changed');
    if (!part.ok) return part;
    return {schema:reportSchema,readOnly:true,asOf:statisticsStamp(head,clock),...part};
  } catch {
    return failure('source-unavailable');
  }
}

export function statisticsStamp(head,clock) {
  const lagMs=clock ? clock.worldMs-head.worldMs : null;
  const local=clock?.calendar?.displayInstantMs;
  const localMs=Number.isSafeInteger(local) ? local-lagMs+28800000 : null;
  const stamp=Number.isSafeInteger(localMs) && Math.abs(localMs)<=8640000000000000
    ? new Date(localMs).toISOString().slice(0,19).replace('T',' ') : null;
  return {version:head.worldVersion,worldMs:head.worldMs,elapsedMs:head.worldMs-head.epochAt,
    local:stamp,lagMs,paused:clock?.paused??null};
}
