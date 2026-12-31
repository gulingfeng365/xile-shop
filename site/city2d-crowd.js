import {jobAt} from './city2d-jobs.js';
import {national} from './city2d-grid.js';
import {services} from './city2d-region.js';
import {schools} from './city2d-schools.js';
import {counters as marketStands} from './city2d-market.js';
import {localJob} from './city2d-cities.js';
import {pavement as sidewalk,rail,railClock,railways} from './city2d-corridors.js';
import {streetMotionMs} from './city2d-grid.js';
import {roadCenter,localFootwaySpan} from './city2d-streets.js';
import {branches} from './city2d-service.js';
import {residentsAt} from './city2d-atlas.js';
import {resident,industries} from './city2d-jobs.js';
import {layout} from './city2d-streets.js';
import {annotateAmbient,purposeTrip,roleAnchors,sidewalkOffset,clampWalkSpeed} from './city2d-npc-activity.js';
// Pedestrians are local fictional characters. Only the original store cast uses chat APIs.
const family='江林沈周徐陆夏唐方乔韩陈黎顾柳何任钟许齐宋杜丁苏白';
const given=['知雨','青','小棠','初晓','年','景禾','星野','悦','南枝','朗','安然','澄','一川','舟','明月','文竹','向晚','海','林溪','西','晓岚','朔','望舒','梨','晴','小满','言','庭','子墨','遥','雁','秋','舒','冬','念','远'];
const colors=['#ae5340','#406c79','#d28b2f','#924c64','#51794d','#825898','#cf7155','#38867b','#8f6542','#47558c'];
const voices={
  teacher:['自然课老师','今天我们观察银杏叶。你发现它像一把小扇子了吗？','从校门出来，去湖边的银杏坡。那儿能找到好几种颜色的落叶。'],
  wait:['候车乘客','我在等去东湖的车。','点绿色站牌，走近了就能选站。湖畔公园那站下车就有条小路。'],
  stroll:['散步的街坊','我最喜欢踩着落叶走这段路。','沿着银杏路往东走，过了超市就是桂香里。'],
  errand:['采购员','刚才有家面包店开炉了，隔着一条街都能闻到。','去东湖花市看看吧，我在那里挑了两盆小菊花。'],
  office:['设计师','刚交完图纸，出来透口气。','云帆大厦就在花市对面，抬头找找那排大窗户。'],
  education:['学生','我正画银杏叶的叶脉呢。','今天的观察课在讲台那边。放学后我想去湖边写生。'],
  classmate:['同学','我刚在书里夹了一片金黄的叶子。','去喜乐大学看看吧，门口的钟特别好认。'],
  healthcare:['护士','今天我负责给来访的街坊指路。','进大厅正中就是导诊台，旁边有候诊座位。'],
  visit:['探望亲友的街坊','我带了一束花来探望朋友。','我从公交站走过来，只过了一个路口。'],
  park:['观鸟人','看到了吗？那三只鸭子总在一块儿。','去湖心桥看得最清楚，走木板路的时候轻一点。'],
  painter:['写生的街坊','今天的湖水比昨天更绿一点。','沿湖往东走就到风铃亭，从亭子看夕阳最美。'],
  retail:['顾客','我来逛逛今天的新品。','展台就在中间。我还打算顺路去喜乐超市找乔粒。'],
  residential:['住户','刚搬来不久，正在认邻居。','到会客厅看看吧，大家约好了周末一起喝茶。'],
  civic:['办事员','我在整理今天的来访登记。','要坐车的话，去路边的绿牌子下面等就好。'],
  rural:['园艺师','我刚巡完这片地，准备回去歇一会儿。','附近的绿色站牌可以搭车回银杏路。']
};
function schoolYear(p,lot){
 if(!p.child||lot.use!=='education')return;
 p.schoolStage=schools[lot.schoolIndex]?.stage??(/小学/.test(lot.name)?0:/中学/.test(lot.name)?1:/大学|学院/.test(lot.name)?3:undefined)
}
export function person(key,i,role,x,y,dir,step){
  const n=(Math.imul(key+1,2654435761)+i*479)>>>0;
  const [job,greeting,reply]=voices[role];
  return {id:key+'-'+i,name:family[n%family.length]+given[Math.floor(n/37)%given.length],
    job,greeting,reply,x,y,dir,step,color:colors[(n>>>5)%colors.length],hat:n%6===0&&role!=='healthcare',hair:(n>>>9)%5,child:role==='education'||role==='classmate',bag:role==='education'||role==='classmate'||n%4===0,nurse:role==='healthcare'};
}
// ms on the street clock already has world speed divided out. An outing
// is a morning departure and an evening return, not a metronome tied to
// the width of the pavement. Sampling also works on a cold scene load.
function leg(seconds,length,speed,seed,scale=1){
  const day=1728,local=((seconds+576)%day+day)%day;
  const hash=Math.imul(seed+17,2654435761)>>>0;
  const out=72*6+hash%356,back=72*15+(hash>>>9)%395;
  const dir=local>=out&&local<back?1:-1;
  const elapsed=dir===1?local-out:local>=back?local-back:local+day-back;
  const distance=Math.min(length,elapsed*speed/scale);
  return [distance,dir,distance<length?Math.sin(elapsed*10/scale)*2.4:0]
}
function bandClear(tile,v){
  const boxes=tile.boxes||[];
  let blocked=0,n=0;
  for(let u=48;u<=792;u+=48){
    n++;
    if(boxes.some(([x,y,w,h])=>u>=x-8&&u<=x+w+8&&v>=y-8&&v<=y+h+8))blocked++;
  }
  return blocked<=Math.floor(n/3);
}
function blockedLocal(tile,u,v){
  if((tile.boxes||[]).some(([x,y,w,h])=>u>=x-9&&u<=x+w+9&&v>=y-9&&v<=y+h+9))return true;
  return (tile.streetLights||[]).some(light=>{
    const [x,y,w,h]=light.base||[];
    return Number.isFinite(x)&&u>=x-9&&u<=x+w+9&&v>=y-9&&v<=y+h+9;
  });
}
function clearAlong(tile,a,b,u,v,f){
  let uu=a+(u-a)*f,vv=b+(v-b)*f;
  if(!blockedLocal(tile,uu,vv))return [uu,vv,f];
  for(const delta of [0.04,-0.04,0.08,-0.08,0.12,-0.12,0.2,-0.2,0.35,-0.35]){
    const g=Math.min(1,Math.max(0,f+delta));
    uu=a+(u-a)*g;vv=b+(v-b)*g;
    if(!blockedLocal(tile,uu,vv))return [uu,vv,g];
  }
  return [a+(u-a)*f,b+(v-b)*f,f];
}
function sidewalkBand(tile,v){
  if(!tile||tile.lake||tile.avenue)return v;
  const {north,south,cy}=sidewalkOffset(tile);
  if(Math.abs(v-cy)>=72)return v;
  const preferSouth=v>=cy;
  const candidates=preferSouth?[south,south+18,tile.dy+521,north]:[north,north-12,tile.dy+200,south];
  for(const band of candidates)if(bandClear(tile,band))return band;
  return preferSouth?south:north;
}
function sidewalkX(tile,u,v){
  if(!tile||tile.lake||tile.avenue)return u;
  const {cx}=layout(tile);
  if(Math.abs(u-cx)>=72)return u;
  const left=cx-90,right=cx+90;
  const next=Math.abs(u-left)<=Math.abs(u-right)?left:right;
  return blockedLocal(tile,next,v)?u:next;
}
function sameSideSpan(tile,a,b){
  const {cy}=sidewalkOffset(tile);
  if((a-cy)*(b-cy)>=0)return [a,b];
  const band=sidewalkBand(tile,Math.abs(a-cy)<=Math.abs(b-cy)?b:a);
  return [band,band+Math.sign(b-a||1)*Math.min(120,Math.abs(b-a))];
}
function staff(lot,night,x,y){
  const p=person(20000+lot.id,night?90:0,lot.use==='education'?'teacher':lot.use,x,y,0,0);
  p.id='staff-'+lot.plotId+(night?'-night':'-day');
  if(lot.branch!=null){
    const b=branches[lot.branch];
    return Object.assign(p,{name:b.names[lot.city],job:b.posts[4],hat:true,color:lot.branch===1?'#526849':'#b7432e',
      greeting:'你好，这里是'+lot.name+'。',reply:'去大厅的值班台查看联合勤务，普通居民也可以搭把手。'})
  }
  if(lot.sector===1){p.hat=true;p.color='#325a7c'}
  if(lot.sector!=null){
    const i=lot.firm??(lot.city*12+lot.sector),role=night?1:0,job=jobAt(lot,role);
    return Object.assign(p,resident(i,role),{job:job.title,greeting:'今天我负责'+job.duty+'。',reply:'到服务台可以应聘，空班由我们补上。'})
  }
  if(night){
    p.job='夜班值守';p.greeting='晚上好，我从傍晚六点值班到早上八点。';
    p.reply='夜里的车少。灯光亮着的地方都可以进去看看。'
  }
  return p
}
export function appearance(home,j,slot){
 const key=(home*4019+j)*11;
 const {name,hair,hat,color}=person(key,slot,'residential',0,0,0,0);
 return {name:family[Math.abs(key+Math.floor(slot/3))%family.length]+name.slice(1),hair,hat,color};
}
function locals({area,i,j},hour,venue){
 return residentsAt(area,i,j,hour).filter(p=>p.venue===venue).map((p,k)=>{
  const key=(p.home*4019+j)*11;
  const member=person(key,p.slot,'residential',0,0,0,0);
  const familyName=family[Math.abs(key+p.family)%family.length];
  const job=localJob(area.city,p.slot);
  return Object.assign(member,{id:p.id,name:familyName+member.name.slice(1),job,
    greeting:'我是'+area.name+'的'+job+'，现在正在'+p.phase+'。',
    reply:'我住在'+area.name+' '+(p.home+1)+' 街，工作地点是 '+(p.work+1)+' 街。每天 '+(7+p.slot%3)+' 点出门。'})
 })
}
// Legacy ambient pedestrians use short, cached, obstacle-free stretches.
const promenades=new WeakMap();
function pavement(tile,a,b,u,v){
 if(!promenades.has(tile))promenades.set(tile,new Map());
 const cache=promenades.get(tile),key=[a,b,u,v].join(',');
 if(cache.has(key))return cache.get(key);
 const horizontal=b===v;
 let best,score=-Infinity;
 for(const offset of [0,-8,8,-16,16,-24,24,-32,32]){
  const cross=(horizontal?b:a)+offset;
  let lo=horizontal?a:b,hi=horizontal?u:v;
  const choose=end=>{
   const value=end-lo-Math.abs(offset)*.8;
   if(end>lo&&value>score){
    score=value;best=horizontal?[lo,cross,end,cross]:[cross,lo,cross,end];
   }
  };
  const spans=[];
  for(const box of tile.boxes){
   const [x,y,w,h]=box;
   const start=horizontal?y:x;
   if(cross<start-9||cross>start+(horizontal?h:w)+9)continue;
   spans.push(horizontal?[x-10,x+w+10]:[y-10,y+h+10]);
  }
  for(const [min,max] of spans.sort((m,n)=>m[0]-n[0])){
   if(min>=hi)break;
   choose(min);lo=Math.max(lo,max)
  }
  choose(hi);
 }
 cache.set(key,best);return best;
}
// Widened streets have curved pavement edges. Select a continuous
// stretch on the original corner, keeping the same resident and trip.
const districtWalks=new WeakMap();
function districtPath(tile,a,b,u,v){
 let paths=districtWalks.get(tile);
 if(!paths)districtWalks.set(tile,paths=new Map());
 const key=[a,b,u,v].join(',');
 if(paths.has(key))return paths.get(key);
 const vertical=a===u,axis=vertical?'vertical':'horizontal';
 const side=vertical?(a<420?-1:1):(b<440?-1:1);
 const start=vertical?b:a,end=vertical?v:u;
 const mid=vertical?440:420,low=(start+end)/2<mid;
 const lo=low?(vertical&&tile.place?.canal?110:15):mid+159;
 const hi=low?mid-159:vertical?705:825;
 let best=[],score=-Infinity;
 for(const offset of [0,5,-5]){
  let run=[];
  for(let i=lo;i<=hi;i+=4){
   const span=localFootwaySpan(tile,axis,i,side);
   if(!span){run=[];continue}
   const z=(span[0]+span[1])/2+offset;
   const x=vertical?z:i,y=vertical?i:z;
   if(blockedLocal(tile,x,y)){run=[];continue}
   run.push([x,y]);
   const size=Math.max(1,Math.round(Math.abs(end-start)/4)+1);
   const first=Math.max(0,run.length-size);
   const fit=4*(run.length-first)-Math.abs((i-2*(run.length-first-1))-(start+end)/2)*.5-Math.abs(offset);
   if(fit>score){score=fit;best=run.slice(first)}
  }
 }
 if(start>end)best.reverse();
 paths.set(key,best);
 return best
}
function onDistrictPath(points,f){
 const k=Math.min(1,Math.max(0,f))*(points.length-1),i=Math.floor(k);
 const [x,y]=points[i],[u,v]=points[i+1]||points[i];
 return [x+(u-x)*(k-i),y+(v-y)*(k-i)]
}
export function outsideCrowd(tile,ms,hour=9,interrupted=false,scheduled=false,platformMs=ms,scale=1){
  if(tile.wilderness)return [];
  const {key,x,y,dy}=tile,people=[];
  let reserved=0,localCount=0;
  // Native household actors have their own IDs. Their availability must not
  // create or renumber the ordinary public walkers (or alter their clocks).
  const slot=()=>people.length-localCount;
  const add=(role,u,v,d=0,s=0,trip=null)=>{
    if(tile.fourLane&&role==='wait'&&s===0&&v===dy+201){
     const spot=u<300?164:206,points=districtPath(tile,spot,280,spot+1,280);
     if(points.length)[u,v]=points[0]
    }
    const p=person(key,slot()+reserved,role,x+u,y+v,d,s);
    people.push(trip?annotateAmbient(p,tile,trip):p);
  };
  const walk=(role,a,b,u,v,phase)=>{
    if(tile.fourLane){
      const points=districtPath(tile,a,b,u,v);
      if(points.length){
       const speed=clampWalkSpeed(24+(slot()*5)%11);
       const trip=purposeTrip(ms/1000,4*(points.length-1),speed,key*31+Math.round(phase*10)+slot(),roleAnchors(tile,role),scale);
       const [uu,vv]=onDistrictPath(points,trip.f);
       add(role,uu,vv,Math.sign(u-a||1)*trip.dir,trip.step,trip);
       return
      }
    }
    if(tile.lake||tile.place){
      if(tile.place&&!tile.avenue&&(a===u||b===v)){
       const segment=pavement(tile,a,b,u,v);
       if(!segment)return;
       [a,b,u,v]=segment
      }
      const length=Math.hypot(u-a,v-b);
      if(tile.lake){
        const [dist,d,step]=leg(ms/1000,length,23+(slot()*7)%15,key*31+Math.round(phase*10)+slot(),scale);
        const f=d>0?dist/length:1-dist/length;
        add(role,a+(u-a)*f,b+(v-b)*f,Math.sign(u-a)*d,step);
        return;
      }
      const speed=clampWalkSpeed(24+(slot()*5)%11);
      const trip=purposeTrip(ms/1000,length,speed,key*31+Math.round(phase*10)+slot(),roleAnchors(tile,role),scale);
      const [uu,vv]=clearAlong(tile,a,b,u,v,trip.f);
      add(role,uu,vv,Math.sign(u-a||1)*trip.dir,trip.step,trip);
      return;
    }
    const raw=[a,b,u,v];
    if(a===u){a=u=sidewalkX(tile,a,b);[b,v]=sameSideSpan(tile,b,v);b=sidewalkBand(tile,b);v=sidewalkBand(tile,v)}
    else {b=sidewalkBand(tile,b);v=sidewalkBand(tile,v);a=sidewalkX(tile,a,b);u=sidewalkX(tile,u,v)}
    if(blockedLocal(tile,a,b)||blockedLocal(tile,u,v))[a,b,u,v]=raw;
    if(tile.place&&!tile.avenue&&(a===u||b===v)){
     const segment=pavement(tile,a,b,u,v);
     if(!segment)return;
     [a,b,u,v]=segment
    }
    const length=Math.hypot(u-a,v-b);
    const speed=clampWalkSpeed(24+(slot()*5)%11);
    const trip=purposeTrip(ms/1000,length,speed,key*31+Math.round(phase*10)+slot(),roleAnchors(tile,role),scale);
    const [uu,vv]=clearAlong(tile,a,b,u,v,trip.f);
    add(role,uu,vv,Math.sign(u-a||1)*trip.dir,trip.step,trip);
  };
  if(!key||tile.place?.area){
   const firm=(tile.place?.area?.city||0)*12+6;
   if(!key||tile.lots.some(l=>l.firm===firm)){
    const p=person(key,86,'errand',x+(!key&&national?240:220),y+dy+201,-1,0);
    people.push(annotateAmbient({...p,...resident(firm,2),job:'面包房采购员',greeting:'我去面包房采购，办完就回店里。',reply:'采购清单在店里，我按开门时间往返。'},tile,
      purposeTrip(ms/1000,40,26,firm+2,roleAnchors(tile,'errand'))))
   }
  }
  if(tile.avenue){
   const road=tile.avenue;
   for(let k=0;k<(road.station?10:5);k++){
    const v=sidewalk(road.tram,k%2?-1:1),u=k%4<2?42:512;
    const inset=Math.floor(k/4)*27;
    walk(k%3?'office':'errand',u+inset,v,u+260-inset,v,k*4)
   }
   add('wait',323,sidewalk(road.tram,-1),1);
   if(road.station)for(const u of [557,680,709])for(const d of [-1,1]){
    add('wait',u+(d<0?11:0),rail.mid+d*rail.platform,u>610?-1:1);
    const p=people.at(-1);p.platform=[x+542,x+716];
    if(u===680)Object.assign(p,{attendant:true,job:'站务员',hat:true,color:'#18635b',
     greeting:'请站在黄线内侧，等车停稳再上。',reply:'过街请走天桥，别横穿轨道。'})
   }
   if(road.station&&!interrupted)for(const d of [-1,1]){
    const line=railways[road.city*2],end=line.path.at(d===1?-1:0);
    for(let n=0;n<3;n++)for(const r of platformTrip(platformMs,d,n)){
     const slot=110+((r.slot%8+8)%8)*6+n*2+(d===1?1:0);
     const p=person(key,slot,'wait',x+r.x,y+r.y,r.dir,r.step);
     const leaving=r.verb==='下车';
     if(road.station.name===end&&!leaving)continue;
     Object.assign(p,{platform:[x+485,x+812],travel:r.verb,
      job:leaving?'到站乘客':'通勤乘客',
      greeting:leaving?'到'+road.station.name+'了，我先找找出口。':'我坐'+line.name+'往'+end+'方向走。',
      reply:leaving?'我刚下车，等会儿还有约。':'下一站是'+line.path[road.station.index+d]+'。先让下车的人过去吧。'});
     people.push(p)
    }
   }
   return people
  }
  if(tile.lake){
    walk('park',173,249,173,458,0);
    walk('painter',222,210,472,184,7);
    walk('park',710,440,803,440,4);
    walk('stroll',420,527,420,680,3);
    walk('painter',420,48,420,155,6);
    add('painter',625,479,-1);add('park',245,474,1);add('park',495,190,-1);
    add('wait',333,638,1);add('stroll',598,270,-1);
    return hour>=21||hour<6?people.slice(0,3):people
  }
  // Crossings are made by actual residents following their itineraries
  // (fillScene). Do not add two actors reversing at each signal. Keep
  // the reserved slots so later pedestrians retain their daytime IDs.
  if(!tile.rural&&!tile.place?.promenade)reserved=2;
  if(tile.place?.area){
    const home=tile.lots[0]?.address,beforeLocals=people.length;
    // Some original plots have no household address at all. Keep the native
    // public walkers, but never infer a household from the ward name.
    if(!scheduled&&home?.area&&Number.isSafeInteger(home.i)&&Number.isSafeInteger(home.j))for(const [k,p] of locals(home,hour,-1).entries()){
      const v=sidewalkBand(tile,k%4<2?373:522),mid=roadCenter(tile,v);
      const start=k%2?mid+87:38,end=k%2?736:mid-92;
      const points=tile.fourLane?districtPath(tile,k%2?590:38,v,k%2?790:250,v):null;
      const distance=points?.length?4*(points.length-1):Math.abs(end-start);
      const trip=purposeTrip(ms/1000,distance,27,key*31+k,roleAnchors(tile,'office'),scale);
      if(points?.length){
       const [du,dv]=onDistrictPath(points,trip.f);
       people.push(annotateAmbient({...p,x:x+du,y:y+dv,dir:trip.dir,step:trip.step},tile,trip));
       continue
      }
      const u=start+(end-start)*trip.f;
      people.push(annotateAmbient({...p,x:x+u,y:y+v,dir:trip.dir,step:trip.step},tile,trip))
    }
    localCount=people.length-beforeLocals;
    walk('wait',36,390,249,390,1);
    walk('errand',roadCenter(tile,521)+83,521,780,521,4);
    return people
  }
  if(tile.place){
    // Always allocate the daytime slots so night thinning cannot reuse an
    // earlier id for a different walker and teleport that identity.
    for(let n=0;n<8;n++){
      const v=n<4?374:521,mid=roadCenter(tile,v);
      const lo=n%4>=2?mid+82:30,hi=n%4>=2?806:mid-86;
      const u=lo+n%2*(hi-lo)/2;
      walk(n%3?'office':'stroll',u,v,u+(hi-lo)/2,v,n*6.7)
    }
    const mid=420+tile.place.bend;
    walk('errand',mid-94,217,mid-94,344,4);
    walk('stroll',Math.max(mid,420)+73,520,Math.max(mid,420)+73,655,7);
    if(hour<6||hour>=21)return people.filter((_,i)=>i<4||i>=8);
    return people
  }
  const use=tile.lots.map(l=>l.site?null:l.use);
  if(key&&!use.some(Boolean)){
    if(key%3===0)walk('rural',95,dy+232,710,dy+232,4);
    if(key%5===0)add('wait',265,dy+224,1);
    return people
  }
  const kind=(n,fallback)=>use[n]||fallback;
  const frontage=national&&key>0;
  add('wait',frontage?266:key?265:326,dy+(frontage?201:key?224:161),-1,0,purposeTrip(ms/1000,20,24,key+3,roleAnchors(tile,'wait')));
  add('wait',frontage?328:key?339:266,dy+(frontage?201:key?228:163),1,0,purposeTrip(ms/1000,20,24,key+4,roleAnchors(tile,'wait')));
  if(national&&!key){
    // The original block uses fixed building footprints and lamp bases.
    // Keep the same walker slots and phases on their own reachable frontage.
    walk(kind(0,'stroll'),76,202,190,202,0);
    walk(kind(1,'errand'),525,200,692,200,5);
    walk('stroll',293,156,293,188,6);
    walk('office',493,183,493,71,0);
    walk(kind(2,'classmate'),53,548,317,548,4);
    walk(kind(3,'office'),517,548,771,548,8);
  }else if(frontage&&key===1){
    // University Road has a bench and bus sign on the north pavement.
    // The south frontage is a narrow strip between the lane and buildings.
    walk(kind(0,'stroll'),138,198,240,198,0);
    walk(kind(1,'errand'),512,199,776,199,5);
    walk('stroll',343,72,343,187,6);
    walk('office',780,183,780,71,0);
    walk(kind(2,'classmate'),53,354,317,354,4);
    walk(kind(3,'office'),517,354,771,354,8);
  }else if(frontage){
    // Original four-lot blocks share the same curb widths at both row offsets.
    // Split the walks along each frontage to clear the sign, bench and lamps.
    walk(kind(0,'stroll'),138,dy+198,237,dy+198,0);
    walk(kind(1,'errand'),618,dy+201,770,dy+201,5);
    walk('stroll',36,dy+204,126,dy+204,6);
    walk('office',611,dy+192,515,dy+192,0);
    walk(kind(2,'classmate'),53,dy+354,317,dy+354,4);
    walk(kind(3,'office'),517,dy+354,771,dy+354,8);
  }else{
    walk(kind(0,'stroll'),62,dy+231,352,dy+231,0);
    walk(kind(1,'errand'),493,dy+226,778,dy+226,5);
    walk('stroll',360,dy+72,360,dy+188,6);
    walk('office',496,dy+183,496,dy+71,0);
    walk(kind(2,'classmate'),53,dy+337,317,dy+337,4);
    walk(kind(3,'office'),517,dy+338,771,dy+338,8);
  }
  if(!key){
    add('classmate',120,520,1);add('education',151,530,-1);add('errand',714,199,-1);
  }else{
    for(const [n,lot] of tile.lots.entries())if(use[n]){
      add(lot.use==='healthcare'?'visit':lot.use,lot.u+61,lot.v+25,-1);
      schoolYear(people.at(-1),lot);
    }
  }
  for(const lot of tile.lots)if((lot.branch!=null||lot.sector===1)&&hour!==7&&hour!==18){
    people.push(staff(lot,false,x+lot.u-53,y+lot.v+22))
  }
  if(hour===7||hour===18){
    for(const lot of tile.lots)if(lot.use&&!lot.site){
      const colleague=staff(lot,false,x+lot.u-56,y+lot.v+25);
      colleague.greeting=hour===7?'八点开工，我来早了。':'夜班的同事到了，我要回家了。';
      people.push(colleague)
    }
  }
  return hour>=21||hour<6?people.slice(0,5):people
}
// These registered first-floor venues have the public foyer and service
// desk painted at the same points (enterFloor). This visiting guest is
// scenery only: it cannot submit a form, buy stock or change a staff shift.
const lobbyErrands={
  0:['市政访客','查看办事须知'],
  3:['银行客户','咨询银行业务'],
  4:['就诊市民','询问就诊流程'],
  6:['面包房顾客','查看今日面包'],
  8:['货运访客','询问货运流程'],
};
const foyerDoor=[420,490],foyerDesk=[420,250],foyerWalkSeconds=10;
const renderedDaySeconds=1728,renderedHourSeconds=72;
function lobbyVisit(lot,ms,hour,worldHour,scale){
  if(lot.closed||!Number.isFinite(ms)||!Number.isFinite(hour))return;
  // Street time is the already divided shared world clock. The +8h matches
  // the existing civilian day partition; never read or change a local clock.
  const absolute=ms/1000+8*renderedHourSeconds;
  const nominal=Math.floor(absolute/renderedDaySeconds);
  const explicit=Number.isFinite(worldHour)&&worldHour>=0&&worldHour<24;
  const time=explicit?worldHour*renderedHourSeconds:absolute-nominal*renderedDaySeconds;
  const day=explicit?Math.round((absolute-time)/renderedDaySeconds):nominal;
  const seed=(Math.imul(lot.id+1,2654435761)^Math.imul(day,3137))>>>0;
  const opens=8*renderedHourSeconds,closes=18*renderedHourSeconds;
  if(hour<8||hour>=18)return;
  const walkTime=foyerWalkSeconds*scale,dwell=18+(seed>>>9)%23,total=2*walkTime+dwell;
  const start=opens+seed%(closes-opens-2*foyerWalkSeconds-dwell),elapsed=time-start;
  if(elapsed<0||elapsed>=total)return;
  const leaving=elapsed>=walkTime+dwell;
  const fraction=leaving?(total-elapsed)/walkTime:Math.min(1,elapsed/walkTime);
  const walking=leaving||fraction<1;
  const y=foyerDoor[1]+(foyerDesk[1]-foyerDoor[1])*fraction;
  const [job,task]=lobbyErrands[lot.sector],desk=services[lot.use][0];
  const activity=leaving?'走向大厅出口':walking?'前往'+desk:task;
  return {x:foyerDoor[0],y,dir:0,step:walking?Math.sin(elapsed*10/scale)*2.4:0,job,activity,
    destination:leaving?'大厅出口':desk,greeting:'我来'+lot.name+task+'。',reply:leaving?'我问完了，这就出门。':'前面就是'+desk+'。',
    intent:lot.sector===6?'shop':'civic_visit',phase:activity,origin:'大厅入口',progress:fraction,
    home:null,workplace:lot.name,role:job};
}
export function indoorCrowd(lot,ms,hour=9,floor=1,worldHour,scale=1){
  const people=[],role=lot.use;
  const add=(job,x,y,d=0,s=0)=>people.push(person(20000+lot.id,people.length,job,x,y,d,s));
  const night=hour<8||hour>=18;
  people.push(staff(lot,night,role==='education'?359:420,153));
  const guest=role==='healthcare'?'visit':role==='education'?'classmate':role;
  for(const [x,y] of [[129,223],[696,412],[618,223],[200,412]]){
    add(guest,x,y,x<400?1:-1);
    if(role==='education')add(role,x+(x<160||x===618?77:-77),y);
    if(role==='residential')break;
  }
  const grounded=national&&floor===1&&lot.city>0&&!lot.address&&
   lot.plotId==='district-'+lot.city+'-'+lot.sector&&Object.hasOwn(lobbyErrands,lot.sector);
  if(grounded){
    const visit=lobbyVisit(lot,ms,hour,worldHour,scale);
    if(visit){
      add(role,visit.x,visit.y,visit.dir,visit.step);
      Object.assign(people.at(-1),visit);
    }
  }else{
    const [dist,d,step]=leg(ms/1000,288,30,lot.id*7+floor,scale);
    add(role,520,d>0?140+dist:428-dist,0,step);
  }
  for(const p of people.slice(1)){p.id='guest-'+floor+'-'+p.id;schoolYear(p,lot)}
  if(floor===3&&lot.sector!=null&&!lot.tower){
    const job=jobAt(lot,4);
    Object.assign(people[0],resident(lot.firm??(lot.city*12+lot.sector),4),{job:job.title,greeting:'上楼来办事吗？',reply:'这里可以查看本单位的办理记录。'})
  }
  if(lot.tower&&floor>2){
   Object.assign(people[0],person(100000+lot.id,floor,role,420,153,0,0),{
    id:lot.plotId+'-resident-'+floor,job:floor===lot.tower.floors?'屋顶园丁':'楼层管理员',
    greeting:'这里是'+lot.name+floor+'楼。你也住这附近吗？',reply:'往右下角走就是电梯，一楼大厅可以出街。'})
  }
  if(floor===2){
    const supervisor=person(30000+lot.id,night?12:2,role,420,153,0,0);
    supervisor.id='shift-'+lot.plotId+(night?'-night':'-day');
    people[0]=supervisor
  }
  if(lot.address&&floor===1){
    const group=locals(lot.address,hour,lot.address.slot);
    if(group.length)return [people[0],...group.map((p,i)=>({...p,x:108+i%5*150,y:252+Math.floor(i/5)*190}))]
  }
  return night&&role!=='healthcare'?people.slice(0,1):people
}

