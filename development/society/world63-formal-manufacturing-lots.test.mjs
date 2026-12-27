import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {captureFormalManufacturing,deriveFormalManufacturingReceipt} from './world63-formal-manufacturing.mjs';
import {prepareFormalLot,reserveFormalLot,inspectFormalLot,stageFormalLotShipment,finishFormalLotShipment,releaseFormalLot,viewFormalManufacturingLots} from './world63-formal-manufacturing-lots.mjs';
const id='test-operator',inspector='test-inspector',spot={room:'district-0-7:1',x:120,y:80},atWork=(f,r)=>r.room.split(':')[0]==='district-'+f.city+'-'+f.sector;
const opt={spot,atWork};
const makeFirm=(sector,cash=1000,stock=5)=>({city:0,sector,name:'fixture-firm-'+sector,open:true,sealed:0,cash,stock,orders:0,staff:[]});
const worker=(cid,role)=>({cid,generation:1,firm:7,role,energy:80,work:{done:false,elapsed:0,last:10000}});
function world(){const s={now:10000,tick:1,treasury:10,firms:[],npcs:[],people:{[id]:worker('fixture-cid-0',0),[inspector]:worker('fixture-cid-2',2)}};s.firms[7]=makeFirm(7);s.firms[7].staff=[id,inspector];s.firms[8]=makeFirm(8);s.firms[6]=makeFirm(6);return s}
function makeLot(s,request='produce',received=false){
 const f=s.firms[7],raw=s.firms[8],p=s.people[id],o={firmIndex:7,role:0,actor:{kind:'player',id},sourceIndex:received?null:8,sourceMode:received?'received-material':'local-stock'};
 if(received)f.material=2;
 const pre=prepareFormalLot(s,id,7,request,opt),before=captureFormalManufacturing(s,o);
 assert.equal(pre.ok,true);
 if(received){f.material--;f.cash-=2+12}else{raw.stock--;raw.cash+=30;raw.orders++;f.cash-=32+12}
 f.stock+=2;f.tuned=false;p.work.done=true;p.work.escrow=12;p.energy-=10;s.treasury+=2;
 const r=deriveFormalManufacturingReceipt(before,captureFormalManufacturing(s,o),{operationId:request,expectedPay:12});
 const out=reserveFormalLot(s,id,7,pre,r,opt);assert.equal(out.ok,true);return out.lotId
}
function shipment(s,lotId){
 const f=s.firms[7],buyer=s.firms[6],p=s.people[id],o={firmIndex:7,role:0,actor:{kind:'player',id},sourceIndex:6,sourceMode:'shipment'};
 const stage=stageFormalLotShipment(s,id,7,lotId,opt);assert.equal(stage.ok,true);
 const before=captureFormalManufacturing(s,o);
 f.stock--;f.cash+=30;f.orders++;buyer.stock+=2;buyer.cash-=32;buyer.tuned=false;s.treasury+=2;p.work.delivered=true;
 const r=deriveFormalManufacturingReceipt(before,captureFormalManufacturing(s,o),{operationId:'ship',expectedPay:0,kind:'shipment'});
 assert.equal(finishFormalLotShipment(s,stage,r).ok,true)
}
test('actual produced units shift from existing aggregate stock to a persistent held batch; no invented upstream lot or wages',()=>{const s=world(),f=s.firms[7],lot=makeLot(s);assert.equal(f.stock,5);assert.equal(f.cash,956);assert.equal(s.firms[8].stock,4);assert.equal(s.firms[8].cash,1030);assert.equal(s.people[id].work.escrow,12);const r=viewFormalManufacturingLots(f);assert.equal(r.heldUnits,2);assert.equal(r.lots[0].status,'pending');assert.equal(r.lots[0].upstreamBatchVerified,false);assert.equal(f.formalManufacturingLots[0].raw.upstreamBatchId,null);assert.equal(stageFormalLotShipment(s,id,7,lot,opt).reason,'independent-quality-not-passed');assert.equal(inspectFormalLot(s,id,7,lot,16,opt).ok,false)});
test('independent actual role2 checks held lot and reserves existing wage, then actual downstream shipment and remaining release conserve total stock',()=>{const s=world(),lot=makeLot(s);assert.equal(inspectFormalLot(s,inspector,7,lot,16,opt).ok,true);const f=s.firms[7];assert.equal(f.cash,940);assert.equal(s.people[inspector].work.escrow,16);assert.equal(s.people[inspector].energy,70);assert.equal(inspectFormalLot(s,inspector,7,lot,16,opt).ok,false);shipment(s,lot);assert.equal(f.stock,5);assert.equal(f.cash,970);assert.equal(s.firms[6].cash,968);assert.equal(s.firms[6].stock,7);assert.deepEqual([f.formalManufacturingLots[0].held,f.formalManufacturingLots[0].shipped],[1,1]);assert.equal(releaseFormalLot(s,inspector,7,lot,opt).ok,true);assert.equal(f.stock,6);assert.deepEqual([f.formalManufacturingLots[0].held,f.formalManufacturingLots[0].shipped,f.formalManufacturingLots[0].released],[0,1,1]);assert.equal(releaseFormalLot(s,inspector,7,lot,opt).ok,false);assert.ok(!JSON.stringify(viewFormalManufacturingLots(f)).includes('fixture-cid'))});
test('already paid received material not charged twice, source proof explicitly lacks raw batch id',()=>{const s=world(),f=s.firms[7],lot=makeLot(s,'received',true);assert.equal(f.cash,986);assert.equal(f.material,1);assert.equal(s.firms[8].cash,1000);const l=f.formalManufacturingLots[0];assert.equal(l.id,lot);assert.equal(l.raw.mode,'received-material');assert.equal(l.raw.purchase,0);assert.equal(l.raw.upstreamBatchVerified,false)});
test('wrong site, missing CID, malformed generation, unrelated role or counterfeit measured production denied',()=>{const s=world();assert.equal(prepareFormalLot(s,id,7,'wrong',{...opt,spot:{...spot,room:'street'}}).ok,false);delete s.people[id].cid;assert.equal(prepareFormalLot(s,id,7,'wrong',opt).ok,false);s.people[id].cid='fixture-cid-0';s.people[id].generation=0;assert.equal(prepareFormalLot(s,id,7,'wrong',opt).ok,false);s.people[id].generation=1;const p=prepareFormalLot(s,id,7,'forged',opt);s.people[id].work.done=true;assert.equal(reserveFormalLot(s,id,7,p,{formal:false},opt).ok,false);assert.equal(s.firms[7].stock,5)});
test('existing CID without generation defaults to one in production evidence, no saved identity writes, same CID cannot independently inspect',()=>{const s=world();delete s.people[id].generation;const lot=makeLot(s);assert.equal(s.firms[7].formalManufacturingLots[0].operator.generation,1);assert.equal(s.people[id].generation,undefined);s.people[inspector].cid=s.people[id].cid;assert.equal(inspectFormalLot(s,inspector,7,lot,16,opt).ok,false)});
test('fake/tampered inspection evidence cannot release or ship stock',()=>{const s=world(),lot=makeLot(s),l=s.firms[7].formalManufacturingLots[0];l.status='passed';l.inspection={cid:'fixture-cid-2',generation:1,role:2};assert.equal(stageFormalLotShipment(s,id,7,lot,opt).ok,false);assert.equal(releaseFormalLot(s,inspector,7,lot,opt).ok,false);assert.equal(s.firms[7].stock,5)});
test('native existing society wage trigger credits exactly once after separate eligible formal full-shift settlement; escrow and batch unchanged by replay',()=>{const s=world(),lot=makeLot(s);assert.equal(inspectFormalLot(s,inspector,7,lot,16,opt).ok,true);const db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=COALESCE((SELECT version FROM society_world WHERE singleton=1),0)+1;SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991);END;CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor;END;`);s.people[inspector].work.elapsed=4*3600000;db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));db.prepare('INSERT INTO bank_accounts VALUES(?,100,0)').run(inspector);const pay=()=>{if(db.prepare('SELECT 1 FROM society_receipts WHERE actor=? AND request_id=?').get(inspector,'pay-1'))return 'replay';const row=db.prepare('SELECT * FROM society_world').get(),state=JSON.parse(row.body),p=state.people[inspector];assert.equal(p.work.done,true);assert.equal(p.work.elapsed,4*3600000);assert.equal(p.work.escrow,16);const earned=p.work.escrow;p.work=null;db.exec('BEGIN');db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(inspector,'pay-1','pay',earned,row.version+1,state.now);db.prepare('UPDATE society_world SET version=?,body=?').run(row.version+1,JSON.stringify(state));db.exec('COMMIT');return earned};assert.equal(pay(),16);assert.equal(pay(),'replay');assert.equal(db.prepare('SELECT deposit FROM bank_accounts').get().deposit,116);const state=JSON.parse(db.prepare('SELECT body FROM society_world').get().body);assert.equal(state.firms[7].formalManufacturingLots[0].held,2);assert.equal(state.firms[7].cash,940);db.close()});

test('public lot number is server assigned and never echoes the private command request identifier',()=>{const s=world(),lot=makeLot(s,'private-request-fixture');assert.ok(/^lot:7:10000:1$/.test(lot));assert.ok(!JSON.stringify(viewFormalManufacturingLots(s.firms[7])).includes('private-request-fixture'))});

test('ordinary technology output is measured but never eligible as a certified lot, even if the count is three',()=>{
 for(const level of [1,2]){
  const s=world(),f=s.firms[7],raw=s.firms[8],p=s.people[id];
  f.innovation={level};
  const o={firmIndex:7,role:0,actor:{kind:'player',id},sourceIndex:8,ordinaryUpgradedLine:true};
  const plan=prepareFormalLot(s,id,7,'ordinary',opt),before=captureFormalManufacturing(s,o);
  const ordinary={operationId:'ordinary',expectedPay:12};
  raw.stock--;raw.cash+=30;raw.orders++;f.cash-=32+12;
  f.stock+=2+level;f.tuned=false;p.work.done=true;p.work.escrow=12;p.energy-=10;s.treasury+=2;
  const after=captureFormalManufacturing(s,o),receipt=deriveFormalManufacturingReceipt(before,after,ordinary);
  assert.equal(receipt.technologyOutput,level);assert.equal(receipt.output,2+level);
  assert.equal(deriveFormalManufacturingReceipt(before,{...after,technologyOutput:0},ordinary),null);
  assert.equal(reserveFormalLot(s,id,7,plan,receipt,opt).ok,false);
  const certified=world();certified.firms[7].innovation={level};
  makeLot(certified);
  assert.equal(certified.firms[7].formalManufacturingLots[0].units,2)
 }
});
