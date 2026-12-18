// Run: CITY_NATIONAL=1 node tools/audit-world63-morning-roster-window.mjs
// Replays the normal fixed national roster and geometry. No live account,
// ordinary procedural residents, active detours, traffic counts or prod data.
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {identity,locate,routinePhase,routineScene,day} from '../site/city2d-routine.js';
import {fixedWorkers,layouts,towns} from '../site/city2d-jobs.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const localMidnight=day-8*3600000;
const firms=view(create(localMidnight),'guest').firms;
const world=expand(region(simulate(0)),0,()=>{});
const intervals=[];
const result={scope:'normal fixed worker projection, UTC+8, 07:00–09:00, 1 game second sampling',
 eligible:0,scheduledDeparture:0,onStreet:0,missingFromOwnTile:0,samples:[]};
for(let index=0;index<fixedWorkers;index++){
 const p=identity('civic-'+index);
 if(!p)continue;
 const firm=firms[p.firm],crew=firm?.crew?.[p.slot];
 if(!firm?.open||firm.sealed||crew?.id!==p.id||crew.detained||crew.resting)continue;
 result.eligible++;
 let scheduled=false,onStreet=false,missing=false,first=null,last=null,home=null;
 for(let second=7*3600;second<9*3600;second++){
  const now=localMidnight+second*1000;
  if(routinePhase(p,now).index!==0)continue;
  scheduled=true;
  const q=locate(world,p,now,firms);
  if(q?.room!=='street'||!q.commuting){if(q?.room&&q.room!=='street')home??=q.room;continue}
  onStreet=true;
  const tile=world.at(q.x,q.y);
  const i=column(tile.x),j=row(tile.y);
  const visible=routineScene(world,[tile],'street',firms,now,{},0).filter(actor=>actor.id===p.id).length;
  assert.ok(visible<=1,'a fixed commuter cannot appear twice in one scene');
  missing ||= visible!==1;
  const point={second,tile:tile.key,withinCityRosterWindow:layouts[p.city].some(([a,b])=>Math.abs(i-a)<=2&&Math.abs(j-b)<=1)};
  first??=point;
  last=point;
  intervals.push(second);
 }
 if(scheduled)result.scheduledDeparture++;
 if(onStreet)result.onStreet++;
 if(missing)result.missingFromOwnTile++;
 if(scheduled)result.samples.push({id:p.id,city:towns[p.city],work:firm.name,home,first,last,missing});
}
const bySecond=new Map();
for(const t of intervals)bySecond.set(t,(bySecond.get(t)||0)+1);
result.distinctRoadSeconds=bySecond.size;
result.peakFixedCommutersProjectedTogether=Math.max(0,...bySecond.values());
console.log(JSON.stringify(result,null,2));
