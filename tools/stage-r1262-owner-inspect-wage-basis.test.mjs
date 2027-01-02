import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {stageR1262OwnerInspectWageBasis,ownerInspectWageBasis} from './stage-r1262-owner-inspect-wage-basis.mjs';
const src=readFileSync(process.argv[2],'utf8'),candidate=stageR1262OwnerInspectWageBasis(src);
assert.throws(()=>stageR1262OwnerInspectWageBasis(candidate));
assert.throws(()=>stageR1262OwnerInspectWageBasis(src+' '));
assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:candidate,encoding:'utf8'}).status,0);
const extract=(s,a,b)=>{const start=s.indexOf(a);assert.ok(start>=0);const end=s.indexOf(b,start);assert.ok(end>start);return s.slice(start,end)};
const sanitize=s=>new Function('Ye','return '+extract(s,'Ot=t=>',',xt=').slice(3))({test:'known failure'});
const view=s=>new Function(extract(s,'function s(r){','async function go(op)')+';return s;')();
const before=sanitize(src),after=sanitize(candidate),oldView=view(src),newView=view(candidate);
const raw={ok:true,adultVerified:true,budgetPlan:12,actualCash:99,cid:'private-fixture',currentFormalWageQuote:12,approvedFormalBudget:99};
assert.deepEqual(after(raw),{ok:true,adultVerified:true,currentFormalWageQuote:null,approvedFormalBudget:null,authorizesEmployment:false,authorizesPay:false});
assert.deepEqual(before(raw),{ok:true,adultVerified:true,authorizesPay:false});
for(const x of [{ok:false,code:'test'},{ok:true},{ok:true,appointmentConfirmed:true},{ok:true,contractClosed:true,replayed:true}]){
 assert.deepEqual(after(x),before(x));assert.equal(newView(after(x)),oldView(before(x)));
}
assert.match(newView(after(raw)),/工资报价与正式预算未核实.*不授权新聘或支付/);
const inspect=x=>extract(x,'async function lt(t,e,o){','var Re=');
const p=ownerInspectWageBasis[0];
assert.ok(inspect(src).includes(p.old));assert.ok(inspect(candidate).includes(p.replacement));
assert.equal(inspect(candidate).replace(p.replacement,p.old),inspect(src));
for(const pair of [['async function dt(t,e,o){','async function ct(t,e,o){'],['async function ct(t,e,o){','async function lt(t,e,o){'],['function Tt({authorize:t}={}){','return _t(Lt);']])assert.equal(extract(candidate,...pair),extract(src,...pair));
console.log('actual private inspect inverse, syntax, redacted metadata/label, existing run/cleanup/status exact PASS');
