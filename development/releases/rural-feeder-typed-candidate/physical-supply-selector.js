// Physical planning only. Match anonymous whole-home size needs to verified
// candidate door capacities. No actual families/UIDs are ever entered here.
export function selectPhysicalSupply(plan,parcelProof,existing=[],{maxNewHomes=5000}={}){
 if(!plan||parcelProof?.source!==plan.source||!Array.isArray(plan.firstBySize)||!Array.isArray(plan.appendBySize)||plan.firstBySize.length!==4||plan.appendBySize.length!==4||[...plan.firstBySize,...plan.appendBySize].some(x=>!Number.isSafeInteger(x)||x<0)||!Number.isSafeInteger(maxNewHomes)||maxNewHomes<1)return null;
 const total=plan.firstBySize.map((n,i)=>n+plan.appendBySize[i]),items=[],byHome=new Set(),chosen=new Set(),usedExisting=new Set(),matched=[0,0,0,0],existingMatched=[0,0,0,0],unfilled=[0,0,0,0];
 for(const e of existing){if(typeof e.home!=='string'||byHome.has(e.home)||!Number.isSafeInteger(e.actualBedPlaces)||e.actualBedPlaces<1)return null;byHome.add(e.home);items.push({home:e.home,beds:e.actualBedPlaces,existing:true,key:null,rank:-1})}
 for(const [rank,p]of parcelProof.parcels.entries()){if(!p||!Number.isSafeInteger(p.key)||!Array.isArray(p.receipts)||!p.receipts.length)return null;for(const r of p.receipts){if(typeof r.home!=='string'||byHome.has(r.home)||!Number.isSafeInteger(r.actualBedPlaces)||r.actualBedPlaces<1)return null;byHome.add(r.home);items.push({home:r.home,beds:r.actualBedPlaces,key:p.key,rank,existing:false})}}
 // Largest anonymous household-size planned needs first; preserve existing
 // stock before generating new physical assets, favor least unused beds, then
 // the previously verified breadth-first actual street distance order.
 const parcels=new Map(parcelProof.parcels.map(p=>[p.key,p])),pools=[new Map(),new Map()],usedHomes=new Set();let generated=0;
 for(const x of items){const m=pools[x.existing?0:1];if(!m.has(x.beds))m.set(x.beds,{rows:[],head:0});m.get(x.beds).rows.push(x)}
 const ordered=pools.map(m=>[...m.keys()].sort((a,b)=>a-b));for(const pool of pools)for(const v of pool.values())v.rows.sort((a,b)=>a.rank-b.rank||a.home.localeCompare(b.home));
 function next(size){for(let i=0;i<2;i++){for(const cap of ordered[i]){if(cap<size)continue;const v=pools[i].get(cap);
  while(v.head<v.rows.length){const x=v.rows[v.head++];if(!x.existing&&!chosen.has(x.key)&&generated+parcels.get(x.key).receipts.length>maxNewHomes)continue;return x}
 }}return null}
 for(let size=4;size>=1;size--){let need=total[size-1];while(need>0){const x=next(size);if(!x){unfilled[size-1]+=need;break}
  usedHomes.add(x.home);matched[size-1]++;if(x.existing){usedExisting.add(x.home);existingMatched[size-1]++}else if(!chosen.has(x.key)){chosen.add(x.key);generated+=parcels.get(x.key).receipts.length}need--;
 }}
 const selected=[...chosen].map(k=>parcels.get(k)).sort((a,b)=>a.key-b.key),homes=selected.flatMap(p=>p.receipts),spare=homes.filter(h=>!usedHomes.has(h.home)).length;
 return {source:plan.source,plannedHouseholds:total.reduce((n,x)=>n+x,0),plannedPeople:total.reduce((n,x,i)=>n+x*(i+1),0),anonymousMatchedBySize:matched,existingSupplyMatchedBySize:existingMatched,unfilledBySize:unfilled,selectedParcels:selected,newPhysicalHomes:homes.length,newRealBeds:homes.reduce((n,x)=>n+x.actualBedPlaces,0),newRealRooms:homes.reduce((n,x)=>n+x.actualRooms,0),sparePhysicalVacancies:spare,actualOccupants:null,actualTitles:null,rightsAssigned:false};
}
