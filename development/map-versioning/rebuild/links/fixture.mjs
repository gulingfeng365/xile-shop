// Test-only fixture. Reads the immutable checkout. No live game, database,
// network endpoint, credentials or saved character is needed.
import {readFileSync} from 'node:fs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
export async function linksFixture(){
  const root=new URL('../rail-map/',import.meta.url);
  const read=key=>readFileSync(new URL(key,root));
  const pin=JSON.parse(read('pin.json'));
  const view=await openMapSnapshot({pin,read,acceptCandidate:true});
  const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  return {pin,view,original};
}
