// Final motion including signal, queue, swept hull and mutual avoidance.
// No players, scheduled bus priority, parked vehicles or incident overrides.
import {run} from './city2d-road-junction.mjs';
import {wards} from '../site/city2d-atlas.js';
const fps=+(process.argv[2]||15),seconds=+(process.argv[3]||120);
for(let city=+(process.argv[4]||0);city<+(process.argv[5]||63);city++){
 const {i,j}=wards[city*30];
 const r=run(i+1,j+2,fps,seconds,1800000000000+city*127,city%4*45);
 console.log(JSON.stringify({city,...r}));
 if(r.red||r.busRed||r.lost||r.stall||r.insideSpawn||!r.exit)process.exitCode=1
}
