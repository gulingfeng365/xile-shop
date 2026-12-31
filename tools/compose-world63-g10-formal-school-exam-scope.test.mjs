import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {composeFormalEducationView,replaceFormalExamCancelAnchors,matchesFormalExamCancellation,hostHash,schoolHash} from './compose-world63-g10-formal-school-exam-scope.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const host=readFileSync(process.env.XILE_EDUCATION_HOST,'utf8'),schoolsSource=process.env.XILE_EDUCATION_SCHOOLS?readFileSync(process.env.XILE_EDUCATION_SCHOOLS,'utf8'):readFileSync(new URL('../site/city2d-schools.js',import.meta.url),'utf8').replaceAll(".js'",".js?v=w63owner2-r149-pr71'"),examSource=process.env.XILE_EDUCATION_EXAM_OWNER?readFileSync(process.env.XILE_EDUCATION_EXAM_OWNER,'utf8'):"function He(e,t,n,r,o){if(r.op===\"cancel\"&&t.exam)return delete t.exam,\"\\u5DF2\\u53D6\\u6D88\\u8003\\u6838\";o(k&&n?.open&&!n.sealed&&n.hiring&&Number.isInteger(r.role)&&U[n.sector].jobs[r.role],\"\\u5C97\\u4F4D\\u672A\\u5F00\\u653E\");let i=r.firm+\"-\"+r.role,s=Y4(n,r.role,t);if(r.op===\"begin\")o(s.pass>0&&!t.exam&&!(t.retry?.[i]>e.now),\"\\u8BF7\\u5148\\u5B8C\\u6210\\u8003\\u8BD5\\u6216\\u7B49\\u5F85\\u8865\\u8003\"),t.exam={key:i,firm:r.firm,role:r.role,pass:s.pass,total:s.questions,score:0,done:0};else{let c=t.exam;if(o(r.op===\"answer\"&&c?.key===i,\"\\u8BF7\\u5148\\u62A5\\u540D\"),xe(c.question,r,qs(n,c,s.civil),o)&&c.score++,c.done++,c.done===c.total)return delete t.exam,c.score<c.pass?((t.retry??={})[i]=e.now+36e5,\"\\u672A\\u901A\\u8FC7\\uFF0C\\u7B54\\u5BF9 \"+c.score+\" \\u9898\\u3002\\u4E00\\u6E38\\u620F\\u5C0F\\u65F6\\u540E\\u53EF\\u518D\\u8003\"):((t.certificates??={})[i]=!0,\"\\u901A\\u8FC7\\u8003\\u6838 \\xB7 \"+n.name+\"\\uFF0C\\u53EF\\u7533\\u8BF7\\u5165\\u804C\")}let a=t.exam,A=e.nextPaper=(e.nextPaper||0)+1,l=qs(n,a,s.civil);return a.question=n7(l,A),\"\\u7B2C \"+(a.done+1)+\" \\u9898\\uFF0C\\u5171 \"+a.total+\" \\u9898\"}";
assert.equal(sha(host),hostHash);assert.equal(sha(schoolsSource),schoolHash);
assert.equal(sha(examSource),'0fcd84c95d7d170e5d36c6c3d7dacc45c432c37d6d9e311edb563f710156ee93');
const candidate=composeFormalEducationView(host,schoolsSource),scope='a'.repeat(64);
const role=host.slice(host.indexOf(' const volunteerScope='),host.indexOf(' const volunteerPending='));
const action=host.slice(host.indexOf(' const action=(root,label,type,args={},disabled=false)=>{'),host.indexOf(' const incident=incidentDialog'));
const start=host.indexOf(' async function sync(command){'),end=host.indexOf('  if(busy)return;',start);
const syncPrefix=host.slice(start,end)+'if(busy)return;requests.push(command);return {ok:true}}';
const schoolFn=schoolsSource.slice(schoolsSource.indexOf('export function schoolPanel(')).replace('export function','function');
const examOwner=vm.runInNewContext(examSource+';He');
const hostBlock=(src,kind)=>{
 const a=src.indexOf(kind==='school'?'  if(tab===11)':'  if(tab===1&&me.exam){',src.indexOf('const {me,firms,cases}=data'));
 const b=src.indexOf(kind==='school'?'  if(tab===1&&me.exam){':'  if(tab===10){',a);assert.ok(a>=0&&b>a);return src.slice(a,b);
};
const supportStart=candidate.output.indexOf(' const formalStudentSelection='),supportEnd=candidate.output.indexOf('\n const commandQueue=',supportStart);
assert.ok(supportStart>=0&&supportEnd>supportStart);
const support=candidate.output.slice(supportStart,supportEnd);
function make(modern,kind='school'){
 const requests=[],commandQueue=[],controls=[],cards=[],school={index:0,stage:0,city:0,name:'测试小学',rank:'社区',quality:60,track:null},
  student={school:0,mastery:50,diplomas:[]},firms=Array.from({length:20},(_,i)=>({name:'单位'+i}));
 const data={paused:false,now:100000,me:{cid:'fixture-old',generation:2,students:{self:{...student},child:{...student}},exam:{firm:7,role:1,done:0,total:2,question:{ticket:11,title:'测试题',choices:['甲','乙','丙']}}},firms};
 const box={world63OwnerPlay:true,world63ReadOnly:false,busy:false,tab:kind==='school'?11:1,city:0,sector:5,firm:7,studentId:'self',requests,commandQueue,controls,cards,notice:{},data,body:{},visualReturnScope:scope,sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,dialog:{open:true,close(){}},
 document:{hidden:false,body:{hasAttribute:()=>false}},roleGeneration:d=>d?.me?.generation,
 schools:[school],stages:['小学','初中','高中','大学','硕士','博士'],cityNames:['测试城'],tracks:[],subjects:[],
 card:(label)=>{const root={isConnected:true,label};cards.push(root);return root},el:()=>({}),
 button:(root,label,fn,disabled=false)=>{const b={root,label,fn,disabled};controls.push(b);return b},show:()=>{},travel:()=>{}};
 vm.createContext(box);
 const dispatch=hostBlock(modern?candidate.output:host,kind);
 vm.runInContext(role+'\n'+action+'\n'+syncPrefix+'\n'+schoolFn+'\n'+(modern?support:'')+'\nfunction renderEducation(){const {me,firms}=data;'+dispatch+'}\n',box);
 box.renderEducation();return {box,latest:label=>controls.findLast(b=>b.label===label)};
}
test('actual school module old child selection persists into a new role; patched same role retains choice and new role resets to self',()=>{
 const old=make(false);old.latest('孩子').fn();old.box.data={...old.box.data,me:{...old.box.data.me,cid:'other',generation:3}};old.box.controls.length=0;old.box.renderEducation();assert.ok(old.latest('✓ 孩子'));
 const next=make(true);next.latest('孩子').fn();next.box.renderEducation();assert.ok(next.latest('✓ 孩子'));
 next.box.data=structuredClone(next.box.data);next.box.controls.length=0;next.box.renderEducation();assert.equal(next.latest('✓ 孩子').label,'✓ 孩子');
 next.box.data={...next.box.data,me:{...next.box.data.me,cid:'other',generation:3}};next.box.controls.length=0;next.box.renderEducation();
 assert.ok(next.latest('✓ 本人'));assert.equal(next.latest('✓ 孩子'),undefined);
});
test('exact school action/old shared queue vs actual patched pupil and current role controls',async()=>{
 const old=make(false);old.latest('孩子').fn();old.box.renderEducation();old.box.busy=true;old.latest('陪孩子上课').fn();assert.equal(old.box.commandQueue[0].command.person,'child');
 const next=make(true),self=next.latest('到校上课');next.latest('孩子').fn();next.box.renderEducation();
 assert.equal(self.fn(),false);assert.equal(next.box.requests.length,0);
 const child=next.latest('陪孩子上课');next.box.busy=true;assert.equal(child.fn(),false);assert.equal(next.box.commandQueue.length,0);
 next.box.busy=false;await child.fn();assert.equal(next.box.requests[0].person,'child');assert.equal(next.box.requests[0].op,'attend');
 next.box.data={...next.box.data,me:{...next.box.data.me,cid:'new'}};assert.equal(child.fn(),false);assert.equal(next.box.requests.length,1);
 const changed=make(true);changed.box.data.me.students.self.school=1;assert.equal(changed.latest('到校上课').fn(),false);assert.equal(changed.box.requests.length,0);
 const stale=make(true);stale.box.sessionRejected=true;assert.equal(stale.latest('到校上课').fn(),false);
});
test('actual current exam UI rejects stale ticket/role and busy queue; valid cancel sends exact role + question + scope',async()=>{
 const old=make(false,'exam');old.box.busy=true;old.latest('放弃考核').fn();assert.equal(old.box.commandQueue.length,1);
 assert.equal(old.box.commandQueue[0].command.ticket,undefined);
 const next=make(true,'exam');const cancel=next.latest('放弃考核');next.box.busy=true;assert.equal(cancel.fn(),false);assert.equal(next.box.commandQueue.length,0);
 next.box.busy=false;await cancel.fn();const q=next.box.requests[0];assert.equal(q.ticket,11);assert.equal(q.role,1);assert.equal(q.firm,7);assert.equal(q.scope,scope);
 next.box.data.me.exam.question.ticket=12;assert.equal(cancel.fn(),false);assert.equal(next.box.requests.length,1);
});
const originalCase='case"exam":w=He(e,c,f,n,Y);break;',scopeAnchor='if(e[u2]&&n?.type==="homeMarket"){';
const patched=replaceFormalExamCancelAnchors(originalCase+'\n'+scopeAnchor);
const at=patched.indexOf('if(e[u2]&&n?.type==="exam"');
const patchedCase=patched.slice(0,at).trim();
const idGuard=patched.slice(at,patched.indexOf(scopeAnchor));
const runGuard=new Function('e','u2','n','A','t','f','H3','d0','return (async()=>{'+idGuard+'})()');
const check=(v,message)=>{if(!v)throw Error(message)};
const current={firm:19,role:2,question:{ticket:25}},other={firm:7,role:1,question:{ticket:11}};
const valid={type:'exam',op:'cancel',firm:19,role:2,ticket:25,scope};
const executeCase=(l,person,n)=>new Function('l','e','c','n','f','Y','He','let w;switch(n.type){'+patchedCase+'}return w')(l,{},person,n,{},check,examOwner);
test('actual old He unconditional cancel removes different firm/new exam; guarded formal old/missing/wrong ticket/role/scope reject, current cancels; preview unchanged',async()=>{
 const old={exam:structuredClone(current)};examOwner({},old,{}, {op:'cancel',firm:7},check);assert.equal(old.exam,undefined);
 for(const cmd of [{...valid,firm:7},{...valid,ticket:11},{...valid,role:1},{type:'exam',op:'cancel',firm:19},{...valid,scope:undefined}]){
  const p={exam:structuredClone(current)};assert.throws(()=>executeCase(true,p,cmd),/刷新/);assert.deepEqual(p.exam,current);
 }
 const formal={exam:structuredClone(current)};executeCase(true,formal,valid);assert.equal(formal.exam,undefined);
 const preview={exam:structuredClone(current)};executeCase(false,preview,{type:'exam',op:'cancel',firm:7});assert.equal(preview.exam,undefined);
 await assert.rejects(runGuard({formal:true},'formal',{...valid,scope:'b'.repeat(64)},null,'uid',{state:{people:{uid:{}}}},async()=>scope,Error),/刷新/);
 await assert.rejects(runGuard({formal:true},'formal',{...valid,scope:undefined},null,'uid',{state:{people:{uid:{}}}},async()=>scope,Error),/刷新/);
 await runGuard({formal:true},'formal',valid,null,'uid',{state:{people:{uid:{}}}},async()=>scope,Error);
});
test('Native SQLite exact existing actor/request replay fixture: lost successful cancel response cannot cancel next examination',()=>{
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,PRIMARY KEY(actor,request_id))');
 const p={exam:structuredClone(other)},old={type:'exam',op:'cancel',firm:7,role:1,ticket:11,scope,request:'old-fixture-request'};
 const transact=n=>{
  const prior=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get('uid',n.request);
  if(prior){assert.equal(prior.command,JSON.stringify(n));return {replay:true}}
  executeCase(true,p,n);db.prepare('INSERT INTO society_receipts VALUES(?,?,?)').run('uid',n.request,JSON.stringify(n));return {replay:false}
 };
 assert.deepEqual(transact(old),{replay:false});assert.equal(p.exam,undefined);p.exam=structuredClone(current);
 assert.deepEqual(transact(old),{replay:true});assert.deepEqual(p.exam,current);
 assert.throws(()=>transact({...old,request:'new-incorrect-id'}),/刷新/);assert.deepEqual(p.exam,current);
 assert.deepEqual(transact({...valid,request:'new-valid-id'}),{replay:false});assert.equal(p.exam,undefined);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,2);db.close();
});
test('exact R838 host candidate and no shared dispatch or other pilot changes',()=>{
 assert.equal(candidate.after,'167be74345feaddecb5a88b522da7aa01be8ac19e7baeb10efd74aed2448d945');
 assert.throws(()=>composeFormalEducationView(host+'\n',schoolsSource));assert.throws(()=>composeFormalEducationView(host,schoolsSource+'\n'));
 const sync=host.slice(host.indexOf(' async function sync(command){'),host.indexOf(' function open(c,k,index,section=1'));
 // Only the exact two role-revocation hooks add selection clearing in sync.
 assert.equal(candidate.output.replaceAll('formalStudentSelection.clear();workforceCapacityReadState','workforceCapacityReadState').includes(sync),true);
 assert.ok(matchesFormalExamCancellation(current,valid));
});
