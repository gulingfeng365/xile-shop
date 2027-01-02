// Offline migration input. Only street geometry and existing address keys cross
// this boundary. No titles, leases, people, balances or occupancy are inferred.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {openVerifiedResidentialGeometryCatalogue,residentialRegistrationAuthority} from '../../society/world63-residential-unit-registration.mjs';
import {openVerifiedUrbanQuotaCatalogue,urbanQuotaAuthority} from '../../society/world63-residential-urban-quota.mjs';
import {apartment,wards} from '../../../site/city2d-atlas.js';
import {capitals} from '../../../site/city2d-cities.js';
import {districtAtKm} from '../../../site/city2d-district-infill-geography.js';
import {districtInfillSites} from '../../../site/city2d-district-infill-manifest.js';
import {sunnyMallId,sunnyMallFloor} from '../../../site/city2d-enterprise.js';
import {southFronts,streetStops} from '../../../site/city2d-geometry.js';
import {blockCoords,blockKey,coreX,coreY,metre,national} from '../../../site/city2d-grid.js';
import {frontage} from '../../../site/city2d-jobs.js';
import {project} from '../../../site/city2d-nation.js';
import {column,originY,region,row,simulate,width} from '../../../site/city2d-region.js';
import {districts as landmarks,expand} from '../../../site/city2d-roam.js';
import {createRuralDistrictShardLoader} from '../../../site/city2d-rural-district-shard-loader.js';
import {existingRuralHomes} from '../../../site/city2d-rural-existing-manifest.js';
import {ruralFeederSites} from '../../../site/city2d-rural-feeder-manifest.js';
import {ruralHousingProfiles} from '../../../site/city2d-rural-housing.js';
import {ruralHousingSites} from '../../../site/city2d-rural-housing-manifest.js';
import {ruralDistrictShards} from '../../../site/city2d-rural-shard-index.js';
import {schools} from '../../../site/city2d-schools.js';
import {post} from '../../../site/city2d-service.js';
import {territories} from '../../../site/city2d-territories.js';
import {reviewResidentialLot} from '../xl-map-02-c-residential.mjs';
import {enumerateSurveySampleTiles,measureNonresidential} from '../xl-map-02-d-survey.mjs';

const districtAt = p => districtAtKm(project(...p));
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const centre = ([x,y,w,h]) => [x + w/2,y + h/2];
const directions = new Set(['N','E','S','W']);
const shape = (tile,lot) => [tile.x + lot.u - lot.w/2,tile.y + lot.v - lot.footprint,lot.w,lot.footprint];
const atCell = (map,i,j) => map.at(i * width + width/2,originY(j) + 220);
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

function serviceFields(lot,tile) {
  // The old lobby sometimes offers stairs above the depicted storey count.
  // Retain both values. The catalogue variant is meaningful only in its
  // original city2d-region context, never by itself for a named facility.
  const office = lot.schoolIndex != null || lot.sector != null && lot.h >= 140;
  return {
    accessibleLevels:lot.tower?.floors ?? (lot.terminal ? 1 : office ? 3 : 2),
    variant:lot.variant ?? null,slot:tile?.lots.indexOf(lot) ?? null,lotId:lot.id ?? null,
    tileI:tile ? column(tile.x) : null,tileJ:tile ? row(tile.y) : null,
    city:lot.city ?? null, sector:lot.sector ?? null, branch:lot.branch ?? null,
    officeCode:lot.officeCode ?? null, terminalMode:lot.terminal ?? null,
    schoolIndex:lot.schoolIndex ?? null,
    schoolStage:lot.plotId && schools[lot.schoolIndex]?.id === lot.plotId ? schools[lot.schoolIndex].stage : null,
    sunnyMall:sunnyMallFloor(lot,1)
  };
}

