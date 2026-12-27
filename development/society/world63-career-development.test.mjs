import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {create,act}=await import('./model.mjs');
const {newBlankPlayer}=await import('./player-shape.mjs');
const {assertPnlBalanced}=await import('./enterprise.mjs');
const {world63LifeSnapshot,world63LifeUnchanged}=await import('./world63-life-policy.mjs');
const {jobAt}=await import('../../site/city2d-jobs.js');
const {schools}=await import('../../site/city2d-schools.js');
const {schooling}=await import('./qualifications.mjs');
const {answerFor}=await import('./test-applicant.mjs');
const {advanceCareers,careerAct,careerJob,careerView,hasDrivingLicense,hasLanguageCertificate,
 productionBonus}=await import('./world63-career-development.mjs');
const {careerPanel}=await import('../../site/city2d-career-development.js');
const {default:test}=await import('node:test');

const check=(ok,reason)=>{if(!ok)throw Error(reason)};
const log=(s,line)=>s.news.unshift(line);
const total=s=>s.npcs.reduce((a,n)=>a+n.funds,0)+s.firms.reduce((a,f)=>a+f.cash,0);
function setup(sector=7){
 const s=create(0);
 act(s,'founder',{type:'found',city:0,sector,name:'山谷实业'});
 s.people.worker=newBlankPlayer();
 return s;
}
function courseAction(s,data,id='worker'){
 return careerAct(s,id,{type:'career',...data},check);
}
const profile=(s,id='worker')=>careerView(s,id,[0]);
const courses={
 driving:[18,'停在停止线前','让行人先通过'],
 english:[12,'车站','星期五之前'],
 automation:[16,'按标准抽检','核对量具校准记录']
};
function qualify(s,course){
 const [price,...answers]=courses[course];
 const [delta]=courseAction(s,{op:'enroll',course,price,city:0});
 assert.equal(delta,-price);
 for(const label of answers){
  const {ticket,choices}=profile(s).question;
  courseAction(s,{op:'answer',ticket,answer:choices.indexOf(label)});
 }
 assert.equal(profile(s).question,null);
}
function quote(s,index=s.firms.length-1,id='founder'){
 const q=profile(s,id).firms.find(row=>row.firm===index).next;
 return {op:'research',firm:index,price:q.price,level:q.level,provider:q.provider,round:q.round,providerRound:q.providerRound};
}
function shifts(s,count,striking){
 for(let i=0;i<count;i++){s.tick++;advanceCareers(s,log,striking)}
}

test('driver training uses the local provider and ticketed answers, not client credentials or another life',()=>{
 const s=setup(),p=s.people.worker,f=s.firms[8],cash=total(s);
 const command={op:'enroll',course:'driving',city:0,price:18};
 assert.match(careerJob(s,f,0,p).blocked,/驾驶执照/);
 assert.equal(careerJob(s,f,2,p).blocked,null);
 for(const bad of [{price:0},{city:63},{city:[]},{course:'__proto__'},{course:'constructor'}]){
  assert.throws(()=>courseAction(s,{...command,...bad}));
 }
 p.work={};assert.throws(()=>courseAction(s,command));p.work=null;
 f.sealed=9;assert.throws(()=>courseAction(s,command));f.sealed=0;
 assert.equal(total(s),cash);
 const [delta]=courseAction(s,command);
 assert.equal(delta,-18);assert.equal(total(s)+delta,cash);
 assert.equal(f.pnl.revenue,18);assert.equal(f.pnl.netProfit,18);
 assert.equal(f.priceHistory,undefined);
 assert.throws(()=>courseAction(s,command));
 let q=profile(s).question;
 assert.equal(profile(s,'founder').question,null);
 assert.equal(q.answer,undefined);assert.equal(q.correctIndex,undefined);
 const stale={op:'answer',ticket:q.ticket,answer:q.choices.indexOf('加速驶过')};
 assert.throws(()=>courseAction(s,stale,'founder'));
 assert.throws(()=>courseAction(s,{...stale,answer:'0'}));
 const [,reason]=courseAction(s,stale);
 assert.match(reason,/重试/);assert.equal(hasDrivingLicense(p),false);
 assert.throws(()=>courseAction(s,stale));
 for(const label of courses.driving.slice(1)){
  q=profile(s).question;
  courseAction(s,{op:'answer',ticket:q.ticket,answer:q.choices.indexOf(label)});
 }
 assert.equal(p.energy,64);
 assert.equal(hasDrivingLicense(p),true);
 assert.equal(careerJob(s,f,0,p).blocked,null);
 assert.equal(careerJob(s,f,0,p).pay,jobAt(f,0).pay+2);
 assert.throws(()=>courseAction(s,command));
 assert.equal(total(s)+delta,cash);
 assert.equal(hasDrivingLicense(JSON.parse(JSON.stringify(p))),true);
 p.generation=2;assert.equal(hasDrivingLicense(p),false);
 assert.equal(hasDrivingLicense({career:{generation:1,credentials:{driving:true}}}),false);
});

