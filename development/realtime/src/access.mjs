import {validRoom,label,positive} from './protocol.mjs';
// Bounds and the scale are provided from the same map as presence.mjs.
// Only server-supplied claims reach this function. Do not pass request JSON.
export function validPoint(p,bounds){
 return validRoom(p?.room)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&(
  p.room==='street'?p.x<bounds.width&&p.y>=bounds.minY&&p.y<bounds.maxY:
   p.x<840&&p.y>=0&&p.y<560);
}
export function regionKey(p,bounds){
 if(!validPoint(p,bounds)||!label(p.world)||!label(p.epoch))throw Error('scope');
 return p.world+'@'+p.epoch+'|'+(p.room==='street'?
  Math.floor(p.x/bounds.cell)+','+Math.floor(p.y/bounds.cell):p.room);
}
export function validGrant(p,bounds,wall){
 return validPoint(p,bounds)&&label(p.world)&&label(p.epoch)&&positive(p.owner)&&label(p.alias)&&!p.alias.startsWith('rt-density.')&&label(p.handle)&&
  positive(p.life)&&positive(p.version)&&p.expires>wall&&Number.isSafeInteger(p.expires)&&
  p.active===true&&p.allowed===true&&typeof p.vehicle==='boolean'&&
  (!p.vehicle||p.room==='street'&&p.canRide===true);
}
// Public projection is a whitelist. No session, account, location history,
// queue, inventory, house key or private activity is sent to a peer.
export function basic(p){
 return {alias:p.alias,x:p.x,y:p.y,vehicle:p.vehicle,...(p.vx==null?{}:{vx:p.vx,vy:p.vy})};
}
export function inScope(a,b){
 return a.world===b.world&&a.epoch===b.epoch&&a.room===b.room&&a.alias!==b.alias;
}
export function sameActor(a,b){
 return a.world===b.world&&a.epoch===b.epoch&&a.alias===b.alias&&a.life===b.life&&a.handle===b.handle;
}
