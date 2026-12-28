// Read-only planning pass. The input is the existing C38 projection, never a
// per-person income sample. All counts below are expectations before supply.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {GROUPS,pickIncomeProjection} from '../development/society/world63-c38-income-distribution.mjs';
import {populationIndexInfo,resolveGeneratedPopulation} from '../development/society/world63-pop-generated-index.mjs';
import {previousWindows,makeNationalQualificationRanges} from '../development/society/world63-pop-national-600k-ranges.mjs';
import {makeNationalInitializationRanges} from '../development/society/world63-pop-initial-simulation-control.mjs';
import {referenceWeights} from './world63-family-mobility-reference-calibrate.mjs';

const requireValid=(ok,where)=>{if(!ok)throw Error('national vehicle coverage: '+where)};
const source=name=>readFileSync(new URL('../development/society/world63-c38-income-'+name,import.meta.url),'utf8');
const empty=()=>({people:0,households:0,single:0,multi:0,zero:0,one:0,multiple:0,vehiclesAtTwo:0});
function add(total,row){
 for(const k of Object.keys(total))total[k]+=row[k];
 return total;
}
function side(model,id,area,weights){
 const data=pickIncomeProjection(model,{district:id,area});
 requireValid(data?.groups.length===GROUPS.length,id);
 const groups=data.groups.map((g,i)=>{
  const count=empty();
  count.people=g.people;count.households=g.households;
  count.single=g.singleHouseholds;count.multi=g.multiHouseholds;
  requireValid(g.name===GROUPS[i]&&count.single+count.multi===count.households,id);
  for(const single of [true,false]){
   const n=single?count.single:count.multi;
   if(!n)continue;
   const w=weights.find(x=>x.group===i&&x.single===single);
   requireValid(w&&Number.isSafeInteger(n)&&n>0,id);
   for(const k of ['zero','one','multiple'])count[k]+=n*w[k];
  }
  count.vehiclesAtTwo=count.one+2*count.multiple;
  return count;
 });
 const total=groups.reduce(add,empty());
 requireValid(total.people===data.people&&total.households===data.households,id);
 return {total,groups};
}
export function projectNational(){
 const proof=JSON.parse(source('projection-proof.json'));
 const bytes=gunzipSync(Buffer.from(source('projection.json.gz.b64'),'base64'));
 const sha=createHash('sha256').update(bytes).digest('hex');
 requireValid(sha===proof.validation.sha,'C38 source');
 const model=JSON.parse(bytes);
 const {weights,scenarioExpected}=referenceWeights(proof);
 const index=populationIndexInfo(),cities=new Map(),districts=[];
 const national=empty(),groups=GROUPS.map(empty);
 for(const {district,city,population} of index.districts){
  const row=model.districts.find(d=>d.district===district);
  requireValid(row?.city===city&&row.all.people===population,district);
  const urban=side(model,district,'urban',weights.urban);
  const rural=side(model,district,'rural',weights.rural);
  const total=add(add(empty(),urban.total),rural.total);
  requireValid(total.people===population&&total.households===row.all.households,district);
  groups.forEach((g,i)=>add(add(g,urban.groups[i]),rural.groups[i]));
  if(!cities.has(city))cities.set(city,{city,total:empty(),urban:empty(),rural:empty()});
  const c=cities.get(city);
  add(c.total,total);add(c.urban,urban.total);add(c.rural,rural.total);
  districts.push({district,city,total,urban,rural});
  add(national,total);
 }
 requireValid(cities.size===63&&districts.length===296&&national.people===index.population&&
  national.households===proof.validation.national.households&&
  Math.abs(national.vehiclesAtTwo-scenarioExpected)<1e-5,'conservation');
 return {basis:'C38 model only',sha,national,groups:groups.map((g,i)=>({group:GROUPS[i],...g})),
  cities:[...cities.values()].sort((a,b)=>a.city-b.city),districts,registered:null,mapVehicles:null,writes:0};
}

// Inspect every existing ordinal, without retaining person or family keys.
// The epoch is a resolver namespace only. No admission receipts are issued.
export function checkIndex(firstWave){
 const index=populationIndexInfo(),byId=new Map(index.districts.map(d=>[d.district,d]));
 const ranges=firstWave?makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges()):
  index.districts.map(d=>({originDistrict:d.district,firstOrdinal:d.ordinalFirst,lastOrdinal:d.ordinalLast}));
 const epoch={epochId:'national-initial-world.formal.v2',epochAt:0};
 const counts=new Map(),cities=new Set();
 let people=0,partitions=0,last=0;
 for(const r of [...ranges].sort((a,b)=>a.firstOrdinal-b.firstOrdinal)){
  const d=byId.get(r.originDistrict);
  requireValid(d&&r.firstOrdinal>last&&r.firstOrdinal>=d.ordinalFirst&&r.lastOrdinal<=d.ordinalLast,'overlap');
  for(let start=r.firstOrdinal;start<=r.lastOrdinal;start+=512){
   partitions++;
   for(let ordinal=start;ordinal<=Math.min(start+511,r.lastOrdinal);ordinal++){
    const m=resolveGeneratedPopulation(ordinal,epoch);
    requireValid(m?.ordinal===ordinal&&m.baselineDistrict===d.district&&m.baselineCity===d.city,'index');
    people++;
   }
  }
  counts.set(d.district,(counts.get(d.district)??0)+r.lastOrdinal-r.firstOrdinal+1);
  cities.add(d.city);last=r.lastOrdinal;
 }
 requireValid(people===(firstWave?600000:index.population)&&cities.size===63&&counts.size===296,'range');
 return {people,partitions,cities:cities.size,districts:counts.size,byDistrict:Object.fromEntries(counts),
  initialized:null,registered:null,mapVehicles:null};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const model=projectNational();
 const selection=checkIndex(true),national=checkIndex(false);
 if(process.argv.includes('--detail'))console.log(JSON.stringify({model,selection,national}));
 else{
  delete selection.byDistrict;delete national.byDistrict;
  console.log(JSON.stringify({sha:model.sha,model:model.national,selection,national,writes:0},null,2));
 }
}
