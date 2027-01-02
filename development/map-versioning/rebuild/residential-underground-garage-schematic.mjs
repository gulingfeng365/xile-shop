// Design-only lower-ground schematic; no structure, water or actual basement is asserted.
export function inspectSingleParcelGarageGeometry(block,lot,{metre=24,lane=72,verge=180}={}){
 if(metre!==24||lane!==72||verge!==180||lot.spec.kind!=='housing'||lot.spec.units<=lot.bays.length)return null;
 const [bx,by,bw,bh]=block.envelope,overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
 const within=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
 const old=[...block.lots.flatMap(l=>[l.rect,l.approach,...l.bays]),...(block.crossings??[]),...(block.aprons??[]),...(block.stations??[]).map(x=>x.rect)];
 const other=block.lots.filter(l=>l!==lot).map(l=>l.parcel);
 // Hypothetical section only: 3m level difference, 24m sloped run + 2m transition each end, 3.5m one-way ramp.
 const rampW=3.5*metre,rampL=28*metre,aisleW=6*metre,stallW=2.5*metre,stallL=5.5*metre,escapeW=2*metre,escapeL=4*metre;
 let best=null;
 for(const face of ['N','S','W','E']){
  const side=face==='W'||face==='E',rev=face==='S'||face==='E';
  const local=([x,y,w,h])=>side?[y-by,rev?bx+bw-x-w:x-bx,h,w]:[x-bx,rev?by+bh-y-h:y-by,w,h];
  const world=([u,v,w,h])=>side?[rev?bx+bw-v-h:bx+v,by+u,h,w]:[bx+u,rev?by+bh-v-h:by+v,w,h];
  const [u,v,w,h]=local(lot.parcel);
  if(v<verge||v>verge+metre+.01||h<rampL+aisleW+stallL||w<4*stallW+escapeW)continue;
  for(let start=Math.ceil(u/metre)*metre;start+rampW<=u+w;start+=metre){
   const drive=world([start,lane,rampW,v-lane]),road=world([start,0,rampW,lane]),ramp=world([start,v,rampW,rampL]);
   if(!within(ramp,lot.parcel)||!(block.roads??[]).some(q=>within(road,q))||other.some(q=>overlap(q,drive))||old.some(q=>overlap(q,drive)||overlap(q,ramp))||(block.crossings??[]).some(q=>overlap(q,road)))continue;
   const footways=(block.walks??[]).filter(q=>overlap(q,drive));if(footways.length!==1)continue;
   // Basement aisle connects to lower end of ramp and spans entire prospective garage row.
   const aY=v+rampL,aisle=world([u,aY,w,aisleW]),slots=[];
   for(let x=u;x+stallW<=u+w-escapeW;x+=stallW)slots.push(world([x,aY+aisleW,stallW,stallL]));
   if(slots.length<4||!within(aisle,lot.parcel)||!slots.every(q=>within(q,lot.parcel)))continue;
   const escape=world([u+w-escapeW,aY+aisleW,escapeW,escapeL]);
   // Independently reserve a physical upper exit and continuous pedestrian corridor to existing sidewalk (not the vehicle ramp).
   const escapeWalk=world([u+w-escapeW,verge,escapeW,aY+aisleW-verge]),escapeDoor=world([u+w-escapeW,lane+(verge-lane-48),escapeW,48]);
   if(!within(escape,lot.parcel)||old.some(q=>overlap(q,escape)||overlap(q,escapeWalk))||other.some(q=>overlap(q,escapeWalk))||overlap(escapeWalk,ramp)||overlap(escapeWalk,drive)||!(block.walks??[]).some(q=>within(escapeDoor,q)))continue;
   const geometry={face,road,drive,ramp,aisle,slots,escape,escapeWalk,escapeDoor,footway:footways[0],nominalDepthM:3,proposedRampM:28,oneWayRamp:true,actualGeotechnicalAndFoundation:null,actualVentilation:null,actualDrainage:null,actualStructuralFireEgress:null,actual3DClearance:null,actualExistingRamp:null,actualVehiclePath:null,actualParkingRights:null,mayActivate:false};
   if(!best||geometry.slots.length>best.slots.length)best=geometry;
  }
 }
 return best;
}