// Reuse the actual named shift roster. Each resident can be in only one
// public location during a shift. Closed businesses have no open counter.
export const uniforms=['#40766c','#344f72','#5e5271','#3b6069','#e6f0df','#836047','#ba7142','#407b86','#417557','#cd8237','#697e40','#8e506b'];
export function residentLocation(f,q){
 if(!f||!q)return;
 if(!f.open||f.sealed||q.activity==='待业')return 'away';
 if(q.index===32)return 'ginkgo';
 switch(q.activity){
  case '在家休息':case '回家探亲':return 'home';
  case '出门通勤':case '购买晚餐':return 'street';
  case '在岗':return q.index%5===4?'office':'lobby';
  default:return q.index%2?'street':'lobby'
 }
}
export function rosterPeople(tile,room,companies,clock,floor=1){
 if(!companies.length)return [];
 const members=[];
 const lots=room?[room]:tile.lots;
 for(const l of lots){
  if(l.sector==null||l.site||l.closed)continue;
  const i=l.firm??l.city*12+l.sector,f=companies[i];
  if(!Array.isArray(f?.crew)||f.sites?.length&&l.plotId!=='front-'+f.city+'-'+f.sites[0])continue;
  const phase=room?(floor===3?'office':floor===1?'lobby':'none'):'street';
  for(const q of f.crew){
   if(!q||q.detained||q.resting||residentLocation(f,q)!==phase)continue;
   const role=q.index%5,job=jobAt(f,role);
   const p=person(41000+q.index,role,'office',0,0,0,0);
   const [dist,d,step]=leg(clock/1000,80,17+role*2,q.index);
   const delta=d>0?dist:80-dist;
   if(room){
    p.x=phase==='office'?420:[107,266,559,704][role];
    p.y=phase==='office'?153:244+delta*.72;
    if(l.sector===10&&phase==='lobby'&&marketStands[role]){
     const stall=marketStands[role];p.x=stall.x+(role%2?1:-1)*(46+delta/3);p.y=stall.y;
    }
   }else{
    p.x=tile.x+l.u+(role%2?1:-1)*(32+delta);
    p.y=tile.y+l.v+22+Math.floor(role/2)*13;
    p.dir=d*(role%2?1:-1)
   }
   p.step=phase==='office'?0:step;
   const activity=q.activity||'准备交班';
   members.push({...p,id:q.id,name:q.name,job:job.title,worker:true,firm:i,foundItem:q.foundItem,
    color:uniforms[f.sector],hat:[1,7,8,9,10].includes(f.sector),nurse:f.sector===4,
    bag:[5,6,8,11].includes(f.sector),greeting:f.name+' · '+activity+'。'+(q.memory||'今天我负责'+job.duty)+'。',
    reply:'我是'+job.title+'，负责'+job.duty+'。'+(q.energy<40?'今天有点累，想找人一起吃饭。':'想找工作可以到大厅服务台问问。')})
  }
 }
 return members
}

