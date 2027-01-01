// Pure owner-build adapter. Does not edit site/, install an endpoint,
// change the original registry, or write any player's vehicle book.
const host=`
const familyLink=bindFamilyRoad({
 scope(){
  const data=society?.tradeSnapshot(),scope=society?.visualReturnScope();
  return world63OwnerPlay&&national&&mapEntryPainted&&!document.hidden&&!motionModalActive()&&
   society?.live()&&!society.sessionRejected()&&scope&&scope===visualScope&&data?.visualReturnScope===scope&&
   data?.me&&!data.preview&&!data.paused&&!data.me.deceased&&!data.me.suspended?scope:null;
 },
 enter(p,model,restoring){
  if(!this.scope()||familyMounted||!stableStreetView(society.tradeSnapshot())||busWait||autoTrip||trainRide||
    streetTramRide||roadTrip||nextRegisteredRoad||registeredPickupPending||registeredParkingPending||
    drivingRegistered||registeredFootPending||parking||path.length||walkingMarch||perspective||
    !Number.isSafeInteger(model)||!cars[model]||specialPermit(model)||hijackedCar&&!hijackedCar.parked)return false;
  const style=cars[model][4],dims=models[style],anchor={x:p.x,y:p.y,heading:p.angle};
  if(!dims||!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||!Number.isFinite(p.angle)||
   !world.at(p.x,p.y)||!clearDriveHull(world,dims,p.x,p.y,p.angle))return false;
  if(!restoring&&!vehicleDoor(anchor,x,y,pickupGuard(model)))return false;
  const hull=localRoadBody({...p,style});
  if(!hull||roadBodies.some(b=>b&&b.level===hull.level&&stationaryRoadOverlap(hull,b)))return false;
  familyMounted={book:garage,from:restoring?null:[x,y]};
  garage={selected:model,paint:paintFor(garage,model),distance:0,parked:null};
  familyHold=true;registeredFootMode=false;setWaypoint(null);
  x=p.x;y=p.y;heading=bodyYaw=p.angle;laneYaw=0;
  destinations();applyVehicleDashboard(true,false);
  canvas.dataset.familyDrive='checking';
  $('operate').hidden=true;
  $('vehicle').textContent='家庭用车';
  tell(restoring?'已核对家庭车辆，正在恢复驾驶。':'正在核对驾驶位置。');
  return true;
 },
 exit(point){
  if(!familyMounted)return false;
  const foot=point??familyMounted.from;
  if(!foot||!foot.every(Number.isFinite)||Math.hypot(foot[0]-x,foot[1]-y)>96||
   !walkable(foot[0],foot[1],0))return false;
  garage=familyMounted.book;familyMounted=null;familyHold=false;
  [x,y]=foot;lastSafeStreet={x,y};visualChanged=true;
  destinations();applyVehicleDashboard(false,false);delete canvas.dataset.familyDrive;
  tell(point?'家庭车辆已在当前车位停好。':'尚未出发，已回到原车门。');
  void online.refresh();
  return true;
 },
 pose:()=>({x:Math.round(x),y:Math.round(y),angle:bodyYaw}),
 stopped:()=>car&&!!familyMounted&&!parking&&Math.abs(throttle)<.5,
 accept(){if(familyMounted)familyAckAt=performance.now()},
 hold(frozen){
  if(!familyMounted)return;
  familyHold=frozen;
  if(frozen){stopParking();clearInput()}else this.accept();
  canvas.dataset.familyDrive=frozen?'checking':'driving';
 },
 refresh:()=>online.refresh(),withSample:run=>online.withFamilySample(run),tell:m=>tell(m)
});
`;
const serial=`
 function withFamilySample(action){
  const run=chain.then(async()=>{
   if(!await refreshOnce())throw Error('当前位置尚未核验');
   return action();
  });
  chain=run.catch(()=>{});
  return run;
 }
`;
const required=(v,label)=>{if(!v)throw Error('家庭驾驶入口未组装 '+label)};
// Only the transport adapter is shared between the historical and current
// official network signatures. Keep the new reverse-moving and platform
// presence predicates in their original argument positions.
export function composeFamilyVehicleNetwork(network,replace){
 const signatures=[
  'export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null){',
  'export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){'
 ];
 const found=signatures.filter(s=>network.split(s).length===2);
 required(found.length===1,'位置接口签名');
 network=replace(network,found[0],found[0].slice(0,-2)+',beforeSample=null){');
 network=replace(network,'  const sample=position(),sent=performance.now(),scope=currentScope();',
  '  if(beforeSample&&!(await beforeSample()))return false;\n  const sample=position(),sent=performance.now(),scope=currentScope();');
 network=replace(network,'   onTraffic?.(result);',
  '   if(beforeSample){await onTraffic?.(result,sample);if(ticket!==sequence||document.hidden||currentScope()!==scope)return false;}else onTraffic?.(result);');
 network=replace(network,' function walkingFresh(maxAge=4000){',serial+' function walkingFresh(maxAge=4000){');
 network=replace(network,'  refresh,walkingFresh,confirmedFooting,','  refresh,withFamilySample,walkingFresh,confirmedFooting,');
 return network;
}
export function mapLinkAssets(next,tag,replace){
 const city='/city2d.js',soc='/city2d-society.js',online='/city2d-online.js';
 let src=next.get(city),ui=next.get(soc),network=next.get(online);
 required(src&&ui&&network,'地图依赖不完整');
 const path='./world63-family-mobility-maplink-client.mjs?v='+tag;
 ui="import {familyRoad} from '"+path+"';\n"+replace(ui,'mountFamilyConsole(node,{onChange:',
  'mountFamilyConsole(node,{road:familyRoad(),onChange:');
 network=composeFamilyVehicleNetwork(network,replace);
 const onlineImport=src.match(/\.\/city2d-online\.js\?v=[^'"\s<>]+/g);
 required(onlineImport?.length===1,'位置接口');
 src="import {bindFamilyRoad} from '"+path+"';\n"+replace(src,onlineImport[0],onlineImport[0]+'-'+tag);
 const edit=(old,code)=>{src=replace(src,old,code)};
 const after=(old,code)=>edit(old,old+'\n'+code);
 const before=(old,code)=>edit(old,code+'\n'+old);
 before('let car=false,throttle=0,heading=0,wheelTurn=0,running=false,air=-1000,trail=[],friend=null,job=null;',
  'let familyMounted=null,familyHold=false,familyAckAt=0;');
 edit('const garage=book.garage??=', 'let garage=book.garage??=');
 // Use exactly the original controls on both paths. The shared path keeps
 // its own title, parking, highway transitions and saveBook() unchanged.
 const begin='  streetTransmission.reset();streetControlBrake=false;resetRamp();bodyYaw=heading;reverse=false;wheelTurn=0;';
 const end='  if(!on){registeredParkingReady=null;registeredPickupPermit=null;void online?.refresh?.()}';
 required(src.split(begin).length===2&&src.split(end).length===2&&src.indexOf(begin)<src.indexOf(end),'原车控');
 const dashboard=src.slice(src.indexOf(begin),src.indexOf(end));
 edit(dashboard,'  applyVehicleDashboard(on,legacyParkingUnverified);\n');
 before('function setCar(on,direction=0,revoked=false,confirmed=false){',
  'function applyVehicleDashboard(on,legacyParkingUnverified){\n'+dashboard+'}');
 after('function setCar(on,direction=0,revoked=false,confirmed=false){',
  " if(familyMounted){tell('请停稳后进入车队 → 家庭车辆 → 用车，确认停放。');return}");
 after('async function beginRoad(destination,finish=null,expressId=null){',
  " if(familyMounted){tell('请沿地图道路驾驶家庭车辆。');return}");
 after('function markRegisteredPickup(model){',
  " if(familyMounted){tell('请先停好家庭车辆。');return false}");
 edit('    if(registeredParkingPending){throttle=0;return}',
  '    if(registeredParkingPending||familyMounted&&(familyHold||performance.now()-familyAckAt>2000||!familyLink.active())){throttle=0;return}');
 edit('  if(car&&!society.canDrive(garage.selected)){','  if(car&&!familyMounted&&!society.canDrive(garage.selected)){');
 edit('driving:car&&!roadTrip&&!parking&&!reverse,parkingDriving:!!parkingTitle()',
  'driving:car&&!roadTrip&&(!!familyMounted||!parking&&!reverse),parkingDriving:!!parkingTitle()');
 edit('},result=>{\n dutyOrders=result.trafficOrders||[];',
  '},async(result,sample)=>{\n await familyLink.ack(sample,result);\n dutyOrders=result.trafficOrders||[];');
 edit('!!farmPresenceSite(sample),()=>society?.visualReturnScope());',
  '!!farmPresenceSite(sample),()=>society?.visualReturnScope(),()=>familyLink.beforeSample());');
 before("void online.refresh();\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden)void online.refresh()});",host);
 next.set(soc,ui);next.set(online,network);next.set(city,src);
}
