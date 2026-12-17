import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {create,advance} from './model.mjs';
import {sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {localDay} from '../../site/city2d-leisure.js';

const idx=181,midnight=16*3600_000,day=86400_000;
const first=midnight+16*3600_000,second=first+day;
const student=s=>s.npcs[idx].students.self;
const period=s=>student(s).coursework[0];
test('the same existing student keeps yesterday’s credit and earns only one classroom credit the next local game day',
 {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const temp=mkdtempSync(join(tmpdir(),'xile-pilot-next-day-')),file=join(temp,'trial.sqlite'),handles=[];
 const open=()=>{const env=sandbox(file);handles.push(env);return env};
 t.after(()=>{for(const e of handles)if(e.db.isOpen)e.db.close();rmSync(temp,{force:true,recursive:true})});
 const state=create(first-1),n=state.npcs[idx];
 n.energy=95;n.students={self:{school:54,mastery:30,diplomas:[],attend:0,
  coursework:{0:{school:54,attend:1,read:0,review:0,practice:0,lastDay:0}}}};
 advance(state,first);
 assert.equal(period(state).attend,2);
 assert.equal(period(state).lastDay,localDay(first));
 const yesterday=structuredClone(student(state));
 const a=open();a.XILE_DB.batch(writeState(a.XILE_DB,state,1));a.db.close();
 const b=open(),before=await readState(b.XILE_DB);
 const tomorrow=before.state;
 assert.deepEqual(student(tomorrow),yesterday);
 advance(tomorrow,midnight+day);
 assert.deepEqual(student(tomorrow),yesterday,'the local date change alone cannot award a classroom credit');
 advance(tomorrow,second-1);
 assert.deepEqual(student(tomorrow),yesterday,'next-day attendance waits for its own in-class time');
 advance(tomorrow,second);
 assert.equal(student(tomorrow).school,54);
 assert.equal(student(tomorrow).attend,localDay(second));
 assert.equal(localDay(second),localDay(first)+1);
 assert.equal(period(tomorrow).attend,period(state).attend+1);
 assert.equal(period(tomorrow).lastDay,localDay(second));
 assert.deepEqual(student(tomorrow).diplomas,yesterday.diplomas);
 for(const k of ['read','review','practice'])assert.equal(period(tomorrow)[k],period(state)[k]);
 const graded=structuredClone(student(tomorrow));
 b.XILE_DB.batch(writeState(b.XILE_DB,tomorrow,2,before.previous));b.db.close();
 const c=open(),after=await readState(c.XILE_DB);
 assert.equal(after.version,2);
 assert.deepEqual(student(after.state),graded);
 advance(after.state,second);
 advance(after.state,second+1);
 assert.deepEqual(student(after.state),graded,'reopening and replay do not double-credit today or yesterday');
 assert.throws(()=>advance(after.state,first),/时钟回退/);
 assert.deepEqual(student(after.state),graded,'a stale first-day clock cannot mutate the new record');
 assert.deepEqual(student((await readState(c.XILE_DB)).state),graded);
 console.log(JSON.stringify({npc:'civic-181',firstDay:localDay(first),nextDay:localDay(second),
  originalCount:1,endFirstDay:period(state).attend,endNextDay:period(tomorrow).attend}));
});
