import {coreX,coreY} from "./city2d-grid.js";
import {localDay,hobbies,favorite} from './city2d-leisure.js';
import {capitals,cityNames,localJob} from './city2d-cities.js';
import {originY,width} from './city2d-region.js';
import {jobAt,shiftIssue} from './city2d-jobs.js';

// Each actor can start any activity independently. The engine supplies
// location and employment, never the command sent by the client.
export const subjects=[
 ['地理','地图上北下南，太阳升起的一边在哪儿？','右边','左边','下方'],
 ['数学','四排课桌，每排六张，借走三张还剩几张？','21','18','24'],
 ['语文','“春眠不觉晓”里的“晓”指什么时候？','天刚亮','正午','傍晚'],
 ['生物','叶脉除了支撑叶片，还能做什么？','输送水分','吸引蜜蜂','制造种子'],
 ['音乐','两个四分音符的总时值相当于什么？','二分音符','八分音符','全音符'],
 ['物理','相同光照下，哪种材料容易形成清晰的影子？','木板','清水','透明玻璃']
];
export const clubs=[['校报','采访新生','校对清样',4],['合唱团','练习分声部','参加汇演',1],['自然社','整理种子','布置标本展',5]];
export const familyPlans=[
 ['家里的旧相册找到了，要一起整理吗？','整理相册','那张合影背面还写着我们的小名。',2],
 ['能陪我练一遍明天的节目吗？','合练节目','最后一段我终于跟上了！',7],
 ['窗台的花开了，想来帮我分盆吗？','一起分盆','给你留了一盆，等它长出新叶吧。',5]
];
const duties=[
 '核对样张 设计班会 登记借阅','验收货单 标记批号 编排班次','分拣春茶 核查林牌 确认客房',
 '标注山道 核对预约 登记岩样','编排渡次 记录桥号 校对花样','清点麦袋 核对苗圃 装盒麦饼',
 '分装花束 确认场次 整理幕布','分派展位 校验凭证 校对译稿','登记轮班 确认灯号 排列泊位','登记晒池 清点鱼苗 整理鸟类记录'
].map(s=>s.split(' '));
export const problems=[
 ['申请表缺页','联络申请人'],['走失的小孩找不到家人','陪孩子等家长'],['两份记录的日期不符','核对存档'],
 ['对账单少了一行','复查凭证'],['候诊区突然排长队','协调分诊'],['演示设备坏了','改用板书'],
 ['客人订的面包送错了','重新配货'],['两批成品标签混在一起','重新验收'],['送货车晚点','重排班次'],
 ['图纸尺寸对不上','回场复测'],['灌渠堵住了','清理落叶'],['采访对象临时爽约','联系替补嘉宾']
];
export const topics=['最近在忙什么？','你平常喜欢去哪儿？','聊聊家里人','交换联系方式','约下次见面','赴街坊之约'];
export function centerAt(spot){
 const office=/^district-(\d{1,2})-0:1$/.exec(spot?.room);
 if(office&&capitals[+office[1]])return +office[1];
 if(spot?.room!=='street')return -1;
 return capitals.findIndex(q=>Math.abs(spot.x-q.i*width-340)<300&&Math.abs(spot.y-originY(q.j)-310)<240)
}
export function campusCity(spot){
 if(spot?.room==='street'&&Math.hypot(spot.x-coreX-190,spot.y-coreY-520)<72)return 0;
 const match=/^district-(\d{1,2})-5:[12]$/.exec(spot?.room);
 return match&&capitals[+match[1]]?Number(match[1]):capitals.findIndex(q=>q.campus&&spot?.room===q.campus+':1')
}
export function campusAt(spot){
 return campusCity(spot)>=0
}
export function course(now){
 const day=localDay(now),index=day%subjects.length,[name,title,...values]=subjects[index];
 const choices=values.map((_,i)=>values[(i+day)%3]);
 return {name,title,choices,answer:choices.indexOf(values[0])}
}
export function posting(city,slot,day){
 const title=localJob(city,slot);
 const task=duties[city]?.[slot]??title+['核对委托单','安排交接班','复核交付单'][slot];
 const number=10+(city*13+slot*7+day*11)%87;
 return {title,task,number,labels:[0,1,2].map(i=>'交付 '+(number+(day+slot+city+i)%3)+' 号')}
}
export function eventAt(firm,role){
 const [news,solve]=shiftIssue(firm)||problems[firm.sector];
 return {title:jobAt(firm,role).title,news,solve}
}
export function contactLine(person,topic,tone,known){
 const where=person.destination||cityNames[person.city],job=person.job||'街坊';
 return [
  [job+'的活刚做完，想歇一会儿。','我在做'+job+'，最近正带新人。','赶着去'+where+'，路上聊两句吧。'],
  ['我喜欢安静，常去河边散步。','热闹的地方好，逛集市最有意思。','我常在'+where+'附近转悠。'],
  ['家里人总说我出门忘带伞。','上次聚餐，家里人又翻出了老照片。','最近在帮家里照顾花草。']
 ][topic][(tone+Number(known))%3]
}

export function availableTopics(bond){
 return topics.flatMap((label,index)=>{
  if(index===3&&bond?.contact||index===4&&(!bond?.contact||bond.appointment)||index===5&&!bond?.appointment)return [];
  return [{label,index}]
 })
}

// An invitation is a short-lived intention, resolved from the same world
// clock on server and map. No per-frame requests or offscreen actor writes.
export function streetInvite(p,me,now){
 if(!Number.isSafeInteger(p?.seed)||!p.activity||!Number.isFinite(now)||
   p.activity==='代班'||p.activity==='在岗'||p.activity.startsWith('一起')||p.activity==='驻足交谈')return;
 const bond=me?.streetBonds?.[p.id],link=me?.social?.[p.id];
 if((bond?.trust??0)<0||link?.until>now||link?.cooldown>now||bond?.next>now||
   bond?.declined===localDay(now)||bond?.sharedDay===localDay(now))return;
 const seed=Math.abs(p.seed),cycle=120*50000;
 const shifted=now+((seed*37)%120)*50000;
 const offset=shifted%cycle;
 const reliable=bond?.contact&&(me?.reliableStreetContacts?.[p.id]===true||
   me?.verifiedNeighborRelationships?.[p.id]?.dimensions?.reliability>=6);
 const duration=((p.hobby!=null?48:bond?.contact?38:24)+(reliable?8:0))*50000;
 if(offset>=duration)return;
 const index=p.hobby??favorite(seed);
 return {index,until:now+duration-offset,line:'一起'+hobbies[index].action+'吗？'}
}
