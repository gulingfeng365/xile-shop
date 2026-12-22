// SQLite preview only. The session host supplies the actor, complete scene
// and cohort registry. A sibling cannot set or read another member's stats.
import {initialAllocation} from './origin-allocation.mjs';
import {originChoice} from './origin-preview.mjs';
import {reserveBirthCohort,reserveSceneOrigin} from './origin-scene.mjs';
export const enrollmentSchema=`
 CREATE TABLE IF NOT EXISTS preview_enrollment(
  actor TEXT PRIMARY KEY REFERENCES preview_origins(actor),
  cohort TEXT, members TEXT NOT NULL, choice TEXT NOT NULL, attributes TEXT NOT NULL
 ) STRICT;
 CREATE TABLE IF NOT EXISTS preview_character_stats(
  actor TEXT PRIMARY KEY REFERENCES preview_origins(actor),
  fitness INTEGER NOT NULL,agility INTEGER NOT NULL,learning INTEGER NOT NULL,
  craft INTEGER NOT NULL,social INTEGER NOT NULL,presence INTEGER NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>=1),
  CHECK(fitness+agility+learning+craft+social+presence=36),
  CHECK(fitness BETWEEN 2 AND 10 AND agility BETWEEN 2 AND 10 AND learning BETWEEN 2 AND 10
   AND craft BETWEEN 2 AND 10 AND social BETWEEN 2 AND 10 AND presence BETWEEN 2 AND 10)
 ) STRICT;`;
function submitted(form){
 if(!form||typeof form!=='object'||Array.isArray(form)||form.revision!==0||
   !Object.hasOwn(form,'attributes')||!Object.hasOwn(form,'choice')||!Object.hasOwn(form,'revision')||
   Object.keys(form).length!==3||!form.choice||typeof form.choice!=='object'||Array.isArray(form.choice))
  throw Error('只能提交本人初始属性和出生地区');
 const {state,city,ward}=form.choice;
 const choice={state,city,ward};
 const {cost}=originChoice(form.choice);
 return {cost,choice:JSON.stringify(choice),attributes:JSON.stringify(initialAllocation(form.attributes))}
}
export function enroll(db,world,actor,form,readScene,clock=Date.now){
 if(!actor||typeof actor!=='string')throw Error('缺少角色身份');
 const request=submitted(form);
 db.exec('SAVEPOINT enroll');
 try{
  const read=db.prepare(`SELECT o.*,g.cohort,e.choice,e.attributes,e.cohort AS approvedGroup,e.members,
   s.revision FROM preview_origins o LEFT JOIN preview_birth_groups g USING(actor)
   LEFT JOIN preview_enrollment e USING(actor) LEFT JOIN preview_character_stats s USING(actor)
   WHERE o.actor=?`);
  const self=read.get(actor);
  if(!self)throw Error('角色未登记');
  const result=()=>{
   const row=read.get(actor);
   if(!row.origin)return {pending:true};
   return {pending:false,origin:JSON.parse(row.origin),points:row.points,revision:row.revision}
  };
  if(self.origin){
   if(self.choice!==request.choice||self.attributes!==request.attributes||!self.revision)
    throw Error('角色已登记，不能重选');
  }else{
   if(!self.fresh||self.revision||self.x!==null)throw Error('保留原角色资料');
   if(self.points<request.cost)throw Error('点数不足');
   const members=self.cohort?db.prepare('SELECT actor FROM preview_birth_groups WHERE cohort=? ORDER BY actor')
    .all(self.cohort).map(r=>r.actor):[actor];
   if(self.cohort&&members.length<2)throw Error('同胎登记不完整');
   const roster=JSON.stringify(members);
   db.prepare(`INSERT INTO preview_enrollment VALUES(?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET
    cohort=excluded.cohort,members=excluded.members,choice=excluded.choice,attributes=excluded.attributes`)
    .run(actor,self.cohort,roster,request.choice,request.attributes);
   const rows=members.map(id=>read.get(id));
   if(rows.some(r=>!r?.fresh||r.origin||r.x!==null||r.revision))throw Error('同胎档案冲突');
   if(rows.every(r=>r.choice&&r.members===roster&&r.approvedGroup===self.cohort)){
    if(rows.some(r=>r.choice!==request.choice))throw Error('同胎成员须确认相同的出生地区');
    const insert=db.prepare('INSERT INTO preview_character_stats VALUES(?,?,?,?,?,?,?,1)');
    for(const row of rows)insert.run(row.actor,...Object.values(initialAllocation(JSON.parse(row.attributes))));
    const reserve=self.cohort?reserveBirthCohort:reserveSceneOrigin;
    reserve(db,world,actor,JSON.parse(request.choice),readScene,clock)
   }
  }
  const receipt=result();
  db.exec('RELEASE enroll');return receipt
 }catch(error){
  db.exec('ROLLBACK TO enroll; RELEASE enroll');throw error
 }
}

// Read only the authenticated applicant's own form and receipt.
export function enrollmentStatus(db,actor){
 const row=db.prepare(`SELECT o.points,o.fresh,o.origin,o.x,e.choice,e.attributes,s.revision
  FROM preview_origins o LEFT JOIN preview_enrollment e USING(actor)
  LEFT JOIN preview_character_stats s USING(actor) WHERE o.actor=?`).get(actor);
 if(!row||!row.attributes&&(!row.fresh||row.origin||row.x!==null||row.revision))
  throw Error('当前角色不能首次登记');
 const saved=row.attributes?{choice:JSON.parse(row.choice),attributes:JSON.parse(row.attributes)}:{};
 return {...saved,points:row.points,origin:JSON.parse(row.origin),pending:!!row.attributes&&!row.origin}
}
