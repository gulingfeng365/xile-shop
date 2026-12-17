import {streetFixtureBoxes} from './city2d-geometry.js';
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
 lanes.set(tile,people);return people
}
function sample(lane,now,note,delay){
 const {p,x,y,length,n,count,names,speed,out,back,gap}=lane;
 const clock=(now-delay)/50000;
 const hour=((clock/72+8+(p.seed%53-26)/60)%24+24)%24;
 const peak=hour>=7&&hour<10||hour>=16&&hour<20||hour>=11.5&&hour<13.5;
 const density=peak?1:hour<5?.13:hour<7||hour>=22?.36:.72;
 if(n>=Math.ceil(count*density)&&!(note?.end>now))return;
 // Distinct stops within the obstacle-free strip: the reserved walk lane
 // stays clear of people waiting at the two terminal sides.
 const inset=5+n*11,start=x+inset,end=x+length-inset;
 const period=1728,local=((clock+576)%period+period)%period;
 const visiting=local>=out&&local<back;
 const elapsed=visiting?local-out:local>=back?local-back:local+period-back;
 const east=visiting===!!(p.seed&1),dir=east?1:-1;
 const finish=east?end:start,begin=east?start:end,span=end-start;
 const total=2*gap+span,d=Math.min(total,elapsed*speed);
 const atEnd=d===total,paused=note?.until>now,feet=y+gap;
 const u=begin+dir*Math.max(0,Math.min(span,d-gap));
 const v=y+(d<gap?gap-d:Math.max(0,d-gap-span));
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