function building(tile,lot) {
  const id = lot.plotId, marker = tile.stops[id]?.slice(0,2), rect = shape(tile,lot);
  if (!id || !point(marker) || !rect.every(Number.isFinite) || rect[2] <= 0 || rect[3] <= 0 ||
      !directions.has(lot.facing)) throw Error('invalid original door or lot');
  const district = districtAt(marker);
  if (!district || district !== districtAt(centre(rect))) throw Error('ambiguous original district');
  const source = {
    id,district,point:marker,rect,facing:lot.facing,name:lot.name,use:lot.use,
    levels:lot.tower?.floors ?? lot.residentialFloors ?? lot.levels ?? null
  };
  if (lot.districtSettlement) source.settlementId = lot.districtSettlement;
  if (lot.use === 'residential') {
    // These are excluded by the original residentialCapacity contract.
    if (/民宿|旅馆|酒店/.test(lot.name)) {
      return {...source,...serviceFields(lot,tile),use:'retail',originalUse:lot.use,lodging:true};
    }
    const review = reviewResidentialLot(lot);
    if (!review) throw Error('unresolved legacy residence');
    return {
      ...source,keys:review.legacyRoomKeys,dwellingFloors:review.floors.map(f => f.floor),
      tower:!!lot.tower,rural:review.kind === 'rural',
      ruralSettlement:lot.ruralSettlement ?? lot.ruralExistingResidential?.source ?? null,
      sleepingCapacity:lot.ruralSleepingCapacity ?? null
    };
  }
  if (!measureNonresidential(lot)) throw Error('unsupported original use');
  return {...source,...serviceFields(lot,tile)};
}

function* coreSources() {
  // The original Ginkgo room scene has four permanent entrances outside lots.
  // Its interaction boxes aren't footprints. Only the southern two have actual walls.
  for (const id of ['home','shop','school','bank']) {
    const [x,y,name] = streetStops[id];
    const lot = southFronts.find(l => l.plotId === id);
    const source = {
      id,district:districtAt([x,y]),point:[x,y],core:true,
      rect:lot ? [coreX+lot.u-lot.w/2,coreY+lot.v-lot.depth,lot.w,lot.depth] : null,
      facing:lot ? 'S' : null,name:lot?.name ?? name,
      use:lot?.use ?? (id === 'home' ? 'residential' : 'retail'), levels:id === 'school' ? 3 : 1
    };
    if (id === 'home') yield {...source,rural:false,keys:[],dwellingFloors:[1],tower:false,sleepingCapacity:null};
    else yield {...source,...serviceFields(lot ?? {city:0}),accessibleLevels:id === 'bank' ? 2 : source.levels};
  }
}

// The original shard receipts use the collision box (+9 on each side, +7
// below), not the facade. Recover the measured walls from its physical profile
// and reject a mismatch. Do not rasterize or register all villages in the game.
function parcelSource({format,spec},key,profile,sig) {
  const c = blockCoords(key), model = ruralHousingProfiles[profile];
  if (!c || !model) throw Error('rural parcel coordinate or profile');
  const absolute = i => [c.i*width+sig[i],originY(c.j)+sig[i+1]];
  const [id,marker,,corners,type,gross,beds,,levels] = format === 2
    ? ['road-'+(key*4 + sig[0]),absolute(1),absolute(3),[5,7,9,11].map(absolute),
        profile,sig[13]/metre**2,sig[14],sig[15],sig[16]]
    : sig;
  const [[x,y]] = corners, {w,depth} = model, right = x+w+18, bottom = y+depth+7;
  const rect = [x+9,y,w,depth], [cx,cy] = centre(rect);
  const faces = {N:[cx,y-30],S:[cx,y+depth+30],W:[x+9-30,cy],E:[x+9+w+30,cy]};
  const facing = Object.keys(faces).find(k => same(faces[k],marker));
  const slot = Number(id.slice(5)) - key*4;
  if (!point(marker) || !facing || !Number.isInteger(slot) || slot<0 || slot>3 || id !== 'road-'+(key*4+slot) ||
      type !== profile || levels !== model.levels || !Number.isSafeInteger(beds) || beds < 1 ||
      gross !== w*depth*levels/metre**2 || !same(corners,[[x,y],[right,y],[right,bottom],[x,bottom]]) ||
      districtAt(marker) !== spec.district || districtAt([cx,cy]) !== spec.district ||
      blockKey(column(marker[0]),row(marker[1])) !== key) throw Error('rural parcel receipt mismatch');
  return {
    id,district:spec.district,point:marker,rect,facing,name:spec.name+'·地籍'+key+'-'+(slot+1)+'号民居',
    use:'residential',levels,rural:true,ruralSettlement:spec.source,sleepingCapacity:beds,
    keys:[id+'#101'],dwellingFloors:Array.from({length:levels},(_,i) => i+1),tower:false
  };
}

