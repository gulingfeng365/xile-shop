import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hash} from './worker.mjs';
import {isolatedNationalRailOrders,nationalRailTariffBytes,nationalRailTicketFixtureSchema} from './world63-national-rail-orders-isolated.mjs';
import {terminals,connections} from '../../site/city2d-hubs.js';
import {blockKey} from '../../site/city2d-grid.js';

const initial=1700000000000,period=60000,epoch='national-initial-world.formal.v1';
const hex=x=>Buffer.from(x).toString('hex');
async function setup(t){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec('PRAGMA foreign_keys=ON');
 for(const f of ['database/schema.sql','database/migrations/youdan-bank.sql','database/migrations/city2d-society.sql'])
  db.exec(readFileSync(new URL('../../'+f,import.meta.url),'utf8'));
 const run=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a);
 db.exec(nationalRailTicketFixtureSchema);
 const user=['rider','stranger','rail-office'];
 const tokens={};
 for(const uid of user){
  run("INSERT INTO users VALUES (?,?,'salt','hash',1000,'fixture')",uid,uid);
  run("INSERT INTO bank_accounts VALUES (?,?,?,0,'fixture')",uid,500,'card-'+uid);
  tokens[uid]=crypto.randomUUID();
  run("INSERT INTO sessions VALUES(?,?,'2099-01-01','fixture')",await hash(tokens[uid]),uid);
 }
 tokens.reopen=crypto.randomUUID();
 run("INSERT INTO sessions VALUES(?,'rider','2099-01-01','fixture')",await hash(tokens.reopen));
 const clock={protocol:'world63-dual-phase-v1',worldMs:initial, motionMs:7_000,paused:false,rate:1.5,revision:1};
 const head=(v)=>run(`INSERT INTO society_world VALUES (1,?,?) ON CONFLICT(singleton) DO UPDATE SET version=excluded.version,body=excluded.body`,
  v,JSON.stringify({now:clock.worldMs}));
 run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,1,?)",epoch,initial-500);head(1);
 const [finance,office,rogue]=await Promise.all(Array.from({length:3},()=>crypto.subtle.generateKey('Ed25519',true,['sign','verify'])));
 const stationKey=hex(await crypto.subtle.exportKey('raw',office.publicKey));
 const financeKey=hex(await crypto.subtle.exportKey('raw',finance.publicKey));
 const [from,to]=connections.find(x=>x.name==='G102').path,route={line:'G102',from,to};
 const stat=terminals.find(x=>x.name===from),station='metro-'+blockKey(stat.i,stat.j);
 const gate=(operator='rail-office',rev=1)=>run('INSERT INTO r91_rail_station_operator VALUES (?,?,?,?,?,?,NULL)',
  station,operator,rev,stationKey,initial-500,initial+period*3);
 async function tariff({signer=finance,amount=25,origin=from,dest=to,start=initial,end=initial+period,id='approved-fixture',line='G102',
    officeRevision=1,operator='rail-office',mutate}={}){
  const manifest={line,from:origin,to:dest,station,operator_uid:operator,operator_revision:officeRevision,tariff_id:id,tariff_revision:1,
   bank_units:amount,starts_ms:start,ends_ms:end,approved_ms:start-1};
  const bytes=nationalRailTariffBytes(manifest);
  const [officeSig,financeSig]=await Promise.all([office,signer].map(k=>crypto.subtle.sign('Ed25519',k.privateKey,bytes).then(hex)));
  const d=await hash(JSON.stringify([Array.from(bytes),officeSig,financeSig]));
  if(mutate)mutate(manifest);
  run('INSERT INTO r91_rail_approved_tariff VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,1,manifest.line,manifest.from,manifest.to,station,
   operator,officeRevision,manifest.bank_units,manifest.starts_ms,manifest.ends_ms,manifest.approved_ms,d,officeSig,financeSig);
  return d;
 }
 const server=isolatedNationalRailOrders({db,clock:()=>({...clock}),financeKey,wallNow:()=>initial});
 const send=(who,params={},method='GET')=>server.fetch(new Request('https://example.invalid/api/world/world63/society?'+new URLSearchParams({...route,...params}),
   {method,...(tokens[who]?{headers:{cookie:'__Host-xile_session='+tokens[who]}}:{})}));
 const read=async(who,params,method)=>(await send(who,params,method)).json();
 function order(id,tariffName,approval,money,version,owner='rider'){
  const scope={id,tariffName,approval,money,version,owner,request:'buy-'+id,debit:'debit-'+id,credit:'credit-'+id,service:'G102-formal-test-run'};
  run('INSERT INTO r91_rail_single_order VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,owner,'cid-'+owner,2,epoch,initial-500,
   scope.request,scope.service,1,route.line,from,to,clock.worldMs+120000,clock.worldMs,station,'rail-office',
   tariffName,1,approval,money,version,scope.debit,scope.credit);
  return scope;
 }
 const writeReceipt=(o,mov)=>run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',
  mov==='debit'?o.owner:'rail-office',o[mov],
  JSON.stringify({type:'railSingleTicketBook',mov,order:o.id,service:o.service,owner:o.owner,operator:'rail-office',approval:o.approval,request:o.request}),
  mov==='debit'?-o.money:o.money,o.version,clock.worldMs);
 return {db,run,get,route,clock,head,gate,rogue,tariff,station,read,send,order,writeReceipt};
}
test('actual G102 direction quotes only the configured station account and matching two signed approvals',async t=>{
 const f=await setup(t);
 const no={status:'approved-fare-unavailable',quote:null};
 assert.deepEqual(await f.read('rider',{amount:1}),no);
 assert.equal((await f.send('anonymous')).status,401);
 assert.equal((await f.send('rider',{},'POST')).status,405);
 f.gate();
 await f.tariff({signer:f.rogue,start:initial-10,end:initial+1,id:'unapproved'});
 assert.deepEqual(await f.read('rider'),no);
 f.clock.worldMs++;
 await f.tariff({amount:11,start:initial+1,end:initial+20,id:'tampered',mutate:m=>{m.bank_units=1}});
 assert.deepEqual(await f.read('rider'),no);
 f.clock.worldMs+=19;
 await f.tariff({start:initial+20,id:'approved'});
 const shown=await f.read('rider',{amount:1,operator_uid:'stranger'});
 assert.equal(shown.status,'approved-fare');
 assert.equal(shown.quote.amount,25);
 assert.equal(shown.quote.station,f.station);
 assert.equal(shown.quote.purchaseAvailable,false);
 assert.deepEqual(await f.read('rider',{from:f.route.to,to:f.route.from}),no);
 assert.deepEqual(await f.read('rider',{line:'K102'}),no);
 await f.tariff({line:'K102',amount:19,start:initial+20,id:'separately-approved-k102'});
 assert.equal((await f.read('rider',{line:'K102'})).quote.amount,19);
 const g101=connections.find(x=>x.name==='G101'),dest=g101.path.find(n=>n!==f.route.from);
 assert.deepEqual(await f.read('rider',{line:'G101',to:dest}),no);
 await f.tariff({line:'G101',dest,amount:33,start:initial+20,id:'separately-approved-g101'});
 assert.equal((await f.read('rider',{line:'G101',to:dest})).quote.amount,33);
 f.run("UPDATE bank_accounts SET frozen=1 WHERE user_id='rail-office'");
 assert.deepEqual(await f.read('rider'),no);
 f.run("UPDATE bank_accounts SET frozen=0 WHERE user_id='rail-office'");
 assert.equal((await f.read('rider')).status,'approved-fare');
 await f.tariff({start:initial+25,id:'overlap'});f.clock.worldMs=initial+25;
 assert.deepEqual(await f.read('rider'),no);
 f.clock.worldMs=initial+period;
 assert.deepEqual(await f.read('rider'),no);
 assert.equal(f.get("SELECT count(*) n FROM r91_rail_single_order").n,0);
 assert.equal(f.get('SELECT SUM(deposit) value FROM bank_accounts').value,1500);
});
test('only own immutable single order with paired society-bank receipts is displayed, even after sales go away',async t=>{
 const f=await setup(t);f.gate();
 const approval=await f.tariff({id:'fixture-approval'});
 const ref=f.order('order-test-1','fixture-approval',approval,25,2);
 assert.deepEqual(await f.read('rider',{order:ref.id}),{order:null});
 f.db.exec('SAVEPOINT incomplete');
 f.writeReceipt(ref,'debit');f.head(2);
 assert.deepEqual(await f.read('rider',{order:ref.id}),{order:null},'debit alone does not prove a complete transaction');
 f.db.exec('ROLLBACK TO incomplete; RELEASE incomplete; BEGIN IMMEDIATE');
 // Complete a future authorized same-batch positive/negative settlement,
 // intentionally with synthetic fixture funds and the real bank trigger.
 f.writeReceipt(ref,'debit');f.writeReceipt(ref,'credit');f.head(2);
 f.db.exec('COMMIT');
 const shown=await f.read('rider',{order:ref.id});
 assert.equal(shown.order.status,'paid-order-record');
 assert.equal(shown.order.paid,25);
 assert.equal(shown.order.count,1);
 assert.equal(shown.order.boardingAuthorized,false);
 assert.deepEqual(await f.read('reopen',{order:ref.id}),shown);
 assert.deepEqual(await f.read('stranger',{order:ref.id,uid:'rider'}),{order:null});
 f.run("UPDATE bank_accounts SET frozen=1 WHERE user_id='rail-office'");
 f.clock.worldMs=initial+period;
 assert.equal((await f.read('rider')).quote,null);
 assert.deepEqual(await f.read('rider',{order:ref.id}),shown);
 assert.throws(()=>f.run("UPDATE r91_rail_single_order SET bank_units=1"),/immutable rail order/);
 assert.deepEqual(f.db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all().map(x=>[x.user_id,x.deposit]),
  [['rail-office',525],['rider',475],['stranger',500]]);
 assert.equal(f.get('SELECT SUM(deposit) value FROM bank_accounts').value,1500);
});
