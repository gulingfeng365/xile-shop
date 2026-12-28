// Original D fixed worksite and terminal source classes. Keep the underlying
// A public source category (office/civic etc.) distinct; never turn a realm's
// broad sector or freight site into a passenger operation or job vacancy.
import {createHash} from 'node:crypto';
import {address} from '../../site/city2d-jobs.js';
import {blockCoords} from '../../site/city2d-grid.js';
import {terminals} from '../../site/city2d-hubs.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const eq=(a,b)=>{try{return a!==undefined&&b!==undefined&&hash(a)===hash(b)}catch{return false}};
const keyClass={'manufacturing-workshop':{category:'industrial',sector:7},'freight-logistics-terminal':{category:'freight-logistics',sector:8}};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function createOriginalSpecializedDestinationPins(world,{survey,specialized,classifyOriginalSpecialization,sourceCommit,sourceRevision}={}){
 if(survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.districts.length!==296||(!specialized&&typeof classifyOriginalSpecialization!=='function')||(specialized&&(specialized.scope!=='additive-specialized-candidate-programmes-v1'||specialized.activationEligible!==false||specialized.districts.length!==296))||!(/^[a-f0-9]{40}$/.test(sourceCommit??''))||!sourceRevision)throw Error('explicit original D specialization and survey pins required');
 const originals=new Map(survey.districts.flatMap(d=>d.buildings.map(r=>[r.id,{...r,districtId:d.district}]))),pins=new Map();
 function original(r){
  if(!r||!point(r.originalDoorWorld))return null;
  const t=world.at(...r.originalDoorWorld),l=t?.lots?.find(l=>l.plotId===r.id),p=t?.stops?.[r.id]?.slice(0,2);
  if(!l||t.key!==r.tileKey||!eq(p,r.originalDoorWorld)||l.use!==r.use||!eq([t.x+l.u-l.w/2,t.y+l.v-l.footprint,l.w,l.footprint],r.footprintRectWorld))return null;
  return {t,l};
 }
 function add(r,detail){
  const core={id:r.id,sourceCommit,sourceRevision,sourceCategory:r.use,originalMarker:r.originalDoorWorld,originalFootprint:r.footprintRectWorld,sourceTileKey:r.tileKey,sourceCell:{i:r.i,j:r.j},districtId:r.districtId,...detail};
  const pin={...core,sourceDigest:hash(core),formalOperatingStatus:null,employmentVerified:null,activationEligible:false};
  if(pins.has(r.id)&&!eq(pins.get(r.id),pin))throw Error('ambiguous original specialization');pins.set(r.id,pin);
 }
 function fixed(r,o,c){
  const k=keyClass[c?.key];if(!k||c.source!=='original-fixed-worksite-sector-registry'||c.sector!==k.sector||!o||o.l.sector!==k.sector||!Number.isSafeInteger(o.l.city)||address(o.l.city,k.sector).id!==r.id)return;
  add(r,{selectionCategory:k.category,sourceKind:'D-original-fixed-worksite-sector',classification:c,terminalMode:null,passengerTerminal:false});
 }
 if(specialized){for(const d of specialized.districts)for(const x of d.specialized){
  const r=originals.get(x.id),o=original(r);
  if(!o||r.districtId!==d.districtId||r.districtId!==x.sourceDistrictId||r.tileKey!==x.sourceTileKey||!eq(r.originalDoorWorld,x.originalDoorWorld)||!eq(r.footprintRectWorld,x.sourceFootprintRectWorld)||x.actualOperatingCapacity!==null)continue;
  fixed(r,o,x.classification);
 }}else{
  // Use D's original independent classifier directly; B needs no architecture
  // room layout or modeled capacity, and must not regenerate such output.
  for(const r of originals.values())if(r.sector===7||r.sector===8){const o=original(r);if(o)fixed(r,o,classifyOriginalSpecialization(r,o.l));}
 }
 // The exact existing passenger terminal catalogue, not the freight sector.
 for(const r of originals.values())if(r.terminalMode){
  const o=original(r),t=terminals.find(s=>s.i===r.i&&s.j===r.j&&s.mode===r.terminalMode);
  if(!o||!t||r.id!=='metro-'+o.t.key||!['进入高铁候车厅','进入铁路候车厅','进入航站楼'].includes(o.t.stops[r.id]?.[3]))continue;
  add(r,{selectionCategory:'transport',sourceKind:'D-original-passenger-terminal-registry',classification:null,terminalMode:r.terminalMode,passengerTerminal:true});
 }
 const all=[...pins.values()].sort((a,b)=>a.id.localeCompare(b.id)),catalogueDigest=hash(all);
 return Object.freeze({sourceRevision,sourceCommit,catalogueDigest,read(id){const p=pins.get(id);return p?structuredClone(p):null;},summary(){return {scope:'original-specialization-source-pins-only',catalogueDigest,sourceCommit,sourceRevision,records:all.length,categoryCounts:all.reduce((m,r)=>(m[r.selectionCategory]=(m[r.selectionCategory]??0)+1,m),{}),formalOperatingStatus:null,employmentVerified:null,activationEligible:false}}});
}

// Recheck the public original specialization, including exact owner digest
// and actual original fixed-sector/terminal identity, when a route consumes it.
export function verifyOriginalSpecializationPin(world,p){
 const {sourceDigest,formalOperatingStatus,employmentVerified,activationEligible,...core}=p??{};
 if(!p||formalOperatingStatus!==null||employmentVerified!==null||activationEligible!==false||hash(core)!==sourceDigest||!point(p.originalMarker))return false;
 const t=world.at(...p.originalMarker),l=t?.lots?.find(l=>l.plotId===p.id),cell=blockCoords(t?.key);
 if(!l||t.key!==p.sourceTileKey||cell?.i!==p.sourceCell?.i||cell?.j!==p.sourceCell?.j||l.use!==p.sourceCategory||!eq(t.stops?.[p.id]?.slice(0,2),p.originalMarker)||!eq([t.x+l.u-l.w/2,t.y+l.v-l.footprint,l.w,l.footprint],p.originalFootprint))return false;
 if(p.sourceKind==='D-original-fixed-worksite-sector'){const k=keyClass[p.classification?.key];return !!k&&k.category===p.selectionCategory&&p.classification.source==='original-fixed-worksite-sector-registry'&&p.classification.sector===k.sector&&l.sector===k.sector&&Number.isSafeInteger(l.city)&&address(l.city,k.sector).id===p.id&&p.passengerTerminal===false&&p.terminalMode===null;}
 return p.sourceKind==='D-original-passenger-terminal-registry'&&p.selectionCategory==='transport'&&p.passengerTerminal===true&&p.id==='metro-'+t.key&&terminals.some(s=>s.i===p.sourceCell?.i&&s.j===p.sourceCell?.j&&s.mode===p.terminalMode)&&['进入高铁候车厅','进入铁路候车厅','进入航站楼'].includes(t.stops[p.id]?.[3]);
}
