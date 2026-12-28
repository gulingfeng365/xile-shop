import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeG10IncidentCopy} from './world63-g10-incident-copy-compose.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const before='已受理，警员出勤',after='游戏事件已受理；本回执不确认警员出勤或到场。';
const fixture=q=>'/* keep other functionality */function f(check){check(true,"事件已受理");check(true,"对应条文已经变更");check(true,"当事人记录不存在");return '+q+before+q+'}';
test('only the single authorized response literal changes, both quoting forms restored exactly',async()=>{
 for(const q of ['"',"'"]){const s=fixture(q),x=await composeG10IncidentCopy(s,{parentSHA:hash(s)});assert.equal(x.main,s.replace(before,after));assert.equal(x.rollback(x.main),s);assert.equal(x.report.rollbackSHA,hash(s));assert.throws(()=>x.rollback(x.main+'foreign update'),/not this/)}
});
test('wrong parent, duplicate literal, wrong handler, and previously applied candidate fail closed',async()=>{
 const s=fixture('"');
 await assert.rejects(composeG10IncidentCopy(s,{parentSHA:'wrong'}),/wrong parent/);
 for(const [s2,error] of [[s+';"'+before+'"',/duplicate/], [s.replace('当事人记录不存在','other'),/anchor/], [s.replace(before,after),/already applied/]])await assert.rejects(composeG10IncidentCopy(s2,{parentSHA:hash(s2)}),error);
});

test('compiled Unicode literal form changes only the exact prior response and rolls back byte-for-byte',async()=>{
 const enc=s=>s.replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0').toUpperCase());
 const s=enc(fixture('"')),x=await composeG10IncidentCopy(s,{parentSHA:hash(s)});
 assert.notEqual(x.main,s);assert.equal(x.rollback(x.main),s);assert.equal(x.report.onlyReceiptLiteral,true);
});

test('bundled checked comma return receives identical single-literal replacement',async()=>{
 const s='function report(s,d){s(true,"事件已受理");return s(true,"对应条文已经变更"),s(d==="accepted","当事人记录不存在"),"'+before+'"}';
 const x=await composeG10IncidentCopy(s,{parentSHA:hash(s)});assert.equal(x.main,s.replace(before,after));assert.equal(x.rollback(x.main),s);
});
