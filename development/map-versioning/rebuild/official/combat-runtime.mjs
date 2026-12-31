// Restricted to the existing authenticated armory command. Keep the live
// receipt/identity/life guards, law, body version and save transaction intact.
import {armoryAction} from '../../../society/armory.mjs';
import {mountedQuery,prepareArmoryField,publicSurface} from '../../../society/world63-armory-field.mjs';
import {catalogItem} from '../../../../site/city2d-gear-catalog.js';
const handles=command=>{
 if(command?.type!=='armory')return false;
 if(['reload','throw','fire'].includes(command.op))return true;
 const q=catalogItem(command.model);
 if(['buy','assemble','steal'].includes(command.op)&&q?.class==='launcher')return true;
 if(command.op!=='issue')return false;
 return !!q&&(q.kind==='vehicle'||q.kind==='ammo'||q.kind==='firearm'&&q.explosive);
};
export const nationalCombat=Object.freeze({
 handles,
 mounted:q=>q?.type==='armory'&&q.mounted===true&&(q.op==='fire'||q.op==='reload'),
 mountedQuery,
 prepare:(env,cmd,spot)=>prepareArmoryField(env,cmd,spot,true),
 action:armoryAction,
 surface:publicSurface
});
