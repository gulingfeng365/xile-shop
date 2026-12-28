import test from 'node:test';
import assert from 'node:assert/strict';
import {projectDevelopment,patchDevelopmentProjection} from './world63-development-projection-main-patch.mjs';
import {readFileSync} from 'node:fs';
const id='road-903635414',end=1804624027505;
const make=()=>({[id]:{kind:1,phase:'building',until:end,builder:'松泽市营造社'},'road-clearing':{kind:-1,phase:'clearing',until:end},'road-open':{kind:2,phase:'open'},unknown:{kind:1,phase:'building',until:end},bad:{kind:100,phase:'building',until:end}});
const known=x=>x!=='unknown';
test('before deadline and paused return the unchanged actual records',()=>{
 const r=make(); assert.equal(projectDevelopment(r,{worldMs:end-1,paused:false},known),r);assert.equal(projectDevelopment(r,{worldMs:end+1,paused:true},known),r);
});
test('at deadline eligible completion is shown without mutating persisted records',()=>{
 const r=make(),before=JSON.stringify(r);
 const v=projectDevelopment(r,{worldMs:end,paused:false},known);
 assert.deepEqual(v[id],{kind:1,phase:'open',builder:'松泽市营造社'});assert.equal(v['road-clearing'].phase,'vacant');
 assert.equal(v['road-open'],r['road-open']);assert.equal(v.unknown,r.unknown);assert.equal(v.bad,r.bad);assert.equal(JSON.stringify(r),before);
});
test('exact real overdue observation predicts available store but not registered enterprise',()=>{
 const r=make(); const v=projectDevelopment(r,{worldMs:1804624779301,paused:false},known);assert.equal(v[id].phase,'open');assert.equal(v[id].owner,undefined);assert.ok(!('until' in v[id]));assert.equal(r[id].phase,'building');
});
test('missing, invalid or paused clock fails closed',()=>{
 const r=make();for(const clock of [null,{}, {worldMs:NaN,paused:false},{worldMs:end,paused:null},{worldMs:Infinity,paused:false}])assert.equal(projectDevelopment(r,clock,known),r);
});
test('active compiled Worker patch is one GET-only insertion', {skip:!process.env.BASELINE},()=>{
 const source=readFileSync(process.env.BASELINE,'utf8');const expected='42e880f6d5f7e57a547fecb4aa3a4555bc62b82a340a3df32fd0abb20b556beb';
 const {result,report}=patchDevelopmentProjection(source,expected);
 assert.equal(report.assetsChanged,0);assert.equal(report.mutationActionsChanged,0);assert.ok(result.includes('d.development='));
 assert.throws(()=>patchDevelopmentProjection(source+' ',expected));
 const oldAssets=[...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]);
 const newAssets=[...result.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]);assert.deepEqual(newAssets,oldAssets);assert.equal(oldAssets.length,185);
});
