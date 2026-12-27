import {forms,circles,services,nonprofit,responseSize,attendance,duration,assemblyTypes,activeAssembly,nearAssembly,square} from '../../site/city2d-associations.js';
import {national} from '../../site/city2d-grid.js';
import {towns} from '../../site/city2d-jobs.js';
import {inCustody} from '../../site/city2d-law.js';

function label(text,max,check){
 const value=typeof text==='string'&&text.trim();
 check(value&&value.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value),'请填写有效内容，最多 '+max+' 字');
 return value
}
const contains=(g,id)=>g.members.includes(id);
const next=s=>s.nextAssociation=(s.nextAssociation||0)+1;
export function associationView(s,id){
 const editionByNumber=new Map((s.cultureEditions??[]).map(e=>[e.number,e]));
 const groups=(s.associations||[]).map(({members,owner,cash,issues,dividends,program,...g})=>{
  const member=members.includes(id);
  return {...g,member,due:dividends.find(d=>d.id===id)?.amount||0,manager:owner===id,count:members.length,cash:member?cash:undefined,
   issues:issues.map(({buyers,content,bookReviews,...item})=>{
    const bought=buyers.includes(id);
    const edition=editionByNumber.get(item.sourceEdition),outOfPrint=item.sourceEdition!=null&&!edition?.active;
    const reviews=bookReviews??[],own=bought?reviews.find(r=>r.reader===id):undefined;
    return {...item,bought,...(item.sourceEdition!=null?{outOfPrint,mayReview:bought&&!!edition&&edition.owner!==id,
     reviews:outOfPrint?[]:reviews.flatMap(r=>r.public?[{pen:r.public.pen,text:r.public.text,at:r.public.at}]:[]),
     ownReview:own&&{pen:own.pen,text:own.text,revision:own.revision,publishedRevision:own.public?.revision}}:{}),
     content:bought||member&&item.sourceEdition==null?content:undefined}
   })}
 });
 const events=(s.assemblies||[]).map(({owner,participants,...e})=>({...e,hosted:owner===id,
  joined:participants.includes(id),registered:participants.length,count:participants.length+(activeAssembly(e,s.now)?attendance(e,s.now):e.peak??e.turnout??e.volunteers.length)}));
 return {groups,events}
}
export function associations(s,id,a,spot,check){
 check(national,'需要全国城市服务');
 const groups=s.associations??=[],events=s.assemblies??=[];
 const g=groups.find(q=>q.id===a.group);
 check(g?.workplace==null,'单位工会由在职职工在劳资页办理');
 const city=g?.city??a.city;
 const member=g&&contains(g,id),manager=g?.owner===id;
 const validCity=Number.isInteger(city)&&city>=0&&city<towns.length;
 const unique=name=>check(!groups.some(q=>q.name===name||q.legalName===name),'名称已登记');
 switch(a.op){
 case 'create':{
  check(validCity&&groups.filter(q=>q.owner===id).length<12,'请核对城市或先管理已有社团');
  const name=label(a.name,20,check);unique(name);
  check(Number.isInteger(a.circle)&&circles[a.circle],'请选择社团性质');
  groups.push({id:next(s),name,circle:a.circle,dividends:[],city,owner:id,members:[id],cash:0,issues:[],since:s.now});
  return [0,'成立了'+name]
 }
 case 'join':
  check(g&&!member,'已加入或社团不存在');g.members.push(id);return [0,'加入'+g.name];
 case 'leave':
  check(member&&!manager,'负责人请先移交管理权');
  g.members.splice(g.members.indexOf(id),1);return [0,'退出'+g.name];
 case 'transfer':
  check(manager&&g.members.length>1,'还没有其他成员');
  g.owner=g.members.find(q=>q!==id);return [0,'已移交给最早加入的其他成员'];
 case 'register':{
  check(manager&&g.form==null&&Number.isInteger(a.form)&&forms[a.form],'无法登记法人');
  const name=label(a.name,20,check);unique(name);
  check(Number.isInteger(a.industry)&&services[a.industry],'请选择主营业务');
  g.industry=a.industry;g.form=a.form;g.legalName=name;g.cash+=120;g.serial='XL-'+String(g.id).padStart(6,'0');
  return [-120,'登记'+name+'，120 元实缴至独立账户']
 }
 case 'fund':
  check(member&&g.form!=null,'请先加入已登记法人');g.cash+=30;return [-30,'向'+g.legalName+'出资 30 元'];
 case 'dividend':{
  check(manager&&g.form!=null&&!nonprofit(g.form)&&g.cash>=120+5*g.members.length,'不可分红或余额不足');
  for(const key of g.members){
   let row=g.dividends.find(d=>d.id===key);
   if(!row)g.dividends.push(row={id:key,amount:0});
   row.amount+=5;g.cash-=5
  }
  return [0,'已向每位成员划拨 5 元分红']
 }
 case 'claim':{
  const row=g?.dividends.find(d=>d.id===id);
  check(row?.amount>0,'暂无可领取分红');const amount=row.amount;row.amount=0;
  return [amount,'分红到账 '+amount+' 元']
 }
 case 'reprint':{
  const edition=s.cultureEditions?.find(e=>e.number===a.number&&e.active);
  check(manager&&g.form!=null&&g.industry===0&&g.cash>=24,'需有权管理的出版社和至少 24 元法人余额');
  check(edition?.owner===id&&a.confirm==='license-book-run','仅作者可授权重印自己的当前公开版');
  check(!g.issues.some(q=>q.sourceEdition===edition.number),'此出版社已为这个版本发行一批');
  const f=s.firms[city*12+services[0].sector];
  check(f.open&&!f.sealed&&f.stock>0,'本市供应单位暂时缺货');
  f.cash+=24;g.cash-=24;f.stock--;
  // Paid readers retain this immutable licensed copy if the author later
  // removes the edition from the shelf. An unsold copy cannot then be sold.
  g.issues.unshift({id:next(s),title:edition.title,content:edition.body,industry:0,stock:6,buyers:[],date:s.now,
   sourceEdition:edition.number,pen:edition.pen,revision:edition.revision});
  return [0,g.legalName+' · '+edition.title+' 已推出 6 份'];
 }
 case 'issue':{
  check(manager&&g.form!=null&&g.cash>=24,'需要负责人办理，法人余额至少 24 元');
  const title=label(a.title,22,check),content=label(a.content,180,check);
  check(!g.issues.some(q=>q.title===title),'项目标题重复');
  check(Number.isInteger(a.industry)&&services[a.industry],'请核对项目类型');
  const f=s.firms[city*12+services[a.industry].sector];
  check(f.open&&!f.sealed&&f.stock>0,'本市供应单位暂时缺货');
  f.cash+=24;g.cash-=24;f.stock--;
  g.issues.unshift({id:next(s),title,content,industry:a.industry,stock:6,buyers:[],date:s.now});
  return [0,g.legalName+' · '+title+' 已推出 6 份']
 }
 case 'reviewDraft':case 'reviewPublish':case 'reviewWithdraw':{
  const issue=g?.issues.find(q=>q.id===a.issue&&q.sourceEdition!=null);
  const edition=issue&&s.cultureEditions?.find(e=>e.number===issue.sourceEdition);
  check(edition&&edition.owner!==id&&issue.buyers.includes(id),'仅原版的已购读者可撰写书评');
  const reviews=issue.bookReviews??[],own=reviews.find(r=>r.reader===id);
  if(a.op==='reviewWithdraw'){
   check(own?.public&&a.revision===own.public.revision,'书评已撤回或已变化');
   delete own.public;
   return [0,'已撤回公开书评，草稿仍保留'];
  }
  check(edition.active,'作者已撤下此版，停止新增书评');
  if(a.op==='reviewDraft'){
   const pen=label(a.pen,20,check),text=label(a.text,240,check);
   const revision=(own?.revision??0)+1;
   check(a.revision===revision-1&&Number.isSafeInteger(revision),'草稿已变化，请刷新');
   if(own)Object.assign(own,{pen,text,revision});
   else issue.bookReviews=[...reviews,{reader:id,pen,text,revision}];
   return [0,'书评草稿已私下保存'];
  }
  check(own&&a.revision===own.revision&&own.public?.revision!==own.revision&&a.confirm==='in-world-review',
   '请确认公开当前草稿');
  own.public={pen:own.pen,text:own.text,at:s.now,revision:own.revision};
  return [0,'书评已在游戏内公开'];
 }
 case 'buy':{
  const q=g?.issues.find(q=>q.id===a.issue),form=services[q?.industry],p=s.people[id];
  check(q&&q.stock>0&&!q.buyers.includes(id)&&a.price===form.price,'已领取、售罄或价格有变化');
  check(q.sourceEdition==null||s.cultureEditions?.some(e=>e.number===q.sourceEdition&&e.active),'作者已撤下此版，停止销售');
  q.stock--;q.buyers.push(id);g.cash+=form.price;
  if(form.effect==='goods')p.bag[form.sector]=(p.bag[form.sector]||0)+1;
  if(form.effect==='meal')p.servings=(p.servings||0)+1;
  if(form.effect==='study'){const daily=p.daily??={},school=daily.school??={credits:0};school.credits=(school.credits||0)+1}
  if(form.effect==='leisure'||form.effect==='rest')p.energy=Math.min(100,p.energy+(form.effect==='rest'?24:5));
  if(form.effect==='care')p.health=Math.min(100,(p.health??100)+12);
  if(form.effect==='fitness')p.energy=Math.min(100,p.energy+10);
  return [-form.price,'已获得'+form.item+' · '+q.title]
 }
 case 'start':{
  check(validCity&&(a.group==null||manager)&&Number.isInteger(a.kind)&&assemblyTypes[a.kind],'请选择活动和有权代表的组织');
  const {x,y}=square(city);
  check(spot?.room==='street'&&Math.hypot(spot.x-x-190,spot.y-y)<140,'请步行至市政厅门前集合');
  check(!events.some(e=>activeAssembly(e,s.now)&&(e.city===city||e.participants.includes(id))),'本市已有活动或你正在参加另一场活动');
  const slogan=label(a.slogan,18,check);
  const volunteers=[];
  for(let k=0;k<60;k++){
   const n=city*60+(k*17+city+(s.nextAssociation||0))%60,p=s.npcs[n];
   if(!p||p.tram||p.coverUntil>s.tick||p.knockedOutUntil>s.now||inCustody(p.armory?.case)||(p.energy??75)<20||p.activity==='在岗')continue;
   if((n*41+s.tick*11)%100>p.trust)continue;
   volunteers.push(n)
  }
  const turnout=responseSize(city,slogan,g?.members.length,s.districts[city].support);
  const host=g?.legalName||g?.name||'市民自发';
  const number=next(s);s.people[id].assembly=number;
  events.unshift({id:number,owner:id,city,host,kind:a.kind,slogan,participants:[id],volunteers,turnout,start:s.now,end:s.now+duration});
  let past=0;
  s.assemblies=events.filter(e=>activeAssembly(e,s.now)||++past<=63);
  return [0,host+'发起'+assemblyTypes[a.kind]+' · '+slogan]
 }
 default:{
  const e=events.find(q=>q.id===a.event);
  check(activeAssembly(e,s.now),'活动已经结束');
  if(a.op==='end'){
   check(e.owner===id,'需要发起人操作');e.peak=attendance(e,s.now);e.end=s.now;
   for(const key of e.participants)if(s.people[key]?.assembly===e.id)delete s.people[key].assembly;
   return [0,'活动结束']
  }
  if(a.op==='withdraw'){
   check(e.participants.includes(id),'未参加该活动');
   e.participants.splice(e.participants.indexOf(id),1);delete s.people[id].assembly;return [0,'已离开队伍']
  }
  check(a.op==='attend'&&!events.some(q=>activeAssembly(q,s.now)&&q.participants.includes(id)),'已参加活动或操作无效');
  check(spot?.room==='street'&&nearAssembly(e,s.now,spot.x,spot.y),'请先走到队伍旁');
  e.participants.push(id);s.people[id].assembly=e.id;return [0,'已加入'+assemblyTypes[e.kind]]
 }
 }
}
