// One prevalidated entrance per ward for the single-account trial only.
// Run on the origin branch. Full registration uses reserveSceneOrigin.
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {originSites} from '../development/society/origin-preview.mjs';
import {wards} from '../site/city2d-atlas.js';
import {seats} from '../site/city2d-nation-data.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const states=[...new Set(seats.map(s=>s.state))];
console.log(JSON.stringify(wards.map(({city},index)=>{
 const p=originSites(w,index,index*97).next().value;
 if(!p||!/^road-\d+$/.test(p.door)||p.ward!==index)throw Error('bad ward '+index);
 return [states.indexOf(seats[city].state),city,Number(p.door.slice(5)),Number(p.room),p.x,p.y]
})))
