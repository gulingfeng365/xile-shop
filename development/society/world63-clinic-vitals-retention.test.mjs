// Isolated world's actual ordinary clinic action, SQLite/Worker and map HUD.
// These are purely game states. No marketplace, production access or service.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {bindSceneCondition} from '../../site/city2d-scene-condition.js';

const now=1700000000000,origin='https://fixture-ordinary-care.invalid',path='/api/world/world63/society';
const site=name=>readFileSync(new URL('../../site/'+name,import.meta.url),'utf8');
const rawMap=site('city2d.js'),src=site('city2d-society.js'),html=site('open-world.html');
function unique(source,regex){
 const list=Array.from(source.matchAll(regex));assert.equal(list.length,1,regex.toString());return list[0][0]
}
const bind=unique(rawMap,/^const updateSceneCondition=bindSceneCondition\(\$\('world63Condition'\)\);$/gm);
const draw=unique(rawMap,/^[ \t]*updateSceneCondition\(society\?\.tradeSnapshot\(\)\?\.me\?\.sceneCondition\);$/gm);
const clinic=unique(src,/^   action\(row,'医院护理 12','clinic',[^\r\n]+$/gm);
const start=src.lastIndexOf('   const clinicHealth=',src.indexOf(clinic));
const actionSource=start<0?clinic:src.slice(start,src.indexOf(clinic)+clinic.length);
const choose=new Function('me','data','row','action','city','world63OwnerPlay','world63ReadOnly',actionSource);
const habitActionSource=unique(src,/^    if\(meters\.length\)action\(habit,'医院护理 · 12 元 · 各项瘾力 −45','clinic',[\s\S]*?\);$/gm);
const chooseHabitCare=new Function('meters','action','habit','city',habitActionSource);
function clinicAction(data,official=true){
 let r;choose(data.me,data,{},(row,label,type,body,disabled)=>{
  assert.equal(type,'clinic');r={label,disabled:!!disabled,command:{type,...body,request:'fixture-authorized-care'}}
 },0,official,false);assert.ok(r);return r
}
const meters=[...unique(html,/<section hidden id="world63Condition"[\s\S]+?<\/section>/gm)
 .matchAll(/<meter data-vital="(health|shield|protection)" min="0" max="(\d+)" aria-label="([^"]+)"/g)];
assert.equal(meters.length,3);
function screen(){
 const injury={hidden:true,textContent:''};
 const nodes=Object.fromEntries(meters.map(([,key,max,name])=>{
  const count={textContent:''},label={hidden:true,querySelector:selector=>selector==='[data-vital-value]'?count:null};
  return [key,{meter:{dataset:{vital:key},parentElement:label,value:0,max:Number(max),name},label,count}]
 }));
 const panel={hidden:true,querySelectorAll:selector=>selector==='meter[data-vital]'?Object.values(nodes).map(x=>x.meter):[],
  querySelector:selector=>selector==='[data-scene-injury]'?injury:null};
 let data;
 const run=new Function('bindSceneCondition','$','society',bind+'\nreturn ()=>{'+draw+'};')(
  bindSceneCondition,id=>id==='world63Condition'?panel:null,{tradeSnapshot:()=>data}
 );
 return next=>{
  data=next;run();
  return Object.fromEntries(Object.entries(nodes).map(([key,{label,count}])=>[key,label.hidden?null:count.textContent]))
 }
}
function expectHP(a,h,s,p){assert.deepEqual(a,{health:h,shield:s,protection:p})}
async function fixture(t,patch){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const player=await guest(db),other=await guest(db),s=create(now);
 for(const u of [player,other])act(s,u.id,{type:'stride',run:false});
 Object.assign(s.people[player.id],{cid:'fixture-existing-game-clinic-role',generation:2,fitness:50,...patch});
 Object.assign(s.people[other.id],{cid:'fixture-unrelated-game-clinic-role',generation:1,fitness:50});
 assert.ok(s.firms[4].stock>0);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:2200,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60_000),...writeState(XILE_DB,s,1)]);
 const app=world63OwnerEntry({});
 async function call(user=player,command,entry=app){
  const result=await entry.fetch(new Request(origin+path,{headers:{Origin:origin,
   Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(command?{method:'POST',body:JSON.stringify(command)}:{})}),env);
  assert.match(result.headers.get('Cache-Control'),/no-store/);
  return {status:result.status,data:await result.json()}
 }
 async function open(user=player){
  // The content is read again through a fresh route object, not a POST cache.
  const r=await call(user,undefined,world63OwnerEntry({}));assert.equal(r.status,200);return r.data
 }
 const receipts=()=>db.prepare('SELECT request_id,delta FROM society_receipts WHERE actor=? ORDER BY version').all(player.id).map(row=>({...row}));
 const funds=()=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(player.id).deposit;
 const head=()=>readState(XILE_DB);
 return {XILE_DB,player,other,open,call,head,receipts,funds};
}

