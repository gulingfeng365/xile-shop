import {blocker,streetBench,streetFixtureBoxes} from './city2d-geometry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {national,localLane} from './city2d-grid.js?v=w63owner2-r149-pr71';
import {pedestrianRoadPlace} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {capitals} from './city2d-cities.js?v=w63owner2-r149-pr71';
import {pavement} from './city2d-corridors.js?v=w63owner2-r149-pr71';
import {across,north,deep} from './city2d-roam.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32frontage581-bd4dddcc83e0-xl32junction514-6058e30dfe09-districtInfill692-8e069f14-ruralIndependent572v1-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1';
import {appearance} from './city2d-crowd.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {column,row} from './city2d-region.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {intentFromActivity} from './city2d-npc-activity.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';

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
function frontageSegments(tile){
 const world={at:()=>tile,w:tile.x+860,top:tile.y-20,h:tile.y+580+tile.dy};
 const clear=([x,y])=>x>=tile.x+20&&x<=tile.x+820&&y>=tile.y+20&&y<=tile.y+540+tile.dy&&
  !blocker('street',x,y,world,true)&&pedestrianRoadPlace(tile,x,y)===null;
 return (a,b)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
  for(let i=0;i<=n;i++)if(!clear([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false;
  return true
 };
}
// Use one existing public visitor for the noon bakery errand. Its origin is
// the actual same-side footway by a mapped stop, not a notional house
// or an allocated bus ticket. Both endpoints are the published interactions'
// physical approaches, and a rebuilt frontage must prove the walk again.
function lunchVisit(tile,person,people){
 if(!national||person.slot!==0||tile.lake||tile.avenue||!tile.key)return;
 const shop=tile.lots.find(lot=>lot.plotId==='district-'+person.city+'-6'&&lot.use==='retail'&&lot.sector===6);
 const door=shop&&tile.stops[shop.plotId],stop=tile.stops['stop'+tile.key];
 if(!door||!stop||!shop.name||shop.site)return;
 const proof=frontageSegments(tile);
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
  intent:'lunch_errand',phase:activity,origin:'公交站旁',progress:total?d/total:1,home:null,workplace:shop.name,role:p.job,
  hobby:paused?note.hobby:undefined,lunchVisit:shop.plotId};
}
// A scheduled, one-way public arts outing, not a restaurant stop or a
// second walk loop. The actual bench, municipal frontage and stop own the
// route; a missing or blocked fixture makes this optional outing disappear.
function sketchPlan(tile,people){
 if(!national||!tile.key||tile.lake||tile.avenue||people[0]?.lunch)return;
 const city=people.find(Boolean)?.p.city;
 const hall=tile.lots.find(q=>q.plotId==='district-'+city+'-0'&&q.use==='civic'&&q.sector===0);
 const stop=tile.stops['stop'+tile.key],door=hall&&tile.stops[hall.plotId],bench=streetBench(tile);
 if(!door||!stop||!bench||!hall.name||hall.site)return;
 const proof=frontageSegments(tile),artists=people.filter(q=>q?.p.job==='画师');
 if(!artists.length)return;
 const start=door.slice(0,2),y=start[1];
 for(const dx of [0,-13,13]){
  const spot=[tile.x+bench.u+dx,tile.y+bench.front+12],near=[spot[0],y];
  const end=[stop[0]-12,stop[1]-9],exit=[end[0],y];
  const routeIn=makeWalk([start,near,spot],proof),routeOut=makeWalk([spot,near,exit,end],proof);
  if(!routeIn||!routeOut)continue;
  const [left,right]=[Math.min(start[0],spot[0],end[0]),Math.max(start[0],spot[0],end[0])];
  const [top,bottom]=[Math.min(y,spot[1],end[1]),Math.max(y,spot[1],end[1])];
  const crowd=people.filter(q=>q&&q.y<=bottom+11&&q.y+q.gap>=top-11&&q.x<=right+11&&q.x+q.length>=left-11);
  for(const lane of artists){
   const speed=23+lane.p.seed%7;
   for(const [h,m] of [[14,12],[14,32],[14,51],[15,12],[15,31]]){
    const depart=clockAt(h,m)+(lane.p.seed%8)*gameMinute,arrive=depart+routeIn.total/speed;
    const onward=arrive+(19+lane.p.seed%13)*gameMinute,done=onward+routeOut.total/speed;
    const sketch={hall,bench:bench.id,start,spot,end,routeIn,routeOut,speed,depart,arrive,onward,done};
    // Preserve the walking lane at its scheduled times, including a brief
    // conversation offset. Fall back to the old schedule if none fits.
    let spare=true;
    for(let t=depart;t<=done&&spare;t+=.25){
     const [u,v]=sketchFoot(sketch,t);
     if(crowd.some(other=>other!==lane&&lunchOffsets.some(offset=>{
      const q=lanePose(other,t+offset);
      return Math.hypot(u-q.u,v-q.v)<10.5
     })))spare=false
    }
    if(spare){lane.sketch=sketch;return}
   }
  }
 }
}
function makeWalk(points,proof){
 const legs=[];let total=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(length===0)continue;
  if(!proof(a,b))return;
  legs.push({a,b,start:total,length});total+=length
 }
 if(total<25)return;
 return {legs,total}
}
function pointOnWalk({legs,total},d){
 const distance=Math.max(0,Math.min(total,d));
 const leg=legs.find(q=>distance<=q.start+q.length)??legs.at(-1);
 const f=(distance-leg.start)/leg.length,[x,y]=leg.a,[u,v]=leg.b;
 return [x+f*(u-x),y+f*(v-y),Math.sign(u-x)||1]
}
function sketchFoot({routeIn,routeOut,spot,speed,depart,arrive,onward},t){
 return t<arrive?pointOnWalk(routeIn,(t-depart)*speed):
  t<onward?[...spot,1]:pointOnWalk(routeOut,(t-onward)*speed)
}
function walkSketch(sketch,clock,note,now,p){
 const t=((clock+576)%daySeconds+daySeconds)%daySeconds;
 if(t<sketch.depart||t>=sketch.done)return;
 const paused=note?.until>now,atBench=t>=sketch.arrive&&t<sketch.onward,leaving=t>=sketch.onward;
 const [x,y,dir]=sketchFoot(sketch,t),label=leaving?'公交站牌':'市政厅外的长椅旁';
 const activity=paused?note.label:atBench?'在长椅旁画街景':leaving?'收好画夹走向站牌':'带画夹去街角';
 const greeting=paused?'我等会儿再走。':atBench?'我想把市政厅外的这段街景画下来。':
  leaving?'这张画完了，我沿人行道去站牌旁。':'我带了画夹，想去长椅旁画一会儿。';
 const phaseEnd=leaving?sketch.done:atBench?sketch.onward:sketch.arrive;
 return {...p,x,y,dir,room:'street',entrance:'street',activity,greeting,door:leaving?sketch.end:sketch.spot,
  step:paused||atBench?0:Math.sin(t*10)*2.4,hobby:paused?note.hobby:atBench?0:undefined,
  remaining:Math.ceil(phaseEnd-t),destination:label,sketchOuting:sketch.bench,
  intent:'civic_visit',phase:activity,origin:sketch.hall.name,progress:leaving?1:atBench?0.5:0,
  home:null,workplace:sketch.hall.name,role:p.job};
}
// Built core blocks may have no atlas `place` tag: their real open lots
// still provide public frontage. Do not put passers in empty roads, water,
// yards or buildings. These additional people are legacy visual models,
// not new civil identities, actual employment, residence or transactions.
function builtCoreFrontage(tile,city,i,j){
 if(!national||!tile.key||tile.place||tile.avenue||tile.lake||tile.wilderness)return null;
 const lots=(tile.lots||[]).filter(l=>l?.use&&!l.site&&!l.closed&&l.plotId&&tile.stops?.[l.plotId]?.length>=2);
 if(!lots.length)return null;
 const proof=frontageSegments(tile),lanes=[],center=420;
 const safe=(x,y)=>proof([x,y],[x,y]);
 for(let side=0;side<4;side++){
  const right=side%2,bottom=side>=2;
  const lot=tile.lots?.[side];
  if(!lot||!lots.includes(lot))continue;
  const door=tile.stops[lot.plotId],name=lot.name;
  if(!name||!door)continue;
  const lo=tile.x+(right?center+90:32),hi=tile.x+(right?808:center-90);
  // Prefer the actual near-door curb band, then nearby public footway.
  const base=tile.y+tile.dy+280+(bottom?localLane+7:-localLane-15),midY=tile.y+tile.dy+280;
  let best=null;
  // Actual doors are not always at the schematic curb: some face north,
  // east or the inner walking court. Probe the door's side and nearby
  // ground, not an invented universal south entrance.
  const bands=[door[1],...[-8,8,-16,16,-24,24,-40,40,-56,56,-72,72,-96,96,-112,112,-128,128].map(d=>door[1]+d),base];
  for(const y of new Set(bands)){
   if(bottom?(y<=midY+localLane):(y>=midY-localLane))continue;
   let start=null;
   for(let u=lo;u<=hi+8;u+=8){
    const ok=u<=hi&&safe(u,y);
    if(ok&&start===null)start=u;
    if(!ok&&start!==null){
     const end=u-8,span=end-start;
     if(span>=42&&(!best||span>best.length)&&proof([start,y],[end,y]))best={start,end,y,length:span};
     start=null;
    }
   }
   if(best?.length>=144)break;
  }
  if(!best)continue;
  const count=Math.min(3,Math.floor(best.length/58));
  if(!count)continue;
  for(let n=0;n<count;n++){
   const span=best.length/count,from=[best.start+n*span+8,best.y],to=[best.start+(n+1)*span-8,best.y];
   if(Math.hypot(to[0]-from[0],to[1]-from[1])<24||!proof(from,to))continue;
   for(let wave=0;wave<4;wave++){
    const slot=side*16+n*4+wave,p=visitor('walk-'+city+'-'+i+'-'+j+'-'+slot);
    if(!p)continue;
    lanes[slot]={p,modelOnly:true,modelRoute:{from,to,frontage:name,wave,section:n,side,lotUse:lot.use},speed:24+p.seed%9};
   }
  }
 }
 return lanes
}
function sampleBuiltCore(lane,now,note,delay){
 const {p,modelRoute:r,speed}=lane;
 const dayMs=86400000,local=((now-delay+28800000)%dayMs+dayMs)%dayMs;
 const starts=[7*60,12*60,17*60,21*60],jitter=(p.seed%37)-18;
 let start=(starts[r.wave]+jitter)*60000;
 // A minority of later travelers go out after midnight. The others are
 // evening returns; no automatic nighttime staffing or shop opening.
 if(r.wave===3&&r.section===2&&p.seed%3===0)start=(p.seed%2?23*60:1*60)*60000+(p.seed%15)*60000;
 const from=(p.seed&1)?r.from:r.to,to=(p.seed&1)?r.to:r.from;
 const span=Math.hypot(to[0]-from[0],to[1]-from[1]),travel=span/speed*1000;
 const dwell=(8+p.seed%13)*60000,elapsed=local-start;
 if(elapsed<0||elapsed>2*travel+dwell)return;
 const returning=elapsed>=travel+dwell;
 const moving=elapsed<travel||returning;
 const f=returning?Math.max(0,1-(elapsed-travel-dwell)/travel):Math.min(1,elapsed/travel);
 const x=from[0]+(to[0]-from[0])*f,y=from[1]+(to[1]-from[1])*f;
 const purpose=r.wave===3?'晚间返程':r.wave===0?'晨间出行':r.wave===1?'午间外出':'傍晚办事';
 const activity=returning?'离开公共街面':moving?purpose:'在公共街面短暂停留';
 return {...p,x,y,room:'street',dir:(to[0]>=from[0]?1:-1)*(returning?-1:1),step:moving?Math.sin(elapsed/75)*2:0,
  job:'街区行人',role:'街区行人（模型）',activity,phase:activity,intent:returning?'return_home':r.wave===1?'lunch_errand':'travel',
  origin:'附近公共街面',destination:r.frontage+'门外公共步道',home:null,workplace:null,progress:f,
  door:returning?from:to,entrance:'street',greeting:'我在'+r.frontage+'门外'+activity+'。',reply:'这里是公共步道。',
  activitySource:'legacy-ambient-model-v1',formalPresence:false,actualDuty:false,modelOnly:true};
}