test('language, self education, prior exams and paid same-sector shifts affect access and salary',()=>{
 const s=setup(),p=s.people.worker,f=s.firms[11],base=jobAt(f,3).pay;
 assert.match(careerJob(s,f,3,p).blocked,/英语/);
 qualify(s,'english');
 assert.equal(hasLanguageCertificate(p),true);
 assert.equal(careerJob(s,f,3,p).blocked,null);
 const school=schools.find(q=>q.stage===3);
 const diploma={school:school.index,major:11,practice:true};
 p.students={child:{diplomas:[diploma]}};
 p.xp[6]=20;
 assert.equal(careerJob(s,f,3,p).pay,base+2);
 p.students.self={diplomas:[diploma]};
 p.xp[23]=6;
 p.certificates={'11-3':true};
 const offer=careerJob(s,f,3,p);
 assert.equal(offer.educationPay,2);assert.equal(offer.experiencePay,2);
 assert.equal(offer.certificatePay,3);assert.equal(offer.pay,base+7);
 assert.equal(profile(s).education,'大学');assert.equal(profile(s).experience,26);
 assert.equal(careerJob(s,s.firms[8],0,p).blocked.includes('驾驶'),true);
});

test('original school and practical exam records unlock advanced technical work without copied experience',()=>{
 const s=setup(),p=s.people.worker,f=s.firms.at(-1);
 const study=(op,fields={},room)=>schooling(s,p,{op,person:'self',...fields},{room},check);
 study('enroll',{target:2});
 for(const grade of [0,1,2]){
  const student=p.students.self,school=schools[student.school];
  assert.equal(school.stage,grade);
  for(let day=0;day<2;day++){
   s.now+=86400000;s.tick+=6;
   study('attend',{},school.id+':1');study('review');
  }
  if(grade===2){
   study('major',{major:7});study('practice',{},school.id+':2');
   const {ticket,choices}=student.question;
   study('answer',{ticket,answer:choices.indexOf('98%')});
   assert.equal(student.practice,true);
   study('graduate');
  }else study('exam',{target:school.index+3});
  study('answer',answerFor(student.question));
 }
 courseAction(s,quote(s),'founder');shifts(s,4);
 courseAction(s,quote(s),'founder');shifts(s,8);
 assert.equal(profile(s).education,'高中');
 assert.match(careerJob(s,f,1,p).blocked,/自动化职业资格/);
 qualify(s,'automation');
 const offer=careerJob(s,f,1,p);
 assert.equal(offer.title,'机器人集成师');assert.equal(offer.blocked,null);
 assert.equal(offer.experiencePay,0);assert.equal(offer.educationPay,2);
 assert.deepEqual(p.xp,{});
});

