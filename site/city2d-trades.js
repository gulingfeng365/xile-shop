import {industries} from './city2d-jobs.js';
// All routes connect an existing supplier to a real consumer of its output.
// The on-site interaction, material and recipient vary by trade.
export const trades=[
 ['社区联络员','整理经营许可','送交治安窗口','folder','街道名册','经营许可','出勤表'],
 ['档案助理','归档巡查记录','交给监察接待员','folder','餐券','施工图','巡查记录'],
 ['乡村办事员','整理合规意见','送到农场办公室','folder','合规意见','车票','宣传画'],
 ['信贷助理','核对建设信贷','交给营造社','folder','工资收据','建设信贷','病历夹'],
 ['校园健康助理','分装健康证明','送往学校医务室','case','课表','健康证明','新闻稿'],
 ['就业辅导员','封存人才档案','送交银行人事部','folder','人才档案','排班表','入场券'],
 ['配餐员','打包营养餐','送到医院配餐台','meal','种子','运单','营养餐'],
 ['粮品分拣员','分装面粉','送到面包房后厨','sack','面粉','棉花','木屑'],
 ['仓储理货员','核对到站麦粮','送往加工厂','crate','客票','到站麦粮','快递袋'],
 ['场务专员','装订场地租约','送到报社活动组','folder','简报','证明','场地租约'],
 ['收粮员','称重装袋','送到货运站','sack','小麦','苗木','苹果'],
 ['民意采编员','校对民情简报','交给市政窗口','folder','校刊','民情简报','海报']
].map(([title,prepare,deliver,prop,...options],sector)=>({
 title,prepare,deliver,prop,options,receiver:industries.findIndex(x=>x.input===sector)
}));
export function tradeTerms(firms,p,source,cross){
 const f=firms[source],city=cross?(f.city+1)%3:f.city;
 const target=city*12+trades[f.sector].receiver;
 const skilled=p.firm===source||p.firm===target||firms[p.firm]?.sector===8;
 return {target,skilled,cost:skilled?3:6,fee:(cross?7:4)+(skilled?1:0)}
}
export function tagChoices(q){
 const row=trades[q.source%12].options;
 return row.map((_,i)=>row[(i+q.number)%row.length])
}

