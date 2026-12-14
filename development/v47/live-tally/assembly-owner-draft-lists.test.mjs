import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './assembly-owner-draft-lists-edge.mjs';
const sql=k=>readFileSync(new URL(k,import.meta.url),'utf8');
const auth=new DatabaseSync(':memory:',{enableForeignKeyConstraints:true});
const world=new DatabaseSync(':memory:',{enableForeignKeyConstraints:true});
// Lifted from the actual Accounts schema. All account contents below are synthetic.
auth.exec(`CREATE TABLE users (id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,password_salt TEXT NOT NULL,
 password_hash TEXT NOT NULL,balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0),created_at TEXT NOT NULL);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE player_uids(public_uid INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE);
INSERT INTO users(id,username,password_salt,password_hash,created_at) VALUES
 ('fixture-owner','草案站长','fixture','fixture','2000-01-01'),
 ('fixture-other','普通管理员','fixture','fixture','2000-01-01'),
 ('fixture-alice','测试玩家甲','fixture','fixture','2000-01-01'),
 ('fixture-bob','测试玩家乙','fixture','fixture','2000-01-01');
INSERT INTO player_uids VALUES(11,'fixture-alice'),(12,'fixture-bob');`);
const token='Q'.repeat(43),user='R'.repeat(43);
const hash=x=>createHash('sha256').update(x).digest('hex');
for(const [t,u] of [[token,'fixture-owner'],[user,'fixture-other']])
 auth.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(hash(t),u,'2040-01-01T00:00:00.000Z','2000-01-01T00:00:00.000Z');
for(const name of ['assembly-owner-draft.sql','assembly-owner-draft-lists.sql'])world.exec(sql('./'+name));
const d1=db=>({prepare(q){return {bind(...p){return {first:async()=>db.prepare(q).get(...p)??null,
 all:async()=>({success:true,results:db.prepare(q).all(...p)})};}};}});
const fixture={scope:'fictional-game',status:'public-planning',effective:false,version:'0.2',territories:[
 {id:'YD',parentId:null,tier:'federal',name:'原耽国'},
 {id:'YD-XL',parentId:'YD',tier:'state',name:'喜乐州'},
 {id:'YD-XL-XLC',parentId:'YD-XL',tier:'city',name:'喜乐城'},
 {id:'YD-XL-XLC-YX',parentId:'YD-XL-XLC',tier:'district',name:'银杏区'}
]};
const actual=process.env.XILE_PLAN_FIXTURE==='stdin'?JSON.parse(readFileSync(0,'utf8')):fixture;
const service={fetch:async req=>{assert.equal(req.url,'https://xn--fjqs1p.shop/api/world/territory-plan');
 assert.equal(req.headers.get('Cookie'),null);return Response.json(actual);}};
const env={ACCOUNTS:d1(auth),CHAMBER_DRAFTS:d1(world),OWNER_UID:'fixture-owner',CHAMBER_DRAFT_ENABLED:'1',
 CHAMBER_DRAFT_LISTS_ENABLED:'1',CHAMBER_DRAFT_TERRITORIES:service};
const url='https://xn--fjqs1p.shop/api/world/chamber-drafts';
const post=(body,t=token,options={})=>worker.fetch(new Request(url,{method:'POST',headers:{Origin:'https://xn--fjqs1p.shop',
   'Content-Type':'application/json',Cookie:'__Host-xile_session='+t,...options},body:JSON.stringify(body)}),env);
const possible=await post({action:'save-draft',draftId:null,expectedRevision:0,requestId:randomUUID(),title:'四级名单核对',
 opensBeijing:'',closesBeijing:''});assert.equal(possible.status,201);
const rootDraft=(await possible.json()).draft;
const load={action:'load-lists',draftId:rootDraft.draftId};
assert.equal((await post(load,user)).status,404);
assert.equal((await post(load,token,{Origin:'https://wrong.invalid'})).status,404);
const staged=(await (await post(load)).json());
assert.equal(staged.canPublish,false);assert.equal(staged.planVersion,actual.version);assert.equal(staged.canResolveNpcs,false);
assert.deepEqual(staged.parties.map(p=>p.label),['民主联盟党','社会民主党','保守党']);
assert.ok(staged.territories.some(x=>x.tier==='district'));
const req=(over={})=>({action:'save-lists',tier:'state',territoryId:'YD-XL',draftId:rootDraft.draftId,expectedRevision:0,
 requestId:randomUUID(),planVersion:actual.version,partyLists:[],independents:[],...over});
assert.equal((await post(req({tier:'district'}))).status,400);
assert.equal((await post(req({planVersion:'0.1'}))).status,409);
assert.equal((await post(req({partyLists:[{partyId:'not-listed',candidates:[]}]}))).status,400);
assert.equal((await post(req({partyLists:[{partyId:'conservative',candidates:['100011']}],independents:['UID:100011']}))).status,400);
assert.equal((await post(req({independents:['123456']}))).status,400);
const locked=await post(req({independents:['PN000000007']}));
assert.equal(locked.status,409);assert.equal((await locked.json()).code,'NPC_IDENTITY_NOT_AVAILABLE');
const input=req({partyLists:[{partyId:'democratic-alliance',candidates:['100011']}],independents:['UID:100012']});
const first=await post(input);
assert.equal(first.status,201);
const saved=(await first.json()).list;
assert.equal(saved.state,'draft-lists');assert.equal(saved.tier,'state');
assert.equal(saved.parties[0].candidates[0].ref,'UID:100011');
assert.equal(saved.parties[0].candidates[0].eligibility,'not-verified');
assert.equal(saved.parties[0].candidates[0].label,'测试玩家甲');
assert.equal((await (await post(input)).json()).replayed,true);
assert.equal((await post({...input,independents:[]})).status,409);
assert.equal((await post(req({tier:'city',territoryId:'YD-XL-XLC',independents:['100011']}))).status,201);
assert.equal((await post(req({expectedRevision:1,partyLists:[{partyId:'social-democratic',candidates:[]}]}))).status,200);
assert.equal((await post(req({expectedRevision:1}))).status,409);
const onward=(await (await post(load)).json()).lists;
assert.equal(onward.length,2);
assert.equal(onward.find(x=>x.tier==='state').revision,2);
assert.equal(onward.find(x=>x.tier==='city').independents[0].ref,'UID:100011');
assert.equal(world.prepare('SELECT count(*) n FROM xile_chamber_owner_list_revision').get().n,3);
assert.equal(world.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE name LIKE 'xile_chamber_nomination%' OR name LIKE 'civic_%'").get().n,0);
assert.throws(()=>world.prepare('DELETE FROM xile_chamber_owner_list_revision').run(),/list_revision_immutable/);
console.log('Draft lists: real session schema; 3 parties only; scoped per tier/territory; existing UID only; unavailable NPC yields no write; identical replay; no formal data.');
