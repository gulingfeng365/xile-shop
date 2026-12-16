import {connections} from '../../site/city2d-hubs.js';
import {profile} from '../../site/city2d-reactions.js';
import {freshArmory,lawRecord} from './armory-law.mjs';
import {statute} from './statutes.mjs';
import {passTime,habitView,smoke} from './habits.mjs';

const second=50000;
const trains=connections.filter(q=>q.mode==='高铁');
function onBoard(s,p,line){
 const prohibited=statute(s,'railSmoke');
 const message=smoke(p);
 if(!prohibited.enabled)return message+'。邻座要求开窗通风，乘务员请你收好。';
 const a=p.armory??=freshArmory();
 lawRecord(a,s.now,line+' 次列车内吸烟',4,prohibited.classification);
 p.railWarnings=(p.railWarnings||0)+1;
 return message+'。邻座叫来乘务员，列车员制止吸烟并登记违规，信誉 −4。'
}
// One persistent commuter per route and direction. Only wake when another rider
// can observe the trip. Everyone boarding the same service sees the same choice.
export function commuter(s,line,from,roll=Math.random){
 const route=line.name+'/'+line.path.indexOf(from);
 const id='rail-'+route;
 const passengers=s.railPassengers??={};
 const n=passengers[route]??={id,at:s.now,energy:80,tobacco:3,
  name:'夏林陈周沈方徐祝许陆'[trains.indexOf(line)%10]+(line.path[0]===from?'师傅':'女士'),
  habits:{tobacco:{level:35,elapsed:0,rising:true}}};
 if(n.until>s.now)return n.last;
 passTime(n,s.now-n.at);
 n.at=s.now;n.until=s.now+line.seconds*second;
 const {impulse}=profile(n);
 const {mood}=habitView(n);
 const risk=impulse*.7+(100-mood)*.005-(statute(s,'railSmoke').enabled?.18:0)-.16*(n.railWarnings||0);
 const tempted=n.habits.tobacco?.level===40;
 const take=tempted&&n.tobacco>0&&roll()<risk;
 n.last=take?n.name+'忍不住点烟。'+onBoard(s,n,line.name):
  tempted?n.name+'攥紧衣角：“有点难熬，等下车再说吧。”':n.name+'放好行李，坐在窗边看风景。';
 return n.last
}
export function railAction(s,p,a,check){
 if(a.op==='stock'){
  check((p.tobacco||0)<=15,'随身空间不足');
  p.tobacco=(p.tobacco||0)+5;s.treasury+=10;
  return [-10,'随身烟草 +5']
 }
 if(a.op==='board'){
  const line=trains.find(t=>t.name===a.line&&t.path.includes(a.from)&&t.path.includes(a.to)&&a.from!==a.to);
  check(line,'车次不匹配');
  p.railJourney={line:line.name,until:s.now+line.seconds*second,from:a.from,to:a.to,scene:commuter(s,line,a.from)};
  return [0,p.railJourney.scene]
 }
 const journey=p.railJourney;
 if(a.op==='arrive'){
  check(journey?.line===a.line,'车次不匹配');
  delete p.railJourney;return [0,'已下车']
 }
 check(a.op==='smoke'&&p.tobacco>0&&!p.tram,'没有烟草或正在值乘');
 const aboard=journey?.until>s.now;
 check(!a.line||aboard&&a.line===journey.line,'列车已经到站');
 return [0,aboard?onBoard(s,p,journey.line):smoke(p)]
}
