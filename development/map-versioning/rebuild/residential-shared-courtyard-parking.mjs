// Shared ground courtyard alternative within real existing residential parcels; no collective title or space assignment.
export function inspectSharedResidentialCourtyard(block,{metre=24,lane=72,verge=180}={}){
 if(metre!==24||lane!==72||verge!==180||!block.lots.length||block.lots.some(l=>l.spec.kind!=='housing'))return null;
 const [bx,by,bw,bh]=block.envelope,overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3],within=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
 const areaIntersect=(a,b)=>Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
 const parcels=block.lots.map(l=>({id:l.id,rect:l.parcel,units:l.spec.units,originalBays:l.bays.length}));
 if(parcels.length<2||parcels.some((x,i)=>parcels.slice(i+1).some(y=>overlap(x.rect,y.rect))))return null;
 const old=[...block.lots.flatMap(l=>[l.rect,l.approach,...l.bays]),...(block.crossings??[]),...(block.aprons??[]),...(block.stations??[]).map(x=>x.rect)];
 const sw=2.5*metre,sd=5.5*metre,aw=6*metre,pw=2*metre,dr=3.5*metre,w=pw+aw+sd,turn=6*metre;
 let best=null;
 for(const face of ['N','S','W','E']){
  const side=face==='W'||face==='E',rev=face==='S'||face==='E',length=side?bh:bw,depth=side?bw:bh;
  const world=([u,v,w,h])=>side?[rev?bx+bw-v-h:bx+v,by+u,h,w]:[bx+u,rev?by+bh-v-h:by+v,w,h];
  const v=verge+metre;
  for(let u=verge+metre;u+w<=length-verge-metre;u+=metre){
   const entry=world([u+pw+(aw-dr)/2,lane,dr,v-lane]),road=world([u+pw+(aw-dr)/2,0,dr,lane]),pedestrianEntry=world([u,verge-metre,pw,v-(verge-metre)]);
   if(!(block.roads??[]).some(r=>within(road,r))||old.some(r=>overlap(r,entry)||overlap(r,pedestrianEntry))||(block.crossings??[]).some(r=>overlap(r,road))||overlap(entry,pedestrianEntry))continue;
   const footway=(block.walks??[]).find(r=>overlap(r,entry)&&overlap(r,pedestrianEntry));if(!footway)continue;
   for(let n=Math.floor((depth-v-verge-metre-turn)/sw);n>=6;n--){
    const h=n*sw+turn,yard=world([u,v,w,h]);if(!within(yard,block.envelope)||old.some(r=>overlap(r,yard)))continue;
    const owners=parcels.map(p=>({...p,includedArea:areaIntersect(yard,p.rect)})).filter(p=>p.includedArea>0);
    if(owners.length<2||owners.reduce((n,p)=>n+Math.max(0,p.units-p.originalBays),0)<n||Math.abs(owners.reduce((s,p)=>s+p.includedArea,0)-w*h)>1e-5||parcels.some(p=>!owners.some(o=>o.id===p.id)&&(overlap(p.rect,entry)||overlap(p.rect,pedestrianEntry))))continue;
    const walk=world([u,v,pw,h]),aisle=world([u+pw,v,aw,n*sw]),turnRect=world([u+pw,v+n*sw,aw,turn]),stalls=Array.from({length:n},(_,k)=>world([u+pw+aw,v+k*sw,sd,sw]));
    const pieces=[walk,aisle,turnRect,...stalls];
    if(!pieces.every(r=>within(r,yard))||pieces.some((r,i)=>pieces.slice(i+1).some(q=>overlap(r,q))))continue;
    const proposedInternalPedestrianCrossing=world([u+pw,v,aw,2*metre]);const candidate={face,yard,entry,road,pedestrianEntry,footway,walk,aisle,turn:turnRect,stalls,proposedInternalPedestrianCrossing,originalParcelParticipants:owners.map(({id,units,originalBays,includedArea})=>({id,units,originalBays,proposedSharedAreaM2:includedArea/(metre*metre)})),actualCollectiveConsent:null,actualParkingRights:null,actualVehicleAccess:null,actualFootwayCrossingApproval:null,actualPedestrianAccess:null,actualConstructionApproval:null,mayActivate:false};
    if(!best||candidate.stalls.length>best.stalls.length)best=candidate;break;
   }
  }
 }
 return best;
}
