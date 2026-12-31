 // Load the budget independently. Never replace the physical lookup or its controls.
 const areaDetails=document.createElement('details'),areaSummary=document.createElement('summary'),areaBody=document.createElement('div');
 areaDetails.id='localLivingCosts';
 areaSummary.textContent='本区房价与生活预算';
 areaSummary.style.cssText='cursor:pointer;color:#164f43;font-weight:700;padding:10px 0';
 areaDetails.append(areaSummary,areaBody);apartmentDetails.after(areaDetails);
 let areaRequest=0,areaTimer,areaPanel;
 const clearArea=()=>{
  areaRequest++;clearInterval(areaTimer);
  areaPanel?.dispose();areaPanel=null;areaBody.replaceChildren();
 };
 const closeArea=()=>{areaDetails.open=false;clearArea()};
 finder.addEventListener('close',closeArea);
 window.addEventListener('pagehide',closeArea);
 window.addEventListener('xile-npc-communication-scope',()=>{
  if(areaDetails.open&&society?.roleChangePending?.())closeArea()
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)closeArea()});
 areaDetails.addEventListener('toggle',async()=>{
  clearArea();
  if(!areaDetails.open||!finder.open)return;
  // Capture the account/lifetime BEFORE loading. An older promise or timer
  // must never affect a later opening, even if its import failed.
  const request=areaRequest,scope=society?.visualReturnScope();
  let origin;
  const locate=()=>{
   const point=finderWorldPoint();
   if(!point||!point.every(Number.isFinite))return null;
   const [u,v]=point;
   if(origin&&origin.point[0]===u&&origin.point[1]===v)return origin;
   const tile=world.at(u,v);
   if(!tile||tile.water||tile.lake||tile.area==='境外水域')return null;
   return {point:[u,v],district:ruralDistrictAtKm(ruralProject(u,v)),
    rural:!!(tile.rural||tile.wilderness||tile.ruralHousingCandidate||tile.ruralParcelCandidate)};
  };
  const active=()=>{
   if(request!==areaRequest)return false;
   if(!finder.open||!areaDetails.open||document.hidden||society?.sessionRejected()||society?.roleChangePending?.()||scope!==society?.visualReturnScope()){
    closeArea();return false;
   }
   const here=origin&&locate();
   if(origin&&(here?.district!==origin.district||here?.rural!==origin.rural)){
    closeArea();return false;
   }
   return true;
  };
  const failed=()=>{
   if(request!==areaRequest)return;
   clearArea();
   areaBody.textContent='暂时无法读取本区行情，合上后重新打开可重试。';
  };
  try{
   if(!active())return;
   areaBody.textContent='正在读取片区行情…';
   const {mountAreaBudget,cityOffers}=await import('./city2d-area-budget.js?v=budget-47dde2be3ce0');
   if(!active())return;
   origin=locate();
   const panel=mountAreaBudget(areaBody,{cityNames,services:{schools,address,originY},locate,active,
    search(term){
     closeArea();
     resetDestinationSearch(term);
     const input=$('findMapDestination');input?.focus({preventScroll:true});
     input?.scrollIntoView({block:'nearest'});
    }
   });
   if(!panel)return;
   areaPanel=panel;
   let previous=null,requested=false;
   const updateMarket=()=>{
    try{
     if(!active())return;
     const packet=society?.tradeSnapshot();
     const ready=typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&!society.visualReturnPending()&&
      society.live()&&packet?.me&&packet.preview===false&&packet.paused===false&&packet.trafficClock?.paused===false&&
      (society.budgetReadReady===undefined||society.budgetReadReady()===true);
     const latest=ready&&packet.readOnly===true&&packet.visualReturnScope===scope&&
      Number.isSafeInteger(packet.worldVersion)&&packet.worldVersion>0?packet:null;
     // A write receipt has no read scope. Request at most one ordinary GET
     // per opening. Never render the promise result or replay the command.
     if(ready&&!requested&&packet.readOnly==null&&packet.visualReturnScope==null&&typeof society.refreshResidents==='function'){
      requested=true;
      void Promise.resolve(society.refreshResidents()).catch(()=>{});
     }
     if(latest===previous)return;
     previous=latest;
     panel.refresh(latest?cityOffers(panel.city,wards,latest.homeMarket,latest.firms?.[panel.city*12+6],true):undefined);
    }catch{failed()}
   };
   areaTimer=setInterval(updateMarket,500);
   updateMarket();
  }catch{failed()}
 });
