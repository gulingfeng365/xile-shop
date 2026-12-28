// One minute-by-minute interpretation for the Worker, district panel and
// single-file export. The export embeds these pure functions by value.
// Split riders from the original (unsorted) flow list once per selection.
export function streetSchedule(r){
  const groups=r.flows.map(f=>[...f,f[3]]);
  const busTimes=[];
  for(const [i,n,out,back] of r.rides??[]){
   groups[i][5]-=n;
   for(const leg of [out,back])if(leg[2]<leg[3])busTimes.push(leg[2]);
  }
  const stops=[...new Set(busTimes)].sort((a,b)=>a-b);
  const flows=groups.filter(f=>f[3]>0).sort((a,b)=>a[0]-b[0]||b[3]-a[3]);
  let last=1080,min=Infinity,max=0;
  for(const [,end,walk] of flows){
   min=Math.min(min,walk);max=Math.max(max,walk);
   last=Math.max(last,end+walk);
  }
  const [start,end,walk]=flows[0]??[480,720,30];
  const quick=[start-Math.ceil(walk/2),end+Math.floor(walk/2),r.visits?.[0]?.[0]??last];
  return {flows,stops,quick,min,max};
}

export function streetMotion(local,{flows,quick},m){
  const motion=[];
  let atWork=0,out=0,back=0,shopping=0;
  for(const [start,end,walk,n,dest,walkers] of flows){
   const group=['walk',start,end,walk,dest].join(':');
   if(m>=start&&m<end)atWork+=n;
   if(!walkers)continue;
   if(m>=start-walk&&m<start){
    out+=walkers;
    motion.push({group,n:walkers,direction:1,fraction:(m-start+walk)/walk});
   }
   if(m>=end&&m<end+walk){
    back+=walkers;
    motion.push({group,n:walkers,direction:-1,fraction:(end+walk-m)/walk});
   }
  }
  let entering=0,waiting=0,riding=0,leaving=0,early=0;
  const buses=new Map();
  for(const [i,n,outgoing,returning] of local.rides??[]){
   const [start,end]=local.flows[i];
   if(m<outgoing[0]||m>=returning[4]||m>=start&&m<end)continue;
   const direction=m<start?1:-1;
   const [depart,queue,board,alight,arrive]=direction===1?outgoing:returning;
   const pos=f=>direction===1?f:1-f;
   const pick=mode=>['ride',mode,board,alight].join(':');
   if(m<queue){
    entering+=n;
    motion.push({group:pick('enter'),n,direction,fraction:pos(.25*(m-depart)/(queue-depart))});
   }else if(m<board){
    waiting+=n;
    motion.push({group:pick('waiting'),n,direction,station:true,fraction:pos(.25)});
   }else if(m<alight){
    riding+=n;
    const key=[direction,board,alight].join('/');
    if(!buses.has(key))buses.set(key,{group:pick('bus'),n:0,direction,fraction:pos(.25+.5*(m-board)/(alight-board))});
    buses.get(key).n+=n;
   }else if(m<arrive){
    leaving+=n;
    motion.push({group:pick('exit'),n,direction,fraction:pos(.75+.25*(m-alight)/(arrive-alight))});
   }else early+=n;
  }
  const legacyWindow=m>=quick[2]&&m<quick[2]+60;
  for(const [start,n] of local.visits??[[quick[2],local.shoppers??0]]){
   if(m<start||m>=start+60||!n)continue;
   shopping+=n;
   const elapsed=m-start,walk=local.shopWalk??30;
   if(!walk||Math.min(elapsed,60-elapsed)>=walk)continue;
   motion.push({group:'shop:'+start,shop:true,n,direction:elapsed<30?1:-1,fraction:Math.min(elapsed,60-elapsed)/walk});
  }
  // A dinner order is distinct from a later pack pickup. Only the two
  // outside walks are visible. Restaurant head counts include companions.
  const meals={market:0,restaurant:0,community:0,courier:0};
  for(const [start,market,restaurant,community,orders,first] of local.mealVisits??[]){
   const elapsed=m-start;
   if(elapsed<0||elapsed>=60)continue;
   const distance=Math.min(elapsed,60-elapsed);
   if(distance<local.shopWalk){
    for(const [meal,n] of Object.entries({market,restaurant,community}))if(n){
     meals[meal]=n;
     motion.push({group:'meal:'+meal+':'+start,shop:true,meal,n,
      direction:elapsed<30?1:-1,fraction:distance/local.shopWalk});
    }
   }
   // The rider is on duty. No additional worker or customer is created.
   // Fraction 1 is the food counter, 0 the residential end of the street.
   const leg=elapsed%30,n=elapsed<30?first:orders-first;
   if(n){
    meals.courier=n;
    motion.push({group:'meal:courier:'+(m-leg),shop:true,meal:'courier',n,
     direction:leg<15?-1:1,fraction:Math.abs(leg-15)/15});
   }
  }
  return {atWork,out,back,shopping,...meals,entering,waiting,riding,leaving,early,motion,buses,legacyWindow};
}
