// Isolated registration adapter. Its database is separate from live identities.
// Callers authenticate the actor and create the point budget before allocation.
import {allocateOrigin} from './origin-preview.mjs';

export const originSchema = `
CREATE TABLE IF NOT EXISTS preview_origins (
 actor TEXT PRIMARY KEY NOT NULL,
 points INTEGER NOT NULL CHECK(points>=0),
 seed INTEGER NOT NULL CHECK(seed>=0),
 fresh INTEGER NOT NULL CHECK(fresh IN(0,1)),
 x INTEGER, y INTEGER, origin TEXT,
 ox INTEGER GENERATED ALWAYS AS (json_extract(origin,'$.x')) STORED,
 oy INTEGER GENERATED ALWAYS AS (json_extract(origin,'$.y')) STORED,
 CHECK((x IS NULL)=(y IS NULL)),
 CHECK(origin IS NULL OR (x IS NOT NULL AND fresh=0))
) STRICT;
CREATE INDEX IF NOT EXISTS preview_birth ON preview_origins(ox,oy);
CREATE INDEX IF NOT EXISTS preview_space ON preview_origins(x,y);
CREATE INDEX IF NOT EXISTS preview_home ON preview_origins(
  coalesce(json_extract(origin,'$.home'),json_extract(origin,'$.door')));
-- Only the trusted birth registry populates these tables.
CREATE TABLE IF NOT EXISTS preview_birth_groups(
 actor TEXT PRIMARY KEY REFERENCES preview_origins(actor),
 cohort TEXT NOT NULL CHECK(length(trim(cohort))>0)
) STRICT;
CREATE INDEX IF NOT EXISTS preview_cohort ON preview_birth_groups(cohort);
CREATE TABLE IF NOT EXISTS preview_unavailable_homes(home TEXT PRIMARY KEY) STRICT;`;

export function reserveOrigin(db,world,actor,choice,clear,count=1) {
 if(typeof actor!=='string'||!actor||typeof clear!=='function')throw Error('出生请求缺少身份或现场校验');
 const read=db.prepare('SELECT * FROM preview_origins WHERE actor=?');
 const circle=(x,y)=>`(${x} BETWEEN $loX AND $hiX AND ${y} BETWEEN $loY AND $hiY
     AND (${x}-$px)*(${x}-$px)+(${y}-$py)*(${y}-$py)<1024)`;
 const sameGroup=`SELECT actor FROM preview_birth_groups WHERE cohort=
   (SELECT cohort FROM preview_birth_groups WHERE actor=$actor)`;
 const peers=db.prepare(`SELECT actor,origin FROM preview_origins
   WHERE actor IN (${sameGroup}) AND origin IS NOT NULL`);
 // Check the address separately from physical space. A player walking away
 // frees the pavement but never releases the registered birth address.
 const occupied=`SELECT 1 FROM preview_origins WHERE ${circle('x','y')}
   UNION ALL SELECT 1 FROM preview_unavailable_homes WHERE home IN ($home,$door)
   UNION ALL SELECT 1 FROM preview_origins WHERE
     coalesce(json_extract(origin,'$.home'),json_extract(origin,'$.door')) IN ($home,$door)
     AND actor NOT IN (${sameGroup})
   UNION ALL SELECT 1 FROM preview_origins WHERE actor IN (${sameGroup})
     AND origin IS NOT NULL AND json_extract(origin,'$.home') IS NOT $home`;
 const commit=db.prepare(`UPDATE preview_origins SET
     points=points-$cost, fresh=0, x=$px, y=$py, origin=$origin
   WHERE actor=$actor AND fresh=1 AND origin IS NULL AND x IS NULL
     AND seed=$seed AND points=$points AND points>=$cost
     AND NOT EXISTS (${occupied})`);
 const near=db.prepare(occupied+' LIMIT 1');
 const bounds=({x,y,home,door})=>({actor,home,door,loX:x-31,hiX:x+31,loY:y-31,hiY:y+31,px:x,py:y});
 for(let attempt=0;attempt<12;attempt++){
  const row=read.get(actor);
  if(!row)throw Error('角色未登记');
  if(row.origin)return JSON.parse(row.origin);
  if(!row.fresh||row.x!==null)throw Error('保留已有角色位置');
  const actors=Object.create(null);
  actors[actor]={points:row.points,seed:row.seed,newPlayer:true,birthGroup:'peer'};
  for(const sibling of peers.all({actor})){
   if(sibling.actor!==actor)actors[sibling.actor]={birthGroup:'peer',origin:JSON.parse(sibling.origin)}
  }
  const point=allocateOrigin(world,{actors},actor,choice,
   p=>!near.get(bounds(p))&&clear(Object.freeze({...p}))===true,count);
  // A live obstacle may have entered while searching. Fail without charging.
  if(clear(Object.freeze({...point}))!==true)throw Error('落点刚被占用，请重试');
  if(commit.run({...bounds(point),cost:point.cost,origin:JSON.stringify(point),actor,seed:row.seed,points:row.points}).changes===1)return point;
 }
 throw Error('出生区域繁忙，请重试')
}
