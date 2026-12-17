import {activeHobby,hobbies,project,localDay} from '../../site/city2d-leisure.js';
import {second} from '../../site/city2d-routine.js';
import {inCustody} from '../../site/city2d-law.js';

export function recordHobby(s,p,index,spot,company,duration=32,open=false,theme=project(index,s.now)){
 const book=p.leisure??={skills:{},album:[]};
 const skill=book.skills[index]??={days:0,together:0};
 const today=localDay(s.now);
 if(skill.day!==today){skill.days++;skill.day=today}
 if(company&&skill.shared!==today){skill.together++;skill.shared=today}
 const title=hobbies[index].name+'《'+theme+'》';
 const line=(company?'和'+company+'一起':'独自练习')+title;
 if(book.album[0]?.line!==line||book.album[0]?.day!==today){
  book.album.unshift({day:today,line});book.album.length=Math.min(book.album.length,12)
 }
 book.active={index,theme,room:spot.room,x:spot.x,y:spot.y,until:s.now+duration*second,open};
 return line+' · 累计 '+skill.days+' 天'
}
export function leisureAction(s,p,a,spot,peers,check){
 if(a.op==='end'){
  check(p.leisure?.active,'没有进行中的活动');
  delete p.leisure.active;return '收好东西，继续散步。'
 }
 check(spot&&!p.tram,'请先步行到附近');
 check(Number.isInteger(a.index)&&a.index>=0&&a.index<hobbies.length,'没有这项爱好');
 if(a.op==='solo'||a.op==='host'){
  const host=a.op==='host';
  const theme=a.theme===undefined?project(a.index,s.now):a.theme;
  check(hobbies[a.index].projects.includes(theme),'请从这项爱好的主题中选择');
  return recordHobby(s,p,a.index,spot,null,40,host,theme)+(host?' · 允许附近玩家加入 40 秒':'')
 }
 check(a.op==='join','请先选择活动');
 const peer=peers.find(q=>q.alias===a.alias);
 const other=peer&&s.people[peer.actor],session=other?.leisure?.active;
 check(other&&other!==p&&session?.open&&!inCustody(other.armory?.case)&&
  Math.hypot(peer.x-spot.x,peer.y-spot.y)<=155&&activeHobby(session,{...peer,room:spot.room},s.now)===a.index,
  '这场活动已结束，或对方不在附近');
 check(session.until===a.until,'对方切换了活动，请重新选择');
 check(!session.joined,'已经有人同行了');
 // Earlier saves omitted the theme. The invitation always opens for 40 seconds,
 // so recover the host's day from its original deadline, not the guest's day.
 const theme=hobbies[a.index].projects.includes(session.theme)?session.theme:project(a.index,session.until-40*second);
 check(a.theme===undefined||a.theme===theme,'对方切换了主题，请重新选择');
 const duration=(session.until-s.now)/second;
 recordHobby(s,other,a.index,session,'附近的旅伴',duration,false,theme);
 other.leisure.active.joined=true;
 const msg='一位旅伴加入了你的'+hobbies[a.index].name+'活动。';
 other.history.unshift(msg);other.history.length=Math.min(other.history.length,12);
 return recordHobby(s,p,a.index,spot,'附近的旅伴',duration,false,theme)
}
