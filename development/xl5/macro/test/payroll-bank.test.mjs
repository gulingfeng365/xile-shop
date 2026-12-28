import test from 'node:test';
import assert from 'node:assert/strict';
import {bankPreview} from '../fixtures/payroll-bank.mjs';

const fixture=()=>({
  district:'XL5',worldMs:1770000000000,
  // A working parent, an adult on rotation, a minor, a retiree, a substitute.
  flags:new Uint8Array([4,4,1,2,0]),
  records:new Uint32Array([480600*64+44,0,0,0,17215*64+1]),
  charges:new Uint32Array([96120,0,0,0,3443]),
  opening:new Uint32Array([250000,250000,0,120100,102000]),
  firms:[100000,155000,150000,92815].map(gross=>({gross,opening:gross+2345}))
});

test('personal net pay and withholding balance the employers, family bills do not reissue pay',async()=>{
  const q=fixture();
  await bankPreview(q,({db,run,staff,employer,balance,request,withheld})=>{
    const first=run();
    assert.equal(first.replay,false);
    assert.equal(first.paid,2);assert.equal(first.unchanged,2);
    assert.equal(first.net,398252);assert.equal(first.shifts,45);
    for(let i=0;i<4;i++)assert.equal(balance(employer(i)),2345);
    assert.equal(balance(withheld),99563);
    assert.deepEqual([0,1,2,3,4].map(i=>balance(staff(i))),[634480,250000,undefined,120100,115772]);
    const history=db.prepare('SELECT * FROM society_receipts WHERE request_id=? AND actor=?');
    const wage=history.get(request,staff(0));
    assert.equal(wage.delta,384480);
    assert.deepEqual(JSON.parse(wage.command),{type:'xl5_macro_wage',unit:'cent-v2',gross:480600,shifts:44,withheld:96120});
    for(const i of [1,2,3])assert.equal(history.get(request,staff(i)),undefined);
    const bill=db.prepare("INSERT INTO society_receipts VALUES(?,'xl5_macro_food','{}',?,2,?)");
    const count=()=>db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n;
    assert.throws(()=>bill.run(staff(2),-1200,q.worldMs+1),/society_bank/);
    db.exec('BEGIN IMMEDIATE');
    bill.run(staff(0),-1200,q.worldMs+1);
    bill.run(employer(0),1200,q.worldMs+1);
    db.exec('UPDATE society_world SET version=2 WHERE singleton=1 AND version=1;COMMIT');
    assert.equal(count(),9);
    assert.deepEqual(run(),{...first,replay:true});
    assert.equal(count(),9);
    assert.equal(balance(staff(0)),633280);assert.equal(balance(staff(1)),250000);
    assert.equal(balance(employer(0)),3545);
    q.records[0]++;assert.throws(run,/conflict/);
    assert.equal(count(),9);
  });
});

test('frozen payee rolls back every firm and earlier wage, a later retry pays once',async()=>{
  const q=fixture();
  await bankPreview(q,({db,run,staff,employer,balance,withheld})=>{
    const freeze=db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?');
    freeze.run(1,staff(4));
    assert.throws(run,/society_bank/);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,0);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM society_world').get().n,0);
    assert.equal(balance(staff(0)),250000);assert.equal(balance(withheld),0);
    for(let i=0;i<4;i++)assert.equal(balance(employer(i)),q.firms[i].opening);
    freeze.run(0,staff(4));
    assert.equal(run().replay,false);assert.equal(run().replay,true);
    assert.equal(balance(staff(4)),115772);
  });
});

test('reject insufficient payer cash, divergence, unworked wages and minor wages',async()=>{
  for(const [edit,error] of [
    [q=>q.firms[2].opening=1,/society_bank/],
    [q=>q.firms[0].gross++,/unbalanced payroll/],
    [q=>q.records[1]=64,/no time worked/],
    [q=>q.charges[0]=480601,/invalid earned pay/],
    [q=>q.records[2]=65,/minor payroll/]
  ]){
    const q=fixture();edit(q);
    await assert.rejects(bankPreview(q,({run,db})=>{
      try{run()}finally{assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,0)}
    }),error);
  }
});
