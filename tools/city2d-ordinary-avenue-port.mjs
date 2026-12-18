import {width,originY} from '../site/city2d-region.js';
import {throughLane} from '../site/city2d-streets.js';
import {driveSurface} from '../site/city2d-drive-ground.js';

// Offline survey only. A port proves a two-sided surface lane, not a
// vehicle, authority to drive, a schedule slot, or a continuation identity.
export function verifyOrdinaryAvenuePort(world,{column,row,direction}={}){
 const reject=reason=>({ok:false,reason});
 if(!world?.at||!Number.isSafeInteger(column)||column<1||!Number.isSafeInteger(row)||
    direction!==1&&direction!==-1)return reject('invalid-input');
 const x=column*width,y0=originY(row);
 if(!Number.isSafeInteger(x)||!Number.isFinite(y0))return reject('invalid-input');
 const west=world.at(x-1,y0),east=world.at(x,y0);
 if(!west||!east||west.x!==x-width||east.x!==x||west.y!==y0||east.y!==y0)return reject('terminal-or-missing-side');
 if(west.network?.tunnel||east.network?.tunnel)return reject('layer-unverified');
 if(west.lake||east.lake||west.water||east.water||west.place?.canal||east.place?.canal)return reject('not-paved');
 // Ordinary-to-ordinary and interior avenue joins use other contracts.
 if(!!west.avenue===!!east.avenue)return reject('unsupported-port');
 const a=west.avenue??east.avenue;
 if(a.j!==row||!(west.avenue?a.edge===1&&a.n===71&&a.left+72===column:
   a.edge===-1&&a.n===0&&a.left===column))return reject('terminal-or-unaligned-edge');
 const westY=west.y+throughLane(west,width,direction),eastY=east.y+throughLane(east,0,direction);
 if(!Number.isFinite(westY)||!Number.isFinite(eastY)||Math.abs(westY-eastY)>1e-6)return reject('no-common-lane');
 // Verify the centre extends on each side. Never infer a lateral merge,
 // animate a vehicle, or inspect contacts with a player's state.
 for(const dx of [-12,-2,2,12]){
  const tile=world.at(x+dx,westY),expected=dx<0?west:east;
  if(!tile||tile.x!==expected.x||tile.y!==expected.y||driveSurface(tile,x+dx,westY)!=='paved')
   return reject('not-paved');
 }
 return {ok:true,key:['surface','EW',row,column,direction,0].join('/'),x,y:westY,
  direction,from:direction===1?west.key:east.key,to:direction===1?east.key:west.key}
}
