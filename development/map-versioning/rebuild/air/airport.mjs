// Accept only the original physical terminal. The city waiting hall may
// share its title, but it has a different entrance and checkpoint.
import {expectRevision} from '../../../../site/city2d-map-contract.js';
import {originalTerminal,originalTerminalGate} from '../../../../site/city2d-rebuild-transit-station.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';

const same=(p,q)=>Array.isArray(p)&&p.length===q.length&&p.every((n,k)=>n===q[k]);
export async function verifyAirport({view,pin,original},site,entryPoint=null){
  expectRevision(pin,airPin);expectRevision(view.pin,pin);
  if(!site||airAirport(site.id)!==site||view.districtAt(...site.point)!==site.district||
    view.districtAt(...site.dock.point)!==site.fieldDistrict)return false;
  const physical=originalTerminal(original,site.id);
  if(!physical||physical.name!==site.name||physical.city!==site.city||
    physical.district!==site.district||physical.room!==site.terminalRoom||
    !same(physical.point,site.point)||!same(physical.rect,site.rect))return false;
  const gate=originalTerminalGate(physical,'航空');
  if(!gate||gate.access.length!==site.access.length||
    !gate.access.every((p,i)=>same(p,site.access[i])))return false;
  const district=await view.district(site.district,pin);
  const marker=district.metro?.terminals?.find(t=>t.id===site.id);
  if(!marker||marker.mode!=='航空'||marker.name!==site.name||marker.room!==site.terminalRoom||
    !same(marker.point,site.point)||!same(marker.rect,site.rect))return false;
  const pavement=streetGround(district,original);
  if(!pavement.anchors(site.point).length||!pavement.clear(site.point))return false;
  if(entryPoint&&(!samePoint(entryPoint)||airGap(entryPoint,site.point)>1.5||
    view.districtAt(...entryPoint)!==site.district||!pavement.clear(entryPoint,site.point)||
    !pavement.clear(site.point,entryPoint)))return false;
  const field=site.district===site.fieldDistrict?district:await view.district(site.fieldDistrict,pin);
  if(field.around(site.deck).length)return false;
  const info=streetGround(field,original).lookup(site.dock.i,site.dock.j);
  expectRevision(view.pin,pin);
  return !info.changed&&info.tile?.key===site.dock.key;
}
function samePoint(p){
  return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
}
