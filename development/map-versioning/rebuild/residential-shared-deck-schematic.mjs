// Two-level shared deck alternative to a proved original courtyard; schematic only.
// A real building, foundations, legal collective approvals and two independent fire exits are not implied.
export function inspectSharedDeckAlternative(block,courtyard,{metre=24,lane=72,verge=180}={}){
 if(metre!==24||lane!==72||verge!==180||!courtyard||courtyard.mayActivate!==false||courtyard.stalls.length<14||block.lots.some(l=>l.spec.kind!=='housing'))return null;
 const [bx,by,bw,bh]=block.envelope,face=courtyard.face,side=face==='W'||face==='E',rev=face==='S'||face==='E';
 const local=([x,y,w,h])=>side?[y-by,rev?bx+bw-x-w:x-bx,h,w]:[x-bx,rev?by+bh-y-h:y-by,w,h];
 const world=([u,v,w,h])=>side?[rev?bx+bw-v-h:bx+v,by+u,h,w]:[bx+u,rev?by+bh-v-h:by+v,w,h];
 const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3],within=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]&&r[1]+r[3]<=b[1]+b[3];
 const areaIntersect=(a,b)=>Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
 const parcels=block.lots.map(l=>({id:l.id,rect:l.parcel,units:l.spec.units,originalBays:l.bays.length}));
 const old=[...block.lots.flatMap(l=>[l.rect,l.approach,...l.bays]),...(block.crossings??[]),...(block.aprons??[]),...(block.stations??[]).map(x=>x.rect)];
 const [u,v,w,h]=local(courtyard.yard),rampW=3.5*metre,rampL=28*metre,connectorL=6*metre,stairsW=2*metre,stairsL=4*metre,sd=5.5*metre,pw=2*metre,aw=6*metre;
 if(w!==pw+aw+sd||h<rampL+connectorL)return null;
 // Keep full projected side strip, ramp and its upper-level merge separate from the old courtyard footprint.
 const rampStrip=world([u+w,v,rampW,rampL+connectorL]),ramp=world([u+w,v,rampW,rampL]),rampLanding=world([u+w,v+rampL,rampW,connectorL]);
 const upperConnector=world([u+pw+aw,v+rampL,sd,connectorL]),rampEntry=world([u+w,lane,rampW,v-lane]),rampRoad=world([u+w,0,rampW,lane]);
 const stair1=world([u-stairsW,v,stairsW,stairsL]),stair2=world([u-stairsW,v+h-stairsL,stairsW,stairsL]),stairEntry=world([u-stairsW,verge-metre,stairsW,v-(verge-metre)]);
 const external=[rampStrip,rampEntry,stair1,stair2,stairEntry];
 if(!external.every(r=>within(r,block.envelope))||old.some(r=>external.some(q=>overlap(q,r)))||(block.crossings??[]).some(q=>overlap(q,rampRoad))||!(block.roads??[]).some(q=>within(rampRoad,q))||overlap(rampEntry,courtyard.entry)||overlap(rampEntry,courtyard.pedestrianEntry)||overlap(stairEntry,courtyard.entry)||overlap(stairEntry,courtyard.pedestrianEntry))return null;
 if(!(block.walks??[]).some(q=>overlap(q,rampEntry))||!(block.walks??[]).some(q=>overlap(q,stairEntry)))return null;
 const privatePieces=[courtyard.yard,rampStrip,stair1,stair2];if(privatePieces.some((r,i)=>privatePieces.slice(i+1).some(q=>overlap(r,q))))return null;
 const owners=parcels.map(p=>({...p,includedArea:privatePieces.reduce((n,q)=>n+areaIntersect(q,p.rect),0)})).filter(x=>x.includedArea>0);
 if(Math.abs(owners.reduce((n,x)=>n+x.includedArea,0)-privatePieces.reduce((n,q)=>n+q[2]*q[3],0))>1e-5||parcels.some(p=>!owners.some(o=>o.id===p.id)&&(overlap(p.rect,rampEntry)||overlap(p.rect,stairEntry))))return null;
 // Conservatively sacrifice the crossing-projection stalls at BOTH levels; no assumption of sufficient structural clearance beneath upper connector.
 const stalls=courtyard.stalls.filter(q=>!overlap(q,upperConnector));
 if(stalls.length*2<courtyard.stalls.length+6||owners.reduce((n,o)=>n+Math.max(0,o.units-o.originalBays),0)<stalls.length*2)return null;
 return {face,deckYard:courtyard.yard,rampStrip,ramp,rampLanding,upperConnector,rampEntry,rampRoad,stairs:[stair1,stair2],stairEntry,originalSharedStallCount:courtyard.stalls.length,groundStalls:stalls,upperStalls:stalls,groundAndUpperPlanarCount:stalls.length*2,nominalRiseM:3,proposedOneWayRampM:28,originalParcelParticipants:owners.map(x=>({id:x.id,units:x.units,originalBays:x.originalBays,proposedSharedAreaM2:x.includedArea/(metre*metre)})),alternativeOnly:true,actualStructuralCapacity:null,actualIndependentFireEgress:null,actualGeotechnicalCapacity:null,actualClearHeightAndRampApproval:null,actualParkingRights:null,actualCollectiveConsent:null,actualVehicleAccess:null,mayActivate:false};
}