async function readParcels(add) {
  const loader = createRuralDistrictShardLoader(ruralDistrictShards,{
    origin:'https://local.invalid',maxResident:1,
    fetchImpl:url => new Response(readFileSync(new URL('../../../site/'+url.pathname.split('/').at(-1),import.meta.url)))
  });
  let count = 0;
  for (const {district} of ruralDistrictShards) {
    const {rows} = await loader.load(district);
    for (const r of rows) for (const [key,profile,receipts] of r.parcels) for (const sig of receipts) {
      add(parcelSource(r,key,profile,sig));
      count++;
    }
  }
  return count;
}

function evidence(name) {
  const file = new URL('../../society/residential-registration/evidence/'+name+'.json.gz.b64',import.meta.url);
  return gunzipSync(Buffer.from(readFileSync(file,'utf8'),'base64')).toString();
}

export function registrationCatalogue() {
  return openVerifiedResidentialGeometryCatalogue(evidence('geometry-candidates'),residentialRegistrationAuthority);
}

// Bind the old market unit to its actual listed floor (not always 1), then
// verify each separate floor candidate against both original catalogues. The
// registration and quota readers validate pinned bytes before we use them.
async function verifyOldHousing(byId,byDistrict) {
  const supply = JSON.parse(readFileSync(new URL('../../society/housing-supply/housing-supply-catalogue.json',import.meta.url)));
  const quotaRaw = evidence('urban-quota-plan');
  const catalogue = await registrationCatalogue();
  const quota = await openVerifiedUrbanQuotaCatalogue(quotaRaw,urbanQuotaAuthority);
  if (!catalogue || !quota || supply.cities.length !== quota.cityCount || byDistrict.size !== quota.districtCount) {
    throw Error('unverified historical housing catalogue');
  }
  const listings = new Set(), candidates = new Set();
  for (const {city,listings:rows,physicalDwellingFloors} of supply.cities) {
    let floors = 0;
    for (const [unit,n,floor] of rows) {
      const id = 'road-'+n, src = byId.get(id), home = id+'#'+floor+'01';
      if (listings.has(unit) || wards[unit]?.city !== city || apartment(unit).id !== id ||
          !src?.keys?.includes(home) || src.marketUnit != null) throw Error('old market address mismatch');
      listings.add(unit);
      Object.assign(src,{marketUnit:unit,marketCity:city,marketFloor:floor,marketHome:home});
      for (const level of src.dwellingFloors) {
        floors++;
        if (level !== floor) candidates.add(id+'#'+level+'01');
      }
    }
    if (floors !== physicalDwellingFloors) throw Error('original dwelling floor count mismatch');
  }
  const {extraFloorClassifications,districts} = JSON.parse(quotaRaw);
  if (listings.size !== wards.length || candidates.size !== catalogue.size ||
      extraFloorClassifications.length !== candidates.size || districts.some(d => !byDistrict.has(d.district))) {
    throw Error('incomplete old housing catalogue');
  }
  let classified = 0;
  for (const [home,district] of extraFloorClassifications) {
    const r = await catalogue.get(home), src = byId.get(r?.door);
    if (!candidates.delete(home) || !src?.keys?.includes(home) || district !== r.district ||
        src.district !== district || src.marketUnit !== r.legacyMarketUnit || src.marketCity !== r.city ||
        src.marketFloor !== r.legacyMarketFloor || !same(src.point,r.entrance)) {
      throw Error('legacy registered-floor candidate mismatch');
    }
    if (quota.classify(home)) classified++;
  }
  return {marketListings:listings.size,additionalFloorCandidates:catalogue.size,
    classifiedFloorCandidates:classified,unclassifiedFloorCandidates:catalogue.size-classified};
}

