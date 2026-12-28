// Run CITY_NATIONAL=1 node tools/generate-development-entrances.mjs [--write].
// Gate changes of building entrances against the actual nationwide map generator.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {districtSites} from '../site/city2d-development.js';
import {streetTop} from '../site/city2d-grid.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const w=region(simulate(0));expand(w,0,()=>{},false);w.syncSites({});
const rows=[];
for(const q of districtSites){
 const tile=w.at(q.i*840,streetTop(q.j)),lot=tile?.lots?.find(l=>l.plotId===q.id),stop=tile?.stops?.[q.id];
 assert.equal(tile?.key,q.key,q.id);assert.equal(lot?.site,q.phase,q.id);assert.ok(stop&&Number.isFinite(stop[0])&&Number.isFinite(stop[1]),q.id);
 assert.equal(!!blocker('street',stop[0],stop[1],w,true),false,q.id);
 rows.push([q.id,stop[0],stop[1]]);
}
assert.equal(rows.length,63*2*2);
assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
const url=new URL('../site/city2d-development.js',import.meta.url),source=readFileSync(url,'utf8');
const marker=/\/\*BEGIN DEVELOPMENT ENTRANCES\*\/\[.*?\]\/\*END DEVELOPMENT ENTRANCES\*\//;
assert.ok(marker.test(source),'missing generated entrance markers');
const next=source.replace(marker,'/*BEGIN DEVELOPMENT ENTRANCES*/'+JSON.stringify(rows)+'/*END DEVELOPMENT ENTRANCES*/');
if(process.argv.includes('--write'))writeFileSync(url,next);else assert.equal(next,source,'actual entrances changed: regenerate');
console.log(JSON.stringify({actualMapEntries:rows.length,allWalkable:true,checked:!process.argv.includes('--write')}));
