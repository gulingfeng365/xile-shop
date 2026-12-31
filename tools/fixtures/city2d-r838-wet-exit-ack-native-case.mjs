// Isolated exact active R838 client action functions, stubbed network receipts.
// No production calls. This tests the asynchronous client transition only.
export async function runWetExitRegression({cityBefore,cityAfter}){
 const eq=(a,b,msg)=>{if(a!==b)throw Error(msg+': '+a+' !== '+b)};
 const part=(src,start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a);if(a<0||b<0)throw Error('source slot');return src.slice(a,b)};
 function harness(src,scenario){
  const submit=part(src,'function currentWetVehicle(){','\nconst combatParkedVehicles=');
  const preflight=part(src,'function setCar(on,','\n let wetExit=null;')+'\n events.push({exit:confirmed,scope,key:drivingRegistered});car=false;\n}';
  return new Function('scenario',`
   let scope='role-A/gen5',drivingRegistered='title-A',car=true,waterCommandPending=false,throttle=12,x=12,y=34,bodyYaw=0,heading=0,laneYaw=0,wheelTurn=0;
   let registeredParkingPending=false,registeredParkingReady=null,world63OwnerPlay=true;
   const events=[],canvas={dataset:{}},garage={distance:0,selected:0};
   const title={plate:'virtual-A',purchased:100,model:1,waterIncident:{stage:'wading',revision:4,pose:{x:12,y:34,angle:0}}};
   let current=title;
   const registeredTitle=()=>({key:'title-A'}),parkingTitle=()=>null,specialPermit=()=>false;
   const tell=s=>events.push({notice:s});
   let calls=0,complete;
   const online={refresh:async()=>scenario!=='refresh-fail'};
   const society={tradeSnapshot:()=>({me:{caravan:current}}),visualReturnScope:()=>scope,compete:async ()=>{
    calls++;
    if(scenario==='reject')return {error:'state changed'};
    if(scenario==='timeout')throw Error('timeout');
    if(scenario==='change-scope')scope='role-B/gen1';
    if(scenario==='change-title')drivingRegistered='title-B';
    if(scenario==='parallel'){
     await new Promise(r=>{complete=r}); 
    }
    let next={...title,waterIncident:{...title.waterIncident,stage:'stalled',revision:5}};
    if(scenario==='bad-stage')next.waterIncident.stage='wading';
    if(scenario==='bad-revision')next.waterIncident.revision=4;
    if(scenario==='bad-plate')next.plate='other';
    if(scenario==='bad-generation')next.purchased=101;
    current=next;
    return {me:{caravan:next,history:['停机测试回执']}};
   }};
   ${submit}
   ${preflight}
   return {start:()=>setCar(false),resume:()=>complete?.(),state:()=>({car,events,calls,pending:waterCommandPending,scope,drivingRegistered,stage:current.waterIncident.stage})};
  `)(scenario);
 }
 const flush=async()=>{for(let i=0;i<16;i++)await Promise.resolve()};
 async function check(src,scenario){const h=harness(src,scenario);h.start();await flush();if(scenario==='parallel'){h.start();await flush();eq(h.state().calls,1,'duplicate blocked');h.resume();await flush()}return h.state()}
 const old=await check(cityBefore,'reject');eq(old.car,false,'old actual finally wrongly exits on failure');
 const rejected=[];
 for(const scenario of ['reject','timeout','refresh-fail','change-scope','change-title','bad-stage','bad-revision','bad-plate','bad-generation']){
  const p=await check(cityAfter,scenario);eq(p.car,true,scenario+' retains current car');eq(p.events.filter(x=>x.exit).length,0,scenario+' no confirmed exit');eq(p.pending,false,scenario+' pending cleared');rejected.push(scenario)
 }
 const normal=await check(cityAfter,'ok');eq(normal.car,false,'valid acknowledged stop allows exit');eq(normal.stage,'stalled','stalled receipt');eq(normal.calls,1,'one operation');
 const concurrent=await check(cityAfter,'parallel');eq(concurrent.car,false,'single valid result allows exit');eq(concurrent.calls,1,'concurrency single stop');
 return {oldFalseConfirmedExit:true,validStopExit:true,concurrentOneCall:true,rejected,formalWrites:0,isolatedClientOnly:true}
}
