import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {dealerTransactionReadiness,mountOriginalDealerReadiness} from '../../site/city2d-dealer-readiness.js';
import {composeOriginalDealerReadiness} from './r862-dealer-readiness-composer.mjs';
import bankOwner from '../../site/_worker.js';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const hash=x=>createHash('sha256').update(x).digest('hex');
const fixture=JSON.parse(read('./r862-original-dealer-ready.json'));
function societyData(account=null,city=17){
 const firms=[];firms[city*12+8]={city,sector:8,open:true,sealed:false};
 return {account,paused:false,me:{caravan:null},firms};
}
test('no account, frozen, unavailable dealer, invalid price, old title or insufficient funds never enable purchase',()=>{
 const city=17,d=societyData(),ok={deposit:100,frozen:0};
 assert.equal(dealerTransactionReadiness(d,city,80).reason,'bank-missing');
 d.account=ok;assert.equal(dealerTransactionReadiness(d,city,80).ready,true);
 assert.equal(dealerTransactionReadiness(d,city,101).shortfall,1);
 assert.equal(dealerTransactionReadiness(d,city,0).ready,false);
 assert.equal(dealerTransactionReadiness({...d,paused:true},city,80).reason,'paused');
 assert.equal(dealerTransactionReadiness({...d,me:{caravan:{plate:'fixture'}}},city,80).reason,'already-titled');
 assert.equal(dealerTransactionReadiness({...d,account:{...ok,frozen:1}},city,80).reason,'bank-frozen');
 assert.equal(dealerTransactionReadiness({...d,account:{deposit:-1,frozen:0}},city,80).reason,'bank-unverified');
 d.firms[city*12+8].sealed=true;assert.equal(dealerTransactionReadiness(d,city,80).reason,'dealer-unavailable');
 d.firms[city*12+8]={city:18,sector:8,open:true};assert.equal(dealerTransactionReadiness(d,city,80).ready,false);
});
test('actual bank and navigation buttons only use original same-origin bank and scoped city/sector navigation or a read refresh',()=>{
 const body=[],visits=[];let active=true,current=true,refreshes=0;
 const el=(root,tag,textContent='')=>{const x={tag,textContent,children:[],attrs:{},events:{},
  setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this.events[k]=fn}};root.push(x);return x};
 const card=(name,detail)=>{const children=[];body.push({name,detail,children});return children};
 const button=(root,label,fn)=>{const x=el(root,'button',label);x.onclick=fn;return x};
 const data=societyData();
 const view=mountOriginalDealerReadiness({data,city:17,card,el,button,visit:(...args)=>visits.push(args),refresh:()=>refreshes++,active:()=>active,current:()=>current});
 assert.equal(view.canPay(80),false);
 const [status,bank,nav,refresh,note]=body[0].children;
 assert.match(status.textContent,/尚未开户/);assert.equal(bank.href,'/bank');assert.equal(bank.rel,'noopener noreferrer');
 const e={prevented:false,preventDefault(){this.prevented=true}};
 bank.events.click(e);assert.equal(e.prevented,false);
 nav.onclick();assert.deepEqual(visits,[[17,8]]);refresh.onclick();assert.equal(refreshes,1);
 assert.match(note.textContent,/家庭成员共享、驾照和自动购车/);
 current=false;nav.onclick();refresh.onclick();bank.events.click(e);
 assert.deepEqual(visits,[[17,8]]);assert.equal(refreshes,1);assert.equal(e.prevented,true);
 current=true;active=false;nav.onclick();refresh.onclick();assert.equal(refreshes,1);
});
test('candidate exact gzip and source-only inverse preserve original society routes and 2500万 planning panel',()=>{
 const src=gunzipSync(Buffer.from(fixture.candidateGzip,'base64')).toString('utf8');
 assert.equal(hash(src),fixture.candidateSha);assert.equal(hash(Buffer.from(fixture.candidateGzip,'base64')),fixture.candidateGzipSha);
 assert.match(src,/全国家庭私家车需求参考（模型）/);assert.match(src,/导航至本城实际车行/);
 assert.match(src,/type,label,price.*registerCar.*rentCar/);
 const original=read('../../site/city2d-society.js');
 const a=composeOriginalDealerReadiness(original,hash(original));assert.equal(a.edits,8);assert.equal(a.unchangedServer,true);
 assert.throws(()=>composeOriginalDealerReadiness(original,'0'.repeat(64)));
 const parent=process.env.XILE_R862_DEALER_ASSET;
 if(parent){const p=readFileSync(parent,'utf8'),x=composeOriginalDealerReadiness(p,fixture.parentSha);assert.equal(x.sha256,fixture.candidateSha);assert.equal(x.source,src)}
});
test('original bank HTTP on isolated actual native schema: authenticated open, deposit, freeze, unfreeze, no cross-user or duplicate effects',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON');db.exec(read('../../database/schema.sql'));
 const schema=fixture.actualBankSchema;
 for(const type of ['table','index','trigger'])for(const r of schema.filter(x=>x.type===type))db.exec(r.sql);
 const uid='isolated-dealer-A',other='isolated-dealer-B',token='isolated-dealer-session-a',origin='https://dealer-fixture.invalid';
 for(const [u,m] of [[uid,1000],[other,900]])db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(u,u,'isolated','isolated',m,'2000-01-01');
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(hash(token),uid,'2999-01-01','2000-01-01');
 db.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(other,500,'isolated-other-card',0,'2000-01-01');
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async()=>db.prepare(q).get(...args)??null,
  all:async()=>({results:db.prepare(q).all(...args),success:true,meta:{}}),
  run:async()=>({success:true,meta:db.prepare(q).run(...args),results:[]})});
 const d1={prepare:q=>stmt(q),async batch(stmts){
  db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/^\s*(?:SELECT|WITH)\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:
   {success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}
 }};
 const env={XILE_DB:d1,ASSETS:{fetch(){return new Response(null,{status:404})}}};
 const call=async(body=null,headers={})=>{
  const r=await bankOwner.fetch(new Request(origin+'/api/bank',{headers:{origin,'Content-Type':'application/json',cookie:'__Host-xile_session='+token,...headers},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{waitUntil(){},passThroughOnException(){}});return [r.status,await r.json()]
 };
 const account=()=>db.prepare('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?').get(uid)??null;
 const data=societyData();
 assert.equal((await call())[1].card,null);assert.equal(account(),null);assert.equal(dealerTransactionReadiness(data,17,80).ready,false);
 assert.equal((await call({action:'open',requestId:randomUUID()},{origin:'https://different.invalid'}))[0],403);
 assert.equal(account(),null);
 assert.equal((await call({action:'open',requestId:randomUUID()},{cookie:''}))[0],401);
 const open={action:'open',requestId:randomUUID()};
 assert.equal((await call(open))[0],200);assert.equal((await call(open))[0],200);
 data.account=account();assert.equal(dealerTransactionReadiness(data,17,80).ready,false);
 const deposit={action:'deposit',amount:150,requestId:randomUUID()};
 assert.equal((await call(deposit))[0],200);assert.equal((await call(deposit))[0],200);
 data.account=account();assert.equal(data.account.deposit,150);assert.equal(dealerTransactionReadiness(data,17,80).ready,true);
 assert.equal((await call({action:'freeze',requestId:randomUUID()}))[0],200);
 data.account=account();assert.equal(dealerTransactionReadiness(data,17,80).ready,false);
 assert.equal((await call({action:'unfreeze',requestId:randomUUID()}))[0],200);
 data.account=account();assert.equal(dealerTransactionReadiness(data,17,80).ready,true);
 assert.equal((await call())[1].deposit,150);
 assert.equal(db.prepare('SELECT balance FROM users WHERE id=?').get(uid).balance,850);
 assert.equal(db.prepare('SELECT count(*) n FROM bank_events WHERE user_id=?').get(uid).n,4);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(other).deposit,500);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,0);
});
