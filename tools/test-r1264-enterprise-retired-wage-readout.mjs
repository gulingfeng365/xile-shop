// Pure source check: use original immutable packed entry, not game runtime.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {stageEnterprise,stageCity,originalEntrySHA} from './stage-r1264-enterprise-retired-wage-readout.mjs';
const entry=readFileSync(process.argv[2],'utf8');
assert.equal(createHash('sha256').update(entry).digest('hex'),originalEntrySHA);
const get=name=>{const m=[...entry.matchAll(/"(\/[^"]+\.js)":"(H4sI[^"]+)"/g)].filter(x=>x[1]===name);assert.equal(m.length,1);return gunzipSync(Buffer.from(m[0][2],'base64')).toString('utf8')};
const original=get('/city2d-enterprise.js'), candidate=stageEnterprise(original);
stageCity(get('/city2d.js'));
function renderer(s){const a=s.indexOf('export function shopStaffingReviewLines('),b=s.indexOf('// Public-clock time is distinct',a);assert.ok(a>=0&&b>a);return new Function(s.slice(a,b).replace('export function','function')+';return shopStaffingReviewLines')()}
const old=renderer(original),next=renderer(candidate);
const fixture={source:'owner-recorded-enterprise-books-v1',readOnly:true,status:'recorded-closed-period',observedWindow:7,revenue:314,recordedWages:12,otherCosts:2,recordedNetProfit:300,recordedSales:23,roleReference:{title:'legacy',wagePerShift:12},profitReferenceShifts:25,recommendation:'review-capacity-after-budget-confirmation'};
const oldLines=old(fixture),lines=next(fixture);
assert.ok(oldLines.some(x=>x.includes('25 个参考工班')));
assert.ok(!lines.some(x=>x.includes('25 个')||x.includes('legacy')));
assert.ok(lines.some(x=>x.includes('工资过账 12'))&&lines.some(x=>x.includes('P0-PLN 新制正式雇主报价')));
assert.deepEqual(next({...fixture,readOnly:false}),[]);
assert.deepEqual(next({...fixture,status:'no-recorded-closed-period'}),old({...fixture,status:'no-recorded-closed-period'}));
assert.ok(!next({...fixture,roleReference:null,profitReferenceShifts:null}).some(x=>x.includes('折班参考已废止')));
assert.ok(candidate.includes("add('原工资支出记账 · 扣企业余额12联邦币（非新版岗位工资）','payWages');"));
assert.throws(()=>stageEnterprise(original+' '));assert.throws(()=>stageCity(get('/city2d.js')+' '));
console.log('exact leaf hashes, unique anchors, inverse, stale-reference and real posting preservation PASS');
