import {writeFile} from 'node:fs/promises';
import {buildDaySchedule,createSyntheticRoster,simulatePopulation} from './schedule.mjs';
const roster=createSyntheticRoster();
const summary={generatedAt:'synthetic-run',rosterSize:roster.length,uniqueUids:new Set(roster.map(x=>x.uid)).size,weekdaySchedules:roster.length,weekendSchedules:roster.length,weekdayAverageSegments:roster.reduce((n,x)=>n+buildDaySchedule(x,1).length,0)/roster.length,weekendAverageSegments:roster.reduce((n,x)=>n+buildDaySchedule(x,6).length,0)/roster.length,noonFarSnapshot:simulatePopulation(roster,{dayIndex:1,minute:720,detail:'far'}),nearSnapshotUids:simulatePopulation(roster.slice(0,3),{dayIndex:1,minute:720,detail:'near'}).map(x=>x.uid)};
await writeFile(new URL('./evidence.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary,null,2));
