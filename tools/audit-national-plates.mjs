import {territories} from '../site/city2d-territories.js';
import {badges,fleetPlate,parseFleetPlate} from '../site/city2d-fleet.js';

// No DB, account, network, receipt, option, or mutation. Example numbers are
// format proofs only; this command cannot issue a plate.
const cities=territories.filter(t=>t.tier==='city');
const audit=cities.map((t,city)=>{
 const sample=fleetPlate(city,1),result=parseFleetPlate(sample);
 return {city:t.id,name:t.name,prefix:badges[city],sample,valid:result?.city===city};
});
const unique=new Set(audit.map(t=>t.sample)).size;
const ok=cities.length===63&&unique===63&&audit.every(t=>t.valid);
console.log(JSON.stringify({ok,registry:'read-only-formula-audit',cityCount:cities.length,unique,legacyMalformedIsValid:!!parseFleetPlate('undefined·00001'),cities:audit}));
if(!ok)process.exitCode=1;
