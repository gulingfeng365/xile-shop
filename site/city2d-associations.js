import {address,towns,resident} from './city2d-jobs.js';
import {streetTop,streetInset} from './city2d-grid.js';
import {upright} from './city2d-projection.js';

// Governance and the catalogue are independent. A single legal entity can
// run several lines of work. Existing orders retain their original terms.
export const circles=['兴趣社团','行业协会','工会','读书会','志愿团体','社区组织','学生社团','学术团体','互助会','创业团队','文化团体','其他'];
export const forms=['有限责任公司','股份有限公司','合作社','社会团体法人','公益基金会','民办非营利机构','集体企业'];
export const nonprofit=i=>[3,4,5].includes(i);
export const services=[
 ['出版社',11,'出版新书','图书',12,'read'],
 ['农产经营',10,'组织配送','小麦',9,'goods'],
 ['公益食堂',6,'筹办爱心餐','爱心餐',0,'meal'],
 ['教育培训',5,'开设公开课','课程',15,'study'],
 ['演出经纪',11,'筹办演出','演出票',10,'leisure'],
 ['社区门诊',4,'排班接诊','康复服务',18,'care'],
 ['食品加工',7,'开工生产','面粉',12,'goods'],
 ['零售门店',6,'上架商品','营养餐',13,'goods'],
 ['餐饮服务',6,'制作套餐','套餐',10,'meal'],
 ['旅馆住宿',9,'开放客房','住宿',22,'rest'],
 ['文旅服务',8,'安排游览','导览',14,'leisure'],
 ['体育俱乐部',5,'组织训练','训练课',15,'fitness'],
 ['报刊传媒',11,'发行新刊','刊物',8,'read'],
 ['法律咨询',2,'开设讲座','普法课',11,'study'],
 ['财会服务',3,'开设讲座','财务课',11,'study'],
 ['科研机构',5,'发表成果','研究报告',8,'read'],
 ['公益救助',4,'组织义诊','义诊服务',0,'care'],
 ['自定义项目',11,'发布项目','项目资料',0,'read']
].map(([name,sector,action,item,price,effect])=>({name,sector,action,item,price,effect}));
export const assemblyTypes=['游行','示威'];
export const duration=6000000;
export function square(city){
 const {i,j}=address(city,0);
 return {x:i*840,y:streetTop(j)+streetInset(j)+206}
}
// The public walk runs along the civic quarter's north pavement. Times
// come from the shared clock. A loop has two legs and two short stops.
export function marchPoint(e,now,index=0){
 const base=square(e.city);
 const seconds=Math.max(0,(now-e.start)/50000);
 const row=Math.floor(index/2);
 if(e.kind===1)return {x:base.x+83+row*48+index%2*20,y:base.y+index%2*10,dir:1,step:0};
 const time=(Math.max(0,seconds-6)-row*1.32-index%2*.57+40)%40;
 const offset=Math.max(0,Math.min(1,Math.min(time,38-time)/18));
 return {x:base.x+152+offset*582+row*3,y:base.y+index%2*9,
  dir:time<19?1:-1,step:seconds>6&&(time>0&&time<18||time>20&&time<38)?Math.sin(time*10)*2.8:0}
}
export function activeAssembly(e,now){
 return !!e&&e.start<=now&&now<e.end
}
export function nearAssembly(e,now,x,y){
 if(!activeAssembly(e,now))return false;
 return [0,Math.floor(e.volunteers.length/2),e.volunteers.length-1].some(i=>{
  const q=marchPoint(e,now,i);
  return Math.hypot(q.x-x,q.y-y)<175
 })
}
export function marchers(e,now){
 return e.volunteers.map((n,i)=>{
  const p=marchPoint(e,now,i),person=resident(Math.floor(n/5),n%5);
  return {...p,...person,city:e.city,assembly:e.id,job:assemblyTypes[e.kind]+'参与者',
   color:['#256757','#c07832','#3d667f','#995350'][n%4],
   greeting:'我来参加'+e.host+'的'+assemblyTypes[e.kind]+'。'+e.slogan,
   reply:'还在市政厅门前这条街上，想加入就到队伍旁边来。'}
 })
}
export function placard(c,x,y,text,main=false){
 c.save();c.translate(x,y);upright(c);
 c.font='bold 12px system-ui';c.textAlign='center';
 const w=Math.min(178,c.measureText(text).width+16);
 c.fillStyle='#754627';c.fillRect(-2,-62,4,39);
 c.fillStyle=main?'#18594c':'#973f28';
 c.beginPath();c.roundRect(-w/2,-70,w,23,4);c.fill();
 c.fillStyle='#fff0c8';c.fillText(text,0,-54,w-8);c.restore()
}

