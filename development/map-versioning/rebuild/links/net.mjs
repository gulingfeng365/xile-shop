import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {expectRevision} from '../../../../site/city2d-map-contract.js';
import {isLinkPoint} from '../../../../site/city2d-rebuild-link-motion.js';

const networks=new WeakMap();
export function linkGround({view,original,pin}){
  expectRevision(view.pin,pin);
  const revision=original.busGroundRevision?.();
  const districtAt=(x,y)=>view.districtAt(x,y);
  const stable=()=>revision===original.busGroundRevision?.();
  async function groundAt(point){
    if(!isLinkPoint(point)||!stable())return null;
    const d=districtAt(...point);
    if(!d)return null;
    const district=await view.district(d,pin);
    if(!district||!stable())return null;
    const item=networks.get(district);
    if(item&&item.original===original&&item.revision===revision)return item.value;
    const value=streetGround(district,original);
    networks.set(district,{original,revision,value});
    return value;
  }
  return Object.assign(groundAt,{pin:view.pin,districtAt,stable});
}
