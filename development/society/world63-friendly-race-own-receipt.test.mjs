// The existing two-person friendly race and its own "我的" result, entirely
// inside one isolated worker with three ordinary synthetic roles.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {challenges} from '../../site/city2d-body.js';
import {towns,industries} from '../../site/city2d-jobs.js';
import {describe} from '../../site/city2d-sport.js';

const origin='https://fixture-friendly-race.invalid',api='/api/world/world63/society',now=1700000000000;
const society=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const start=society.indexOf("   const matches=card('街坊约赛 · 90 秒'");
const end=society.indexOf("   const welcome=card('通讯录",start);
const profile=society.match(/^    for\(const q of \(me\.contests\|\|\[\]\)\.slice\(0,3\)\)el\(box,'p',describe\(q\)\);$/m);
assert.ok(start>=0&&end>start&&profile?.length===1);
const menu=new Function('data','me','city','card','action','button','sync','challenges','towns','industries',society.slice(start,end));
const mine=new Function('me','box','el','describe',profile[0]);
function options(data){
 const choices=[];
 menu(data,data.me,0,(title,about)=>({title,about}),(_r,label,type,args)=>choices.push({label,command:{type,...args}}),
  ()=>{},()=>{},challenges,towns,industries);
 return choices
}
function action(data,type,kind='race'){
 const match=options(data).find(o=>o.command.type===type&&o.command.kind===kind);
 assert.ok(match,type);return match.command
}
function visible(data){
 const box=[];
 mine(data.me,box,(out,tag,text)=>{assert.equal(tag,'p');out.push(text)},describe);
 return box
}
async function fixture(t){
 const env=sandbox(),{db,XILE_DB}=env; t.after(()=>db.close());
 const a=await guest(db),b=await guest(db),outside=await guest(db),state=create(now);
 for(const [index,u] of [a,b,outside].entries()){
  act(state,u.id,{type:'stride',run:false});
  Object.assign(state.people[u.id],{cid:'fixture-friendly-life-'+index,generation:1,energy:94,fitness:50,health:100});
 }
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:4500,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:5})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60000),...writeState(XILE_DB,state,1)]);
 const app=world63OwnerEntry({});
 async function send(actor,cmd,request){
  const response=await (cmd?app:world63OwnerEntry({})).fetch(new Request(origin+api,{headers:{Origin:origin,Cookie:'__Host-xile_session='+actor.token,
   'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(cmd?{method:'POST',body:JSON.stringify({...cmd,request})}:{})}),env);
  assert.equal(response.status,200);assert.match(response.headers.get('Cache-Control'),/no-store/);return response.json()
 }
 const ledger=()=>db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
 return {a,b,outside,send,ledger,db,head:()=>readState(XILE_DB)}
}

test('original accepted friendly race preserves the real winner for each participant’s private “我的”, and never shows it to an outsider',async t=>{
 const f=await fixture(t),a0=await f.send(f.a),b0=await f.send(f.b),out=await f.send(f.outside),beforeMoney=f.ledger();
 assert.deepEqual(visible(a0),[]);assert.deepEqual(visible(b0),[]);assert.deepEqual(visible(out),[]);
 const issued=action(a0,'issueChallenge');
 assert.equal((await f.send(f.a,issued,'fixture-race-create-one')).replay,false);
 const join=action(await f.send(f.b),'joinChallenge');
 assert.equal((await f.send(f.b,join,'fixture-race-join-one')).replay,false);
 const confirm=action(await f.send(f.a),'acceptChallenge');
 assert.equal(confirm.number,join.number);
 const pending=await f.head();
 assert.equal((await f.send(f.a,confirm,'fixture-race-accept-one')).replay,false);
 const after=await f.head();assert.equal(after.version,pending.version+1);
 const [a,b,outside]=await Promise.all([f.send(f.a),f.send(f.b),f.send(f.outside)]);
 assert.equal(a.visualReturnScope,a0.visualReturnScope);assert.equal(b.visualReturnScope,b0.visualReturnScope);
 assert.notEqual(a.visualReturnScope,b.visualReturnScope);
 assert.equal(a.me.contests.length,1);assert.equal(b.me.contests.length,1);
 const ar=a.me.contests[0],br=b.me.contests[0];
 assert.equal(ar.won,!br.won);assert.equal(ar.kind,'race');assert.equal(br.time,ar.time);
 assert.deepEqual(ar.left,br.right);assert.deepEqual(ar.right,br.left);assert.equal(br.margin+ar.margin,0);
 const shown=(r,q)=>assert.match(visible(r)[0],q.won?/友谊赛.*你胜出。你的表现/:/友谊赛.*对方胜出。你的表现/);
 shown(a,ar);shown(b,br);assert.deepEqual(visible(outside),[]);
 assert.equal(a.me.fitness,51);assert.equal(b.me.fitness,51);assert.equal(outside.me.fitness,50);
 assert.equal(a.me.sceneCondition.health.value,100);assert.equal(b.me.sceneCondition.health.value,100);
 // Exact replay alone must neither create a second result nor double train.
 assert.equal((await f.send(f.a,confirm,'fixture-race-accept-one')).replay,true);
 const re=await f.head();assert.equal(re.version,after.version);assert.deepEqual(f.ledger(),beforeMoney);
 const saved=f.db.prepare("SELECT count(*) AS n FROM society_receipts WHERE request_id=?").get('fixture-race-accept-one');
 assert.equal(saved.n,1);
});

test('receipt without a verified boolean and NPC receipt do not synthesize or duplicate a winner',()=>{
 const q={kind:'race',other:'参赛街坊',summary:challenges.race.name+' · 友谊赛，体魄 +1',left:{total:70},right:{total:70},chance:0};
 const line=describe(q);assert.doesNotMatch(line,/你胜出|对方胜出/);
 assert.equal(describe({...q,won:'false'}),line);
 const npc=describe({...q,other:'一个街坊',won:true,summary:'原有 NPC 记录 · 你胜出'});
 assert.equal((npc.match(/你胜出/g)||[]).length,1);
});
