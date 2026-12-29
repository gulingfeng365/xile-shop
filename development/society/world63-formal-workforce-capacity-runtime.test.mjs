import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {jobAt} from '../../site/city2d-jobs.js';import {compactFormalRoleQuote,fetchFormalWorkforceCapacity} from './world63-formal-workforce-capacity-runtime.mjs';
const S={scope:'world63-formal-workforce-capacity-v1',epochId:'national-initial-world.formal.v2',epochAt:1000,worldVersion:10,worldMs:180000000};
const job=(f,i)=>({title:'fixture role '+i,pay:12+i*2,requires:0});
function fixture(){let db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE world63_formal_job_choice_receipts(epoch_id TEXT,epoch_at INTEGER,firm_key TEXT,post_receipt TEXT,ordinal INTEGER,role_key TEXT,employer_id TEXT,outcome TEXT,shift_end INTEGER,wage_quote INTEGER,cid TEXT,generation INTEGER,sector INTEGER,world_version INTEGER,member_revision INTEGER);CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,current_json TEXT,world_version INTEGER);CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,event_type TEXT,world_version INTEGER,expected_revision INTEGER,revision INTEGER,payload_json TEXT);`);
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(S.worldVersion,JSON.stringify({format:2,now:S.worldMs}));db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',S.epochId,'initial-national-world',0,2,S.epochAt);db.prepare('INSERT INTO users VALUES(?)').run('fixture-player');db.prepare('INSERT INTO users VALUES(?)').run('other');const fir=(id,extra={})=>db.prepare("INSERT INTO society_entities VALUES('firms',?,10,?)").run(String(id),JSON.stringify({city:Math.floor(id/12),sector:id%12,open:true,hiring:true,sealed:0,cash:100,stock:4,branches:1,owner:null,staff:[],lastReceipt:{at:S.worldMs-100,price:18},...extra}));
 const p={requestId:'fixture-post',employerUid:'fixture-owner',ordinal:1,roleKey:'base:0',siteId:'fixture-site',shiftStart:S.worldMs+1000,shiftEnd:S.worldMs+1000+14400000,issuedAt:S.worldMs,budgetPlan:{amount:12}};
 fir(6,{formalPopPosts:[p]});fir(18);fir(0,{staff:['fixture-player']});
 const add=db.prepare("INSERT INTO society_entities VALUES('npcs',?,10,'{}')");for(const f of [0,6,18])for(let i=0;i<5;i++)add.run(String(f*5+i));db.prepare("INSERT INTO society_entities VALUES('people','fixture-player',10,?)").run(JSON.stringify({firm:0,role:0,work:{escrow:12}}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-owner',p.requestId,JSON.stringify({type:'works',op:'formal-post-generated',firm:6,request:p.requestId,ordinal:1,roleKey:p.roleKey,shiftStart:p.shiftStart,shiftEnd:p.shiftEnd}),0,9,S.worldMs);
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-player','sale1',JSON.stringify({type:'shop',firm:18,request:'sale1',price:18}),-18,9,S.worldMs);
 db.prepare('INSERT INTO world63_formal_job_choice_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(S.epochId,S.epochAt,'6',p.requestId,1,'base:0','fixture-employer','candidate-selected',p.shiftEnd,12,'fixture-cid',1,6,9,2);
 db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?)').run(S.epochId,S.epochAt,1,'fixture-cid',1,JSON.stringify({occupation:{employerId:'fixture-employer',sector:6,roleKey:'base:0',assignmentId:'fixture-assignment'}}),10);
 db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?)').run(S.epochId,S.epochAt,1,'fixture-cid',1,'appointment',10,2,3,JSON.stringify({employerId:'fixture-employer',sector:6,roleKey:'base:0',assignmentId:'fixture-assignment'}));
 const d1={prepare(sql){return{first(){return db.prepare(sql).get()},bind(...params){return{sql,params,first(){return db.prepare(sql).get(...params)}}}}},async batch(reqs){db.exec('BEGIN');try{const out=reqs.map(q=>({results:db.prepare(q.sql).all(...q.params)}));db.exec('COMMIT');return out}catch(err){db.exec('ROLLBACK');throw err}}};return{db,d1}}

const url='https://fixture.invalid/api/world/world63/society?feed=occupation-workforce-capacity',env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled'},req=(q='',mode='national-63',method='GET')=>new Request(url+q,{method,headers:{'X-Xile-Map-Mode':mode}});
test('actual native SQLite HTTP through read-only route, redaction and ownership',async()=>{const {db,d1}=fixture();try{db.prepare("UPDATE society_entities SET body=json_set(body,'$.owner','fixture-player') WHERE kind='firms' AND entity_id='0'").run();const before=db.prepare('SELECT total_changes() n').get().n;const e={...env,XILE_DB:d1};const auth=uid=>({authorize:async()=>uid,readAuthority:async()=>({ok:true,uid,world:{version:S.worldVersion,processedMs:S.worldMs}})});let r=await fetchFormalWorkforceCapacity(req('&city=0'),e,auth('fixture-player'));assert.equal(r.status,200);let a=await r.json();assert.equal(a.all.units,3);assert.equal(a.all.currentReceiptLinkedAppointments,1);assert.equal(a.all.recordedCurrentOccupationEvents,1);assert.equal(a.all.actualAvailableVacancies,null);assert.equal(a.all.approvedPayrollBudget,null);assert.equal(a.all.conditionalWageEarmark,undefined);assert.equal(a.all.alreadyDebitedHumanEscrow,undefined);assert.equal(a.reviewableEntryCandidates,undefined);assert.equal(a.selectedCity.city,0);assert.equal(a.selectedCitySectors.length,12);assert.equal(a.selectedCitySectors[6].units,1);assert.equal(a.writes,0);r=await fetchFormalWorkforceCapacity(req('&firm=0'),e,auth('fixture-player'));assert.equal(r.status,200);let own=await r.json();assert.equal(own.ownUnit.firmKey,'0');assert.equal(own.ownUnit.authorizesPay,false);assert.equal(own.ownUnit.roles.length,5);assert.equal(own.ownUnit.currentReceiptLinkedAppointments,0);assert.equal((await fetchFormalWorkforceCapacity(req('&firm=0'),e,auth('other'))).status,403);assert.equal((await fetchFormalWorkforceCapacity(req('&firm=18'),e,auth('fixture-player'))).status,403);assert.equal((await fetchFormalWorkforceCapacity(req('&city=1&firm=0'),e,auth('fixture-player'))).status,400);assert.equal((await fetchFormalWorkforceCapacity(req('&city=0&city=1'),e,auth('fixture-player'))).status,400);assert.equal((await fetchFormalWorkforceCapacity(req('&city=63'),e,auth('fixture-player'))).status,400);assert.equal((await fetchFormalWorkforceCapacity(req('','legacy'),e,auth('fixture-player'))).status,403);assert.equal((await fetchFormalWorkforceCapacity(req('','national-63','POST'),e,auth('fixture-player'))).status,405);assert.equal((await fetchFormalWorkforceCapacity(req(),e,auth(null))).status,401);assert.equal(db.prepare('SELECT total_changes() n').get().n,before);console.log('CURRENT HTTP redaction and owner proof PASS');}finally{db.close()}});test('compact role catalog matches real current source, no map imports',()=>{let count=0;for(let sector=0;sector<12;sector++)for(let i=0;i<5;i++)for(const form of [null,...Object.keys({"政务站":["窗口办事员","综合办事员","审核员","主管","站长"],"民政窗口":["社区干事","受理员","档案员","主管","窗口主任"],"税务分局":["办税员","纳税辅导员","审核员","科长","分局长"],"信用社":["柜员","小微信贷员","会计师","客户经理","主任"],"保险社":["客服专员","核保员","会计师","理赔员","经理"],"培训中心":["培训师","助教","课程设计师","教务员","校区主管"],"职业学院":["实训教师","专业教师","研究员","教务员","院长"],"学校":["班主任","任课教师","教研员","教务员","校长"],"餐馆":["店员","收银员","采购员","厨师长","经理"],"便利店":["店员","收银员","采购员","店长","区域经理"],"生鲜行":["店员","收银员","采购员","店长","经理"],"超市":["店员","收银员","采购员","店长","商超经理"],"门诊部":["全科医生","护士","药师","导诊员","主任"],"卫生站":["社区医生","护士","药师","公卫专员","站长"],"书店":["书店店员","图书采购员","编辑","活动策划","店长"],"文化馆":["讲解员","策展员","编辑","活动策划","馆长"],"配送点":["分拣员","配送员","快递员","调度员","站长"],"物业公司":["物业专员","设施管理员","巡检员","工程主管","项目经理"],"果园":["果农","分级员","育苗员","林业员","园主"],"合作社":["社员","农技员","仓管员","农机调度员","理事长"]})]){const expect=jobAt({sector,form},i),got=compactFormalRoleQuote({sector,form},i);assert.deepEqual(got,{title:expect.title,pay:expect.pay,requires:expect.requires});count++}assert.equal(count,1260);console.log('1260 compact-role source quotes exact')});

test('a changed firm owner removes the private workforce view and discards late read responses',async t=>{
 const {appendFormalWorkforceCapacity,workforceOwnerFirmKey}=await import('../../site/city2d-society.js');
 const {create,view}=await import('./model.mjs');
 const {newBlankPlayer}=await import('./player-shape.mjs');
 const {db,d1}=fixture(),uid='fixture-player',s=create(S.worldMs);
 t.after(()=>db.close());
 s.people[uid]=newBlankPlayer();
 const transfer=owner=>{
  s.firms[0].owner=owner;
  db.prepare("UPDATE society_entities SET body=json_set(body,'$.owner',?) WHERE kind='firms' AND entity_id='0'").run(owner);
  return view(s,uid,[0]).firms[0];
 };
 // Only the panel DOM is synthetic. Feed authorization and ownership use
 // the same GET handler and in-memory SQLite rows as the HTTP tests.
 const observer=globalThis.MutationObserver;
 globalThis.MutationObserver=class{observe(){}};
 t.after(()=>{if(observer===undefined)delete globalThis.MutationObserver;else globalThis.MutationObserver=observer});
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.ownerDocument=doc;this.events={}}
  get isConnected(){return this===root||!!this.parentNode?.isConnected}
  setAttribute(){}
  append(node){node.remove();this.children.push(node);node.parentNode=this}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null}
  replaceChildren(){for(const child of this.children)child.remove()}
  addEventListener(event,fn){this.events[event]=fn}
  nodes(){return [this,...this.children.flatMap(c=>c.nodes())]}
 }
 const doc={createElement:tag=>new Element(tag)},root=doc.createElement('main'),state={};
 const find=text=>root.nodes().find(x=>x.textContent?.includes(text));
 const auth={authorize:async()=>uid,readAuthority:async()=>({ok:true,uid,world:{version:S.worldVersion,processedMs:S.worldMs}})};
 const e={...env,XILE_DB:d1},get=path=>fetchFormalWorkforceCapacity(req(path),e,auth);
 let intercept=r=>r;
 const mount=record=>appendFormalWorkforceCapacity(root,{
  state,city:0,cityName:'合成城市',endpoint:url.split('?')[0],industries:[],active:()=>true,
  firmKey:workforceOwnerFirmKey(0,0,record),
  async fetcher(target,options){
   assert.equal(options.cache,'no-store');
   assert.equal(options.credentials,'same-origin');
   const response=await fetchFormalWorkforceCapacity(new Request(target,options),e,auth);
   return intercept(response);
  }
 });
 const open=async panel=>{
  panel.open=true;panel.events.toggle();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(root.nodes().filter(x=>x.tag==='li').length,12);
 };
 const owned=transfer(uid);
 assert.equal(workforceOwnerFirmKey(0,0,owned),'0');
 assert.equal(workforceOwnerFirmKey(1,0,owned),null);
 assert.equal(workforceOwnerFirmKey(0,0,null),null);
 const panel=mount(owned);
 await open(panel);
 const button=find('读取当前单位');
 button.parentNode.open=true;
 const before=db.prepare('SELECT total_changes() n').get().n;
 await button.events.click();
 assert.ok(find('当前本单位 ·'));
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
 assert.equal(mount(owned),panel);
 const other=transfer('fixture-new-owner');
 assert.equal((await get('&firm=0')).status,403);
 const publicPanel=mount(other);
 assert.ok(!find('当前本单位 ·'));
 assert.ok(!find('读取当前单位'));
 await open(publicPanel);
 const next=mount(transfer(uid));
 await open(next);
 const again=find('读取当前单位');
 again.parentNode.open=true;
 const delayed=Promise.withResolvers(),started=Promise.withResolvers();
 intercept=r=>{started.resolve(r.status);return delayed.promise.then(()=>r)};
 const pending=again.events.click();
 assert.equal(await started.promise,200);
 const afterTransfer=mount(transfer('fixture-new-owner'));
 delayed.resolve();
 await pending;
 assert.ok(!find('当前本单位 ·'));
 assert.ok(!find('读取当前单位'));
 assert.ok(afterTransfer.isConnected);
});
