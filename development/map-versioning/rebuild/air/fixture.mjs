// Isolated candidate and synthetic identity only. Never read a login,
// service binding, player file, writable store or running world clock.
import {readFileSync} from 'node:fs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';

const file=name=>new URL(name,import.meta.url);
export const revision=JSON.parse(readFileSync(file('../review/stations/evidence/pin.json')));
export function testMap(){
  return openMapSnapshot({pin:revision,acceptCandidate:true,limit:3,cacheBlocks:16,
    read:path=>readFileSync(file('../rail-map/'+path))});
}
