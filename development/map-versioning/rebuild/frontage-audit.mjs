// Revisit every indexed old coordinate using the same legacy surface
// projection as the game and the pose host. An old procedural parcel which
// was never mounted is accounted for separately from an actual old wall.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {originalTerminal} from '../../../site/city2d-rebuild-transit-station.js';
import {nativeProjection,originalStation,hallId,oldMarker} from '../../../site/city2d-rebuild-native.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {streetRow} from '../../../site/city2d-grid.js';
import {collectSources} from './sources.mjs';

export async function auditFrontages(root){
  const read=path=>readFile(join(root,path)),pin=JSON.parse(await read('pin.json'));
  const view=await openMapSnapshot({pin,read,acceptCandidate:true});
  const original=expand(region(simulate(0)),0,()=>{});
  const previous=await collectSources({map:original});
  const projection=nativeProjection(view),world=projection.streets(original);
  const stats={revision:pin.revision,reviewed:0,replacedCells:0,relocated:0,unmounted:0,
    retainedStations:0,historicMarkers:0,releasedWalls:0};
  for(const row of previous.districts){
    const district=await view.district(row.id);
    const ground=streetGround(district);
    for(const old of [...row.housing,...row.services]){
      stats.reviewed++;
      const {id,point:[x,y]}=old;
      const lot=district.locate(id);
      assert.equal(lot.id,id);
      if(ground.lookup(Math.floor(x/840),streetRow(y)).changed){
        assert(!originalStation(id));
        stats.replacedCells++;
        continue;
      }
      const source=original.at(x,y),tile=world.at(x,y);
      assert.equal(source.streetSection,tile.streetSection);
      if(originalStation(id)){
        const site=originalTerminal(world,id);
        assert.deepEqual(site.point,[x,y]);
        assert.equal(site.id,id);
        assert.notEqual(hallId(id),id);
        stats.retainedStations++;
        continue;
      }
      assert.equal(tile.stops[id],undefined,id);
      if(old.core){
        assert.deepEqual(tile.stops[oldMarker(id)].slice(0,2),[x,y]);
        stats.historicMarkers++;
        continue;
      }
      const stop=source.stops[id];
      if(!stop){
        stats.unmounted++;
        continue;
      }
      assert(!tile.lots.some(q=>q.plotId===id));
      assert(!tile.towers?.some(q=>q.plotId===id));
      const matches=([u,v,w,h])=>u+tile.x===stop[4][0]&&v+tile.y===stop[4][1]&&w===stop[4][2]&&h===stop[4][3];
      if(source.boxes.some(matches)){
        assert(!tile.boxes.some(matches),id+' residual collision');
        stats.releasedWalls++;
      }
      stats.relocated++;
    }
  }
  assert.equal(stats.reviewed,previous.summary.housing+previous.summary.services);
  assert.equal(stats.reviewed,stats.replacedCells+stats.relocated+stats.unmounted+
    stats.retainedStations+stats.historicMarkers);
  assert.equal(stats.retainedStations,30);
  assert.equal(stats.historicMarkers,4);
  return stats;
}
if(import.meta.main)console.log(JSON.stringify(await auditFrontages(process.argv[2]),null,2));