// Extra addresses are supplied by the offline, authorized inventory owner.
// Resolve through the same world, including any already applied works/sites.
// There is no counter, key or nearest-building fallback for unknown homes.
export function resolveProceduralSource(map,id) {
  if (!national || typeof id !== 'string') return null;
  const road = /^road-(0|[1-9]\d*)$/.exec(id);
  const front = /^front-(0|[1-9]\d?)-(0|[1-9]\d{0,2})$/.exec(id);
  let c;
  if (road) c = blockCoords(Math.floor(Number(road[1])/4));
  if (front && +front[1] < capitals.length && +front[2] < 648) c = frontage(+front[1],+front[2]);
  if (!c) return null;
  const tile = atCell(map,c.i,c.j);
  const lots = tile?.lots?.filter(l => l.plotId === id), lot = lots?.[0];
  if (tile?.key !== blockKey(c.i,c.j) || lots?.length !== 1 || !lot?.use || lot.site || lot.closed ||
      (front ? lot.firm == null || lot.city !== +front[1] || lot.id !== tile.key*4+c.slot : lot.firm != null)) return null;
  return building(tile,lot);
}


// Re-read the original retained generator, never a caller-supplied map or
// allocation marker. The builder sends structured clones to its workers;
// equality here is semantic source verification, not a capability or right.
let healthcareCatalogueMap, healthcareCatalogueGinkgo;
export function verifyOriginalUnboundHealthcare(source) {
  if(source?.use!=='healthcare'||source.settlementId!=null||
     typeof source.id!=='string')return false;
  if(!healthcareCatalogueMap){
    healthcareCatalogueMap=expand(region(simulate(0)),0,()=>{});
    healthcareCatalogueGinkgo=new Map();
    for(const tile of healthcareCatalogueMap.tiles.values())for(const lot of tile.lots??[]){
      if(lot.use==='healthcare'&&!lot.site&&!lot.closed&&lot.firm==null&&lot.plotId?.startsWith('plot-ginkgo-')){
        if(healthcareCatalogueGinkgo.has(lot.plotId))throw Error('duplicate original healthcare source');
        healthcareCatalogueGinkgo.set(lot.plotId,{tile,lot});
      }
    }
  }
  const hit=healthcareCatalogueGinkgo.get(source.id);
  const original=hit?building(hit.tile,hit.lot):resolveProceduralSource(healthcareCatalogueMap,source.id);
  return !!original&&original.use==='healthcare'&&original.settlementId==null&&same(Object.keys(source).sort(),Object.keys(original).sort())&&same(source,original);
}

