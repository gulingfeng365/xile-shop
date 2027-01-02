// Narrow, source-side deny gate for the actual current v1.0 map artifact.
// The old reader does not consume any typed river width/sidecar data.
// Do not silently accept it alongside a legacy digest; do not admit v1.1.
// Ordinary legacy waterDigest/axis/channel/bridge/road widths are unchanged.
const owns=(o,k)=>o!=null&&typeof o==='object'&&Object.hasOwn(o,k);
export const legacyUnsupportedRiverFields=Object.freeze([
 'waterGeometry','waterGeometryRef','waterGeometryDigest','riverReaches',
 'riverReachIndex','waterProfiles','riverWidthProfile','riverReachSidecar',
 'waterWidthM','riverWidthM','channelWidthM'
]);
const legacyUnsupportedBridgeFields=Object.freeze([
 ...legacyUnsupportedRiverFields,'widthM','waterWidth','riverWidth','channelWidth',
 'channelHalf','channelHalfM','reachId','riverReachId','reachProfileId',
 'bankPerSideM','crossSections','bankCrossSections','leftBank','rightBank',
 'explicitWaterMask','waterMask','wetPolygons','shoreline'
]);
function rejectFields(o,fields,location){
 for(const key of fields)if(owns(o,key))throw Error('legacy river reach metadata requires compatible signed water reader: '+location+'.'+key);
}
// Target precisely the old national manifest/row metadata locations. The
// old source waterDigest, summary counts and all other existing domains
// remain unchanged. Do not impose a global generic widthM ban.
function rejectSummary(summary,location){
 rejectFields(summary,legacyUnsupportedRiverFields,location);
 // sumDistricts consumes exactly these three original summary owners.
 for(const k of ['housing','services','streets'])
  rejectFields(summary?.[k],legacyUnsupportedRiverFields,location+'.'+k);
}
export function rejectLegacyRiverReachManifest(manifest){
 if(owns(manifest,'format')&&manifest.format?.minor!==0)throw Error('legacy map seal/read cannot admit new river reach format');
 rejectFields(manifest,legacyUnsupportedRiverFields,'manifest');
 rejectFields(manifest?.amendment,legacyUnsupportedRiverFields,'manifest.amendment');
 // artifact.railSurvey resolves stationReview OR amendment.railSurvey.
 // Both known review containers have the same v1.0 water denial.
 rejectFields(manifest?.stationReview,legacyUnsupportedRiverFields,'manifest.stationReview');
 rejectFields(manifest?.amendment?.railSurvey,legacyUnsupportedRiverFields,'manifest.amendment.railSurvey');
 rejectSummary(manifest?.summary,'manifest.summary');
 for(const row of manifest?.districts??[]){
  rejectFields(row,legacyUnsupportedRiverFields,'manifest.district');
  rejectSummary(row?.summary,'manifest.district.summary');
 }
}
export function rejectLegacyRiverReachDistrict(shard){
 if(owns(shard,'format')&&shard.format?.minor!==0)throw Error('legacy map district cannot admit new river reach format');
 rejectFields(shard,legacyUnsupportedRiverFields,'district');
 rejectFields(shard?.footways,legacyUnsupportedRiverFields,'district.footways');
 rejectFields(shard?.metro,legacyUnsupportedRiverFields,'district.metro');
 // Only the actual settlement bridge records formerly consumed as
 // {edge,water,channel}. Do not reject road/vehicle/building widthM.
 for(const bridge of shard?.footways?.bridges??[])
  rejectFields(bridge,legacyUnsupportedBridgeFields,'district.footways.bridges');
}
