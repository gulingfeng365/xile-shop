// Test the current society entity layout inside a synthetic SQLite database.
// No D1 client, production migration or write to the society tables.
import {apartment,wards} from '../../site/city2d-atlas.js';
import {streetTop} from '../../site/city2d-grid.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {enroll} from './origin-enrollment.mjs';

function address(value){
 // Missing room in a historical record protects the whole entrance.
 const door=value.door??value.home?.split?.('#')[0];
 if(typeof door!=='string'||!/^road-(0|[1-9]\d*)$/.test(door))throw Error('住宅楼栋记录无效');
 const home=value.home??door;
 if(home===door)return door;
 if(typeof home!=='string'||!home.startsWith(door+'#')||!/^road-\d+#[1-9]\d{0,2}0[1-4]$/.test(home))
  throw Error('住宅门牌记录无效');
 const room=home.split('#')[1];
 if(value.room!=null&&String(value.room)!==room||value.floor!=null&&value.floor!==Math.floor(Number(room)/100))
  throw Error('住宅楼层与房号冲突');
 return home
}
function marketUnit(world,record){
 if(!Number.isSafeInteger(record.unit)||!wards[record.unit])throw Error('租售房源编号无效');
 const listing=apartment(record.unit);
 if(record.city!=null&&record.city!==listing.city)throw Error('租售城市与住宅不一致');
 const tile=world.at(listing.i*840+420,streetTop(listing.j)+280);
 const lot=tile?.lots?.find(l=>l.plotId===listing.id);
 if(!lot)return listing.id;
 const units=[...residentialUnits(lot)];
 if(!units.length)return listing.id;
 // Existing market IDs refer to the first habitable unit. An explicit
 // numbered lease must also resolve to a real room in that same building.
 if(record.home==null&&record.door==null&&record.room==null&&record.floor==null)return units[0].home;
 if(record.door!=null&&record.door!==listing.id)throw Error('租售楼栋冲突');
 const key=address({...record,door:listing.id});
 if(key!==listing.id&&!units.some(u=>u.home===key))throw Error('租售房号不存在');
 return key
}

export function housingSnapshot(db,world){
 const header=db.prepare(`SELECT version,json_extract(body,'$.tick') tick,
  json_extract(body,'$.format') format FROM society_world WHERE singleton=1`).get();
 if(header?.format!==2||!Number.isSafeInteger(header.version)||header.version<1||
    !Number.isSafeInteger(header.tick)||header.tick<0)throw Error('缺少有效住房快照');
 const homes=new Set();
 const rows=db.prepare(`SELECT json_extract(body,'$.birthHome') birth,
  json_extract(body,'$.lease') lease,json_extract(body,'$.homeTitle') title
  FROM society_entities WHERE kind='people' AND
   (json_type(body,'$.birthHome') IS NOT NULL OR json_type(body,'$.lease') IS NOT NULL
    OR json_type(body,'$.homeTitle') IS NOT NULL)`);
 for(const row of rows.iterate()){
  const birth=JSON.parse(row.birth),lease=JSON.parse(row.lease),title=JSON.parse(row.title);
  if(birth!=null)homes.add(address(birth));
  if(title!=null)homes.add(marketUnit(world,title));
  if(lease!=null){
   if(!Number.isSafeInteger(lease.until))throw Error('租约到期时间无效');
   if(lease.until>header.tick)homes.add(marketUnit(world,lease))
  }
 }
 return {version:header.version,homes}
}

export function enrollWithInventory(db,world,actor,form,readScene,clock=Date.now){
 // Acquire the SQLite writer before reading the housing snapshot. Concurrent
 // deferred readers cannot safely upgrade a stale WAL snapshot to a writer.
 const nested=db.isTransaction;
 db.exec(nested?'SAVEPOINT inventory_enrollment':'BEGIN IMMEDIATE');
 try{
  if(nested)db.exec('UPDATE preview_unavailable_homes SET home=home WHERE 0');
  const {version,homes}=housingSnapshot(db,world);
  const add=db.prepare('INSERT OR IGNORE INTO preview_unavailable_homes(home) VALUES(?)');
  const remove=db.prepare('DELETE FROM preview_unavailable_homes WHERE home=?');
  const temporary=[];
  for(const key of homes)if(add.run(key).changes)temporary.push(key);
  const result=enroll(db,world,actor,form,readScene,clock);
  if(db.prepare('SELECT version FROM society_world WHERE singleton=1').get()?.version!==version)
   throw Error('住房快照发生变化，请重试');
  for(const key of temporary)remove.run(key);
  db.exec(nested?'RELEASE inventory_enrollment':'COMMIT');return result
 }catch(error){
  db.exec(nested?'ROLLBACK TO inventory_enrollment; RELEASE inventory_enrollment':'ROLLBACK');throw error
 }
}

// Resolve the authenticated actor's receipt against the map, never a client
// supplied building. The directory contains no names or occupancy of others.
export function birthDirectory(db,world,actor){
 const row=db.prepare('SELECT origin FROM preview_origins WHERE actor=? AND fresh=0').get(actor);
 if(!row?.origin)return null;
 const p=JSON.parse(row.origin);
 if(!Number.isSafeInteger(p.i)||!Number.isSafeInteger(p.j)||!p.home)return null;
 const tile=world.at(p.i*840+420,streetTop(p.j)+280);
 const lot=tile?.lots?.find(l=>l.plotId===p.door);
 if(!lot)return null;
 const floors=new Map();
 let own=false,capacity=0;
 for(const u of residentialUnits(lot)){
  if(u.home===p.home&&u.floor===p.floor&&u.room===p.room)own=true;
  if(!floors.has(u.floor))floors.set(u.floor,[]);
  floors.get(u.floor).push(u.room);capacity++
 }
 if(!own)return null;
 return {capacity,floors:Array.from(floors,([floor,rooms])=>({floor,rooms}))}
}
