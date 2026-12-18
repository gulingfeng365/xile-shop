import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const model=readFileSync(new URL('./model.mjs',import.meta.url),'utf8');
const attendance=readFileSync(new URL('./attendance.mjs',import.meta.url),'utf8');
const shiftMs=4*3600000;
const check=x=>{if(!x)throw new Error('rejected')};
// Execute the current reserve and completed-shift settle branches in a tiny
// harness; this is not a replacement for the Worker or SQLite atomicity test.
const reserveBlock=model.match(/case 'backup':\{([\s\S]*?)\bbreak\s*\n \}/)?.[1];
const settleBlock=attendance.match(/if\(w.done\)\{([\s\S]*?)\n \}/)?.[1];
assert.ok(reserveBlock && settleBlock);
const reserve=new Function('w','p','current','job','s','check','validFirm','canMake','supply','standby',
 'let message;'+reserveBlock);
const settle=new Function('w','f','p','shiftMs',settleBlock);
test('wage reserve consumes only the current employer and prorated return stays with that employer',()=>{
 const w={elapsed:shiftMs/2,done:false},p={energy:100,work:w,bank:100};
 const employer={cash:500,sector:0},other={cash:800},publicBudget={cash:1000},job={pay:28};
 const bind=e=>reserve(w,p,e,job,{},check,()=>true,()=>false,()=>null,['backup']);
 const underfunded={...employer,cash:27};
 assert.throws(()=>bind(underfunded),/rejected/);
 assert.deepEqual([underfunded.cash,w.done,w.escrow,p.bank],[27,false,undefined,100]);
 bind(employer);
 assert.deepEqual([employer.cash,w.escrow,p.bank,other.cash,publicBudget.cash],[472,28,100,800,1000]);
 const [earned]=settle(w,employer,p,shiftMs);
 assert.deepEqual([earned,employer.cash,p.work,p.bank,other.cash,publicBudget.cash],[14,486,null,100,800,1000]);
 assert.equal(employer.cash+earned,500);
});
