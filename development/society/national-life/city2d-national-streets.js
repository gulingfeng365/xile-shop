// Compact read-only map index. 'rental'/'owned' are planning labels only.
// A floor is either one family dwelling OR a set of independent studios.
// Lookup in this static catalogue confers no rights and never selects a tenant.
const requireValid=(ok,label)=>{if(!ok)throw Error('街区索引校验失败 · '+label)};
const empty=()=>[0,0,0,0,0];
const count=a=>a.reduce((n,x)=>n+x,0);
export const noRights=Object.freeze({geometryOnly:true,mayAllocate:false,mayEnter:false,mayRegister:false,
  maySignLease:false,rightsAssigned:false,
  actualOwnership:null,actualTenancy:null,actualVacancy:null,actualOccupants:null});

export async function unpackGzip(data) {
 const packed=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Decoder also runs during build. IDs are increasing cadastral door numbers,
// delta-coded independently per city. All floor numbers come from the map.
export function decodeBuildings(shard,raw) {
 requireValid(shard.format==='street-v1','版本');
 requireValid(shard.bytes===raw.byteLength,'数据长度');
 const {patterns,counts}=shard;
 const length=counts.eligibleBuildings;
 const doors=new Uint32Array(length),types=new Uint16Array(length),freq=new Uint32Array(patterns.length);
 let ptr=0,door=0;
 function read(){
   let n=0;
   for(let scale=1;scale<=2**28;scale*=128){
     requireValid(ptr<raw.length,'截断');
     const b=raw[ptr++];
     n+=(b&127)*scale;
     if(b<128)return n;
   }
   throw Error('无效门牌编号');
 }
 for(let i=0;i<length;i++){
   const delta=read(),t=read();
   door+=delta;
   requireValid(delta>0&&door>=40000&&door<2**32&&t<patterns.length&&t<65536,'门牌');
   doors[i]=door;types[i]=t;freq[t]++;
 }
 requireValid(ptr===raw.length,'多余信息');
 const families=empty(),dual=empty();
 for(const [i,p] of patterns.entries()){
   const seen=new Set();
   requireValid(p.length%3===0&&p.length>0,'楼型');
   for(let j=0;j<p.length;j+=3){
     const max=p[j],studios=p[j+1],floors=p[j+2];
     requireValid([2,3,4].includes(max)&&[0,2].includes(studios)&&floors.length,'户型');
     for(const floor of floors){
       requireValid(Number.isInteger(floor)&&floor>=1&&floor<=999&&!seen.has(floor),'楼层');
       seen.add(floor);
     }
     families[max]+=floors.length*freq[i];
     if(studios)dual[max]+=floors.length*freq[i];
   }
 }
 requireValid(count(families)===counts.familyFloors&&count(dual)===counts.studioFloors&&
   2*count(dual)===counts.studioUnits&&families.slice(2).every((v,i)=>v===counts['maxFamily'+(i+2)]),'楼层汇总');
 return {city:shard.city,doors,types,patterns,counts,families,dual};
}

export function streetMix(index,urban,splitPct=null){
 const {counts,families,dual}=index;
 requireValid(splitPct===null||Number.isInteger(splitPct)&&splitPct>=0&&splitPct<=100,'单间占比');
 const share=urban.singleHouseholds/(urban.singleHouseholds+2*urban.multiHouseholds);
 let left=splitPct===null?Math.min(counts.studioFloors,Math.round(counts.familyFloors*share)):
   Math.round(counts.studioFloors*splitPct/100);
 const splits=empty(),supply=families.slice();
 // Convert the least spacious dual-use floors first. This preserves scarce
 // four-bed layouts and all floors without an independent studio option.
 for(const beds of [2,3,4]){
   const n=Math.min(left,dual[beds]);
   supply[beds]-=n;
   supply[1]+=2*n;
   splits[beds]=n;
   left-=n;
 }
 const units=count(supply),bedPlaces=supply.reduce((n,v,i)=>n+i*v,0);
 const byBeds=supply.slice(1);
 // A feasibility bound, not an allocation. Larger dwellings may accommodate
 // smaller households. Compute cumulative shortages from the largest down.
 let gap=0,shortage=0;
 for(let i=3;i>=0;i--){
   gap+=urban.bySize[i]-byBeds[i];
   shortage=Math.max(shortage,gap);
 }
 const rental=Math.round(units*urban.tenantTarget/urban.households);
 return {...counts,units,byBeds,bedPlaces,splits,splitFloors:count(splits),rental,owned:units-rental,
   minimumShortage:shortage,additionalKeys:units-counts.familyFloors,tenureIsPlan:true,...noRights};
}

// The selected city is the only decompressed city retained by the UI. Each
// lookup is a binary search over buildings and a short walk within the floor.
export function openStreetCity(index,urban,splitPct=null){
 const {city,doors,types,patterns}=index;
 const summary=streetMix(index,urban,splitPct);
 const starts=new Uint32Array(doors.length+1);
 const splitCount=Array.from({length:3},()=>new Uint16Array(doors.length));
 const seen=empty();
 for(let i=0;i<doors.length;i++){
   const p=patterns[types[i]];
   let n=0;
   for(let j=0;j<p.length;j+=3){
     const beds=p[j],dual=p[j+1],size=p[j+2].length;
     n+=size;
     if(dual){
       const before=Math.floor(seen[beds]*summary.splits[beds]/index.dual[beds]);
       seen[beds]+=size;
       const after=Math.floor(seen[beds]*summary.splits[beds]/index.dual[beds]);
       n+=after-before;
       splitCount[beds-2][i]+=after-before;
     }
   }
   starts[i+1]=starts[i]+n;
 }
 requireValid(starts.at(-1)===summary.units,'房号计数');
 function floorRows(i){
   const p=patterns[types[i]],rows=[];
   const split=splitCount.map(row=>row[i]);
   for(let j=0;j<p.length;j+=3){
     const beds=p[j],dual=p[j+1];
     for(const floor of p[j+2]){
       const studios=dual&&split[beds-2]>0;
       if(studios)split[beds-2]--;
       rows.push({floor,beds:studios?1:beds,dual:!!dual});
     }
   }
   return rows.sort((a,b)=>a.floor-b.floor);
 }
 function binarySearch(list,x){
   let a=0,b=list.length;
   while(a+1<b){
     const mid=(a+b)>>1;
     if(list[mid]<=x)a=mid;
     else b=mid;
   }
   return a;
 }
 function building(i){
   if(!Number.isInteger(i)||i<0||i>=doors.length)return null;
   const door='road-'+doors[i],rows=[];
   let ordinal=starts[i];
   for(const {floor,beds} of floorRows(i)){
     const family=beds>1;
     for(let slot=1;slot<=(family?1:2);slot++){
       const room=floor*100+slot,homeId=door+'#'+room;
       const quota=n=>Math.floor(n*summary.rental/summary.units);
       const tenure=quota(ordinal+1)>quota(ordinal)?'rental':'owned';
       rows.push({...noRights,city,ordinal,buildingIndex:i,door,floor,room,homeId,beds,tenure,tenureIsPlan:true,
         floorKey:door+':'+floor,exclusiveGroup:door+':'+floor,
         layoutKind:family?'whole-floor-family':'independent-studios',familyBeds:family?beds:undefined});
       ordinal++;
     }
   }
   requireValid(ordinal===starts[i+1],'房号偏移');
   return rows;
 }
 function at(n){
   if(!Number.isInteger(n)||n<0||n>=summary.units)return null;
   const i=binarySearch(starts,n);
   return building(i)[n-starts[i]];
 }
 function resolve(homeId){
   if(typeof homeId!=='string')return null;
   const m=/^road-([1-9]\d{4,9})#([1-9]\d{0,2}0[12])$/.exec(homeId);
   if(!m)return null;
   const id=Number(m[1]),i=binarySearch(doors,id);
   return doors[i]===id?building(i).find(u=>u.homeId===homeId)??null:null;
 }
 // Scan each building at most once. Only request expensive street and
 // geometry checks for a floor with a matching alternative in this index.
 function* candidates(mode,start=0){
   requireValid(['split','join','rearrange'].includes(mode)&&Number.isInteger(start)&&
      start>=0&&start<doors.length,'改造检索');
   for(let k=0;k<doors.length;k++){
     const i=(start+k)%doors.length;
     let ordinal=starts[i];
     for(const {beds,dual} of floorRows(i)){
       if(mode==='join'?beds===1:mode==='split'?beds>1&&dual:beds>=3)yield ordinal;
       ordinal+=beds===1?2:1;
     }
   }
 }
 return {city,summary,at,resolve,building,candidates};
}
