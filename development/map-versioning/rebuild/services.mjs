// Size the physical service stock. These are spatial design capacities, not
// authorizations to enrol a pupil, admit a patient, hire staff or sell goods.
import {metre,national,pixelsPerKm,blockKey} from '../../../site/city2d-grid.js';
import {markets} from '../../../site/city2d-employment.js';
import {areaAt} from '../../../site/city2d-atlas.js';
import {seats} from '../../../site/city2d-nation-data.js';
import {expansion} from '../../../site/city2d-cities.js';
import {address,towns,industries} from '../../../site/city2d-jobs.js';
import {post} from '../../../site/city2d-service.js';
import {landmarks as institutions} from '../../../site/city2d-institutions.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {serviceFloor,serviceShell} from '../../../site/city2d-rebuild-services.js';
import {classifyVerifiedSpecialization} from '../xl-map-02-d-specialized-programmes.mjs';
import {programmeFor} from '../xl-map-02-d-programme.mjs';

// See tools/world/{settlements,ledger}.py. Parks, bus stops and metro markers
// are external transport / land features and do not generate floor area here.
const programme = {
  shop:'shop', supermarket:'supermarket', mall:'multi-tenant-shopping-centre',
  school:'school', college:'university', vocational:'vocational-school',
  research:'research-centre', clinic:'clinic', hospital:'hospital-outpatient-and-ward',
  civic:'civic', culture:'culture', sports:'sports', office:'office',
  workshop:'manufacturing-workshop', railStation:'terminal', waterWorks:'water-works',
  substation:'substation', telecom:'telecom', sewer:'sewer'
};
const categories = Object.keys(programme);
const assignedCategory = new Map(categories.map(k=>[programme[k],k]));
for (const [k,types] of Object.entries({
  school:['primary-school','lower-secondary-school','upper-secondary-school'],
  research:['masters-institute','doctoral-research-institute'],
  shop:['food-retail-production','cafe','bookshop'],
  civic:['municipal-service'], culture:['public-library']
})) for (const type of types) assignedCategory.set(type,k);

const uses = new Set(['retail','office','healthcare','education','civic']);
const labels = {
  'pupil-seats':'学位','seminar-seats':'研讨座位','training-stations':'实训位',
  'reading-seats':'阅览座位','audience-seats':'观众席','waiting-seats':'候车座位',
  'child-places':'保育位','training-places':'训练位','visits-per-day':'人次/日',beds:'病床',
  'guest-beds':'客床','production-stations':'生产工位','handling-stations':'分拣工位',
  'visitor-places':'顾客位','vehicle-bays':'车位','service-counters':'服务窗口',
  'equipment-bays':'设备位',workstations:'办公工位',stalls:'摊位'
};
const campuses = new Map(expansion.map(c=>[c.campus,c.city]));
const lodgings = new Set(Array.from({length:6},(_,k)=>{
  const {i,j}=address(2,2*k);
  return 'road-'+(blockKey(i,j)*4+3);
}));
const landmarks = new Map([
  ['school','lower-secondary-school'],['bank','finance-service'],['shop','supermarket'],
  ['plot-ginkgo-004','university'],['plot-ginkgo-006','postal-service'],
  ['plot-ginkgo-008','hospital-outpatient-and-ward'],['plot-ginkgo-124','primary-school'],
  ['plot-ginkgo-241','produce-market-agricultural-service'],['plot-ginkgo-246','bus-terminal']
]);
// Catalogue variant numbers only describe the unnamed city2d-region plots.
// Their generator and every fixed override are distinct from atlas slots.
const ginkgoVariants = {
  retail:['food-retail-production','bookshop','cafe',programme.mall],
  education:['primary-school','university','lower-secondary-school','university'],
  healthcare:Array(4).fill(programme.hospital),
  civic:['postal-service','bus-terminal','culture','bus-terminal']
};