// The directory and the street use the same event IDs. No player account
// identifier is sent with the public roster, publications or receipts.
export function associationPanel({body,card,el,button,city,data,dialog,travel,sync,refresh,page,follow}){
 const {groups,events}=data.associations;
 body.classList.add('associationPage');
 const menu=el(body,'div');
 ['社团名录','法人业务','街头活动','我的书架'].forEach((name,i)=>{
  button(menu,name,()=>{page.index=i;refresh()}).setAttribute('aria-pressed',page.index===i)
 });
 const field=(box,name,max)=>{
  const input=el(box,max>40?'textarea':'input');
  input.placeholder=name;input.ariaLabel=name;input.maxLength=max;
  return input
 };
 const options=(box,name,items)=>{
  const select=el(box,'select');select.ariaLabel=name;
  for(const [value,text] of items)select.add(new Option(text,String(value)));
  return select
 };
 const command=(box,title,op,read=()=>({}))=>button(box,title,async()=>{
  const response=await sync({type:'association',op,city,...read()});
  if(response?.me&&['start','attend','withdraw','end'].includes(op))dialog.close()
 },data.paused);
 const local=groups.filter(g=>g.city===city);
 if(page.index===0){
  const box=card(towns[city]+' · 新社团','社团开放加入。成立后可在法人业务中登记独立法人。');
  const circle=options(box,'社团性质',circles.map((c,i)=>[i,c]));
  const name=field(box,'社团名称',20);
  command(box,'成立社团','create',()=>({name:name.value,circle:+circle.value}));
  for(const g of local){
   const row=card(g.name,circles[g.circle]+' · '+g.count+' 人 · '+(g.legalName||'尚未登记法人')+(g.manager?' · 我是负责人':g.member?' · 已加入':''));
   if(!g.manager)command(row,g.member?'退出社团':'加入社团',g.member?'leave':'join',()=>({group:g.id}));
   if(g.manager&&g.count>1){
    const section=el(row,'details');el(section,'summary','移交负责人');
    command(section,'确认移交给最早加入的其他成员','transfer',()=>({group:g.id}))
   }
  }
 }else if(page.index===1){
  if(!local.length)el(body,'p','本市尚无社团。先去社团名录成立一家。');
  for(const g of local){
   const group=g.id;
   if(g.form==null){
    const box=card(g.name,g.manager?'登记时从个人账户转入法人账户 120 元。':'等待负责人登记法人');
    if(!g.manager)continue;
    const select=options(box,'法人类型',forms.map((f,i)=>[i,f]));
    const industry=options(box,'主营业务',services.map((f,i)=>[i,f.name]));
    const name=field(box,'法人名称',20);
    command(box,'登记法人','register',()=>({group,form:+select.value,industry:+industry.value,name:name.value}));
    continue
   }
   const box=card(g.legalName,g.serial+' · '+forms[g.form]+' · '+g.name);
   el(box,'p','主营 '+services[g.industry].name+' · '+(nonprofit(g.form)?'结余留作公共服务':'可按成员分配结余'));
   if(g.member){
    el(box,'p','法人余额 '+g.cash+' 元');
    command(box,'追加出资 30 元','fund',()=>({group}))
   }
   if(g.manager){
    const industry=options(box,'开展业务',services.map((f,i)=>[i,f.name]));
    industry.value=g.industry;
    el(box,'small','每批 6 份。法人支付本市供应商 24 元，可跨行业开展业务。');
    const title=field(box,'项目名称或书名',22);
    const text=field(box,'项目内容或短篇正文',180);
    const submit=command(box,'发布','issue',()=>({group,industry:+industry.value,title:title.value,content:text.value}));
    industry.onchange=()=>submit.textContent=services[industry.value].action;
    industry.onchange();
    if(!nonprofit(g.form)&&g.cash>=120+g.count*5)command(box,'成员分红 · 每人 5 元','dividend',()=>({group}))
   }
   if(g.due)command(box,'领取分红 '+g.due+' 元','claim',()=>({group}));
   for(const item of g.issues){
    const f=services[item.industry],section=el(box,'div');
    el(section,'p',f.name+' · 《'+item.title+'》 · 余 '+item.stock+' 份');
    if(item.content){
     const details=el(section,'details');el(details,'summary',f.effect==='read'?'阅读正文':'查看内容');el(details,'p',item.content)
    }
    if(item.stock&&!item.bought)
     command(section,(f.price?'购买':'领取')+f.item+(f.price?' · '+f.price+' 元':''),'buy',()=>({group,issue:item.id,price:f.price}))
   }
  }
 }else if(page.index===2){
  const row=card(towns[city]+' · 市政厅前','在市政厅门前发起，步行到队伍旁可加入。游行沿街往返，示威原地举牌。活动持续 1 小时 40 分游戏时间。');
  button(row,'去集合点',()=>{dialog.close();travel(address(city,0))});
  const host=options(row,'发起身份',[['','个人'],...local.filter(g=>g.manager).map(g=>[g.id,g.legalName||g.name])]);
  const slogan=field(row,'活动诉求',18);
  assemblyTypes.forEach((name,kind)=>command(row,'发起'+name,'start',()=>({group:+host.value||null,kind,slogan:slogan.value})));
  for(const e of events.filter(e=>e.city===city)){
   const active=activeAssembly(e,data.now);
   const box=card(assemblyTypes[e.kind]+' · '+e.slogan,e.host+' · '+e.count+' 人 · '+(active?'进行中':'已结束'));
   if(!active)continue;
   command(box,e.joined?'离开队伍':'加入队伍',e.joined?'withdraw':'attend',()=>({event:e.id}));
   if(e.joined&&!e.kind)button(box,'随队步行',()=>{dialog.close();follow(e)});
   if(e.hosted)command(box,'结束活动','end',()=>({event:e.id}))
  }
 }else{
  let n=0;
  for(const g of groups)for(const item of g.issues)if(item.bought){
   const row=card('《'+item.title+'》',towns[g.city]+' · '+g.legalName+' · '+services[item.industry].item);
   el(row,'p',item.content);n++
  }
  if(!n)el(body,'p','在法人业务中购买的图书和领取的项目会保存在这里。')
 }
}
