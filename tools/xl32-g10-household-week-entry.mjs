// Test-only replacement asset in the original private household host. This
// file never ships in the gateway or the signed single-resident preview.
import {mountHouseholdWeek} from '../development/society/world63-household-demand-week-panel.mjs';
import {drawHouseholdScene} from './xl32-g10-household-scene.mjs';

export function mountHouseholdPilot(host,{admitted,isActive}={}){
 if(location.origin!=='https://household.invalid'||location.pathname!=='/open-world'||
   location.search!=='?pop-household-pilot=1'||document.body.dataset.localWeek!=='1'||
   typeof globalThis.localHouseholdRead!=='function'||typeof globalThis.localHouseholdAct!=='function')return null;
 return mountHouseholdWeek(host,{admitted,isActive,draw:drawHouseholdScene,
  read:globalThis.localHouseholdRead,act:globalThis.localHouseholdAct});
}