// Reproduce the city2d-roam tile seed for the two otherwise indistinguishable
// office slots from city2d-atlas. A skyline rename never changes the tenant.
function atlasTrade(key) {
  let n=Math.imul(key^(key>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)%6;
}
// A geometric allocation is not evidence that the original catalogue was
// settlement-bound. Keep that provenance privately for healthcare only.
// Do not serialize it, accept a caller-declared flag, or reinterpret other
// industries. The original registry and all fixed priority checks still
// run on the real source record and its allocated settlement.
const allocatedHealthcareCatalogue=new WeakMap();
const catalogueIdentityFields=['id','use','slot','lotId','variant','tileI','tileJ'];
export function bindServiceAllocation(source,settlementId) {
  if(!source||source.use!=='healthcare'||typeof source.id!=='string'||!source.id||source.settlementId!=null||
     typeof settlementId!=='string'||!settlementId)throw Error('invalid original service allocation');
  const allocated={...source,settlementId};
  if(source.use==='healthcare'){
    const catalogue=Object.freeze(Object.fromEntries(catalogueIdentityFields.map(k=>[k,source[k]])));
    allocatedHealthcareCatalogue.set(allocated,Object.freeze({settlementId,catalogue}));
  }
  return allocated;
}
function originalHealthcareCatalogue(source) {
  const origin=allocatedHealthcareCatalogue.get(source);
  return origin&&source.use==='healthcare'&&source.settlementId===origin.settlementId&&
    catalogueIdentityFields.every(k=>source[k]===origin.catalogue[k])?origin.catalogue:source;
}

function catalogueType({id,use,slot,lotId,variant,tileI,tileJ,settlementId}) {
  if (settlementId || ![slot,lotId,tileI,tileJ].every(Number.isSafeInteger)) return;
  if (id==='plot-ginkgo-'+String(lotId+1).padStart(3,'0')) return ginkgoVariants[use]?.[variant];
  const key=blockKey(tileI,tileJ);
  if (id!=='road-'+lotId || lotId!==key*4+slot) return;
  const city=areaAt(tileI,tileJ)?.city;
  if (city==null || city<3) return;
  const capital=expansion[city-3];
  if (tileI===capital.i && tileJ===capital.j && slot===0 && use==='civic') return 'municipal-service';
  if (slot===3 && use==='healthcare') return programme.hospital;
  if (slot!==0) return;
  const trade=atlasTrade(key);
  if (trade===5 && use==='healthcare') return programme.hospital;
  if (trade===1 && use==='education') return 'university';
  if (trade===2 && use==='civic') return city>=10 ? 'public-library' : 'culture';
  if (use!=='office') return;
  if (city<10) return {
    '3:3':'lodging','4:4':programme.workshop,'5:4':programme.workshop,
    '6:4':'culture','7:3':'finance-service','7:4':'finance-service',
    '8:3':'freight-dispatch','8:4':programme.workshop
  }[city+':'+trade];
  if (trade===4) return 'municipal-service';
  if (trade===3) return {
    渔业:'produce-market-agricultural-service',旅游:'lodging',工业:programme.workshop,
    物流:'freight-logistics-terminal',能源:'substation',矿业:'culture',
    科研:'research-centre',水利:'water-works',制造:programme.workshop,
    粮食:'freight-logistics-terminal',港口:'freight-dispatch',船舶:programme.workshop
  }[seats[city].industry];
}
const policy = {
  // Game assumptions for unloaded demand. Flows and beds are separate units.
  manufacturingShifts:2, bedsPerThousand:3, peakMallVisitorsPerThousand:6
};
const sectors = new Map();
for (const r of markets) {
  if (!sectors.has(r.id)) sectors.set(r.id,[]);
  sectors.get(r.id)[r.sector] = r.slots;
}

// Reuse the D registry decision before any generic fallback. Never deduce a
// business, faculty, hospital or industrial sector from display-name fragments.
export function serviceType(source) {
  const {id,use,sector,branch,schoolIndex,schoolStage,officeCode}=source;
  if (!uses.has(use)) throw Error('unclassified service use');
  if (sector!=null && (!Number.isSafeInteger(sector)||!industries[sector]) ||
      source.city!=null && (!Number.isSafeInteger(source.city)||!towns[source.city]) ||
      schoolIndex!=null && use!=='education') throw Error('invalid service registry value');
  const fixed=classifyVerifiedSpecialization(source,{...source,plotId:id});
  if (fixed) return fixed.key;
  if (schoolIndex!=null || schoolStage!=null || source.sunnyMall)
    throw Error('service registry mismatch');
  if (landmarks.has(id)) return landmarks.get(id);
  if (source.lodging || lodgings.has(id)) return 'lodging';
  if (campuses.has(id) && use==='education') return 'university';
  if (officeCode!=null) {
    if (!institutions.some(b=>b.code===officeCode && b.id===id)) throw Error('unverified public office');
    return 'institutional-'+officeCode;
  }
  if (branch===1 && source.city!=null && post(source.city,branch).id===id) return 'public-reception';
  if (branch!=null) throw Error('unverified service post');
  if (source.terminalMode!=null) {
    if (source.terminalMode==='航空') return 'airport';
    if (source.terminalMode==='高铁') return 'terminal';
    throw Error('unknown transport mode');
  }
  // Secondary worksite tags refer to local support, not to the canonical
  // district firm or its operating entitlements.
  if (sector!=null) {
    if (sector===4 && use==='healthcare' && source.city===0) return 'pharmacy';
    if (sector===4 && use==='healthcare' && source.city===1) return 'clinical-lab';
    if (sector===5 && use==='education' && source.city===0) return 'kindergarten';
    if (sector===6 && use==='retail' && source.city===0) return 'food-retail-production';
    const type={
      '3:office':'finance-service','4:healthcare':'clinic','5:education':'learning-centre',
      '5:civic':'public-library','6:retail':'shop','7:office':'industrial-support',
      '8:office':'freight-dispatch','8:civic':'freight-dispatch',
      '10:retail':'produce-market-agricultural-service','11:civic':'culture'
    }[sector+':'+use];
    if (type) return type;
  }
  return catalogueType(originalHealthcareCatalogue(source)) ?? programmeFor(source);
}

const areaKeys=['grossM2','usableM2','freeM2','walkableM2'];
const specs=new Map();
export function designService(type, options={}) {
  const spec=serviceShell(type,options);
  // Preserve exact default cache keys; expanded shell must not alias original.
  const key=[type,spec.use,spec.levels,spec.programLevels,spec.cityHall,...(spec.institutionalEnvelope?[spec.institutionalEnvelope]:[])].join('/');
  if (specs.has(key)) return specs.get(key);
  if (!uses.has(spec.use)) throw Error('invalid building use');
  for (const k of areaKeys) spec[k]=0;
  let workstations=0;
  for (let level=1;level<=spec.levels;level++) {
    const floor=serviceFloor(spec,level), areas=measureFloor(spec,floor);
    for (const k of areaKeys) spec[k]+=areas[k];
    for (const r of floor.rooms) {
      spec.capacity.amount+=r.capacity??0;
      if (['production','handling','counter'].includes(r.kind)) workstations+=r.capacity??0;
    }
    workstations+=floor.fixtures.filter(f=>f.kind==='workstation').length;
  }
  spec.capacity.label=type==='airport'?'候机座位':labels[spec.capacity.unit];
  if (!spec.capacity.label || !Number.isSafeInteger(spec.capacity.amount) || spec.capacity.amount<=0)
    throw Error('unmeasured service capacity');
  spec.beds=['beds','guest-beds'].includes(spec.capacity.unit) ? spec.capacity.amount : null;
  spec.workstations=workstations || null;
  spec.operatingCapacity=null;
  Object.freeze(spec.capacity);
  specs.set(key,Object.freeze(spec));
  return spec;
}

const count=n=>Number.isSafeInteger(n) && n>=0;
const sum=(rows,f)=>rows.reduce((n,q)=>n+f(q),0);
const order=(a,b)=>a.id<b.id ? -1 : a.id>b.id ? 1 : 0;
function nearest(rows,[x,y]) {
  let best=Infinity, selected;
  for (const row of rows) {
    const [a,b]=row.center;
    const distance=(a*pixelsPerKm-x)**2+(b*pixelsPerKm-y)**2;
    if (distance<best) { selected=row; best=distance; }
  }
  return selected;
}

// Size a district from the existing aggregate model. Derive each extra
// floor's contribution from the actual rooms, not from a facade multiplier.
function sizeGroup(type, demand, initial, first, max) {
  const base=designService(type,{programLevels:first}).capacity.amount;
  const increment=designService(type,{programLevels:first+1}).capacity.amount-base;
  const maxCapacity=base+(max-first)*increment;
  const total=Math.max(initial,Math.ceil(demand/maxCapacity));
  const extra=Math.max(0,Math.ceil((demand-base*total)/increment));
  const low=total?first+Math.floor(extra/total):first;
  return {added:total-initial,low,highCount:total?extra%total:0};
}

export function planServices({district,settlements,services=[]}) {
  const jobs=sectors.get(district.id);
  if (!national || metre!==24 || jobs?.length!==12 || sum(jobs,n=>n)!==district.jobs ||
      ![district.population,district.schoolSeats,district.clinicVisitsDay].every(count) ||
      !Array.isArray(services) || !settlements.length ||
      settlements.length!==district.settlementCount ||
      new Set(settlements.map(s=>s.id)).size!==settlements.length ||
      settlements.some(s=>s.districtId!==district.id || s.cityId!==district.cityId ||
        s.center?.length!==2 || !s.center.every(Number.isFinite))) throw Error('district service inputs');
  const rows=settlements.map(s=>({id:s.id,center:s.center,pending:{...s.facilities}})).sort(order);
  const byId=new Map(rows.map(s=>[s.id,s]));
  const hub=byId.get(district.serviceHub);
  if (!hub || !count(district.sharedSchools) || !count(district.sharedClinics))
    throw Error('missing service hub');
  for (const k of categories) {
    if (rows.some(s=>!count(s.pending[k])) || sum(rows,s=>s.pending[k])!==district.facilities[k])
      throw Error('facility ledger mismatch: '+k);
  }
  hub.pending.school+=district.sharedSchools;
  hub.pending.clinic+=district.sharedClinics;
  const targets=sum(rows,s=>sum(categories,k=>s.pending[k]));
  // Match one existing shell to at most one same-use demand in its own
  // settlement. Surplus town-centre sites cannot fill a remote village's need.
  const seen=new Set(), groups=new Map();
  let credited=0;
  function include(type,row,n,legacy) {
    if (!groups.has(type)) groups.set(type,[]);
    groups.get(type).push({settlementId:row.id,count:n,legacy});
  }
  for (const s of [...services].sort(order)) {
    if (typeof s.id!=='string' || !s.id || seen.has(s.id) || s.district!==district.id ||
        [s.levels,s.accessibleLevels].some(n=>n!=null && (!count(n)||n<1)) ||
        s.point?.length!==2 || !s.point.every(Number.isFinite)) throw Error('invalid original service door');
    seen.add(s.id);
    const row=s.settlementId==null ? nearest(rows,s.point) : byId.get(s.settlementId);
    if (!row) throw Error('wrong original settlement');
    const type=serviceType(s), bucket=assignedCategory.get(type);
    const matched=bucket && row.pending[bucket]>0;
    if (matched) { row.pending[bucket]--; credited++; }
    include(type==='school' && !matched ? 'learning-centre' : type,row,1,s);
  }
  for (const row of rows) for (const k of categories) {
    if (row.pending[k]) include(programme[k],row,row.pending[k]);
  }
  const quantity=type=>sum(groups.get(type)??[],r=>r.count);
  const manufacturingSlots=jobs[7];
  const bedDemand=Math.ceil(district.population*policy.bedsPerThousand/1000);
  const mallDemand=quantity(programme.mall)
    ? Math.ceil(district.population*policy.peakMallVisitorsPerThousand/1000) : 0;
  const officeDemand=jobs[3]+jobs[9]+jobs[11];
  const demand = [
    [programme.workshop,Math.ceil(manufacturingSlots/policy.manufacturingShifts),1,3],
    [programme.hospital,bedDemand,3,10],
    [programme.mall,mallDemand,2,6],
    [programme.office,officeDemand,2,12]
  ];
  const sizing=new Map();
  let extra=0;
  for (const [type,need,first,max] of demand) {
    const size=sizeGroup(type,need,quantity(type),first,max);
    if (size.added) include(type,hub,size.added);
    extra+=size.added;
    sizing.set(type,size);
  }

  const runs=[], summary={
    targetBuildings:targets, legacyBuildings:services.length, creditedBuildings:credited,
    retainedOverTarget:services.length-credited, capacityAdditions:extra,
    buildings:0, addedBuildings:0, footprintM2:0, grossM2:0, usableM2:0, freeM2:0, walkableM2:0,
    manufacturingSlots, manufacturingShifts:policy.manufacturingShifts, factoryStations:0,
    bedDemand, hospitalBeds:0, mallDemand, mallCustomerPlaces:0, officeDemand, officeWorkstations:0,
    schoolSeats:0, clinicVisitsDay:0, operatingCapacity:null
  };
  for (const [type,items] of groups) {
    const size=sizing.get(type);
    let high=size?.highCount??0;
    for (const {settlementId,count,legacy} of items) {
      const emit=(n,levels)=>{
        if (!n) return;
        const spec=designService(type,{use:legacy?.use,programLevels:levels,cityHall:legacy?.terminalMode!=null,
          levels:Math.max(legacy?.levels??1, legacy?.accessibleLevels??1)});
        const run={settlementId,count:n,spec};
        if (legacy) run.legacy=legacy;
        runs.push(run);
        summary.buildings+=n;
        if (!legacy) summary.addedBuildings+=n;
        summary.footprintM2+=n*spec.frontage*spec.depth/metre**2;
        for (const k of areaKeys) summary[k]+=n*spec[k];
        const amount=n*spec.capacity.amount;
        if (assignedCategory.get(type)==='school') summary.schoolSeats+=amount;
        if (type==='clinic') summary.clinicVisitsDay+=amount;
        if (type===programme.hospital) summary.hospitalBeds+=amount;
        if (type===programme.mall) summary.mallCustomerPlaces+=amount;
        if (type===programme.workshop) summary.factoryStations+=amount;
        if (type===programme.office) summary.officeWorkstations+=amount;
      };
      const tall=Math.min(high,count);
      if (tall) emit(tall,size.low+1);
      emit(count-tall,size?.low);
      high-=tall;
    }
  }
  if (summary.buildings!==targets+summary.retainedOverTarget+extra ||
      summary.buildings!==summary.addedBuildings+services.length ||
      summary.schoolSeats<district.schoolSeats || summary.clinicVisitsDay<district.clinicVisitsDay ||
      summary.factoryStations*policy.manufacturingShifts<manufacturingSlots ||
      summary.hospitalBeds<bedDemand || summary.mallCustomerPlaces<mallDemand ||
      summary.officeWorkstations<officeDemand) throw Error('district service sizing mismatch');
  return {runs,summary};
}