test('stale research, insider impersonation, closed suppliers and insufficient cash do not spend',()=>{
 const s=setup(),f=s.firms.at(-1),q=quote(s);
 for(const mutation of [{round:1},{providerRound:1},{price:0},{firm:'0'},{provider:0},{level:2},{firm:7},{firm:-1}]){
  assert.throws(()=>courseAction(s,{...q,...mutation},'founder'));
 }
 assert.throws(()=>courseAction(s,q));
 s.firms[5].sealed=1;
 assert.throws(()=>courseAction(s,q,'founder'));s.firms[5].sealed=0;
 f.debt=550;f.cash=220;
 assert.throws(()=>courseAction(s,q,'founder'));f.debt=0;
 const prior=s.firms[5].cash;s.firms[5].cash=Number.MAX_SAFE_INTEGER;
 assert.throws(()=>courseAction(s,q,'founder'));s.firms[5].cash=prior;
 assert.equal(f.cash,220);assert.equal(f.innovation,undefined);assert.equal(f.pnl,undefined);
 assert.equal(s.firms[5].pnl,undefined);
});

test('paid research changes output and recruiting in stages without adding employees or cancelling incumbent work',()=>{
 const s=setup(),index=s.firms.length-1,f=s.firms[index],p=s.people.worker;
 const other=newBlankPlayer(),before=world63LifeSnapshot(s),cash=total(s);
 Object.assign(p,{firm:index,role:0,work:{escrow:12,done:true}});
 f.staff.push('worker');
 const q=quote(s);
 assert.equal(q.price,90);assert.equal(q.provider,5);
 assert.equal(courseAction(s,q,'founder')[0],0);
 assert.throws(()=>courseAction(s,q,'founder'));
 assert.equal(total(s),cash);assert.equal(f.cash,410);assert.equal(s.firms[5].cash,6090);
 assert.equal(f.pnl.costs,90);assert.equal(s.firms[5].pnl.revenue,90);
 assert.equal(productionBonus(f),0);
 shifts(s,2);advanceCareers(s,log);assert.equal(f.innovation.project.progress,2);
 f.sealed=1;shifts(s,2);f.sealed=0;
 shifts(s,1,(_s,firm,role,person)=>firm===f&&role===0&&person===p);
 shifts(s,1,(_s,firm,role,person)=>firm===f&&role===0&&person===s.npcs[index*5]);
 assert.equal(f.innovation.project.progress,2);
 shifts(s,2);
 assert.equal(productionBonus(f),1);assert.equal(f.innovation.level,1);
 assert.equal(careerJob(s,f,0,p).title,'操作工');
 assert.equal(careerJob(s,f,0,p).blocked,null);
 assert.equal(careerJob(s,f,0,other).title,'数控操作员');
 assert.match(careerJob(s,f,0,other).blocked,/自动化/);
 assert.equal(careerJob(s,f,1,other).title,'工程师');
 assert.deepEqual(p.work,{escrow:12,done:true});
 assert.throws(()=>courseAction(s,{op:'enroll',city:0,course:'automation',price:16}));
 p.work=null;qualify(s,'automation');
 assert.equal(careerJob(s,f,0,p).title,'数控操作员');
 assert.ok(careerJob(s,f,0,p).pay>jobAt(f,0).pay);
 const next=quote(s);assert.equal(next.level,2);
 courseAction(s,next,'founder');shifts(s,4);
 assert.equal(productionBonus(f),2);
 assert.equal(careerJob(s,f,1,p).title,'机器人集成师');
 assert.match(careerJob(s,f,1,p).blocked,/同.*业/);
 p.xp[7]=3;assert.equal(careerJob(s,f,1,p).blocked,null);
 assert.deepEqual(f.staff,['worker']);assert.equal(f.sector,7);
 assert.equal(profile(s,'founder').firms[0].payments.length,2);
 assert.equal(profile(s).firms[0].payments,undefined);
 assert.equal(profile(s,'founder').firms[0].next,null);assert.equal(total(s),cash+16);
 assert.equal(assertPnlBalanced(structuredClone(f)).netProfit,-270);
 assert.equal(assertPnlBalanced(structuredClone(s.firms[5])).netProfit,286);
 assert.equal(world63LifeUnchanged(before,s),true);
 const recovered=JSON.parse(JSON.stringify(s));
 assert.equal(productionBonus(recovered.firms[index]),2);
 assert.equal(careerJob(recovered,recovered.firms[index],0,recovered.people.worker).title,'数控操作员');
});