// Support both the dwelling identifier and the private-layout floor key.
// A floor key alone is not evidence of any particular room or occupant.
export function sourceForAddress(map,address,byId=new Map()) {
  if (typeof address !== 'string') return null;
  const m = /^([a-z]+(?:-[a-z0-9]+)*)(?:#([1-9]\d{0,2}0[1-4])|:([1-9]\d{0,2}))?$/.exec(address);
  if (!m) return null;
  const source = byId.get(m[1]) ?? resolveProceduralSource(map,m[1]);
  if (!source || m[2] && !source.keys?.includes(address) ||
      m[3] && +m[3] > (source.terminalMode ? 1 : Math.max(source.levels ?? 0,source.accessibleLevels ?? 0))) return null;
  return source;
}

export async function collectSources({extraAddresses=[],map=expand(region(simulate(0)),0,()=>{})}={}) {
  if (!national || metre !== 24) throw Error('CITY_NATIONAL=1 required');
  const startRevision = map.busGroundRevision?.();
  const districts = territories.filter(t => t.tier === 'district').map(t => ({id:t.id,housing:[],services:[]}));
  const byDistrict = new Map(districts.map(d => [d.id,d]));
  const byId = new Map(), cells = new Map();
  function add(source) {
    const d = byDistrict.get(source.district);
    if (!d) throw Error('legacy building outside national districts');
    const old = byId.get(source.id);
    if (old) {
      if (!same(source,old)) throw Error('conflicting original door geometry');
      return;
    }
    byId.set(source.id,source);
    (source.use === 'residential' ? d.housing : d.services).push(source);
  }
  function cell(i,j) {
    const key = blockKey(i,j);
    if (!cells.has(key)) cells.set(key,[i,j]);
  }
  const designRows = JSON.parse(readFileSync(new URL('../../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
  const {samples} = enumerateSurveySampleTiles(designRows);
  for (const s of samples) cell(s.i,s.j);
  for (const t of map.tiles.values()) cell(column(t.x),row(t.y));
  for (const c of [...capitals,...districtInfillSites]) {
    for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) cell(c.i+i,c.j+j);
  }
  for (const n of wards.keys()) {
    const {i,j} = apartment(n);
    cell(i,j);
  }
  for (const {city} of capitals) {
    const {i,j} = post(city,2);
    cell(i,j);
  }
  for (const s of ruralHousingSites) cell(s.spec.i,s.spec.j);
  for (const s of ruralFeederSites) cell(...s.proof.path[0].ij);
  for (const {point:[x,y]} of existingRuralHomes) cell(column(x),row(y));
  const mall = blockCoords(Math.floor(Number(sunnyMallId.slice(5))/4));
  cell(mall.i,mall.j);
  for (const [,i,j] of landmarks) cell(i,j);
  for (const source of coreSources()) add(source);
  for (const [i,j] of cells.values()) {
    const tile = atCell(map,i,j);
    if (!tile || tile.x !== i*width || tile.y !== originY(j)) throw Error('original cell unavailable');
    for (const lot of tile.lots) {
      if (!lot.use || lot.site || lot.closed || lot.firm != null) continue;
      add(building(tile,lot));
    }
  }
  const parcelHomes = await readParcels(add);
  const market = await verifyOldHousing(byId,byDistrict);
  for (const s of [...ruralHousingSites,...ruralFeederSites]) {
    for (const [id,p] of s.receipts) {
      const r = byId.get(id);
      if (!same(r?.point,p) || r.ruralSettlement !== s.spec.source) throw Error('old rural receipt missing');
    }
  }
  for (const s of existingRuralHomes) {
    const r = byId.get(s.door);
    if (r?.ruralSettlement !== s.source || s.exclusiveFloorCandidates.some(c => !r.keys.includes(c.home))) {
      throw Error('old rural candidate missing');
    }
  }
  const beforeExtra = byId.size;
  for (const address of extraAddresses) {
    const source = sourceForAddress(map,address,byId);
    if (!source) throw Error('unknown existing address');
    add(source);
  }
  if (map.busGroundRevision?.() !== startRevision) throw Error('original topology changed during survey');
  const summary = {
    scope:'indexed legacy buildings and supplied address keys',completeProceduralEnumeration:false,
    officialRightsVerified:false,districts:districts.length,sourceCells:cells.size,
    suppliedBuildings:byId.size-beforeExtra,...market,parcelHomes,
    housing:0,services:0,homeKeys:0,unaddressedHousing:0,rural:0
  };
  for (const d of districts) {
    for (const entries of [d.housing,d.services]) entries.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    summary.housing += d.housing.length;
    summary.services += d.services.length;
    for (const h of d.housing) {
      summary.homeKeys += h.keys.length;
      summary.unaddressedHousing += !h.keys.length;
      summary.rural += h.rural;
    }
  }
  return {districts,summary};
}