// The same rider comes back on a later service. Stagger the doors so
// alighting finishes before a new passenger walks to that door.
export function platformTrip(ms,d,n){
 const clock=railClock(ms,d),phase=clock.phase;
 const run=Math.floor((streetMotionMs(ms)/1000+(d<0?7:0))/16);
 const door=631+(n-1)*138,side=n===0?-1:1;
 const y=rail.mid+rail.platform*d;
 const crossing=(x,dy,dir,verb)=>({x,y:y-dy*d,dir,verb,step:Math.sin(ms/75)*2.8});
 const drift=phase-.48-n*.09,boarding=phase-2-n*.08;
 const riders=[];
 if(drift>=0&&drift<9){
  const step=Math.min(1,drift/.75),distance=Math.max(0,drift-.75);
  riders.push({...crossing(door+side*Math.min([8,26,34][n],distance*24),13*(1-step),side,'下车'),
    slot:run,step:distance>[8,26,34][n]/24?0:Math.sin(ms/75)*2.5})
 }
 if(boarding<=1.25||phase>9){
  const f=phase>9?0:Math.max(0,boarding/1.25);
  const wait=phase>9?Math.min(1,(phase-9)/3):1;
  const x=door-side*(24*(1-f)+(1-wait)*14);
  riders.push({...crossing(x,13*f,-side,f>0?'上车':'候车'),slot:phase>9?run+2:run+1,
   step:f===0&&wait===1?0:Math.sin(ms/82)*2.5})
 }
 return riders
}
