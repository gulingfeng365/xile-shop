import {blocker,streetFixtureBoxes} from './city2d-geometry.js';
import {national} from './city2d-grid.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
import {capitals} from './city2d-cities.js';
import {pavement} from './city2d-corridors.js';
import {across,north,deep} from './city2d-roam.js';
import {appearance} from './city2d-crowd.js';
import {column,row} from './city2d-region.js';

// Short trips between street frontages, distinct from the residents who
// follow a complete home/work circuit. Only visible blocks have lane plans.
const lanes=new WeakMap();
const jobs=[
 ['花店店员','整理橱窗','带了一束给街坊的花。'],
 ['外卖员','取餐','这条街中午最热闹，等会儿还得去下一家。'],
 ['图书管理员','借书','新书到了，我想留一本给读书会。'],
 ['导游','等团友','我和团友说好在路口碰面。'],
 ['摄影师','找取景地','夕阳落在这排窗子上最好看。'],
 ['糕点师','买食材','今天的点心准备做两种口味。'],
 ['快递员','找收件人','今天还有两件包裹等人签收。'],
 ['园艺师','看花木','这一带的行道树，春秋两季各有看头。'],
 ['乐手','赶排练','排练完我想坐车去看老朋友。'],
 ['咖啡师','买鲜奶','附近上早班的人爱来我们店里吃早饭。'],
 ['编辑','约稿','我约了作者碰面，要谈街区的故事。'],
 ['画师','去写生','看这片树影，风一吹，画面就变了。']
];
// Local tasks describe NPC animation only. They cannot settle a contract,
// grant an item or complete a player's appointment.
const frontage=[
 ['扎花束','给花枝换水'],['核对取餐号','确认送餐地址'],['核对借阅清单','整理还书单'],
 ['核对人数','给团友指路'],['调试镜头','挑照片'],['清点食材','记采购账'],
 ['按街区分拣包裹','核对签收单'],['查看叶片','记录树木长势'],['调音','整理乐谱'],
 ['核对供货单','记下到货时间'],['读来稿','写审稿意见'],['打草稿','整理画稿']
];
export function visitor(id){
 const m=/^walk-(\d{1,2})-(\d{1,5})-(-?\d{1,5})-(\d{1,2})$/.exec(id);
 if(!m)return;
 const city=+m[1],i=+m[2],j=+m[3],slot=+m[4];
 if(!capitals[city]||i>=across||j< -north||j>=deep||slot>=64||id!=='walk-'+city+'-'+i+'-'+j+'-'+slot)return;
 const seed=(Math.imul(i+193,11369)^Math.imul(j+227,1619)^Math.imul(slot+31,3137))>>>0;
 const [job,errand,reply]=jobs[seed%jobs.length];
 return {id,i,j,city,slot,seed,job,errand,reply,visitor:true,...appearance(i+71,j-17,slot+33),bag:seed%3===0};
}
const daySeconds=1728,gameMinute=1.2,scheduleUnit=50000;
const lunchOffsets=[-6,-3,0,3,6];
const clockAt=(hour,minute=0)=>hour*72+minute*gameMinute;
// Use one existing public visitor for the noon bakery errand. Its origin is
// the actual same-side footway by a mapped stop, not a notional house
// or an allocated bus ticket. Both endpoints are the published interactions'
// physical approaches, and a rebuilt frontage must prove the walk again.
function lunchVisit(tile,person,people){
 if(!national||person.slot!==0||tile.lake||tile.avenue||!tile.key)return;
 const shop=tile.lots.find(lot=>lot.plotId==='district-'+person.city+'-6'&&lot.use==='retail'&&lot.sector===6);
 const door=shop&&tile.stops[shop.plotId],stop=tile.stops['stop'+tile.key];
 if(!door||!stop||!shop.name||shop.site)return;
 const world={at:()=>tile,w:tile.x+860,top:tile.y-20,h:tile.y+580+tile.dy};
 const clear=([x,y])=>x>=tile.x+20&&x<=tile.x+820&&y>=tile.y+20&&y<=tile.y+540+tile.dy&&
  !blocker('street',x,y,world,true)&&pedestrianRoadPlace(tile,x,y)===null;
 const proof=(a,b)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
  for(let i=0;i<=n;i++)if(!clear([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false;
  return true
 };
 const goal=door.slice(0,2);
 for(const [dx,dy] of [[-12,-9],[0,-9],[12,-9]]){
  const origin=[stop[0]+dx,stop[1]+dy],corner=[origin[0],goal[1]];
  if(!proof(origin,corner)||!proof(corner,goal))continue;
  const first=Math.abs(corner[1]-origin[1]),total=first+Math.abs(goal[0]-corner[0]);
  if(total<25)continue;
  const laneSpeed=24+(person.seed%7),duration=total/laneSpeed;
  const occupy=people.filter(lane=>lane&&lane.p!==person&&lane.y<=origin[1]+10&&lane.y+lane.gap>=goal[1]-10&&
   lane.x<=Math.max(origin[0],goal[0])+10&&lane.x+lane.length>=Math.min(origin[0],goal[0])-10);
  for(const h of [[11,51],[11,39],[12,3],[12,15],[12,27]]){
   const depart=clockAt(...h)+(person.seed%6)*gameMinute;
   const arrive=depart+duration,returnAt=arrive+(18+person.seed%13)*gameMinute;
   const lunch={shop,origin,corner,goal,first,total,laneSpeed,duration,depart,arrive,returnAt,
    showAt:depart-5*gameMinute,hideAt:returnAt+duration+5*gameMinute};
   // Avoid the legacy lane's scheduled pass along this frontage. Give the
   // lunch walker enough separation for ordinary brief social interruptions.
   let clearWindow=true;
   for(let t=lunch.showAt;t<lunch.hideAt&&clearWindow;t+=.25){
    const distance=t<lunch.returnAt?Math.min(total,Math.max(0,t-depart)*laneSpeed):
     Math.max(0,total-(t-returnAt)*laneSpeed);
    const [u,v]=lunchFoot(lunch,distance);
    for(const lane of occupy){
     if(lunchOffsets.some(offset=>{
      const q=lanePose(lane,t+offset);
      return Math.hypot(u-q.u,v-q.v)<10.5
     })){clearWindow=false;break}
    }
   }
   if(clearWindow)return lunch
  }
 }
}
function lunchFoot({origin,corner,goal,first,total},d){
 return first&&d<first?[origin[0],origin[1]+(corner[1]-origin[1])*d/first]:
  [corner[0]+(goal[0]-corner[0])*(d-first)/(total-first),corner[1]]
}
function walkLunch(lunch,clock,note,now,p){
 const {shop,origin,goal,total,laneSpeed,duration,depart,arrive,returnAt,showAt,hideAt}=lunch;
 const local=((clock+576)%daySeconds+daySeconds)%daySeconds;
 if(local<showAt||local>=hideAt)return;
 const coming=local<returnAt,dwell=local>=arrive&&coming,waiting=local<depart,paused=note?.until>now;
 const elapsed=coming?Math.max(0,local-depart):local-returnAt;
 const d=coming?Math.min(total,elapsed*laneSpeed):Math.max(0,total-elapsed*laneSpeed);
 const foot=lunchFoot(lunch,d);
 const dest=coming?shop.name:'公交站旁';
 const activity=paused?note.label:waiting?'在站牌旁等人':dwell?'在面包房门前等午餐':
  coming?'去面包房买午餐':elapsed<duration?'步行回站牌':'在站牌旁等人';
 const greeting=paused?'我在'+dest+'附近，稍等一下。':waiting?'等人来了，我就去'+shop.name+'。':
  dwell?'我在'+shop.name+'门口等午餐。':coming?'我正走去'+shop.name+'。':'我回站牌旁等人。';
 return {...p,x:foot[0],y:foot[1],dir:(Math.sign(goal[0]-origin[0])||1)*(coming?1:-1),room:'street',
  door:coming?goal:origin,entrance:'street',step:paused||waiting||dwell||elapsed>=duration?0:Math.sin(elapsed*10)*2.4,
  remaining:Math.ceil(Math.max(0,duration-elapsed)),destination:dest,activity,greeting,
  hobby:paused?note.hobby:undefined,lunchVisit:shop.plotId};
}
function plan(tile){
 if(lanes.has(tile))return lanes.get(tile);
 const people=[],road=tile.avenue,area=tile.place?.area;
 const station=road?.station,city=road?.city??area?.city??tile.place?.city??0;
 const i=column(tile.x),j=row(tile.y);
 const core=!tile.key;
 const business=tile.place&&!area,central=area&&Math.hypot(i-area.i,j-area.j)<4;
 const size=core?3:station?13:road?6:business?10:area?.village?1:central?7:area?4:0;
 if(size&&!tile.lake){
  for(let s=0;s<4;s++){
   const right=s%2,bottom=s>=2;
   const mid=420+(tile.place?.bend||0);
   // Leave the original front gate and its interaction area clear.
   const left=right?(road||core?502:mid+92):core&&!bottom?251:55;
   const rightEnd=right?791:road||core?337:mid-92;
   const y=core?(bottom?514:201):road?pavement(road.tram,bottom?1:-1):tile.dy+(bottom?330:190);
   const gap=bottom&&!road&&!core?16:21;
   // Find a clear strip wide enough for two streams moving in opposite directions.
   let best=0,lo=left,hi=left;
   const spans=[];
   if(tile.water){
    const [cx,cy,rx,ry]=tile.water;
    const d=Math.max(0,y-cy-2,cy-y-gap-2)/ry;
    if(d<1){
     const reach=rx*Math.sqrt(1-d*d)+10;
     spans.push([cx-reach,cx+reach])
    }
   }
   for(const [u,v,w,h] of [...streetFixtureBoxes(tile),...(tile.streetLights||[]).map(q=>q.base)]){
    if(y>=v+h+10||y+gap<=v-10)continue;
    spans.push([u-10,u+w+10])
   }
   let a=left;
   for(const [start,end] of spans.sort((a,b)=>a[0]-b[0]).concat([[rightEnd,rightEnd]])){
    if(Math.min(start,rightEnd)-a>best){best=Math.min(start,rightEnd)-a;lo=a;hi=a+best}
    a=Math.max(a,end)
   }
   const count=Math.min(size,Math.floor(best/22));
   const lot=tile.lots[right+(bottom?2:0)];
   const front=lot?.name||(core?['小院','超市','学校','银行'][s]:'街角小店');
   const stop=station?.name||tile.stops['stop'+tile.key]?.[2]||'街口';
   const length=hi-lo,speed=23+(i+j+10000+s*5)%13,reserved=[0];
   // Reserve enough time for the maximum approved social delay (45s)
   // before the next resident uses this narrow common walking lane.
   for(let n=0;n<count;n++)
    reserved.push(reserved[n]+Math.ceil((length-2*(5+n*11)+2*gap)/speed)+47);
   const group=reserved[count],stagger=((i*7+j*13+s*17)%29+29)%29;
   // Most quiet strips have conventional morning/evening errands. Dense
   // strips start early enough that their last guest returns before midnight.
   const morning=Math.max(0,Math.min(420+stagger,1700-2*group-18-stagger));
   const evening=morning+group+18;
   for(let n=0;n<count;n++){
    const slot=s*16+n,p=visitor('walk-'+city+'-'+i+'-'+j+'-'+slot);
    people[slot]={p,x:tile.x+lo,y:tile.y+y,length,n,count,gap,
     names:right?[stop,front]:[front,stop],speed,out:morning+reserved[n],back:evening+reserved[n]}
   }
  }
 }
 if(people[0])people[0].lunch=lunchVisit(tile,people[0].p,people);
 lanes.set(tile,people);return people
}
function lanePose(lane,local){
 const {p,x,y,length,n,speed,out,back,gap}=lane;
 const inset=5+n*11,start=x+inset,end=x+length-inset;
 const period=daySeconds;
 const visiting=local>=out&&local<back;
 const elapsed=visiting?local-out:local>=back?local-back:local+period-back;
 const east=visiting===!!(p.seed&1),dir=east?1:-1;
 const finish=east?end:start,begin=east?start:end,span=end-start;
 const total=2*gap+span,d=Math.min(total,elapsed*speed);
 const atEnd=d===total,feet=y+gap;
 const u=begin+dir*Math.max(0,Math.min(span,d-gap));
 const v=y+(d<gap?gap-d:Math.max(0,d-gap-span));
 return {u,v,dir,east,finish,feet,total,d,atEnd,elapsed,visiting}
}
function sample(lane,now,note,delay){
 const {p,n,count,names,speed,back}=lane;
 const clock=(now-delay)/scheduleUnit;
 if(lane.lunch)return lane.lunch.shop.closed?undefined:walkLunch(lane.lunch,clock,note,now,p);
 const hour=((clock/72+8+(p.seed%53-26)/60)%24+24)%24;
 const peak=hour>=7&&hour<10||hour>=16&&hour<20||hour>=11.5&&hour<13.5;
 const density=peak?1:hour<5?.13:hour<7||hour>=22?.36:.72;
 if(n>=Math.ceil(count*density)&&!(note?.end>now))return;
 // Distinct stops within the obstacle-free strip: the reserved walk lane
 // stays clear of people waiting at the two terminal sides.
 const local=((clock+576)%daySeconds+daySeconds)%daySeconds,paused=note?.until>now;
 const {u,v,dir,east,finish,feet,total,d,atEnd,elapsed,visiting}=lanePose(lane,local);
 const dest=names[+east],door=[finish,feet];
 const task=frontage[p.seed%jobs.length][+(local>=back)];
 const activity=paused?note.label:visiting?(atEnd?p.errand:'前往'+dest):atEnd?task:'返程';
 return {...p,x:u,y:v,dir,room:'street',door,entrance:'street',
  step:atEnd||paused?0:Math.sin(elapsed*10)*2.4,remaining:Math.ceil((total-d)/speed),destination:dest,
  hobby:paused?note.hobby:undefined,activity,greeting:atEnd||paused?'我在'+dest+'附近'+activity+'。':visiting?'我去'+dest+'附近'+p.errand+'。':'事情办完了，我正往'+dest+'走。'}
}
export function passers(tile,now,notes,delayAt,out){
 for(const lane of plan(tile)){
  if(!lane)continue;
  const note=notes[lane.p.id],p=sample(lane,now,note,delayAt(note,now));
  if(p)out.push(p)
 }
}
export function visitorAt(tile,p,now,note,delay){
 const lane=tile&&plan(tile)[p.slot];
 if(lane?.p.id===p.id)return sample(lane,now,note,delay)
}
