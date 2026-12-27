import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sandbox,guest} from './preview.mjs';
import {create,act,view} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {localRoutines} from './presence.mjs';
import {publicCandidate,sceneCompaniesFromCrew,locate,identity} from '../../site/city2d-routine.js';
import {resident} from '../../site/city2d-jobs.js';
import {streetImpactIdentity} from '../../site/city2d-vehicle-impact.js';

const now=1700000000000;
const clock={worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:33000000000};
const app=world63OwnerEntry({}),origin='https://crew-proof.invalid';
const firm=6,slot=0,index=30,known=resident(firm,slot),npcId=known.id;
const privateToken='合成私信不能进入名册';
const fieldNames=['activity','index','name'];
const digest=db=>createHash('sha256').update(JSON.stringify(
 ['society_world','society_entities','bank_accounts','society_receipts','society_presence'].map(
 t=>db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()))).digest('hex');
async function setup(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 assert.equal(db.prepare('PRAGMA database_list').get().file,'');
 const mine=await guest(db,100),other=await guest(db,100),s=create(now);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 for(const [i,actor] of [mine,other].entries())s.people[actor.id]={...newBlankPlayer(),cid:'local-crew-'+i,generation:2};
 act(s,mine.id,{type:'introduce',resident:index});
 const assignment=view(s,mine.id,[0]).contacts.find(c=>c.index===index);
 assert.ok(assignment?.kind);
 act(s,mine.id,{type:'helpNeighbor',resident:index,day:assignment.day,kind:assignment.kind});
 const letters=s.people[mine.id].letters.slice();assert.ok(letters.length);
 Object.assign(s.npcs[index],{memory:privateToken,students:{child:{school:0,comment:privateToken}},familyVisit:{at:now,story:privateToken},
  receipt:{at:now,price:52,place:privateToken},household:228,plan:{visit:'clinic',note:privateToken},energy:7,meal:privateToken});
 s.routines??={};s.routines[npcId]={label:privateToken,until:now+25000,end:now+40000,delay:25000,secret:privateToken};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(now),...writeState(XILE_DB,s,7)]);
 const req=async(who,query='0')=>{
  const headers={origin,'X-Xile-Map-Mode':'national-63',...(who?{cookie:'__Host-xile_session='+who.token}:{})};
  const res=await app.fetch(new Request(origin+'/api/world/world63/society?crew='+query,{headers}),env);
  return {status:res.status,data:await res.json()};
 };
 return {db,mine,other,req,letters,s};
}
test('authenticated read projects exactly three candidate fields while the owner retains the original letters',async t=>{
 const {db,mine,other,req,letters,s}=await setup(t);const before=digest(db);
 const own=await req(mine),guest=await req(other);
 for(const response of [own,guest]){
  assert.equal(response.status,200,response.data.error);
  const {firms,routines}=response.data;
  const roster=firms[firm].crew[slot];assert.deepEqual(Object.keys(roster).sort(),fieldNames);
  assert.deepEqual(roster,{index,name:known.name,activity:'待命'});
  assert.equal(firms[firm].sceneCrew?.[slot]??null,null);
  assert.deepEqual(routines[npcId],{label:'待命',until:now+25000,end:now+40000,delay:25000});
  const fields=[];function scan(obj,path=''){
   if(typeof obj==='string'&&obj.includes(privateToken))fields.push(path);
   else if(obj&&typeof obj==='object')for(const [k,v] of Object.entries(obj))scan(v,path+'.'+k);
  }
  scan(response.data);
  assert.deepEqual(fields,[]);
  t.diagnostic(JSON.stringify({authorizedContact:response===own,fields}));
  assert.ok(!firms[24].crew);assert.ok(!firms[24].sceneCrew);
  for(const f of firms)for(const n of f.crew??[])assert.deepEqual(Object.keys(n).sort(),fieldNames);
 }
 assert.deepEqual(own.data.me.letters,letters);
 assert.ok(!guest.data.me.letters?.length);
 assert.deepEqual(localRoutines(s.routines,'district-0-6:1',0,0,now)[npcId],own.data.routines[npcId]);
 const denied=await req(null);assert.equal(denied.status,401);assert.equal(denied.data.firms,undefined);
 const remote=await req(other,'62,61,0');assert.equal(remote.status,200);
 assert.equal(remote.data.firms[6].crew,undefined);assert.equal(remote.data.firms[755].crew.length,5);
 assert.equal(digest(db),before);
 t.diagnostic('5 tables unchanged, 4 GETs, no outbound calls');
});
test('all 63 cities display only scoped roster identity, and unavailable slots cannot become injury targets',()=>{
 const s=create(now);
 const cover=s.npcs[index],skip=s.npcs[index+1];
 cover.coverStart=now-500;cover.coverUntil=s.tick+1;
 cover.plan={visit:'home',secret:privateToken};skip.knockedOutUntil=now+50000;
 skip.memory=privateToken;skip.students={child:{school:99999,comment:privateToken}};
 const firms=view(s,'unrelated').firms;
 const scene=sceneCompaniesFromCrew(firms);let slots=0;
 for(let i=0;i<756;i++)for(let role=0;role<5;role++){
  const q=firms[i].crew[role];assert.deepEqual(Object.keys(q).sort(),fieldNames);
  assert.equal(q.index,i*5+role);assert.equal(q.name,resident(i,role).name);
  assert.equal(scene[i].crew[role].id,resident(i,role).id);slots++;
 }
 assert.equal(slots,3780);
 assert.deepEqual(firms[6].sceneCrew[0],{returnHome:true,coverStart:cover.coverStart,coverUntil:cover.coverUntil});
 assert.deepEqual(firms[6].sceneCrew[1],{unavailable:true});
 assert.equal(firms[6].crew[1].activity,'暂不在场');
 const person=role=>({...resident(firm,role),index:firm*5+role,worker:true,firm});
 assert.equal(streetImpactIdentity(person(0),scene)?.kind,'legacy-roster');
 assert.equal(streetImpactIdentity(person(1),scene),null);
 assert.ok(!JSON.stringify(firms).includes(privateToken));
 assert.equal(locate(null,identity('civic-31'),now,scene),undefined);
});
test('an old or malformed response cannot inject free text or assign another slot to a named worker',()=>{
 const firms=view(create(now),'unrelated',[0]).firms;
 const q=firms[firm].crew[slot];
 assert.deepEqual(publicCandidate({...q,activity:privateToken,memory:privateToken},firm,slot),{...q,activity:'待命'});
 const hole=firms.slice();hole[firm]={...hole[firm],crew:hole[firm].crew.slice()};delete hole[firm].crew[1];
 assert.equal(sceneCompaniesFromCrew(hole)[firm].crew,undefined);
 const old=firms.slice();old[firm]={...old[firm],crew:old[firm].crew.slice()};old[firm].crew[0]={...q,detained:true};
 assert.equal(streetImpactIdentity({...known,firm,index,worker:true},sceneCompaniesFromCrew(old)),null);
 for(const change of [{id:'civic-31'},{index:31},{name:'替换人物'}]){
  const entry={...q,...change};assert.equal(publicCandidate(entry,firm,slot),null);
  const rows=firms.slice();rows[firm]={...rows[firm],crew:rows[firm].crew.slice()};rows[firm].crew[0]=entry;
  assert.equal(sceneCompaniesFromCrew(rows)[firm].crew,undefined);
 }
});
