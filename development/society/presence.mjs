import {across,deep,north} from '../../site/city2d-roam.js';
import {height,width,offset} from '../../site/city2d-region.js';
import {RuleError} from './model.mjs';

// Positions are ephemeral visual hints, never authority for money or roles.
export async function presence(db,user,a,stamp=Date.now()){
 if(a.leave===true){
  await db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').bind(user).run();
  return {nearby:[]}
 }
 const {room,x,y}=a,street=room==='street';
 if(typeof room!=='string'||!(/^(street|[a-z0-9-]{1,64}:[123])$/.test(room))||
   !Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||x>=(street?width*across:840)||
   y<(street?-north*height:0)||y>=(street?deep*height-offset:560))throw new RuleError('地点错误');
 const row=await db.prepare(`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,
   vehicle=excluded.vehicle,seen=excluded.seen RETURNING alias`)
   .bind(user,crypto.randomUUID(),room,x,y,Number(street&&a.vehicle===true),stamp).first();
 const {results}=await db.prepare(`SELECT alias,x,y,vehicle FROM society_presence
  WHERE room=? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND seen>? AND actor<>?
  ORDER BY seen DESC LIMIT 64`).bind(room,x-1600,x+1600,y-1200,y+1200,stamp-7000,user).all();
 return {alias:row.alias,nearby:results}
}
