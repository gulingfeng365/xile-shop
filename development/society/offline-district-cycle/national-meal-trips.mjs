// Committed household orders are the sole source of these groups.
// Two booking windows. Columns count market buyers, table travellers
// (including accompanying children), pickup adults, deliveries and the
// subset in the first half hour. Dispatch pairs never leave the archive.
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const valid=(test,code)=>{if(!test)throw Error('household audit: '+code)};

export function mealVisitRows(row){
 const {mealVisits:list}=row;
 if(!Array.isArray(list)||list.length!==2)return null;
 let buyers=0,tables=0,pickups=0,deliveries=0;
 for(let w=0;w<2;w++){
  const a=list[w];
  if(!Array.isArray(a)||a.length!==6||!a.every(nat)||a[0]!==1020+w*60||
   a[1]+a[2]+a[3]+a[4]>row.population||a[4]>row.households||
   a[5]>a[4]||a[4]-a[5]>a[5]||a[5]>row.worked)return null;
  buyers+=a[1];tables+=a[2];pickups+=a[3];deliveries+=a[4];
 }
 const parties=row.mealOrders-buyers-pickups-deliveries;
 if(!nat(parties)||deliveries!==row.deliveries||buyers*2>row.homeCooked||buyers*8<row.homeCooked||
  pickups>row.communityMeals||pickups*4<row.communityMeals||
  parties>row.restaurantMeals||tables<row.restaurantMeals||tables>parties*4||
  buyers+tables+pickups+deliveries>row.population)return null;
 return list.map(a=>a.slice());
}

// Recalculate the visits separately from checkout. A courier can return
// for a second trip, but the same order cannot be served twice.
export function verifyDispatch(book,report,capacities,orders){
 for(const [k,p] of report.places.entries()){
  const {home,end}=book.places[k],visits=mealVisitRows(p);
  valid(visits&&Array.isArray(p.dispatch)&&p.dispatch.length===4,'meal visit groups');
  const actual=[[1020,0,0,0,0,0],[1080,0,0,0,0,0]],delivered=new Set();
  for(let t=0;t<4;t++){
   const pairs=p.dispatch[t],w=t>>1,roster=capacities[k].windows[w].drivers??[];
   valid(Array.isArray(pairs)&&pairs.length%2===0&&pairs.length<=2*roster.length,'delivery capacity');
   for(let j=0;j<pairs.length;j+=2){
    const i=pairs[j],h=pairs[j+1];
    valid(roster[j>>1]===i&&nat(h)&&h>=home&&h<end&&(orders[h]&15)===(3|w<<3)&&
     !delivered.has(h),'delivery assignment');
    delivered.add(h);
   }
   if(!(t%2))actual[w][5]=pairs.length/2;
  }
  for(let h=home;h<end;h++)if(orders[h]){
   const type=orders[h]&7,a=actual[orders[h]>>3&1];
   if(type===3)valid(delivered.has(h),'missing courier');
   a[type===3?4:type===4?3:type]+=type===2?book.families[h+1]-book.families[h]:1;
  }
  for(let w=0;w<2;w++){
   valid(actual[w].every((n,j)=>n===visits[w][j])&&
    actual[w][5]===Math.min(actual[w][4],capacities[k].windows[w].drivers?.length??0),'evening journeys');
  }
 }
}

// Per-place results have a private sparse list rather than a role or trip
// column for 25 million people. Decode it only for household lookups.
export function courierShifts(places){
 const trips=new Map();
 for(const p of places??[])for(const [slot,pairs] of (p.dispatch??p.courierSlots??[]).entries()){
  for(let j=0;j<pairs.length;j+=p.dispatch?2:1){
   const i=pairs[j],mask=trips.get(i)??0;
   valid(!(mask&(1<<slot)),'duplicate delivery');
   trips.set(i,mask|(1<<slot));
  }
 }
 return trips;
}