test('all four production sectors can develop, supply peers and keep price and supplier pinned',()=>{
 for(const sector of [6,7,8,10]){
  const s=setup(sector),first=s.firms.at(-1);
  courseAction(s,quote(s),'founder');shifts(s,4);
  courseAction(s,quote(s),'founder');shifts(s,8);
  assert.equal(productionBonus(first),2);
  const {roles}=profile(s,'founder').firms[0];assert.equal(roles.length,2);
  act(s,'peer',{type:'found',city:0,sector,name:'同业伙伴'});
  const stale=quote(s,s.firms.length-1,'peer');shifts(s,1);
  const q=quote(s,s.firms.length-1,'peer'),cash=total(s);
  assert.equal(q.provider,s.firms.length-2);assert.equal(q.price,75);
  assert.throws(()=>courseAction(s,stale,'peer'));
  courseAction(s,q,'peer');assert.equal(total(s),cash);
  assert.equal(first.pnl.revenue,75);assert.equal(first.pnl.netProfit,-195);
  assert.equal(s.firms.at(-1).pnl.costs,75);
 }
});

test('only the existing NPC founder or cooperative can start autonomous research, and only after demand',()=>{
 const s=setup(),i=s.firms.length-1,f=s.firms[i],cash=total(s);
 f.orders=2;shifts(s,6);assert.equal(f.innovation,undefined);
 f.orders=0;f.owner='npc:1';f.founder=1;
 shifts(s,6);assert.equal(f.innovation,undefined);
 f.orders=2;f.stock=8;
 shifts(s,6);assert.equal(f.innovation,undefined);
 f.stock=1;shifts(s,6);
 assert.equal(f.innovation.project.price,90);
 shifts(s,4);assert.equal(productionBonus(f),1);
 delete f.founder;f.owner='coop:'+i;f.collective=true;
 shifts(s,6);assert.equal(f.innovation.project.level,2);
 assert.equal(total(s),cash);
});

test('off-duty NPC retrains on the same actor and treasury, preserving the subsistence floor and avoiding double attendance',()=>{
 const s=setup(),i=8*5,n=s.npcs[i],f=s.firms[8];
 Object.assign(n,{activity:'在家休息',energy:60,skill:12,funds:82});
 shifts(s,1);assert.equal(n.career,undefined);
 n.xp={8:2};shifts(s,1);assert.equal(n.career,undefined);
 n.funds=100;n.activity='在岗';shifts(s,1);assert.equal(n.career,undefined);
 const before=world63LifeSnapshot(s),cash=total(s);
 n.activity='在家休息';
 shifts(s,1,()=>true);assert.equal(n.career,undefined);
 shifts(s,1);assert.equal(n.funds,82);assert.equal(n.career.studiedAt,s.tick);
 assert.equal(hasDrivingLicense(n),false);advanceCareers(s,log);
 assert.equal(hasDrivingLicense(n),false);assert.equal(n.energy,58);
 shifts(s,1);assert.equal(hasDrivingLicense(n),true);
 assert.equal(careerJob(s,f,0,n).pay,jobAt(f,0).pay+2);
 shifts(s,8);
 assert.equal(n.funds,82);assert.equal(f.cash,6018);assert.equal(n.energy,56);
 assert.equal(total(s),cash);assert.equal(world63LifeUnchanged(before,s),true);
});

test('panel actions use server quotes and tickets without trusting actor, pass or wage inputs',()=>{
 const s=setup(),actions=[];
 const el=()=>({setAttribute(){}});
 const render=()=>careerPanel({data:{me:s.people.founder,firms:s.firms.map(f=>({...f,mine:f.owner==='founder'})),
   account:{deposit:100},career:profile(s,'founder')},city:0,body:{},card:el,button:el,el,
   action:(_,label,type,args,disabled)=>{if(!disabled)actions.push({label,type,args})}});
 render();
 assert.deepEqual(actions.find(x=>x.args.op==='research').args,quote(s));
 const entry=actions.find(x=>x.args.course==='driving');assert.equal(entry.type,'career');
 courseAction(s,entry.args,'founder');actions.length=0;render();
 const first=actions.find(x=>x.label===courses.driving[1]);
 assert.deepEqual(Object.keys(first.args).sort(),['answer','op','ticket']);
 courseAction(s,first.args,'founder');actions.length=0;render();
 courseAction(s,actions.find(x=>x.label===courses.driving[2]).args,'founder');
 assert.equal(profile(s,'founder').driving,true);
});

