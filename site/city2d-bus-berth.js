// Surveyed campus berths, in world coordinates relative to the waiting
// pedestrian. Reservations apply before entry only. An admitted driver
// must still have the opportunity to clear the junction.
export function reserveCampusTurn(keepClear,berths,wanted,body,previous){
 if(body.level!=='surface')return;
 if(wanted.axis===0&&/^h[0-9]/.test(wanted.route)){
  // The northwestern bus bends across two lanes one junction upstream.
  // Reserve the turn until its tail straightens, not the entire dwell.
  for(const q of berths){
   if(!q.campusNorthwest||!q.merge)continue;
   const b=previous??body;
   if(Math.abs(b.y-q.y-40)>115)continue;
   if(previous&&(wanted.d===1?b.x+b.halfLength>=q.x+540:b.x-b.halfLength<=q.x+1270))continue;
   keepClear.push({signalProbe:null,x:q.x+905,y:q.y+40,c:1,s:0,halfLength:365,halfWidth:115,level:'surface'});
  }
  return;
 }
 if(wanted.axis!==1||!/^v[0-9]/.test(wanted.route))return;
 const b=previous??body;
 for(const q of berths){
  if(!q.campusEast)continue;
  // Keep the front bumper outside the signal box while westbound
  // traffic clears. Admission is one-way: never trap an exiting car.
  const south=wanted.d===1;
  if(q.crossGuard&&Math.abs(b.x-q.x+(south?236:164))<100){
   const stop=q.y+(south?-220:260);
   if(!previous||(stop-b.y)*wanted.d>b.halfLength)
    keepClear.push({signalProbe:null,x:q.x-200,y:stop+6*wanted.d,c:1,s:0,halfLength:160,halfWidth:6,level:'surface'});
  }
  if(!south||!q.turn||Math.abs(b.x-q.x+236)>=100)continue;
  if(previous&&b.y+b.halfLength>=q.y-190)continue;
  keepClear.push({signalProbe:null,x:q.x-236,y:q.y-40,c:1,s:0,halfLength:100,halfWidth:150,level:'surface'});
 }
}

// The normal lane centre (40) gives a wide coach only 1.75 units of
// sidewalk clearance. The signal guard requires 3. Approach the in-lane
// offset progressively, before the stop bar. Never shift a stopped car.
export function campusLaneTarget(berths,current,target){
 if(!current||current.d!==-1||current.axis!==0||!/^h[0-9]/.test(current.route)||target.x>current.x)return target;
 const q=berths.find(b=>b.campusNorthwest&&Math.abs(b.y+40-current.y)<15&&
  current.x-b.x<680&&current.x-b.x> -200);
 if(!q)return target;
 const step=(current.x-target.x)*.15;
 return {...target,y:current.y+Math.max(-step,Math.min(q.y+43-current.y,step))};
}

// A long truck may first appear at the westbound stop bar with less
// than one step to align. Pick the in-lane offset BEFORE admission,
// so the normal signal, pedestrian and vehicle checks use its true hull.
export function campusEntry(berths,car,body){
 if(body?.level!=='surface'||body.halfWidth<29||car.axis!==0||car.d!==-1||!/^h[0-9]/.test(car.route))return car;
 const q=berths.find(b=>b.campusNorthwest&&Math.abs(car.y-b.y-40)<1&&
  Math.abs(body.x-body.halfLength-b.x-322)<24);
 return q?{...car,y:q.y+43}:car;
}
