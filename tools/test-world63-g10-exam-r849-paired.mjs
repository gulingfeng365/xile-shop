import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const pin=JSON.parse(readFileSync(new URL('./fixtures/world63-g10-exam-r849-paired.json',import.meta.url),'utf8'));
const f=pin.fixture,sha=s=>createHash('sha256').update(s).digest('hex');
test('all current R849 exact source fragments match proof digest',()=>{for(const [k,v] of Object.entries(f))assert.equal(sha(v),pin.hashes[k],k);assert.equal(Object.keys(f).length,16);assert.equal(f.replayPrefix,'if(R){if(f.version<R.version)continue;H=!0;');});
function make(modern,kind='school',scope='a'.repeat(64),paper={firm:7,role:1,ticket:11},identity={cid:'fixture-old',generation:2}){
 const requests=[],commandQueue=[],controls=[],cards=[],school={index:0,stage:0,city:0,name:'测试小学',rank:'社区',quality:60,track:null},
 student={school:0,mastery:50,diplomas:[]},firms=Array.from({length:20},(_,i)=>({name:'单位'+i}));
 const data={paused:false,now:100000,me:{...identity,students:{self:{...student},child:{...student}},exam:{firm:paper.firm,role:paper.role,done:0,total:2,question:{ticket:paper.ticket,title:'测试题',choices:['甲','乙','丙']}}},firms};
 const box={world63OwnerPlay:true,world63ReadOnly:false,busy:false,tab:kind==='school'?11:1,city:0,sector:5,firm:paper.firm,studentId:'self',requests,commandQueue,controls,cards,notice:{},data,body:{},visualReturnScope:scope,sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,dialog:{open:true,close(){}},document:{hidden:false,body:{hasAttribute:()=>false}},roleGeneration:d=>d?.me?.generation,
 schools:[school],stages:['小学','初中','高中','大学','硕士','博士'],cityNames:['测试城'],tracks:[],subjects:[],
 card:(label)=>{const root={isConnected:true,label};cards.push(root);return root},el:()=>({}),button:(root,label,fn,disabled=false)=>{const b={root,label,fn,disabled};controls.push(b);return b},show:()=>{},travel:()=>{}};
 vm.createContext(box);const dispatch=f[(modern?'new':'old')+(kind==='school'?'School':'Exam')];
 vm.runInContext(f.role+'\n'+f.action+'\n'+f.sync+'\n'+f.schoolFn+'\n'+(modern?f.support:'')+'\nfunction renderEducation(){const {me,firms}=data;'+dispatch+'}\n',box);
 box.renderEducation();return {box,latest:label=>controls.findLast(b=>b.label===label)};
}
test('actual current school interaction: ordinary role selection preserved, role changes reset, detached/busy controls cannot enqueue',async()=>{
 const old=make(false);old.latest('孩子').fn();old.box.data={...old.box.data,me:{...old.box.data.me,cid:'other',generation:3}};old.box.controls.length=0;old.box.renderEducation();assert.ok(old.latest('✓ 孩子'));
 const next=make(true);const self=next.latest('到校上课');next.latest('孩子').fn();next.box.renderEducation();assert.equal(self.fn(),false);
 assert.ok(next.latest('✓ 孩子'));next.box.data=structuredClone(next.box.data);next.box.controls.length=0;next.box.renderEducation();assert.ok(next.latest('✓ 孩子'));
 const child=next.latest('陪孩子上课');next.box.busy=true;assert.equal(child.fn(),false);assert.equal(next.box.commandQueue.length,0);
 next.box.busy=false;await child.fn();assert.equal(next.box.requests[0].person,'child');assert.equal(next.box.requests[0].op,'attend');
 child.root.isConnected=false;assert.equal(child.fn(),false);
 next.box.data={...next.box.data,me:{...next.box.data.me,cid:'other',generation:3}};next.box.controls.length=0;next.box.renderEducation();assert.ok(next.latest('✓ 本人'));assert.equal(next.latest('✓ 孩子'),undefined);
 assert.equal(next.box.requests.length,1);
});
test('real school panel rejects same snapshot changes, hidden page, revoked scope, new scene and traffic epoch',()=>{
 for(const mutate of [b=>b.data.me.students.self.school=1,b=>b.data.me.students.self.question={ticket:12},b=>b.document.hidden=true,b=>b.sessionRejected=true,b=>b.sceneWakeEpoch++,b=>b.trafficFocusEpoch++,b=>b.world63ReadOnly=true]){
  const v=make(true);const q=v.latest('到校上课');mutate(v.box);assert.equal(q.fn(),false);assert.equal(v.box.requests.length,0);
 }
});
const examOwner=vm.runInNewContext(f.exam+';He'),identity=vm.runInNewContext(f.identity+';({H3,z1})',{crypto,TextEncoder,Uint8Array});
const formalCase=new Function('l','e','c','n','f','Y','He','let w;switch(n.type){'+f.newCase+'}return w');
const oldCase=new Function('l','e','c','n','f','Y','He','let w;switch(n.type){'+f.oldCase+'}return w');
const gate=new Function('e','u2','n','A','t','f','H3','d0','return (async()=>{'+f.newIngress+'})()');
const receipt=new Function('l','t','n','d0','return(async()=>{'+f.receipt+'return R;})()');
const check=(condition,message)=>{if(!condition)throw Error(message)};
const uid='qa-synthetic-school',mkPaper=(firm=7,role=1,ticket=11)=>({firm,role,question:{ticket}});
function store(){
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id)); CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id)); CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER)");
 db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)").run('','national-initial-world.formal.v1','initial-national-world',0,1,12345);
 db.prepare("INSERT INTO society_world VALUES(1,1)").run();
 db.prepare("INSERT INTO society_entities VALUES('people',?,1,?)").run(uid,JSON.stringify({cid:'synthetic-one',generation:2,exam:mkPaper(),certificates:{'9-2':true},students:{self:{mastery:71}},inventory:{book:1}}));
 const q=(sql,...bind)=>db.prepare(sql).get(...bind),read=()=>{const row=q("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?",uid);return {...row,person:JSON.parse(row.body)}};
 const D1={prepare(sql){return{first:async()=>q(sql),bind(...args){return{first:async()=>q(sql,...args)}}}}};
 const scope=async()=>identity.H3(D1,uid,read().person);
 const snapshot=()=>({actor:read(),world:q('SELECT version FROM society_world WHERE singleton=1'),receipts:db.prepare('SELECT * FROM society_receipts ORDER BY actor,request_id').all()});
 const updatePerson=patch=>{const before=read(),p={...before.person,...patch};db.prepare("UPDATE society_entities SET body=?,revision=revision+1 WHERE entity_id=?").run(JSON.stringify(p),uid);db.prepare('UPDATE society_world SET version=version+1 WHERE singleton=1').run()};
 async function transact(command,{lostReply=false}={}){
  // Actual released H3 epoch read, patched ingress and original receipt SQL are
  // executed against SQLite/D1-shaped read interface, then actual He switch.
  // Synthetic transaction below models the enclosing CAS, not full j7/Worker.
  db.exec('BEGIN IMMEDIATE');try{
   const current=read(),head=q('SELECT version FROM society_world WHERE singleton=1').version;
   await gate({formal:true},'formal',command,D1,uid,{state:{people:{[uid]:current.person}}},identity.H3,Error);
   const prior=await receipt((sql,...args)=>D1.prepare(sql).bind(...args),uid,command,Error);
   if(prior){assert.ok(head>=prior.version);db.exec('COMMIT');return {replay:true};}
   formalCase(true,{},current.person,command,{},check,examOwner);
   const next=head+1;
   assert.equal(db.prepare("UPDATE society_entities SET body=?,revision=? WHERE kind='people' AND entity_id=? AND revision=? AND body=?").run(JSON.stringify(current.person),next,uid,current.revision,current.body).changes,1);
   assert.equal(db.prepare("UPDATE society_world SET version=? WHERE singleton=1 AND version=?").run(next,head).changes,1);
   db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)").run(uid,command.request,JSON.stringify(command),0,next,12345);
   db.exec('COMMIT');if(lostReply)return {lost:true};return {replay:false};
  }catch(error){db.exec('ROLLBACK');throw error}
 }
 return {db,read,scope,snapshot,updatePerson,transact};
}
async function clickCancel(scope,paper={firm:7,role:1,ticket:11},actor={cid:'synthetic-one',generation:2},request='qa-school-request-1'){
 const ui=make(true,'exam',scope,paper,actor);await ui.latest('放弃考核').fn();assert.equal(ui.box.requests.length,1);
 return {...structuredClone(ui.box.requests[0]),request};
}
test('paired actual current UI -> real H3 -> exact patched switch and He; successful cancellation, response loss replay preserves next paper',async()=>{
 const s=store();try{
  const scope=await s.scope(),command=await clickCancel(scope);
  assert.equal(command.scope,scope);assert.equal(command.firm,7);assert.equal(command.role,1);assert.equal(command.ticket,11);
  assert.deepEqual(await s.transact(command,{lostReply:true}),{lost:true});assert.equal(s.read().person.exam,undefined);
  assert.deepEqual(s.read().person.certificates,{'9-2':true});assert.deepEqual(s.read().person.students,{self:{mastery:71}});assert.deepEqual(s.read().person.inventory,{book:1});
  s.updatePerson({exam:mkPaper(19,2,25)});const before=s.snapshot();
  assert.deepEqual(await s.transact(command),{replay:true});assert.deepEqual(s.snapshot(),before);
  await assert.rejects(s.transact({...command,request:'qa-wrong-new-id'}),/试卷/);assert.deepEqual(s.snapshot(),before);
  await assert.rejects(s.transact({...command,ticket:25}),/已被使用/);assert.deepEqual(s.snapshot(),before);
  const current=await clickCancel(scope,{firm:19,role:2,ticket:25},{cid:'synthetic-one',generation:2},'qa-school-request-2');
  assert.deepEqual(await s.transact(current),{replay:false});assert.equal(s.read().person.exam,undefined);
  assert.equal(s.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND delta=0").get(uid).n,2);
 }finally{s.db.close()}
});
test('formal ingress rejects old generation or epoch, exact active-paper guard rejects missing/wrong parameters and preview retains old behavior',async()=>{
 const s=store();try{
  const oldScope=await s.scope(),command=await clickCancel(oldScope);
  s.updatePerson({cid:'synthetic-two',generation:3,exam:mkPaper(19,2,25)});
  const before=s.snapshot();await assert.rejects(s.transact(command),/刷新/);assert.deepEqual(s.snapshot(),before);
  const currentScope=await s.scope();assert.notEqual(oldScope,currentScope);
  const current=await clickCancel(currentScope,{firm:19,role:2,ticket:25},{cid:'synthetic-two',generation:3},'qa-school-request-3');
  for(const wrong of [{...current,role:1},{...current,ticket:11},{...current,firm:7},{...current,scope:undefined},{type:'exam',op:'cancel',firm:19,request:current.request}]){
   await assert.rejects(s.transact(wrong),/刷新/);assert.deepEqual(s.snapshot(),before);
  }
  s.db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)").run('','national-initial-world.formal.v2','initial-national-world',0,2,23456);
  const epochChanged=s.snapshot();assert.notEqual(await s.scope(),currentScope);
  await assert.rejects(s.transact(current),/刷新/);assert.deepEqual(s.snapshot(),epochChanged);
  const old={exam:mkPaper(19,2,25)};oldCase(true,{},old,{type:'exam',op:'cancel',firm:7},{},check,examOwner);assert.equal(old.exam,undefined);
  const preview={exam:mkPaper(19,2,25)};formalCase(false,{},preview,{type:'exam',op:'cancel',firm:7},{},check,examOwner);assert.equal(preview.exam,undefined);
 }finally{s.db.close()}
});
test('actual current exam button blocks busy, stale paper, role, hidden and detached controls; exact original old queue reproduced',()=>{
 const old=make(false,'exam');old.box.busy=true;old.latest('放弃考核').fn();assert.equal(old.box.commandQueue.length,1);assert.equal(old.box.commandQueue[0].command.ticket,undefined);
 for(const mutate of [b=>b.busy=true,b=>b.data.me.exam.question.ticket++,b=>b.data.me.generation++,b=>b.data.me.cid='old',b=>b.document.hidden=true,b=>b.tab=11,b=>b.world63ReadOnly=true]){
  const v=make(true,'exam');const c=v.latest('放弃考核');mutate(v.box);assert.equal(c.fn(),false);assert.equal(v.box.requests.length,0);assert.equal(v.box.commandQueue.length,0);
 }
 const v=make(true,'exam');const c=v.latest('放弃考核');c.root.isConnected=false;assert.equal(c.fn(),false);assert.equal(v.box.requests.length,0);
});
