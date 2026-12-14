import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {createPlanningStations} from '../../../site/intercity-plan/planning-stations.mjs';

const catalog=JSON.parse(readFileSync(new URL('../../../site/intercity-plan/catalog-v0.2.json',import.meta.url),'utf8'));
function fixture(){
 const territories=catalog.territories.map(r=>({...r,stationBudget:0}));
 const id=new Map(territories.map(x=>[x.id,x]));
 const pollingSites=[];
 let i=0;
 for(const x of territories.filter(c=>c.tier==='district')){
   const n=i++<8?8:7;
   for(let k=1;k<=n;k++) pollingSites.push({planningId:x.id+'-PS'+String(k).padStart(3,'0'),territoryId:x.id,name:x.name+'第'+k+'筹设投票站',active:false,voterRollIssued:false});
   for(let node=x; node; node=id.get(node.parentId)) node.stationBudget+=n;
 }
 return {scope:'fictional-game',version:'0.2',status:'public-planning',effective:false,onlineBoxSeparate:true,pollingSitesOperational:false,counts:{state:12,city:63,district:296,physicalStations:2080},territories,pollingSites};
}
const make=(f=fixture())=>createPlanningStations(f,{cryptoProvider:webcrypto});

test('exact canonical hierarchy with 2,080 sites and no official box',async()=>{
 const d=await make();
 assert.equal(d.physicalStations,2080);
 assert.equal(d.lookup('YD').count,2080);
 assert.equal(d.lookup('national-online'),null);
 assert.equal(d.lookup('YD-XL-XLC-YX').territory.parentId,'YD-XL-XLC');
 assert.equal(d.lookup('YD-XL-XLC-YX').stations[0].id,'YD-XL-XLC-YX-PS001');
 assert.equal(d.lookup('YD-XL-XLC').stations,null);
 assert.equal(d.lookup('YD-XL-XLC').count,48);
 assert.equal(d.lookup('c38-v3-station-001-01'),null);
 assert.equal(Object.isFrozen(d.lookup('YD-XL-XLC-YX').stations),true);
});
test('rejects map edits and wrong planning version',async()=>{
 const f=fixture();f.territories[3].name='拟代地名';
 await assert.rejects(make(f),/TERRITORY_SNAPSHOT_MISMATCH/);
 f.version='0.3';
 await assert.rejects(make(f),/INVALID_PLANNING_SCOPE/);
});
test('rejects duplicate IDs, incorrect owner district, open sites and voter roles',async()=>{
 const edits=[(s,f)=>{s.planningId=f.pollingSites[1].planningId;},
   s=>{s.territoryId='YD-XL-XLC';},s=>{s.active=true;},s=>{s.voterRollIssued=true;}];
 for(const edit of edits){const f=fixture();edit(f.pollingSites[0],f);await assert.rejects(make(f),/INVALID_PLANNING_STATION/);}
});
test('rejects swapped district allocation, skipped ID and wrong city budget',async()=>{
 const a=fixture();a.pollingSites[0].planningId=a.pollingSites[0].territoryId+'-PS009';
 await assert.rejects(make(a),/STATION_BUDGET_MISMATCH/);
 const b=fixture();b.territories.find(r=>r.id==='YD-XL-XLC').stationBudget++;
 await assert.rejects(make(b),/STATION_BUDGET_MISMATCH/);
 const c=fixture(),s=c.pollingSites[0],t=c.territories.find(r=>r.id==='YD-XL-XLC-SQ');
 s.territoryId=t.id;s.planningId=t.id+'-PS009';
 await assert.rejects(make(c),/STATION_BUDGET_MISMATCH/);
});
