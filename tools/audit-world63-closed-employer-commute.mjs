// Read-only audit of the current map behavior, not the desired closed-employer rule.
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {identity,routinePhase,locate} from '../site/city2d-routine.js';
import {create,view} from '../development/society/model.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const resident=identity('civic-33');
assert.deepEqual([resident.name,resident.job],['徐安','店长']);
const map=expand(region(simulate(0)),0,()=>{});
const state=create(0),firms=view(state,'commute-audit').firms;
const closed=firms.slice();closed[resident.firm]={...firms[resident.firm],open:false};
assert.equal(firms[resident.firm].name,'喜乐城面包房');
const samples=[29100000,32400000],initial=JSON.stringify(state);
const project=(t,companies)=>{
 const at=locate(map,resident,t,companies,{},true);
 return {phase:routinePhase(resident,t).index,activity:at?.activity,place:at?.destination,room:at?.room,walking:at?.speech.actuallyWalking};
};
const usual=samples.map(t=>project(t,firms)),withoutEmployer=samples.map(t=>project(t,closed));
assert.deepEqual(usual,[
 {phase:0,activity:'出门通勤',place:'喜乐城面包房',room:'street',walking:true},
 {phase:1,activity:'在岗',place:'喜乐城面包房',room:'district-0-6:1',walking:false}
]);
// Existing generic fallback projects "registration" in a school without a
// job-center appointment or registration record; this is not a valid assignment.
assert.deepEqual(withoutEmployer,[
 {phase:0,activity:'去求职',place:'喜乐城大学',room:'street',walking:true},
 {phase:1,activity:'求职登记',place:'喜乐城大学',room:'district-0-5:1',walking:false}
]);
assert.equal(JSON.stringify(state),initial);
console.log({id:resident.id,usual,withoutEmployer,changes:'isolated company open flag only; no persisted job or school action'});
