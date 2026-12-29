// Exact original #1524 writer and #1261 surface source transforms in memory.
// Default unconfigured channel preserves original queries and guards.
import {createHash} from 'node:crypto';
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('changed source anchor '+a.slice(0,80));return s.replace(a,b)};
function writer(src,name,op,context,prelude=''){
 const anchor='const '+name+'=await db.prepare(`',i=src.indexOf(anchor),j=src.indexOf('`)',i),b=src.indexOf('.bind(',j),end=src.indexOf(').first();',b);
 if(i<0||j<0||b<j||end<b||src.indexOf(anchor,i+1)>=0)throw Error('original writer '+op+' changed');
 const query=src.slice(i+anchor.length,j),args=src.slice(b+6,end).trim();
 const a=op==='board'?once(args,'leaseId,crypto.randomUUID()','leaseId,receiptId'):args;
 const replacement=prelude+'const originalSql=`'+query+'`,originalArgs=['+a+'];\n  const '+name+'=grantConsumer?await grantConsumer.write('+context+',originalSql,originalArgs):await db.prepare(originalSql).bind(...originalArgs).first();';
 return src.slice(0,i)+replacement+src.slice(end+9);
}
export function composeAtomicGrantWriters(fleet,surface){
 if(blob(fleet)!=='ce9912a17115b5458fc1193f54013f3fcad662ff'||blob(surface)!=='256e87fdf435139e80316f0edd4b1298d31da1f2')throw Error('upstream exact pin mismatch');
 fleet="import {isIsolatedAtomicGrantConsumer} from './world63-bus-atomic-grant-candidate.mjs';\n"+fleet;
 fleet=once(fleet,'readSurface,prepareVerifiedRelease})','readSurface,prepareVerifiedRelease,grantConsumer})');
 fleet=once(fleet,"if(prepareVerifiedRelease!==undefined&&typeof prepareVerifiedRelease!=='function')return null;","if(prepareVerifiedRelease!==undefined&&typeof prepareVerifiedRelease!=='function')return null;\n if(grantConsumer!==undefined&&!isIsolatedAtomicGrantConsumer(grantConsumer,db))return null;");
 fleet=once(fleet,'leaseId:held.lease_id,vehicleId:held.vehicle_id,cycle:held.cycle,','leaseId:held.lease_id,vehicleId:held.vehicle_id,seatId:held.seat_id,cycle:held.cycle,'); // exact #1622
 fleet=writer(fleet,'ok','board',"{op:'board',actor:a,surface,leaseId,receiptId,vehicleId:event.vehicleId,route:key,cycle:event.cycle,surfaceRoute:event.route,surfaceCycle:event.cycle,geometryDigest:row.topology,writeWorldMs:event.worldMs,writeMotionMs:event.motionMs,surfaceToken:event.surfaceToken,frameId:event.id}",'const receiptId=crypto.randomUUID();\n  ');
 fleet=writer(fleet,'released','recover',"{op:'recover',actor:a,surface:s,leaseId:held.lease_id,receiptId:held.boarding_receipt,vehicleId:held.vehicle_id,route:held.route_key,cycle:held.cycle,surfaceRoute:held.route_key,surfaceCycle:held.cycle,geometryDigest:held.geometry_digest,writeWorldMs:a.clock.worldMs,writeMotionMs:a.clock.motionMs,surfaceToken:token,frameId:window.frame}");
 fleet=writer(fleet,'done','release',"{op:'release',actor:a,surface:grantSurface,leaseId:held.lease_id,receiptId:held.boarding_receipt,vehicleId:held.vehicle_id,route:held.route_key,cycle:held.cycle,surfaceRoute:event.route,surfaceCycle:event.cycle,geometryDigest:held.geometry_digest,writeWorldMs:event.worldMs,writeMotionMs:event.motionMs,surfaceToken:event.surfaceToken,frameId:event.id}",`let grantSurface=null;
  if(grantConsumer){const frame=frameOf(a),live=scene(frame,key);grantSurface=await readSurface(frame,event.vehicleId);
   if(!live||await seal(frame,live,grantSurface,false)!==event.surfaceToken||!await stillCurrent(req,env,a))return denied('scene-changed');}
  `);
 surface=once(surface,'export function sceneSurface(readSnapshot){','export function sceneSurface(readSnapshot,{capturePrivateGrant=false}={}){');
 surface=once(surface,'try{snap=await readSnapshot(key)}','try{snap=capturePrivateGrant?await readSnapshot(key,actor):await readSnapshot(key)}');
 surface=once(surface,'return {...key,complete:true,version:snap.version,bodies,occupiedSeats:[...seats],','return {...key,complete:true,version:snap.version,bodies,occupiedSeats:[...seats],\n   ...(capturePrivateGrant&&text(snap.privateGrant)?{privateGrant:snap.privateGrant}:{}),');
 return Object.freeze({fleet,surface,sourceOnly:true,mayMount:false});
}
