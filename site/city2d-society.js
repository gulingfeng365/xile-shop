import {industries,towns,cities,shiftMs,address,frontage} from './city2d-jobs.js';
const endpoint='/api/world/society';
export function connect(travel,clear,syncMap){
 const dialog=document.querySelector('#society'),body=dialog.querySelector('section');
 const status=dialog.querySelector('output'),notice=dialog.querySelector('footer');
 const citySelect=dialog.querySelector('select'),tabs=dialog.querySelector('nav');
 let data,city=0,sector=0,tab=0,firm=0,busy=false,last=0,pending,syncAfterError=false;
 const el=(root,tag,value='')=>{
  const x=document.createElement(tag);x.textContent=value;root.append(x);return x
 };
 const button=(root,label,fn,disabled=false)=>{
  const b=el(root,'button',label);b.onclick=fn;b.disabled=disabled;return b
 };
 const card=(name,detail)=>{
  const box=el(body,'article');el(box,'b',name);el(box,'p',detail);return box
 };
 const action=(root,label,type,args={},disabled=false)=>button(root,label,()=>sync({type,...args}),disabled||data.paused);
 const at=f=>{city=f.city;sector=f.sector;firm=data.firms.indexOf(f)};
 function show(n=tab){
  tab=n;body.scrollTop=0;render()
 }
 function visit(c,k){dialog.close();travel(address(c,k))}
 function render(){
  citySelect.value=city;
  [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
  body.replaceChildren();
  const title=['市政花园 · 大学街','滨港铁路 · 货运码头','湖岸步道 · 松林农场'][city];
  if(tab===0||!data){
   const r=card(towns[city],title+'　｜　首批开放 3 / '+cities.length+' 城');
   button(r,'搭车到市中心',()=>visit(city,[0,9,10][city]));
   button(r,'自驾导航',()=>{dialog.close();travel(address(city,[0,9,10][city]),true)});
   const grid=el(body,'div');grid.className='sectors';
   industries.forEach((s,k)=>{
    const b=button(grid,s.place,()=>visit(city,k));
    el(b,'small',s.name)
   });
   if(!data)return;
   el(body,'h3','城市消息');
   for(const item of data.news.slice(0,8))el(body,'p',item);
   if(!data.news.length)el(body,'p','各行各业正在营业，可以到招聘栏挑选工作。');
   return
  }
  const {me,firms,cases}=data,employer=firms[me.firm],work=me.work;
  if(tab===1||tab===2){
   const select=el(body,'select');
   firms.forEach((f,i)=>{if(f.city===city)el(select,'option',industries[f.sector].name+' · '+f.name+(f.mine?'（我的）':'')).value=i});
   select.value=firm;select.onchange=()=>{at(firms[select.value]);show()};
   const f=firms[firm],s=industries[sector],input=industries[s.input];
   const r=card(f.name+' · '+(!f.open?'破产':f.sealed?'查封中':f.hiring?'招聘中':'停止招聘'),
     input.product+' → '+s.product+'　库存 '+f.stock+' · 已供货 '+f.orders+' 批');
   if(f.sites?.length)f.sites.forEach((index,n)=>button(r,n?'分店 '+n:'前往总店',()=>{
    dialog.close();travel({...frontage(city,index),name:f.name})
   }));
   else button(r,'前往'+s.place,()=>visit(city,sector));
   if(tab===1){
    s.jobs.forEach((j,i)=>{
     const mine=me.firm===firm&&me.role===i,occupied=f.staff.includes(i);
     const row=card(j.title+'　'+j.pay+' / 班',j.duty+' · '+(j.requires?'任命需 '+j.requires+' 班履历':'可直接应聘'));
     const npc=f.crew[i];
     el(row,'small','候补 '+npc.name+'　'+(npc.memory||'待命'));
     button(row,mine?'我的班次':occupied?'在职':j.requires?'申请任命':'应聘',()=>{
      if(mine)show(3);else sync({type:'apply',firm,role:i})
     },!mine&&(data.paused||!f.open||!f.hiring||!!f.sealed||occupied||!!work||j.requires>(me.xp[firm]||0)))
    });
   }else{
    el(r,'p','公司资金 '+f.cash+' · 贷款 '+f.debt+' · 信誉 '+f.reputation+' · '+f.branches+' 个网点');
    if(f.mine&&f.open){
     action(r,'注资 100','invest',{firm});action(r,'分红 50','draw',{firm});
     action(r,f.hiring?'停止招聘':'开放招聘','hiring',{firm});
     action(r,'贷款 500','loan',{firm},!!f.debt);action(r,'增设网点 350','expand',{firm});
     action(r,'违规退税 20','evade',{firm},!!f.violations);
     const suppliers=card('供货合同 · 已履约 '+f.contracts+' 批','每批 30，每日租金 12，贷款分五天每天还 110。');
     firms.forEach((g,i)=>{if(g.city===city&&g.sector===s.input&&g.open)
      action(suppliers,(f.contract===i?'已签约 ':'签约 ')+g.name,'contract',{firm,source:i},f.contract===i)})
    }
    if(sector>=3&&f.open){
     action(r,'投诉企业','complain',{firm});
     if(employer?.city===city&&employer.sector<2&&industries[employer.sector].jobs[me.role].requires){
      const order=card('下达调查令','普通调派 2 人和 1 辆车，扩大调派 8 人和 4 辆车。无依据下令可能被追责。');
      for(const formal of [true,false])for(const large of [false,true])
       action(order,(formal?'书面':'口头')+(large?' · 64':' · 16'),'order',{firm,formal,large})
     }
     const box=card('在'+towns[city]+'创办'+s.name+'企业','从个人存款划入公司 500，开业后可直达新店。');
     const name=el(box,'input');name.placeholder='企业名称';name.maxLength=16;
     button(box,'登记开业',()=>sync({type:'found',name:name.value,sector,city}),data.paused)
    }else el(body,'p','切换至金融、医疗等行业可注册企业。');
   }
  }else if(tab===3){
   if(employer){
    const j=industries[employer.sector].jobs[me.role];
    const box=card(employer.name+' · '+j.title,(me.xp[me.firm]||0)+' 班履历 · 每班 4 游戏小时，约 4 分 48 秒。离线暂停计时。');
    button(box,'去单位',()=>{
     if(!employer.sites)return visit(employer.city,employer.sector);
     dialog.close();travel({...frontage(employer.city,employer.sites[0]),name:employer.name})
    });
    if(!work){action(box,'接班','start');action(box,'离职','quit')}
    else{
     el(box,'p','剩余约 '+Math.ceil((shiftMs-work.elapsed)/50000)+' 秒 · '+(work.done?'任务已完成':'待完成任务'));
     action(box,j.duty,'duty',{},work.done);action(box,'领薪 '+j.pay,'pay',{},!work.done||work.elapsed<shiftMs);
     action(box,'放弃本班','cancel');
     if(work.done&&!work.delivered){
      const orders=card('交付下游','选一位客户交货。客户消耗一份库存，向单位支付 30，单位信誉 +1。');
      firms.forEach((f,i)=>{
       if(f.open&&!f.sealed&&f.city===employer.city&&industries[f.sector].input===employer.sector&&(f.contract==null||f.contract===me.firm))
        action(orders,f.name+' · 库存 '+f.stock,'deliver',{firm:i},f.stock>=20*f.branches)
      })
     }
    }
   }else button(body,'去应聘',()=>show(1));
   for(const f of firms.filter(f=>f.mine))button(body,f.name,()=>{at(f);show(2)});
   el(body,'h3','个人记录');for(const item of me.history)el(body,'p',item);
   el(body,'h3','银行往来');for(const x of data.ledger)el(body,'p','第 '+(1+Math.floor((x.world_ms+28800000)/86400000))+' 天　'+(x.delta>0?'+':'')+x.delta)
  }else{
   if(me.suspended)action(body,'停职中 · 出席听证','hearing');
   if(!cases.length)el(body,'p','暂无可查看的案件。可在企业页投诉，获任命的本城主管可下令调查。');
   for(const c of cases){
    const box=card('第 '+c.id+' 号 · '+c.target,c.result||((c.formal?'书面':'口头')+'指令 · '+c.units+' 人 · '+(c.reply||'等待回应')));
    if(c.result)continue;
    const info={caseId:c.id};
    if(c.proof.length)el(box,'p',c.proof.join('、'));
    if(c.agent){
     action(box,'保留原始指令','retain',info);
     if(!c.reply)for(const choice of ['执行','要求补件','拒绝','举报','通知老板','联系记者'])action(box,choice,'reply',{...info,choice})
    }
    if(c.owner&&!c.appeal){action(box,'申诉','appeal',info);action(box,'聘律师申诉 30','appeal',{...info,lawyer:true})}
    if(c.media&&!c.published)action(box,'采访报道','publish',info);
    if(c.audit)action(box,'监察复核','audit',info)
   }
  }
 }
 async function sync(command){
  if(document.body.hasAttribute('data-static-map')){
   tabs.hidden=true;status.textContent='三城快线 · 免费直达';return
  }
  if(busy){if(command&&command.type!=='pulse')notice.textContent='正在同步，请稍后再试';return}
  busy=true;
  try{
   const payload=command&&JSON.stringify(command),heartbeat=command?.type==='pulse';
   // An ambiguous financial response must survive unrelated heartbeats.
   const requestBody=()=>JSON.stringify({...command,request:crypto.randomUUID()});
   if(command&&!heartbeat&&payload!==pending?.key)pending={key:payload,body:requestBody()};
   const res=await fetch(endpoint,command?{method:'POST',headers:{'Content-Type':'application/json'},body:heartbeat?requestBody():pending.body}:{});
   if(res.status===401){data=null;if(dialog.open)render()}
   const result=await res.json();
   if(!res.ok){if(command&&!heartbeat&&res.status<500)pending=null;throw Error(result.error||'连接失败')}
   if(command&&!heartbeat)pending=null;
   data=result;syncMap(data.firms);last=performance.now();
   const waiting=data.cases.filter(c=>!c.result&&c.agent&&!c.reply).length;
   tabs.lastChild.textContent='案件'+(waiting?' '+waiting:'');
   document.querySelector('#civic').textContent=waiting||data.me.suspended?'待办公务':'三城生活';
   status.textContent=(data.preview?'试玩银行':'原耽银行')+' · '+(data.account?data.account.deposit+' 元'+(data.account.frozen?'（冻结）':''):'未开户')+'　'+(data.paused?'世界已暂停':'50 倍时间');
   if(command&&command.type!=='pulse'){
    notice.textContent=data.me.history[0];
    if(['apply','found'].includes(command.type))tab=3
   }
   if(dialog.open&&(!command||command.type!=='pulse'||tab===3||tab===4)){
    const y=body.scrollTop;render();body.scrollTop=command?.type==='apply'?0:y
   }
  }catch(e){
   if(!data)status.textContent='地图可用 · 共享服务未连接';
   if(data&&command&&command.type==='pulse')syncAfterError=true;
   notice.textContent=e instanceof SyntaxError?'当前仅可搭车游览':e.message
  }finally{busy=false}
 }
 function open(c,k,index,section=1){
  clear();
  if(c!=null){city=c;sector=k;firm=index??city*12+sector}
  notice.textContent='';dialog.showModal();show(c!=null?section:data?.me.work?3:0);sync()
 }
 towns.forEach((name,i)=>el(citySelect,'option',name).value=i);
 citySelect.onchange=()=>{city=Number(citySelect.value);firm=city*12+sector;show(tab>2?0:tab)};
 ['三城','招聘','企业','我的','案件'].forEach((name,i)=>button(tabs,name,()=>show(i)));
 document.querySelector('#civic').onclick=()=>open();
 sync();
 setInterval(()=>{if(syncAfterError){syncAfterError=false;sync();return}
  if(data&&!document.hidden&&!data.paused&&!data.me.suspended&&data.me.work?.elapsed<shiftMs)sync({type:'pulse'});
  else if(data&&dialog.open&&tab>=3)sync()},6000);
 setInterval(()=>{if(data&&!document.hidden&&!dialog.open&&!data.me.work)sync()},30000);
 return {open,hour:()=>data?Math.floor((data.now+(data.paused?0:(performance.now()-last)*50))/3600000+8)%24:null}
}
