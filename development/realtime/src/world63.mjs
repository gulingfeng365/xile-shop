// Import only in the owner Worker, not in the high-frequency room loop.
import {authorizeWorld63} from '../../society/world63-auth-entry.mjs';
import {readPresenceAuthority} from '../../society/world63-presence-authority.mjs';
import {readClock} from '../../society/worker.mjs';
import {across,deep,north} from '../../../site/city2d-roam.js';
import {height,width,offset} from '../../../site/city2d-region.js';
import {metre,national} from '../../../site/city2d-grid.js';
import {validGrant} from './access.mjs';

export const bounds=Object.freeze({width:width*across,minY:-north*height,maxY:deep*height-offset,cell:256*metre,metre});
// The owner supplies the *confirmed* point, access, generation, inactivity,
// suspension and vehicle checks. A society_presence row by itself is not a grant.
// Never create a character, refresh a heartbeat or infer access from the URL.
export function ownerGate(confirmed){
 return async (request,env)=>{
  if(!national||typeof confirmed!=='function')return 503;
  const uid=await authorizeWorld63(request,env);
  if(typeof uid!=='string')return uid.status===401?401:503;
  const status=await readPresenceAuthority(env,uid,readClock);
  if(status!=='ready')return status==='actor-not-initialized'?403:503;
  const p=await confirmed({request,env,uid});
  return p?.world==='world63'&&validGrant(p,bounds,Date.now())?p:403;
 };
}
