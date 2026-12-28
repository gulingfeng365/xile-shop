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

// Retain the newer record argument when testing frontage changes on
// rebuilt residences. Older signed map snapshots use the one-argument hook.
function frontageEdits(source){
  const args=source.includes('function repairResidentialEntrances(tile,record){')?'tile,record':'tile';
  const anchor='function repairResidentialEntrances('+args+'){';
  const same='if(records[id]?.phase!==development[id]?.phase&&byDoor.has(id))changed.add(byDoor.get(id).key)';
  const cached="if(byDoor.has(id)&&(records[id]?.phase!==development[id]?.phase||\n"+
    "          records[id]?.phase==='open'&&records[id].kind!==development[id]?.kind))changed.add(byDoor.get(id).key)";
  const entrance='linkRoads(tile);repairResidentialEntrances('+args+')';
  return [
   ['import {coreStops} from','import {coreStops,blocker} from'],
   ['import {sites,structure,byDoor} from','import {sites,structure,byDoor,builds} from'],
   [anchor,[streetEntry.toString(),repairWorkplaceFrontage.toString(),anchor].join('\n')],
   [same,cached],
   [entrance,entrance+';repairWorkplaceFrontage(tile,development,world)'],
  ];
}
export function patchFrontage(source,expected){
  if(!expected || sha(source)!==expected || source.includes('repairWorkplaceFrontage'))
    throw Error('unexpected map baseline');
  return frontageEdits(source).reduce((out,[before,after])=>swap(out,before,after),source);
}
export function unpatchFrontage(source){
  if(!source.includes('repairWorkplaceFrontage'))return source;
  const prior=frontageEdits(source).reverse().reduce((out,[before,after])=>swap(out,after,before),source);
  if(patchFrontage(prior,sha(prior))!==source)throw Error('frontage inverse mismatch');
  return prior;
}
async function mapSource(source){
  const body=source.replace(/from '(\.\/[^']+)'/g,(_,specifier)=>"from '"+new URL(specifier,input).href+"'");
  return import('data:text/javascript;base64,'+Buffer.from(body).toString('base64'));
}
export async function originalMap(){
  const source=readFileSync(input,'utf8');
  return mapSource(unpatchFrontage(source))
}
export async function candidateMap(){
  const source=readFileSync(input,'utf8'),prior=unpatchFrontage(source);
  return mapSource(patchFrontage(prior,sha(prior)))
}