// Street controls are client-side conveniences. Inventory, tags, deadlines,
// eligibility and all deposits are verified inside the shared world transaction.
export function errands(panel,post,route,tell,snapshot){
 const [title,text,buttons]=panel.children;
 let q,last='',busy=false,isHere=false,session=0,feedback='';
 const rewardUnit=()=>document.body.hasAttribute('data-world63-owner-play')||document.body.hasAttribute('data-world63-auth-readonly')?' 联邦币':' 元';
 function action(label,fn,disabled=false){
  const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.disabled=disabled;buttons.append(b)
 }
 function close(){
  panel.hidden=true;document.body.classList.remove('errand');last=''
 }
 function show(name,body){
  panel.hidden=false;document.body.classList.add('errand');
  title.textContent=name;text.textContent=body;buttons.replaceChildren()
 }
 async function send(a){
  if(busy)return;
  busy=true;
  const result=await post(a);busy=false;
  if(!result?.me){
   feedback=result?.error||'正在同步，请稍后重试';
   if(!q){close();tell(feedback);feedback=''}
   last='';return
  }
  q=result.me.trade;
  feedback=result.me.history[0];
  if(!q){
   close();tell(feedback);feedback='';return
  }
  last=''
 }
 async function recover(p,a){
  if(busy)return;
  busy=true;
  for(const b of buttons.children)b.disabled=true;
  const v=await post(a);busy=false;
  if(!panel.hidden)offer(p,v?.me?.history[0]||v?.error||'正在同步，请稍后重试')
 }
 function offer(p,note=''){
  if(q||busy)return;
  const n=Number(p.id.slice(6)),source=Math.floor(n/5),trade=trades[source%12];
  if(!(n>=0&&n<180))return;
  const item=industries[source%12].product;
  session=performance.now();
  const {me,firms,tick}=snapshot();
  const offers=[false,true].map(cross=>tradeTerms(firms,me,source,cross));
  const tired=offers.every(v=>me.energy<v.cost);
  const lines=offers.map(({cost,fee},i)=>(i?'跨城':'同城')+' '+fee+rewardUnit()+'，消耗 '+cost+' 体力');
  const message=tired?'你看起来有点累，先歇一会儿吧。':trade.prepare+'，把'+item+'送到'+industries[trade.receiver].place+'。';
  show(trade.title+' · '+p.name,message+lines.join('。')+'。当前体力 '+me.energy+'。'+note);
  for(const [i,{cost}] of offers.entries())action(i?'跨城接单':'同城接单',()=>send({type:'takeTrade',resident:n,cross:!!i}),me.energy<cost);
  if(me.energy<=55){
   const firm=firms[source].city*12+6,bakery=firms[firm];
   if(me.bag[6])action('吃一份营养餐 · 恢复 35',()=>recover(p,{type:'eat'}));
   else if(bakery.open&&!bakery.sealed&&bakery.stock>0)
    action('购买营养餐 · 支付 '+bakery.price+' 元',()=>recover(p,{type:'shop',firm,price:bakery.price}));
   else text.textContent+=' 本地面包房缺货，可以到市集看看。';
   if(me.lease?.until>tick&&me.rested!==tick&&!me.work&&!me.assignment)
    action('使用租屋休息 · 恢复 30',()=>recover(p,{type:'rest'}))
  }
  action('先不接',close)
 }
 function update(current,now,near,allowed){
  if(!allowed){
   if(!panel.hidden)close();
   return
  }
  if(busy)return;
  if(!current){
   if(q||session&&performance.now()-session>20000)close();
   q=null;return
  }
  q=current;session=0;
  const kind=q.source%12,trade=trades[kind],product=industries[kind].product;
  const dest='district-'+Math.floor(q.target/12)+'-'+q.target%12;
  isHere=near===dest;
  const wait=Math.max(0,Math.ceil((q.ready-now)/50000)),left=Math.ceil((q.until-now)/50000);
  const key=[q.number,q.stage,isHere,wait,left,feedback].join('|');
  if(last===key)return;
  last=key;
  const pack=q.stage==='pack',a={number:q.number};
  const target=industries[trade.receiver].place;
  const task=pack?trade.prepare:trade.deliver;
  show(trade.title+' · '+q.fee+rewardUnit(),task+' · '+product+' · '+Math.max(0,left)+' 秒'+(feedback?'。'+feedback:''));
  if(pack){
   if(wait)action('整理中 '+wait+' 秒',()=>{},true);
   else for(const [tag,s] of tagChoices(q).entries())action('贴签 · '+s,()=>send({...a,type:'packTrade',tag}))
  }else if(!isHere){
   action('前往'+target,()=>route(q.target));
  }else action(wait?'等待交接 '+wait+' 秒':'E · 交付'+product,deliver,!!wait);
  action('退单',()=>send({...a,type:'cancelTrade'}))
 }
 function deliver(){
  if(!q||q.stage!=='carry'||!isHere||panel.hidden)return false;
  send({type:'deliverTrade',number:q.number,target:q.target});return true
 }
 function paint(c,t){
  if(!q)return;
  const prop=trades[q.source%12].prop;
  c.save();c.translate(11,-12);
  if(q.stage==='pack')c.translate(2*Math.sin(t/84),-Math.abs(4*Math.cos(t/84)));
  const box=(k,x,y,w,h)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
  if(prop==='folder'){
   c.rotate(-.21);box('#794530',-6,-9,13,16);box('#fff7d3',-5,-8,11,13);
   for(let j=0;j<3;j++)box('#70908c',-3,-6+j*3,7,1)
  }else if(prop==='sack'){
   c.fillStyle='#d6b269';c.beginPath();c.ellipse(0,0,8,9,0,0,7);c.fill();
   box('#be8a54',-4,-10,9,5);box('#875031',-4,-7,9,2);box('#fff3bd',-5,-3,10,6)
  }else{
   box('#674836',-10,-7,21,14);box(prop==='case'?'#f6f3db':'#d69b52',-9,-6,19,11);
   box('#ffdfa0',-2,-6,4,11);box('#fff6d8',-9,-5,19,2);
   if(prop==='meal'){box('#528151',-9,-3,19,4);box('#ffc95f',-4,-3,8,4)}
   if(prop==='case'){box('#d65d42',-1,-5,3,9);box('#d65d42',-4,-2,9,3)}
  }
  c.restore()
 }
 return {update,offer,deliver,paint,close}
}
