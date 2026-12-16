import {towns} from "../../site/city2d-jobs.js";
import {reaction} from '../../site/city2d-reactions.js';
import {lessonState,classmates} from '../../site/city2d-lesson.js';
export function lessonAction(s,p,a,spot,check){
 const {city,choice}=a;
 const outside=spot?.room==='street';
 check(Number.isInteger(city)&&city>=0&&city<towns.length&&(outside||spot?.room==='district-'+city+'-5:2'),'请先到大学二楼教室');
 const rooms=s.lessons??={},q=rooms[city];
 const state=lessonState(city,q,p,s.now,spot.x,spot.y,outside?0:2);
 check(state.options.includes(choice),'课堂情况已变化，请靠近后再试');
 if(choice==='join'){
  const current=s.lessons[p.lesson?.city];
  check(!current||p.lesson.skipped||p.lesson.excused||current.start!==p.lesson.start||s.now>=current.end,'请先结束另一所大学的课程');
  if(state.phase==='idle')rooms[city]={start:s.now,end:s.now+3600000,drop:s.now+300000,phase:'floor'};
  p.lesson={city,start:rooms[city].start};
  return '已入座旁听。讲师正在讲解银杏叶脉。'
 }
 check(a.start===q.start,'这节课已经结束');
 if(choice==='excuse'){
  p.lesson.excused=true;
  return '讲师同意请假，本节课不记缺勤'
 }
 if(choice==='apologize'){
  q.response='calm';p.classTrust=(p.classTrust||0)+1;
  return '你向邻座道歉，对方缓和下来，课堂信任 +1'
 }
 if(choice==='skip'){
  p.lesson.skipped=true;p.absences=(p.absences||0)+1;
  return '提前溜出教室，缺勤记录 '+p.absences+' 次'
 }
 check(a.phase===state.phase,'笔已经被其他人移动了');
 q.phase={kick:'kicked',throw:'thrown',window:'window',return:'returned'}[choice];
 q.changed=s.now;
 const helpful=choice==='return';
 p.classTrust=(p.classTrust||0)+(helpful?1:-2);
 if(helpful)delete q.response;
 else{
  const owner=classmates(city)[1];
  q.actorX=spot.x;q.actorY=spot.y;
  q.response=reaction({...owner,...s.classmates?.[owner.id]},{role:'owner',actor:p,
    key:city+'-'+q.start+'-'+choice,trust:(p.classTrust||0)+2,severity:choice==='window'?1:.75});
  p.classIncident={city,at:s.now};
  p.disruptions=(p.disruptions||0)+1
 }
 return (helpful?'把笔交还邻座，课堂信任 +1':choice==='kick'?'笔滚到过道，课堂信任 −2':choice==='window'?'笔掉到楼外窗下，课堂信任 −2':'笔落在二楼走廊，课堂信任 −2')
}