function plan(tile){
 if(lanes.has(tile))return lanes.get(tile);
 const people=[],road=tile.avenue,area=tile.place?.area;
 const station=road?.station,city=road?.city??area?.city??tile.place?.city??0;
 const i=column(tile.x),j=row(tile.y);
 const built=builtCoreFrontage(tile,city,i,j);if(built!==null){lanes.set(tile,built);return built}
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
   // The widened national road reaches 72 units either side of the centre.
   // The south building line leaves only a single file of walkable pavement.
   const silverNorth=national&&core&&!bottom;
   const frontage=national&&!road&&!core;
   const single=frontage&&bottom;
   const y=silverNorth?194:frontage?tile.dy+280+(bottom?localLane+2:-localLane-21):core?(bottom?514:201):road?pavement(road.tram,bottom?1:-1):tile.dy+(bottom?330:190);
   const gap=silverNorth?12:frontage?(bottom?0:18):bottom&&!road&&!core?16:21;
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
   const reserveLunch=frontage&&s===0&&tile.lots.some(lot=>lot.sector===6&&lot.plotId==='district-'+city+'-6');
   const morning=Math.max(0,Math.min(420+stagger,1700-2*group-18-stagger));
   // Keep returning shoppers out of the shared bakery approach at noon.
   const evening=reserveLunch?Math.max(1000,morning+group+18):morning+group+18;
   for(let n=0;n<count;n++){
    const slot=s*16+n,p=visitor('walk-'+city+'-'+i+'-'+j+'-'+slot);
    // On a single-file frontage, divide the lane into non-overlapping
    // sections so moving visitors cannot walk through waiting neighbours.
    const section=single?length/count:length;
    people[slot]={p,x:tile.x+lo+(single?n*section:0),y:tile.y+y,length:section,n,count,gap,single,reverseGap:frontage&&!bottom,
     names:right?[stop,front]:[front,stop],speed:single?Math.min(speed,(section-12)/2):speed,out:morning+reserved[n],back:evening+reserved[n]}
   }
  }
 }
 if(people[0])people[0].lunch=lunchVisit(tile,people[0].p,people);
 sketchPlan(tile,people);
 lanes.set(tile,people);return people
}
function lanePose(lane,local){
 const {p,x,y,length,n,speed,out,back,gap}=lane;
 const inset=lane.single?6:5+n*11,start=x+inset,end=x+length-inset;
 const period=daySeconds;
 const visiting=local>=out&&local<back;
 const elapsed=visiting?local-out:local>=back?local-back:local+period-back;
 const east=visiting===!!(p.seed&1),dir=east?1:-1;
 const finish=east?end:start,begin=east?start:end,span=end-start;
 const total=2*gap+span,d=Math.min(total,elapsed*speed);
 const atEnd=d===total,feet=lane.reverseGap?y:y+gap;
 const u=begin+dir*Math.max(0,Math.min(span,d-gap));
 const offset=d<gap?gap-d:Math.max(0,d-gap-span);
 const v=y+(lane.reverseGap?gap-offset:offset);
 return {u,v,dir,east,finish,feet,total,d,atEnd,elapsed,visiting}
}
function sample(lane,now,note,delay){
 if(lane.modelOnly)return sampleBuiltCore(lane,now,note,delay);
 const {p,n,count,names,speed,back}=lane;
 const clock=(now-delay)/scheduleUnit;
 if(lane.lunch)return lane.lunch.shop.closed?undefined:walkLunch(lane.lunch,clock,note,now,p);
 if(lane.sketch)return lane.sketch.hall.closed?undefined:walkSketch(lane.sketch,clock,note,now,p);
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
  intent:intentFromActivity(activity,visiting?'shop':'return_home'),phase:activity,origin:names[+!east],
  progress:total?d/total:1,home:names[0],workplace:names[1],role:p.job,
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
