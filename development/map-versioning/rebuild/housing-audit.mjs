// CITY_NATIONAL=1 node development/map-versioning/rebuild/housing-audit.mjs CANDIDATE
// The census reconciliation visits every planned address. The controller
// replay is a separate stratified sample. Neither establishes occupancy.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {national,metre} from '../../../site/city2d-grid.js';
import {buildingPrefix} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {readIncomeAggregate} from '../../society/world63-c38-income-read-runtime.mjs';
import {readArtifact} from './artifact.mjs';
import {housingDemand} from './housing-quotas.mjs';
import {pairSettlement} from './housing-match.mjs';
import {inspectDwelling} from './housing-spaces.mjs';
import {walkHome} from './housing-walk.mjs';

const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const file=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const add=(a,b)=>{for(const [key,n] of Object.entries(b))a[key]=(a[key]??0)+n};
const vector=()=>[0,0,0,0];
const bands=()=>Array.from({length:6},vector);
const population=(a)=>a.reduce((n,c,i)=>n+c*(i+1),0);
const sum=a=>a.reduce((n,c)=>n+c,0);

export async function auditHousing(root,{progress}={}){
  check(national&&metre===24,'CITY_NATIONAL=1 required');
  const a=readArtifact(root);
  const districts=JSON.parse(file('../../../design/world/regions.json')).filter(r=>r.tier==='district');
  const settlements=Object.groupBy(JSON.parse(file('../../../design/world/settlements.json')),s=>s.districtId);
  const source=await readIncomeAggregate(file('../../society/world63-c38-income-projection.json.gz.b64'));
  const quotas=JSON.parse(gunzipSync(Buffer.from(
    file('../../society/residential-registration/evidence/urban-quota-plan.json.gz.b64'),'base64')));
  const seen=new Map(),doors=new Set(),prefixes=new Set();
  const paired={},templates={designs:0,floors:0,units:0,beds:0},sample={};
  const count={urban:bands(),rural:bands()},tested={urban:bands(),rural:bands()};
  const edgeSample={cohorts:0,upgrades:0,unnumbered:0};
  const areas={allPrivateWalkableM2:0,allPrivateFreeM2:0,allPrivateUsableM2:0,
    projectedWalkableM2:0,minUnitWalkableM2:Infinity,maxUnitWalkableM2:0};
  let places=0,legacy=0;
  for(const district of districts){
    const id=district.id,shard=a.district(id),view=openDistrict(shard);
    const income=source.districts.find(d=>d.district===id);
    const {places:target}=housingDemand({district,income,settlements:settlements[id]});
    const quota=quotas.districts.find(q=>q.district===id);
    const demand=new Map(target.map(q=>[q.settlement.id,q]));
    const byClass=new Map(quota.classes.map(r=>[r.kind,vector()]));
    const byBand={urban:bands(),rural:bands()};
    const proofs=shard.specs.map(spec=>{
      if(spec.kind!=='housing')return null;
      const key=JSON.stringify(spec);
      if(!seen.has(key)){
        const inspected=inspectDwelling(spec);
        seen.set(key,inspected);
        add(templates,{designs:1,floors:spec.levels,units:inspected.units.length,beds:spec.people});
      }
      return seen.get(key);
    });
    for(const [door] of shard.legacy){
      check(!doors.has(door)&&!door.startsWith('xlb-'),'duplicate legacy address');
      doors.add(door);
    }
    const stats={};
    for(const place of shard.places){
      const q=demand.get(place.id),prefix=buildingPrefix(place.id);
      check(q&&!prefixes.has(prefix),'duplicate settlement or building namespace');
      demand.delete(place.id);prefixes.add(prefix);
      const area=q.rural?'rural':'urban',histogram=byClass.get(place.kind);
      // Take a rotating local ordinal, fixed before inspecting the doors.
      // An unsuccessful route fails the run, without replacing the sample.
      const chosen=1+(++places*104729)%q.households;
      let index=0;
      const tally=pairSettlement(shard,place,q,proofs,(building,flat,home,kind,grade,size)=>{
        const {walkableM2}=flat;
        // Every wall and fixture uses integer world coordinates. Accumulate
        // square world units exactly before the single conversion to m².
        areas.allPrivateWalkableM2+=Math.round(walkableM2*metre**2);
        areas.allPrivateFreeM2+=Math.round(flat.freeM2*metre**2);
        areas.allPrivateUsableM2+=Math.round(flat.usableM2*metre**2);
        areas.minUnitWalkableM2=Math.min(areas.minUnitWalkableM2,walkableM2);
        areas.maxUnitWalkableM2=Math.max(areas.maxUnitWalkableM2,walkableM2);
        if(building.legacy)legacy++;
        if(flat.room===null){
          add(edgeSample,walkHome(view,{door:building.door,flat,home,members:size??1}));
          edgeSample.unnumbered++;
        }
        if(kind!=='projected')return;
        areas.projectedWalkableM2+=Math.round(walkableM2*metre**2);
        histogram[size-1]++;
        count[area][grade][size-1]++;
        byBand[area][grade][size-1]++;
        // A second sample covers rare bands and every upward match. Report
        // its traversals separately because the two samples can overlap.
        const first=count[area][grade][size-1]===1;
        const upgraded=grade!==building.spec.grade||size!==building.spec.householdSize;
        if(first||upgraded){
          add(edgeSample,walkHome(view,{door:building.door,flat,home,members:size}));
          if(first)edgeSample.cohorts++;
          if(upgraded)edgeSample.upgrades++;
        }
        if(++index===chosen){
          try{add(sample,walkHome(view,{door:building.door,flat,home,members:size}))}
          catch(e){throw Error('unreachable planned dwelling in '+place.id,{cause:e})}
          tested[area][grade][size-1]++;
          if(building.legacy)add(sample,{legacy:1});
          if(flat.floor>1)add(sample,{upper:1});
        }
      });
      add(stats,tally);
    }
    const ref=a.manifest.districts.find(d=>d.id===id).summary.housing;
    check(!demand.size&&['households','people','buildings','units','retainedSurplus'].every(k=>stats[k]===ref[k])&&
      stats.reserves+stats.retainedSurplus===ref.vacancies,'unreconciled physical supply '+id);
    // Compare directly to the pinned independent margins. The unpublished
    // joint table remains an estimate even when all these counts agree.
    for(const c of quota.classes){
      const actual=byClass.get(c.kind);
      check(c.bySize.every((n,i)=>actual[i]===n&&n===c.firstBySize[i]+c.appendBySize[i])&&
        sum(actual)===c.households&&population(actual)===c.people,'C38 class mismatch '+id);
    }
    for(const area of ['urban','rural'])for(const [i,group] of income[area].groups.entries()){
      const actual=byBand[area][i];
      check(actual[0]===(group.singleHouseholds??0)&&sum(actual)===group.households&&
        population(actual)===group.people,'C38 income margin mismatch '+id);
    }
    add(paired,stats);progress?.(id,paired,sample);
  }
  const total=a.manifest.summary.housing;
  for(const key of ['allPrivateWalkableM2','allPrivateFreeM2','allPrivateUsableM2','projectedWalkableM2'])
    areas[key]/=metre**2;
  check(edgeSample.cohorts===Object.values(count).flat(2).filter(n=>n>0).length&&
    edgeSample.upgrades===paired.upgrades&&edgeSample.unnumbered===total.unnumberedHomes,
    'incomplete housing sample');
  check(places===18138&&sample.walks===places&&paired.households===13227834&&paired.people===25000000&&
    paired.units===total.units&&areas.allPrivateWalkableM2<=total.walkableM2&&
    Math.abs(areas.allPrivateUsableM2-total.usableM2)<1e-4,'incomplete housing audit');
  return {revision:a.pin.revision,districts:districts.length,settlements:places,
    basis:'C38 income and size margins with estimated joint counts',actualOccupancy:null,
    actualIncome:null,authorizesHousingRights:false,writes:0,templates,paired:{...paired,legacyUnits:legacy},
    areas,byIncomeAndSize:count,sample:{...sample,byIncomeAndSize:tested},edgeSample};
}

if(import.meta.main)console.log(JSON.stringify(await auditHousing(process.argv[2])));
