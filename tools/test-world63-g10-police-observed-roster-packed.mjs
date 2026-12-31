import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {patchPoliceRosterRoutine,patchPoliceRosterConverter,extractPoliceRosterConverter,restorePoliceRosterConverter,restorePoliceRosterRoutine,exactParent} from './world63-g10-police-observed-roster-packed.mjs';
const f=JSON.parse(readFileSync(process.argv[2],'utf8')),sha=s=>createHash('sha256').update(s).digest('hex');
const routine=gunzipSync(Buffer.from(f.routine,'base64')).toString('utf8'),society=gunzipSync(Buffer.from(f.society,'base64')).toString('utf8');
assert.equal(sha(routine),exactParent.routine);assert.equal(sha(society),exactParent.society);assert.equal(sha(f.resident),f.residentSha);
const r=patchPoliceRosterRoutine(routine),s=patchPoliceRosterConverter(society);
assert.equal(restorePoliceRosterRoutine(r),routine);assert.equal(restorePoliceRosterConverter(s),society);
const resident=new Function(f.resident.replace('export ','')+'\nreturn resident;')();
const N=13,a=Array.from({length:5},(_,slot)=>({index:N*5+slot,name:resident(N,slot).name,activity:'在岗'}));
const list=crew=>{const x=[];x[N]={city:1,sector:1,open:true,crew};return x;};
const converter=code=>new Function('resident',extractPoliceRosterConverter(code)+'\nreturn sceneCompaniesFromCrew;')(resident);
const old=converter(society),next=converter(s);
assert.deepEqual(old(list(a)),next(list(a)));
for(const part of [a.slice(0,1),a.map((v,i)=>i===1?null:v),a.map((v,i)=>i===1?undefined:v),a.map((v,i)=>i===1?{...v,name:'invalid'}:v)]){
 assert.equal(old(list(part))[N].crew,undefined);const q=next(list(part))[N].crew;
 assert.equal(q[0].id,resident(N,0).id);assert.equal(q[1],part[1]===null?null:undefined);
}
const p={...resident(N,1),index:N*5+1,firm:N,slot:1,city:1};
const g=code=>{
 const b=code.indexOf('function exactCivilianRoster'),end=code.indexOf('function civilianWorksite',b);const a=code.indexOf('function exactPoliceRoster');
 const helpers=code.slice(a>=0?a:b,end);
 const i=code.indexOf(' // A scoped server roster can omit distant crews.'),j=code.indexOf(" if(n?.detained||n?.resting)return;",i);assert.ok(i>=0&&j>i);
 return new Function('national','p','companies','observedRoster',helpers+'\nconst f=companies[p.firm],n=f?.crew?.[p.slot];\n'+code.slice(i,j)+'\nreturn true;');
};
const a0=g(routine),b0=g(r),full=next(list(a)),missing=next(list(a.slice(0,1)));
assert.equal(a0(true,p,[],true),true);assert.equal(b0(true,p,[],true),undefined);
assert.equal(b0(true,p,[],false),true);assert.equal(b0(true,p,full,true),true);assert.equal(b0(true,p,missing,true),undefined);
assert.equal(b0(true,p,next(list(a.map((v,i)=>i===1?{...v,name:'wrong'}:v))),true),undefined);
for(const source of [r,s]){const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});assert.equal(result.status,0,result.stderr)}
console.log(JSON.stringify({nativeExactPublishedConverterAndGuard:true,splitOwners:true,knownFullSame:true,partialVerifiedPeersRetained:true,unknownAndNullSeparated:true,oldGhost:true,newGhostRejected:true,legacyNonObservedRetained:true,sourceInverse:true,productionWrites:0}));
