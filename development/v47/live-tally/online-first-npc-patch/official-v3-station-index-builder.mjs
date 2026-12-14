import {MAP_VERSION_V3,SCOPE_V3,PHYSICAL_V3,ONLINE_V3,stationIdsV3} from './official-national-station-v3.mjs';
import {STATION_INDEX_V3} from './official-national-station-authority-v3.mjs';
import {decodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';
const H=/^[a-f0-9]{64}$/,fmt='xile-frozen-c38-station-partitions/3',pageSize=128,enc=new TextEncoder();
const needed=(ok,m)=>{if(!ok)throw Error('v3-index-projection:'+m);};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const ids=stationIdsV3(), opts={mode:'registered',source:'political-npc',max:PART_CAP_V3};
const key=['id','registry','commitment','npcManifest','playerRollRoot','directoryRoot','crosswalkRoot','closesAtUtcMs'];
// The partition commits to every sorted part membership, including the
// canonical station ordinal for each CID. A station root commits to a
// deterministic view of that partition, not to a guessed member list.
export async function makeV3IndexFromProjection({pin,partitionRoot,counts,readArtifact}){
 const phase=pin?.phase==='prepare'||(pin?.phase==='npc-background'&&pin.processingOnly===true&&pin.publicationSealVerified===true&&
  pin.onlineReleasePlanDigest===pin.planDigest&&H.test(pin.onlineReleaseIssueDigest??'')&&H.test(pin.publicationSealRoot??'')&&
  Number.isSafeInteger(pin.nowUtcMs)&&Number.isSafeInteger(pin.processingExpiresAtUtcMs)&&pin.nowUtcMs<pin.processingExpiresAtUtcMs);
 needed(pin?.verified===true&&phase&&H.test(partitionRoot??'')&&
  Array.isArray(counts)&&counts.length===PHYSICAL_V3&&typeof readArtifact==='function','verified preopening or exact native-derived inputs required');
 const checked=async root=>{const s=await readArtifact(pin.id,root);needed(typeof s==='string'&&enc.encode(s).length<=2000000&&await sha(s)===root,'damaged projection artifact');return JSON.parse(s);};
 const manifest=await checked(partitionRoot);
 needed(manifest?.format===fmt&&manifest.mappingVersion===MAP_VERSION_V3&&manifest.scope===SCOPE_V3&&
  ['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin','directoryRoot','crosswalkRoot'].every(k=>manifest[k]===pin[k])&&
  manifest.stationIds?.length===PHYSICAL_V3&&manifest.stationIds.every((x,i)=>x===ids[i]),'partition does not belong to this release');
 const parts=pin.partCount;
 needed(Number.isInteger(parts)&&parts>=500&&parts<=2000,'invalid expected part count');
 const matrix=new Uint16Array(PHYSICAL_V3*parts),totals=new Uint32Array(PHYSICAL_V3),members=[];
 function consume(rows,first,size){
  needed(Array.isArray(rows)&&rows.length===size,'missing part checkpoints');
  for(let j=0;j<size;j++){
   const row=rows[j];needed(Array.isArray(row)&&row.length===2&&H.test(row[0]),'invalid part membership root');
   members.push(row[0]);
   for(const z of decodeStationRowsV3(row[1],opts)){
    matrix[z.ordinal*parts+first+j]=z.registered;totals[z.ordinal]+=z.registered;
   }
  }
 }
 if(Array.isArray(manifest.rows)){
  needed(manifest.pages===undefined,'ambiguous projection format');consume(manifest.rows,0,parts);
 }else{
  const pages=manifest.pages;
  needed(manifest.rows===undefined&&Array.isArray(pages)&&pages.length===Math.ceil(parts/pageSize)&&pages.every(x=>H.test(x))&&new Set(pages).size===pages.length,'invalid paged projection layout');
  for(let p=0;p<pages.length;p++){
   const page=await checked(pages[p]),first=p*pageSize;
   needed(Array.isArray(page)&&page.length===5&&page[0]===fmt&&page[1]==='page'&&page[2]===pin.crosswalkRoot&&page[3]===first,'wrong projection page');
   consume(page[4],first,Math.min(pageSize,parts-first));
  }
 }
 needed(members.length===parts&&totals.every((n,i)=>n===counts[i])&&totals.reduce((a,b)=>a+b,0)===pin.npcRegistered,'station membership does not reconcile to the immutable electorate');
 const memberSet=await sha(JSON.stringify([fmt,'ordered-part-membership',partitionRoot,members]));
 const stations=[];
 for(let i=0;i<PHYSICAL_V3;i+=64){
  const stop=Math.min(i+64,PHYSICAL_V3);
  stations.push(...await Promise.all(Array.from({length:stop-i},async(_,j)=>{
   const k=i+j,id=ids[k],column=matrix.subarray(k*parts,(k+1)*parts);
   const rollRoot=await sha(JSON.stringify([STATION_INDEX_V3,'membership-view/1',pin.id,pin.npcManifest,pin.directoryRoot,
    pin.crosswalkRoot,partitionRoot,memberSet,id,k,Array.from(column)]));
   return {id,rollRoot,registered:{player:0,politicalNpc:totals[k]}};
  })));
 }
 stations.push({id:ONLINE_V3,rollRoot:pin.playerRollRoot,registered:{player:pin.playerRegistered,politicalNpc:0}});
 return {format:STATION_INDEX_V3,mappingVersion:MAP_VERSION_V3,...Object.fromEntries(key.map(k=>[k,pin[k]])),stations};
}