test('permitted existing energy care would refill unknown life on the old source; it now persists unknown while real shield and durability stay visible',async t=>{
 const f=await fixture(t,{health:null,energy:53,vitals:{natural:12,protection:{key:'fixture-fictional-vest',max:18,durability:7}}});
 const ui=screen(),before=await f.open(),scope=before.visualReturnScope,funds=f.funds();
 expectHP(ui(before),null,'19/48','7/18');
 const picked=clinicAction(before);assert.equal(picked.disabled,false);
 assert.equal((await f.call(f.player,picked.command)).status,200);
 const head=await f.head(),actual=head.state.people[f.player.id];
 assert.equal(actual.health,null,'first broken boundary: persisted old null must not become 100');
 assert.equal(actual.energy,93);assert.deepEqual(actual.vitals,{natural:12,protection:{key:'fixture-fictional-vest',max:18,durability:7}});
 const resumed=await f.open();
 assert.equal(resumed.visualReturnScope,scope);expectHP(ui(resumed),null,'19/48','7/18');
 assert.equal(clinicAction(resumed).disabled,true);assert.equal(f.funds(),funds-12);
 assert.equal((await f.call(f.player,picked.command)).data.replay,true);
 assert.equal((await f.head()).version,head.version);assert.deepEqual(f.receipts(),[{request_id:'fixture-authorized-care',delta:-12}])
});
test('ordinary authorized care persists the actual existing life change; zero durability, natural shield and another role remain distinct',async t=>{
 const f=await fixture(t,{health:45,energy:84,vitals:{natural:14,protection:{key:'fixture-fictional-vest',max:18,durability:0}}});
 const before=await f.open(),other=await f.open(f.other),ui=screen(),funds=f.funds();
 assert.notEqual(before.visualReturnScope,other.visualReturnScope);
 expectHP(ui(before),'45/100','14/48','0/18');const choice=clinicAction(before);assert.equal(choice.disabled,false);
 const r=await f.call(f.player,choice.command);
 assert.equal(r.status,200);assert.equal(r.data.me.sceneCondition.health.value,80);
 const reopened=await f.open(),shape=(await f.head()).state.people[f.player.id];
 assert.equal(shape.health,80);assert.equal(shape.vitals.protection.durability,0);
 assert.equal(reopened.visualReturnScope,before.visualReturnScope);expectHP(ui(reopened),'80/100','14/48','0/18');
 assert.deepEqual((await f.open(f.other)).me.sceneCondition,other.me.sceneCondition);
 assert.equal(f.funds(),funds-12)
});
test('unknown value alone cannot enable a paid care button or commit a transaction; persisted real zero is not unknown',async t=>{
 const f=await fixture(t,{health:null,energy:87,vitals:{natural:null}}),before=await f.open(),ui=screen(),funds=f.funds();
 expectHP(ui(before),null,null,null);const choice=clinicAction(before);
 assert.equal(choice.disabled,true,'unknown health must not mark the ordinary care action eligible');
 const head=await f.head();
 assert.equal((await f.call(f.player,choice.command)).status,409);
 assert.equal((await f.head()).version,head.version);
 assert.equal(f.funds(),funds);assert.deepEqual(f.receipts(),[]);
 // Use another isolated actor, not a write to the first fixture to obtain zero.
 const fixed=await fixture(t,{health:0,energy:87,vitals:{natural:0}}),zero=await fixed.open();
 expectHP(ui(zero),'0/100','0/30',null);
});

test('existing in-game console habit care remains authorized at ordinary energy, without materializing unknown health',async t=>{
 const f=await fixture(t,{health:null,energy:93,habits:{console:{level:33,elapsed:0,rising:true}},
  vitals:{natural:null,protection:{key:'fixture-fictional-vest',max:18,durability:7}}});
 const before=await f.open(),ui=screen();expectHP(ui(before),null,null,'7/18');
 assert.equal(before.life.meters.length,1);
 let command;
 chooseHabitCare(before.life.meters,(row,label,type,body)=>{
  assert.equal(type,'clinic');command={type,...body,request:'fixture-habit-clinic'}
 },{},0);
 assert.ok(command);
 assert.equal((await f.call(f.player,command)).status,200);
 const after=await f.open(),saved=(await f.head()).state.people[f.player.id];
 assert.equal(saved.health,null);assert.equal(saved.energy,100);
 assert.deepEqual(after.life.meters,[]);expectHP(ui(after),null,null,'7/18');
});
