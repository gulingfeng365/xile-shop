// Same-origin public planning data only. This must never become an eligibility or official counting map.
import { TERRITORY_VERSION, TERRITORY_ROWS_SHA256 } from './planner.mjs';
const counts=Object.freeze({state:12,city:63,district:296,physicalStations:2080});
const require=(yes,reason)=>{if(!yes)throw Error(reason);};
const sum=(rows,key)=>rows.reduce((a,r)=>a+r[key],0);
const normalize=r=>({id:r.id,parentId:r.parentId,tier:r.tier,name:r.name});
export async function createPlanningStations(plan, {cryptoProvider=globalThis.crypto}={}) {
  require(plan?.scope==='fictional-game' && plan.version===TERRITORY_VERSION &&
    plan.status==='public-planning' && plan.effective===false && plan.onlineBoxSeparate===true &&
    plan.pollingSitesOperational===false && Object.entries(counts).every(([k,v])=>plan.counts?.[k]===v) &&
    Array.isArray(plan.territories) && plan.territories.length===372 &&
    Array.isArray(plan.pollingSites) && plan.pollingSites.length===2080, 'INVALID_PLANNING_SCOPE');

  require(cryptoProvider?.subtle,'TERRITORY_VERIFICATION_UNAVAILABLE');
  const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(plan.territories.map(normalize))));
  const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  require(hex===TERRITORY_ROWS_SHA256,'TERRITORY_SNAPSHOT_MISMATCH');
  const byId=new Map(plan.territories.map(r=>[r.id,r]));
  const children=new Map(Array.from(byId.keys(),k=>[k,[]]));
  const byDistrict=new Map(plan.territories.filter(r=>r.tier==='district').map(r=>[r.id,[]]));
  const stationId=new Set();
  for (const t of plan.territories) {
    require(Number.isSafeInteger(t.stationBudget)&&t.stationBudget>=1 && t.stationBudget<=2080, 'INVALID_STATION_BUDGET');
    if(t.parentId!==null) children.get(t.parentId).push(t);
  }
  for (const s of plan.pollingSites) {
    require(s && typeof s.name==='string' && s.name.trim() && s.name.length<=80 &&
      s.active===false && s.voterRollIssued===false && byDistrict.has(s.territoryId) &&
      typeof s.planningId==='string' && s.planningId.startsWith(s.territoryId+'-PS') &&
      /^[0-9]{3}$/.test(s.planningId.slice(s.territoryId.length+3)) &&
      !stationId.has(s.planningId),'INVALID_PLANNING_STATION');
    stationId.add(s.planningId);
    const rows=byDistrict.get(s.territoryId);
    rows.push(Object.freeze({id:s.planningId,name:s.name}));
  }
  for (const t of plan.territories) {
    if(t.tier==='district'){
      const rows=byDistrict.get(t.id);
      rows.sort((a,b)=>a.id < b.id ? -1 : (a.id > b.id ? 1 : 0));
      require(rows.length===t.stationBudget && rows.every((r,i)=>r.id===t.id+'-PS'+String(i+1).padStart(3,'0')),'STATION_BUDGET_MISMATCH');
      Object.freeze(rows);
    } else require(sum(children.get(t.id),'stationBudget')===t.stationBudget, 'STATION_BUDGET_MISMATCH');
  }
  require(byId.get('YD').stationBudget===2080,'NATIONAL_STATION_BUDGET_MISMATCH');
  const summaries=new Map(plan.territories.map(t=>[t.id,Object.freeze({
    territory:Object.freeze(normalize(t)), count:t.stationBudget,
    stations:byDistrict.get(t.id)??null
  })]));
  return Object.freeze({scope:'planning-only',physicalStations:2080,lookup:id=>summaries.get(id)??null});
}
