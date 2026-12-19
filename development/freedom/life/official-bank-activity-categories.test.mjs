import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {national} from '../../../site/city2d-grid.js';
const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const at="   el(body,'h3','银行往来');",end="\n  }else{\n   if(me.suspended)";
assert.equal(source.split(at).length,2);
const render=new Function('el','body','data','world63OwnerPlay','world63ReadOnly',
 source.slice(source.indexOf(at),source.indexOf(end,source.indexOf(at))));
function list(ledger,owner,readOnly=false){
 const out=[];
 render((_,tag,label)=>{if(tag==='p')out.push(label)},null,{ledger},owner,readOnly);
 return out
}
(national?test:test.skip)('the real official self-only statement adds narrowly verified categories without sharing or changing its ledger',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [a,b]=await Promise.all([guest(env.db,157),guest(env.db,1000)]);
 const now=21600000,version=30,state=create(now);
 state.people[a.id]=newBlankPlayer();state.people[b.id]=newBlankPlayer();
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const insert=env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 insert.run('','national-initial-world.formal.v1','initial-national-world',0,1,now-2000);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const advance=env.db.prepare('UPDATE society_world SET version=? WHERE singleton=1');
 const readBalance=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?');
 const row=(who,n,delta,command)=>{
  const id='fixture-receipt-'+n;
  advance.run(n-1);
  insert.run(who.id,id,typeof command==='string'?command:JSON.stringify({request:id,...command}),delta,n,now-100+n);
  if(n<=version)advance.run(n);
 };
 row(b,19,-701,{type:'shop',price:701,firm:6});
 row(a,20,-2,{type:'shop',price:2,firm:6});
 row(a,21,-31,{type:'shop',price:31,firm:6,note:'private-command-test'});
 row(a,22,12,{type:'pay'});
 row(a,23,-5,'legacy opaque command');
 row(a,24,-46,{type:'shop',price:45,firm:6});
 row(a,25,2,{type:'shop',price:2,firm:6});
 row(a,26,3,{type:'pay',request:'different-receipt-id'});
 row(a,27,-16,{type:'purchase',price:16,sale:42,note:'private-command-test'});
 row(a,28,30,{type:'cancel'});
 row(a,29,-7,{type:'purchase',price:7}); // no listing key
 row(a,30,0,{type:'pay'});
 // A synthetic response-race boundary: the captured head stays at version 30.
 row(a,31,-4,{type:'shop',price:4,firm:6});
 const ownBefore=readBalance.get(a.id).deposit,otherBefore=readBalance.get(b.id).deposit;
 const app=world63OwnerEntry({}),origin='https://isolated-own-statement.invalid';
 const fetch=(who,suffix='')=>app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{
  headers:{origin,'X-Xile-Map-Mode':'national-63',...(who?{Cookie:'__Host-xile_session='+who.token}:{})}
 }),env);
 const change=()=>env.db.prepare('SELECT total_changes() n').get().n,prior=change();
 const response=await fetch(a,'?uid='+encodeURIComponent(b.id));
 assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
 const data=await response.json(),other=await (await fetch(b)).json();
 const old=env.db.prepare('SELECT delta,world_ms FROM society_receipts WHERE actor=? AND delta!=0 AND version<=? ORDER BY version DESC LIMIT 8').all(a.id,version);
 assert.equal(data.ledger.length,8);
 assert.deepEqual(data.ledger.map(({delta,world_ms})=>[delta,world_ms]),old.map(({delta,world_ms})=>[delta,world_ms]));
 assert.deepEqual(data.ledger.map(x=>x.category),['unknown','unknown','purchase','unknown','unknown','unknown','unknown','paid_wage']);
 // The older store purchase is not reintroduced by classification.
 assert.deepEqual(other.ledger.map(({category,delta})=>[category,delta]),[['purchase',-701]]);
 assert.ok(data.ledger.every(x=>Object.keys(x).join(',')==='delta,world_ms,category'));
 assert.doesNotMatch(JSON.stringify(data),/private-command-test|fixture-receipt-|different-receipt-id/);
 assert.equal(data.account.deposit,ownBefore);assert.equal(other.account.deposit,otherBefore);
 assert.equal(readBalance.get(a.id).deposit,ownBefore);assert.equal(readBalance.get(b.id).deposit,otherBefore);
 assert.equal((await fetch()).status,401);assert.equal(change(),prior);
 const labels=list(data.ledger,true);
 assert.match(labels[0],/-7 · 未分类/);assert.match(labels[2],/-16 · 购买/);assert.match(labels[7],/\+12 · 已领薪/);
 assert.deepEqual(list(data.ledger,false,true),labels);
 assert.ok(list(data.ledger,false).every(x=>!x.includes(' · ')));
});
