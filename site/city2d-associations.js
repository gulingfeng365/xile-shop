import {address,towns,resident} from './city2d-jobs.js';
import {seats} from './city2d-nation-data.js';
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
// Local demand is estimated from the main urban population, not the whole
// municipality. A stable sample allows distant spectators to see the same
// people without transmitting a separate live position for every person.
export function responseSize(city,slogan,members=0,support=50){
 const topic=/公交|交通|班车|地铁|医疗|住房|工资|学校|教育|图书馆|环境|公园/.test(slogan)?1.18:1;
 const reach=1+.15*Math.log2(1+members)/(1+.16*Math.log2(1+members));
 const participation=.68+.22*(100-support)/100;
 return Math.round(26+Math.sqrt(seats[city].main)*topic*reach*participation)
}
export function activeAssembly(e,now){
 return !!e&&e.start<=now&&now<e.end
}
export function attendance(e,now){
 if(!activeAssembly(e,now))return 0;
 const total=e.turnout??e.volunteers.length;
 const wave=Math.min(1,.12+(now-e.start)/950000,(e.end-now)/750000);
 return Math.ceil(total*wave)
}
const rows=7,spacing=30;
function anchor(e,now){
 const base=square(e.city),seconds=Math.max(0,now-e.start)/50000;
 // Keep the train of participants on the surveyed civic street. The first
 // city's tram avenue is to the east, so it marches west instead.
 const dir=e.city===0?-1:1;
 const walk=e.kind?0:Math.max(0,Math.min(96,seconds-5))*24;
 return {x:base.x+190+dir*walk,y:base.y+74,dir,seconds}
}
function lengths(e,count){
 const columns=Math.ceil(count/rows);
 let left=Math.floor(columns/2);
 if(e.city===0)left=Math.max(left,columns-122);
 if(e.city===2)left=Math.min(left,122);
 return {left,right:columns-left-1}
}
export function assemblyBounds(e,now){
 const count=attendance(e,now);
 if(!count)return;
 const {left,right}=lengths(e,count),a=anchor(e,now);
 return {l:a.x-spacing*left-24,r:a.x+spacing*right+24,t:a.y-78,b:a.y+78}
}
export function nearAssembly(e,now,x,y){
 const area=assemblyBounds(e,now);
 return !!area&&x>=area.l-110&&x<=area.r+110&&y>=area.t-100&&y<=area.b+100
}
// Columns are populated from the centre out. An attendee keeps a permanent
// place and ID even as the camera crosses a tile seam or new ranks arrive.
function columnIndex(e,column){
 const {left,right}=lengths(e,e.turnout??e.volunteers.length);
 const common=Math.min(left,right);
 return Math.abs(column)>common?common+Math.abs(column):column>=0?2*column:-2*column-1
}
function columnOf(e,k){
 const {left,right}=lengths(e,e.turnout??e.volunteers.length);
 const common=Math.min(left,right);
 return k>common*2?(right>left?1:-1)*(k-common):k%2?-(k+1)/2:k/2
}
function position(e,a,index,column){
 const row=index%rows,phase=a.seconds*9+index*.43;
 const moving=!e.kind&&a.seconds>5&&a.seconds<101;
 return {x:a.x+spacing*column+(row%2?7:-6)+Math.sin(index*67)*3,
  y:a.y+(row-3)*21+Math.cos(index*71)*4,
  dir:moving?a.dir:index%2?1:-1,step:moving?Math.sin(phase)*2.8:0}
}
export function marchPoint(e,now,index=0){
 return position(e,anchor(e,now),index,columnOf(e,Math.floor(index/rows)))
}
const palette=['#256757','#c07832','#3d667f','#995350','#996639','#927197','#487e7d','#bb5941','#536249'];
export function marchers(e,now,cam){
 const count=attendance(e,now),a=anchor(e,now),people=[];
 if(!count)return people;
 const {left,right}=lengths(e,count);
 const from=cam?Math.max(-left,Math.floor((cam.left-a.x-80)/spacing)):-left;
 const to=cam?Math.min(right,Math.ceil((cam.right-a.x+80)/spacing)):right;
 for(let column=from;column<=to;column++){
  const first=columnIndex(e,column)*rows;
  for(let i=first;i<Math.min(count,first+rows);i++){
   const n=e.volunteers[i],sample=(Math.imul(i+1,7919)+e.id*1877)%seats[e.city].main;
   const p=position(e,a,i,column);
   const known=n!=null,identity=known?resident(Math.floor(n/5),n%5):resident(Math.floor(sample/5),sample%5);
   const sign=i===0||i%rows===0&&column%7===0;
   people.push({...p,...identity,id:known?identity.id:'local-'+e.city+'-'+sample,
    city:e.city,assembly:e.id,job:assemblyTypes[e.kind]+'参与者',
    placard:sign?e.slogan:undefined,gesture:!sign&&i%11===0?'cheer':null,wave:Math.sin(a.seconds*4+i),
    color:palette[sample%palette.length],
    greeting:'我来参加'+e.host+'的'+assemblyTypes[e.kind]+'。'+e.slogan,
    reply:'想参加的话，到队伍旁边点集会就可以了。'})
  }
 }
 return people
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
   if(g.workplace!=null){
    card(g.name,'单位工会 · '+(g.count+(g.npcCount??0))+' 位会员 · 在职职工请到劳资页办理');
    continue
   }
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
   if(g.workplace!=null)continue;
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
    el(section,'p',f.name+' · 《'+item.title+'》 · '+(item.outOfPrint?'作者已撤下，停止销售':'余 '+item.stock+' 份'));
    if(item.sourceEdition!=null)el(section,'small',item.pen+' · 第 '+item.revision+' 版');
    if(item.content){
     const details=el(section,'details');el(details,'summary',f.effect==='read'?'阅读正文':'查看内容');el(details,'p',item.content)
    }
    for(const review of item.reviews??[])el(section,'p',review.pen+'（评者笔名）：'+review.text);
    if(item.stock&&!item.bought&&!item.outOfPrint)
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
   const box=card(assemblyTypes[e.kind]+' · '+e.slogan,e.host+' · '+e.count+' 人'+(active?' · 预计响应 '+(e.turnout||e.volunteers.length)+' 位街坊':'')+' · '+(active?'进行中':'已结束'));
   if(!active)continue;
   command(box,e.joined?'离开队伍':'加入队伍',e.joined?'withdraw':'attend',()=>({event:e.id}));
   if(e.joined&&!e.kind)button(box,'随队步行',()=>{dialog.close();follow(e)});
   if(e.hosted)command(box,'结束活动','end',()=>({event:e.id}))
  }
 }else{
  let n=0;
  for(const g of groups)for(const item of g.issues)if(item.bought){
   const row=card('《'+item.title+'》',towns[g.city]+' · '+g.legalName+' · '+services[item.industry].item);
   const copy=el(row,'p',item.content);
   if(item.sourceEdition!=null){
    el(row,'small',item.pen+' · 第 '+item.revision+' 版');copy.style.whiteSpace='pre-wrap';
    if(data.culture&&item.mayReview){
     const review=item.ownReview;
     if(!item.outOfPrint){
      const pen=field(row,'书评笔名',20),text=field(row,'书评正文',240);
      pen.value=review?.pen??'';text.value=review?.text??'';
      command(row,'保存私密书评草稿','reviewDraft',()=>({group:g.id,issue:item.id,revision:review?.revision??0,pen:pen.value,text:text.value}));
      if(review&&review.publishedRevision!==review.revision){
       const details=el(row,'details');el(details,'summary','查看将公开的已保存书评');
       el(details,'p',review.pen+'：'+review.text);
       command(details,'确认在游戏内发布上述书评','reviewPublish',()=>({group:g.id,issue:item.id,revision:review.revision,confirm:'in-world-review'}))
      }
     }else if(review)el(row,'p','我的私密书评草稿 · '+review.pen+'：'+review.text);
     if(review?.publishedRevision)command(row,'撤回公开书评','reviewWithdraw',()=>({group:g.id,issue:item.id,revision:review.publishedRevision}));
    }
   }
   n++
  }
  if(!n)el(body,'p','在法人业务中购买的图书和领取的项目会保存在这里。')
 }
}
