// Static preliminary existing-parcel garage approach geometry. No existing curb or path removed.
export function findExistingParcelParkingApproach(block,lot,{metre=24,lane=72,verge=180}={}){
 if(metre!==24||lane!==72||verge!==180||lot.spec.kind!=='housing'||lot.spec.units<=lot.bays.length)return null;
 const [bx,by,bw,bh]=block.envelope;
 const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
 const contains=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
 const old=[...block.lots.flatMap(l=>[l.rect,l.approach,...l.bays]),...(block.crossings??[]),...(block.aprons??[]),...(block.stations??[]).map(x=>x.rect)];
 const other=block.lots.filter(l=>l!==lot).map(l=>l.parcel);
 const span=3.5*metre,turn=6*metre,sw=2.5*metre,sd=5.5*metre,limit=lot.spec.units-lot.bays.length;
 let best=null;
 for(const face of ['N','S','W','E']){
  const side=face==='W'||face==='E',reverse=face==='S'||face==='E',depth=side?bw:bh,length=side?bh:bw;
  const local=([x,y,w,h])=>side?[y-by,reverse?bx+bw-x-w:x-bx,h,w]:[x-bx,reverse?by+bh-y-h:y-by,w,h];
  const world=([u,v,w,h])=>side?[reverse?bx+bw-v-h:bx+v,by+u,h,w]:[bx+u,reverse?by+bh-v-h:by+v,w,h];
  const q=local(lot.parcel),[u,v,w,h]=q;
  // Only adjacent genuine block curb. Don't invent a street through another lot.
  if(v<verge||v>verge+metre+.01||v+h<verge+turn+sd||w<turn)continue;
  for(let au=Math.ceil(u/metre)*metre;au+turn<=u+w;au+=metre){
   const turnLocal=[au,v,turn,turn],turnRect=world(turnLocal);
   // Keep an explicit physical 6m maneuver square; access strip leads from the existing roadway edge.
   const drive=world([au+(turn-span)/2,lane,span,v-lane]);
   if(!contains(turnRect,lot.parcel)||other.some(r=>overlap(r,drive))||old.some(r=>overlap(r,turnRect)||overlap(r,drive)))continue;
   const stall=[];
   for(let i=0;i<Math.min(limit,Math.floor(turn/sw));i++){const sr=world([au+i*sw,v+turn,sw,sd]);if(!contains(sr,lot.parcel)||old.some(r=>overlap(r,sr)))break;stall.push(sr);}
   if(!stall.length)continue;
   const curbCrossing=world([au+(turn-span)/2,lane,span,v-lane]),walks=(block.walks??[]).filter(r=>overlap(r,curbCrossing));
   if(walks.length!==1)continue;
   // Intersection is explicit: no assertion of existing vehicle entrance or permission to remove footway.
   const existingRoadLane=world([au+(turn-span)/2,0,span,lane]);
   if(!(block.roads??[]).some(r=>contains(existingRoadLane,r))||(block.crossings??[]).some(r=>overlap(existingRoadLane,r)))continue;
   const footway=walks[0];if(![drive,turnRect,...stall,footway,existingRoadLane].every(r=>contains(r,block.envelope)))continue;const candidate={face,drive,turn:turnRect,stall,footway,proposedControlledCrossing:true,existingRoadLane,actualVehicleAccess:null,actualDrivingSweptPath:null,actualFootwayCrossingApproval:null,actualNewParkingRights:null,actualFull3DIntersection:null,mayActivate:false};
   if(!best||stall.length>best.stall.length)best=candidate;
  }
 }
 return best;
}