test('optional professional training pays only for an earned skill on a related job, without blocking entry',()=>{
 for(const [course,sector,roles] of [['driving',8,[2,3]],['english',11,[1,4]],['automation',7,[1,2,3]]]){
  const s=setup(),p=s.people.worker,f=s.firms[sector];
  const pay=roles.map(role=>{
   const offer=careerJob(s,f,role,p);
   assert.equal(offer.blocked,null);assert.equal(offer.certificatePay,0);
   return offer.pay
  });
  qualify(s,course);
  roles.forEach((role,i)=>assert.equal(careerJob(s,f,role,p).pay,pay[i]+1));
  assert.equal(careerJob(s,f,course==='driving'?4:0,p).certificatePay,0);
  p.generation=2;
  roles.forEach((role,i)=>assert.equal(careerJob(s,f,role,p).pay,pay[i]))
 }
});

test('voluntary retraining requires actual paid practice, sufficient savings and a free rest shift',()=>{
 const s=setup(),f=s.firms[7],n=s.npcs[7*5+2];
 Object.assign(n,{activity:'在家休息',skill:11,energy:60,funds:145,loyalty:78,xp:{7:3}});
 shifts(s,1);assert.equal(n.career,undefined);
 n.laborShift={tick:s.tick,firm:7,round:0,generation:1,cid:null,amount:16};
 shifts(s,1);assert.equal(n.career,undefined);
 n.funds=146;n.laborShift.generation=2;
 shifts(s,1);assert.equal(n.career,undefined);
 n.laborShift.generation=1;n.work={};
 shifts(s,1);assert.equal(n.career,undefined);
 delete n.work;n.xp[7]=2;
 shifts(s,1);assert.equal(n.career,undefined);
 n.xp[7]=3;n.loyalty=40;
 shifts(s,1);assert.equal(n.career,undefined);
 n.loyalty=78;
 const bank=total(s);
 shifts(s,1);assert.equal(n.funds,130);
 shifts(s,1);assert.equal(n.career.credentials.automation.paid,16);
 assert.equal(careerJob(s,f,2,n).certificatePay,1);
 assert.equal(total(s),bank)
});

test('an incumbent keeps the old skill premium until all requirements for the senior role are met',()=>{
 const s=setup(),i=s.firms.length-1,f=s.firms[i],p=s.people.worker;
 Object.assign(p,{firm:i,role:1});f.staff.push('worker');
 const old=careerJob(s,f,1,p);
 assert.equal(profile(s).progress.extra,1);
 qualify(s,'automation');
 const trained=careerJob(s,f,1,p);
 assert.equal(trained.pay,old.pay+1);assert.equal(profile(s).progress,undefined);
 courseAction(s,quote(s),'founder');shifts(s,4);
 courseAction(s,quote(s),'founder');
 assert.equal(profile(s).progress.waiting,true);
 assert.equal(profile(s).progress.extra,5);
 assert.equal(profile(s).progress.breakEven,null);
 shifts(s,4);
 assert.equal(profile(s).progress.shifts,3);
 assert.equal(profile(s).progress.waiting,false);
 assert.equal(careerJob(s,f,1,p).title,'工程师');
 assert.equal(careerJob(s,f,1,p).pay,trained.pay);
 p.xp[7]=3;
 assert.equal(profile(s).progress,undefined);
 const converted=careerJob(s,f,1,p);
 assert.equal(converted.title,'机器人集成师');
 assert.equal(converted.pay,trained.pay+5+converted.experiencePay);
 f.staff=[];
 p.xp[7]=0;assert.equal(profile(s).progress,undefined)
});
