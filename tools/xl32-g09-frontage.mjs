// An opt-in integration for the map owner. No write access to the shared
// map source, host, page, deployment, clock or player state.
import {readFileSync} from 'node:fs';
import {streetEntry} from '../development/society/world63-workplace-door.mjs';
import {repairWorkplaceFrontage} from '../development/society/world63-workplace-frontage.mjs';
import {sha} from './xl32-g09-host.mjs';

const input=new URL('../site/city2d-roam.js',import.meta.url);
function swap(source,mark,replacement){
  if(source.split(mark).length!==2)throw Error('unrecognized or repeated map hook');
  return source.replace(mark,()=>replacement);
}

export function patchFrontage(source,expected){
  if(!expected || sha(source)!==expected || source.includes('repairWorkplaceFrontage'))
    throw Error('unexpected map baseline');
  let out=swap(source,'import {coreStops} from','import {coreStops,blocker} from');
  out=swap(out,'import {sites,structure,byDoor} from','import {sites,structure,byDoor,builds} from');
  const anchor='function repairResidentialEntrances(tile){';
  out=swap(out,anchor,[streetEntry.toString(),repairWorkplaceFrontage.toString(),anchor].join('\n'));
  // A refreshed snapshot can replace an open unit by another open type.
  // Rebuild only that registered parcel pair, not the entire street cache.
  const same='if(records[id]?.phase!==development[id]?.phase&&byDoor.has(id))changed.add(byDoor.get(id).key)';
  out=swap(out,same,"if(byDoor.has(id)&&(records[id]?.phase!==development[id]?.phase||\n"+
    "          records[id]?.phase==='open'&&records[id].kind!==development[id]?.kind))changed.add(byDoor.get(id).key)");
  return swap(out,'linkRoads(tile);repairResidentialEntrances(tile)',
    'linkRoads(tile);repairResidentialEntrances(tile);repairWorkplaceFrontage(tile,development,world)');
}

export async function candidateMap(){
  const source=readFileSync(input,'utf8'),patched=patchFrontage(source,sha(source));
  // Resolve import specifiers against their original location without
  // creating or replacing any map file, even in a local worktree.
  const body=patched.replace(/from '(\.\/[^']+)'/g,(_,specifier)=>"from '"+new URL(specifier,input).href+"'");
  return import('data:text/javascript;base64,'+Buffer.from(body).toString('base64'));
}
