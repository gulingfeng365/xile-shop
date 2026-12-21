Warning: truncated output (original token count: 120699)
Total output lines: 8795

import {misplacedRailArrival,transitCabinLocation} from './city2d-rail-resume.js';
import {schools} from './city2d-schools.js';
import {busFinderIdentity,civicDestination,destinationAccess,rentalDoorAccess,destinationSurveyCells,destinationSearchTerm,searchDestinations,nearbyDestinations,usableDestination,destinationDistanceLabel,unboardedTripCaption,walkShortcutIds,bulkTransitModes} from './city2d-destination-search.js';
import {savePlatformWait,takePlatformWait,clearMetroWalk,rememberMetroWalk,resumeMetroWalk,metro2Name,metro2Stops,metro2Gate,metro2SampleAtMotion,installSilverMetro2Entrance,metro2AutoJourney} from './city2d-corridors.js';
import {createCoastFerry,coastFerryStops,coastFerryWater,coastSea,coastDeck,nearCoastFerry,paintCoastFerry,planCoastAutoTrip,coastBerthVisible,coastArrival,coastAutoBoard} from './city2d-coast-ferry.js';
import {apricotBoardingState,stampApricotBoarding,confirmedBusResumePhase,busSeatScope,armBusClockRetry,createBusVisualContinuity} from './city2d-bus-continuation.js';
import {regionalGapCityBusSpecs,districtBusNetwork,districtSpokes} from './city2d-city-bus-regional-gap.js';
import {apricotShortBus,apricotShortSpecs} from './city2d-apricot-short-bus.js';
import {regionalCityBuses,registerRegionalStops,regionalFirstRelease,regionalSeparatedRelease,interlineDistricts} from './city2d-regional-bus.js';
import {northeastCivicBusSpecs} from './city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from './city2d-city-bus-southwest.js';
import {southCityBusSpecs} from './city2d-city-bus-south.js';
import {westCityBusSpecs} from './city2d-city-bus-west.js';
import {flightGate} from './city2d-aviation.js';
import {civicFeeder,civicFeederRegistry} from './city2d-apricot-civic-bus.js';
import {civicFeederPhasePolicy} from './city2d-apricot-civic-geometry.js';
import {interlinedCityBus,qingheSpecs,linkDistrict} from './city2d-interlined-bus.js';
import {apricotBus,apricotBusAt,apricotBusNextArrival,apricotSixSurvey,resolveSurveyedBusCurb,surveyedBusCurbPaint,
 silverRightBus,silverRightBusSurvey,silverRightWalkFor,silverRightApproachWait,silverRightRunAt,silverRightNextArrival,silverRightArrival} from './city2d-physical-bus.js';
import {federalAvenueBus} from './city2d-federal-bus.js';
import {campusFederalBus,campusFederalWalkLimit} from './city2d-campus-federal-bus.js';
import {xuelinBus,xuelinCivicBusRegistry,isXuelinFinderStop} from './city2d-xuelin-bus.js';
import {silverBusAt,silverBusStops,currentTripPlanner,walkingConnectionDistance,longWalkingConnection,nextProvenWalkingChunk,verifyBusConnector,verifyBusContinuation,publicTripModes} from './city2d-traffic-clock.js';
import {twoWheelTypes,twoWheelProps,createTwoWheelRack,cycleCanMount,cycleAccessPoint,advanceCycle,cycleCanDismount,drawTwoWheel} from './city2d-two-wheel.js';
import {activeCounterTitle,activeDepotTitle,ownerVehiclePlate,registeredParkedLocations} from './city2d-depot-title.js';
import {chooseRegisteredDepotBay,freightApron,freightPickupCounter} from './city2d-depot-bays.js';
import {lightModes,vehicleLights} from './city2d-vehicle-lights.js';
import {screenBearing,walkingSegmentBearing} from './city2d-waypoint.js';
import {walkingOverlaySuspends,pocketFootRoute,pocketModalOpen,navigationFrameSlot,journeyGuide,frontageWalk,outwardFootSegment,nextFootSegment,findFootPath,roadsideWalkingPath,streetMovementInput,footGait} from './city2d-journey-guide.js';
import {createPathBudget,UI_PATH_SLICE_MS} from './city2d-path-budget.js';
import {createGunshotPanic} from './city2d-traffic-panic.js';
import {applyImpactVitals,createImpactTracker,impactCaption,knockbackPerson,recoverImpactActor,vehiclePersonOverlap,IMPACT_CRAWL_SPEED} from './city2d-vehicle-impact.js';
import {createRobberyMemory,nearbyCarjackTarget,nearbyRobberyTarget,resolveCarjack,resolveRobbery} from './city2d-street-actions.js';
import {sampleNpcStreetMobility,hijackSeatPose,tramPose,sidewalkSafeFromTraffic,isSpecialStreetShape,npcCarFootprint} from './city2d-npc-street-mobility.js';
import {applyStreetHit,createStreetCombatState,hitPartAlongShot,raycastStreetHit,streetCombatView,streetWeaponDamage} from './city2d-street-combat.js';
import {weaponClassOf} from './city2d-gear-catalog.js';
import {autoNavElapsedSeconds,integrateElapsedSteps} from './city2d-auto-nav-progress.js';
import {rideClockPhase,boardedBusShouldAlight,boardedAlightPoint,persistBoardedRide,readBoardedRide,clearBoardedRide,restoreBoardedRide} from './city2d-bus-ride-resume.js';
import {clearDriveHull,sweptDriveGround,easingDriveHull,approachDriveFixture,driveSurface,driveSurfaceSpeed,vehicleDoor,pickupDoorPoint} from './city2d-drive-ground.js';
import {outdoorFarmTrial,inOutdoorFarmTrial,farmPresenceSite} from './city2d-farm-sites.js';
import {farmCropStage,drawFarmCrop} from './city2d-farm-visual.js';
import {saveBusQueue,takeBusQueue,saveWalkIntent,takeWalkIntent,visualReturnMemory,streetReentryStatus,preferLocalPose,originPose} from './city2d-visual-return.js';
import {drawCameras} from './city2d-road-camera.js';
import {crossing,installation,instruction,vanPosition,departure} from './city2d-junction.js';
import {streetDesk} from './city2d-traffic-desk.js';
let dutyOrders=[];
import {activeAssembly,nearAssembly,marchers,marchPoint,placard,assemblyBounds,attendance} from './city2d-associations.js';
import {stacks,libraryPanel,libraryFloor,libraryTable,librarySpread,tableReader,paintLibraryReadingBook} from './city2d-reading.js';
import {residentProfile,profileLine,showHeights,crown} from './city2d-avatar.js';
import {cartAgent,cartBay,counters as marketStands} from './city2d-market.js';
import {replay} from './city2d-replay.js';
import {workPanel} from './city2d-works.js';
import {drawStall,closeStall} from './city2d-stalls.js';
import {coreX,coreY,blockCoords} from './city2d-grid.js';
import {silverRightStationAt} from './city2d-physical-bus.js';
import {approach,stopPanel,motorway,drive as driveRoad,paintRoad,roadLabel,verifiedRoadMouth,roadMotion,passGate,roadAccount,expressLinks} from './city2d-highway.js';
import {availableTopics,streetInvite} from './city2d-life.js';
import {directoryPanel,landmarks} from './city2d-institutions.js';
import {shopCounter,shopDoorNotice,similarShopDestinations,sunnyMallFloor,sunnyShowcase,showcaseLight,paintSunnyShowcaseLight} from './city2d-enterprise.js';
import {byDoor,districtSites,builds} from './city2d-development.js';
import {nearestSeat,travelKm,streetPoint,inland} from './city2d-nation.js';
import {land,routes as aerialRoads,seats} from './city2d-nation-data.js';
import {national,kilometres,metresFor,kmh,cruiseKmh} from './city2d-grid.js';
import {capitals,cityNames,wilds} from './city2d-cities.js';
import {streetSurface as railStreet,pedestrianRoadPlace,surveyedCurbExit} from './city2d-streets.js';
import {railAxes,stationing,railProfile,coveredAt,hasOrdinaryRail,ordinaryRailGate} from './city2d-hubs.js';
import {g102CabinCarryPace,g102LuggageCarrying,g102NearbyWindow,g102WindowCamera,isG102CabinLeg,nextG102CabinYaw} from './city2d-g102-cabin.js';
import {flyover,stationSign,cabinScene,g102WindowFrame,g102WindowDark,terminalHall,terminalGuideSign,terminalWayfinding,terminalAccessStatus,hasTerminalGuide,cabFraming,followTrain,paintAlignment,tunnelRide,deckHeight,projectedHeight} from './city2d-terminal.js';
import {hobbies,activeHobby,favorite,drawHobby} from './city2d-leisure.js';
import {errandChoice,fillScene,roomTile,identity,locate,nearbyRoutineReply,invalidateRoutines,npcSceneSample} from './city2d-routine.js';
import {confinement,custodyHoldsMovement,detention,detentionReleaseStop,detentionRoom,inCustody,nearestStreetFallback} from './city2d-law.js';
import {drawCombatBars,drawFloatingCombatText,hitLocationLabel} from './city2d-combat-fx.js';
import {armoryUI} from './city2d-armory-ui.js?v=r75';
import {catalogItem,isArmoredVehicle} from './city2d-gear-catalog.js';
import {combatVehicleFleetIndex,ownedCombatVehicles} from './city2d-combat-vehicles.js';
import {chooseCombatVehicleBay,combatParkLabel,combatParkingKey} from './city2d-combat-parking.js';
import {hasWalkingGuide,walkingRouteHint,suppressPassByPrompt,southFronts,blocker,projectileBlocker,reachableStreetBench,streetBenchPosture,lakeFooting,lakePace,lakeReturnPoint,streetStops as coreStops,inside,metroRidersAt,shopStaff,trees,terminalAccessCounter} from './city2d-geometry.js';
import {market,nearMarket,officerAt} from './city2d-armory.js?v=r75';
import {createPoliceMotionTracker,drawPoliceHeldWeapon,policeOfficerVisual,policePerspectivePerson} from './city2d-police-visual.js';
import {seat,lessonState,classmates,drawPencil,reactInClass,windowFoot} from './city2d-lesson.js';
import {quay} from './city2d-quay.js';
import {errands} from './city2d-trades.js';
import {upright as stand,screenLift,coversPerson,groundPitch,createDrivingLook} from './city2d-projection.js';
import {sport} from './city2d-sport.js';
import {camera,rotate,streetBearing,wrap,streetscape,hitFace} from './city2d-orbit.js';
import {pickup} from './city2d-escort.js';
import {streetResponse,streetScene} from './city2d-incident.js';
import {avenues,rail,express,pavement,railClock} from './city2d-corridors.js';
import {paintFor,liveryFor,paintNames} from './city2d-fleet.js';
import {catalog,workingKits} from './city2d-catalog.js';
import {tunnelView} from './city2d-network.js';
import {tramCab,peerTram} from './city2d-cab.js';
let cab,perspective,trainRide,passage,drawingLandscape=false;
const policeMotion=createPoliceMotionTracker();
const exterior=()=>trainRide&&!canvas.dataset.cabin;
import {drawElevation,floorLabel,skylineReach,towerExtent} from './city2d-towers.js';
import {boulevard,bridgePoint,footbridge,subwayScene} from './city2d-boulevard.js';
import {advanceFootbridge,footbridgeRoute,footbridgeEntryReady} from './city2d-footbridge-nav.js';
import {roadDetails,arterialHalf,rampPlan,rampPoint} from './city2d-network.js';
import {parkingBays,onRoad,followLane,throughLane,drawStreetLight,streetLightPoints} from './city2d-streets.js';
import {models,beams,transitVehicle,tramGroundBody,tramLength} from './city2d-vehicles.js';
const manageQueues=junctionTraffic();
import {flows,drawTraffic,visibleStreetBusBoarding,streetBusStandingPoint,ordinaryApproachGuard,responseTraffic,junctionTraffic,roadVehicleFootprint,busOcclusionBounds,pedestrianVehicleBlocked,roadVehicleContact,stationaryRoadOverlap,createRoadClearance,createRoadContactEpisodes,inspectableRoadVehicle} from './city2d-traffic.js';
import {createAmbientMotion,createTransitPriority} from './city2d-ambient-motion.js';
import {pocket,renderItem,installCompactMapTools,installWorld63Phone} from './city2d-pocket.js';
import {readStickGeometry,stickFromDelta,installStickViewportSync,installCompactMapSpace} from './city2d-map-hud.js';
import {bindSceneCondition} from './city2d-scene-condition.js';
let gear;
import {everyday,cabinet,parcel} from './city2d-everyday.js';
import {wards,villages,apartment} from './city2d-atlas.js';
import {address,frontage,counters,industries as products} from './city2d-jobs.js';
import {neighborhood,closeDialog,bindDialogDismiss,closeMapDialogs,createGearResumeCache} from './city2d-online.js';
import {dockLegacyRailConfirmation,cars,colors,lines as transportLines,stops as transportStops,transitPlatformKind,tramPlatformAnchor,transport} from './city2d-transit.js?v=r71';
import {connect} from './city2d-society.js';
let weather=[],society,development={},companyList=[],streetEvents=[];
function applyMeetings(){
 if(!world)return;
 for(const e of streetEvents){
  const tile=world.at(e.i*width,originY(e.j));
  const id='event-'+e.id;
  if(tile.stops[id])continue;
  const host=tile.lots[e.sector%2];
  const u=host.u+(e.sector%2?78:-78),v=host.v+38;
  e.x=tile.x+u;e.y=tile.y+v;
  const box=[u-46,v-24,92,28];
  tile.boxes.push(box);e.box=box;
  tile.stops[id]=street[id]=[e.x,e.y+26,e.title,'参与'+e.title,[e.x-47,e.y-90,94,94]];
  locNames[id]=e.title;guideLines[id]='找'+e.contact+'了解情况。'
 }
}
function refreshMeetings(projects){
 const current=projects.filter(e=>!e.finished);
 const unchanged=current.length===streetEvents.length&&current.every((p,n)=>p.id===streetEvents[n].id);
 if(unchanged){
  current.forEach((p,n)=>Object.assign(streetEvents[n],p));
  applyMeetings();return
 }
 for(const e of streetEvents){
  const tile=world.at(e.i*width,originY(e.j)),id='event-'+e.id;
  tile.boxes=tile.boxes.filter(b=>b!==e.box);
  delete tile.stops[id];delete street[id];delete locNames[id];delete guideLines[id];
  if(nav===id){nav='';path=[]}
 }
 streetEvents=current.map(p=>({...p,...address(p.city,p.sector)}));
 // The workplace and project each have their own stable ID.
 current.forEach((p,n)=>streetEvents[n].id=p.id);
 applyMeetings();
 if(!indoor()){destinations();refresh()}
}
import {expand,districts,across,deep,speed} from './city2d-roam.js?v=r71';
import {superWalkPaces,sweepOwnerSteps} from './city2d-super-walk.js';
import {observers,speech,incidentSignal} from './city2d-witness.js?v=r75';
const witnesses=observers();
import {outsideCrowd,indoorCrowd,rosterPeople} from './city2d-crowd.js?v=r71';
import {frontStamp,treeStamp,weatherLayer,reliefPost,streetMeeting,cityBackdrops,figure,upperRoom,motor,animateBlock,raceGate,shelves,blockArt,lobby,furniture,detentionArt} from '/city2d-art.js?v=r71';
import {region,simulate,services,width,height,column,row,originY} from './city2d-region.js?v=r71';

const world63ReadOnly=document.body.hasAttribute('data-world63-auth-readonly');
const world63OwnerPlay=document.body.hasAttribute('data-world63-owner-play');
const coastPilotEnabled=world63OwnerPlay&&document.body.hasAttribute('data-world63-coast-pilot');
let coastService=null,coastRide=null,coastRendered=null;
const mapEntryStarted=world63OwnerPlay?performance.now():0;
let mapEntryPainted=!world63OwnerPlay;
const world63FixturePlay=document.body.hasAttribute('data-world63-fixture-play');
const world63ScopedPlay=world63FixturePlay||world63OwnerPlay;
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
const updateSceneCondition=bindSceneCondition($('world63Condition'));
// The map tracks walking coordinates only. Linked venues own their operations.
const clerk={uid:'NPC-150',name:'乔粒',role:'理货员',key:'desk'},
  manager={uid:'NPC-148',name:'周栗',role:'值班店长',key:'manager'},
  customer={uid:'NPC-001',name:'岚见',role:'常客',key:'customer'};
const residents={desk:clerk,manager,customer};
let talkTo=()=>{};
let locationId='street',bridgeRide,metro,bridgeApproach;
const inMetro=()=>locationId.startsWith('metro-');
const inDetention=()=>locationId.startsWith('detention-');
const indoor=()=>!drawingLandscape&&locationId!=='street';
let room,roomArt,city,world,officialHomeBuild,rentalEntryFoot,officialHomeRead=null;
const cache=new Map(),grounds=new Map();
// One screen-sized ground layer, captured only when the camera settles.
// The source canvases themselves serve as invalidation keys for rebuilding.
const groundFrame=document.createElement('canvas');
let priorView='',groundView='',groundSources=[];
const here=()=>locationId,inStore=()=>locationId==='shop';
const updateDesk=streetDesk(canvas.parentElement,async op=>{
 const response=await society.compete({type:'traffic',op});
 if(response?.trafficOrders)dutyOrders=response.trafficOrders;
 tell(response?.error||response?.me?.history[0]||'勤务正在同步，请稍后再试')
});
const tell=s=>{$('status').textContent=s};
const street={...coreStops};
const store={
  shelf:[180,190,'货架','看商品',shelves[0]],
  desk:[640,400,'服务台','找'+clerk.name+'聊聊',shelves[6]],
  manager:[300,460,'周栗','找周栗聊聊',[279,348,43,73]],
  customer:[510,230,'岚见','找岚见聊聊',[479,130,43,72]],
  exit:[420,490,'出口','走出超市',[341,495,158,60]]
};
const npc=shopStaff.map(([x,y],i)=>[x,y,[clerk,manager,customer][i],['#347554','#436790','#ab5949'][i]]);
function walkable(x,y,i=+indoor()){
 if(i&&officialHomeBuild&&officialHomeBuild.room===room)return officialHomeBuild.view.canWalk(x,y);
 if(!i&&coastService&&nearCoastFerry(x,y)){
  if(coastFerryWater(x,y))return false;
  if(coastSea(x,y))return coastDeck(x,y);
 }
 return !blocker(i?roomKey():'street',x,y,world,true);
}
const pois=()=>inStore()?store:indoor()?room:street;
const local=()=>indoor()?pois():world.at(x,y).stops;
let x=coreX+160,y=coreY+200,nav='',path=[],dir=0,phase=0,zoom=1,last=0,stick=[0,0],stickPointer=null;
let ownerAk47Pulse=null;
const down=new Set();
let curbEgressPath=null;
const cycleRack=world63FixturePlay?createTwoWheelRack(coreX,coreY):[];
let cycleRide=null;
const near=()=>{
 if(officialHomeBuild&&officialHomeBuild.room===room&&indoor())return officialHomeBuild.view.near(x,y);
 const points=pois(),keys=Object.keys(local());
 if(indoor()||!world63OwnerPlay)return keys.find(k=>Math.hypot(points[k][0]-x,points[k][1]-y)<29);
 // Nearby doors can share part of their interaction circles. Keep the
 // original order only for ties, never let a farther door steal the action.
 let best,distance=29;
 for(const key of keys){
  const point=points[key],d=Math.hypot(point[0]-x,point[1]-y);
  if(d<distance){best=key;distance=d}
 }
 return best
};
function target(){
  if(indoor())return inStore()?'desk':'service';
  if(!world.at(x,y).key)return 'shop';
  return near()||Object.keys(local())[0]
}
const back=cityBackdrops();
const modal=$('placeNote'),talk=$('npcTalk');
const sports=sport($('contest'),figure,async a=>{if(a.seat!=null)await online.refresh();return society.compete(a)});
let nearbyPerson,helping=false;
const assist=$('assist');
for(const button of assist.children)button.onclick=async()=>{
 if(helping||paused()||assist.hidden||button.hidden)return;
 helping=true;
 try{
  const result=await society.compete({type:'interveneRide',number:Number(assist.dataset.number),help:button.dataset.help});
  if(result?.me){
   const e=result.streetAlerts.find(r=>r.number===Number(assist.dataset.number));
   if(e)assist.dataset.done=[e.aid?'aid':'',e.team?'team':''].join(' ');
   tell(result.me.history[0])
  }else tell(result?.error||'正在同步，请稍后再试')
 }finally{helping=false}
};
function nearbyAid(scenes){
 const event=!paused()&&!car&&!cab&&!indoor()&&scenes.find(s=>s.tram&&
   ['driving','lastCall'].includes(s.e.stage)&&Math.hypot(s.x-x,s.y-y)<705&&
   society.sceneTime()<=(s.e.broadcastUntil??s.e.start+4500000))?.e;
 if(!event){assist.hidden=true;return}
 if(assist.dataset.number!==String(event.number)){
  assist.dataset.number=event.number;assist.dataset.done=''
 }
 for(const b of assist.children){
  b.disabled=helping;
  b.hidden=!!event[b.dataset.help]||assist.dataset.done.includes(b.dataset.help)
 }
 assist.hidden=[...assist.children].every(b=>b.hidden)
}
const helper=errands($('errand'),a=>society.compete(a),index=>{
 const target=address(Math.floor(index/12),index%12);
 const tile=world.at(target.i*width,originY(target.j));
 const point=tile.stops[target.id];
 if(indoor()){tell('请先出门，再查看送货路线。');return}
 if(Math.hypot(point[0]-x,point[1]-y)<4400&&!car)plan(target.id);
 else{
  setWaypoint({x:point[0],y:point[1],name:target.name});
  tell('已标记 '+target.name+'。可开车或用城市生活搭车。')
 }
},tell,()=>society.tradeSnapshot());
$('meet').onclick=()=>{if(!paused()&&nearbyPerson)greet(nearbyPerson)};
const paused=(allowPocketFoot=false,allowedPlaceNote=null)=>!mapEntryPainted||!!$('atelier')?.open||!!$('cycleMenu')?.open||!!$('autoTripApproval')?.open||!allowPocketFoot&&($('streetPhoneDialog').open||$('armory').open)||custodyHoldsMovement(society?.tradeSnapshot()?.me.armory?.case,society?.sceneTime())||!$('contest').hidden||!$("incident").hidden||!allowPocketFoot&&$("inventory").open||$("photo").open||($("transport").open&&!passage)||$("society").open||$("travel").open||$("fish").open||growth.open||worksDialog?.open||(modal.open&&allowedPlaceNote!==modal)||!!talk?.open;
const gearResume=createGearResumeCache({storage:()=>sessionStorage});
const gearScope=()=>society?.visualReturnScope()||society?.ownerSuperWalkScope()||null;
const gearHeld=()=>world63OwnerPlay&&gearResume.equipped(gearScope());
function syncGearResume(equipped=society?.ownerSuperWalkEquipped()===true||society?.ownerSuperWalkIntended()===true){
 const scope=gearScope();
 if(!world63OwnerPlay||!scope)return;
 if(equipped)gearResume.save(scope,true);
 else if(society?.ownerSuperWalkAllowed()===true)gearResume.save(scope,false);
}
function closeNavDialogs(){
 closeDialog($('travel'));
 closeDialog($('autoTripApproval'));
 closeDialog($('transport'));
 if(modal?.open)closeDialog(modal);
}
const locNames={home:'家门口',street:'银杏路',shop:'喜乐超市',shelf:'超市货架',school:'银杏中学',bank:'原耽银行',bus:'银杏路站',desk:'超市服务台',manager:'店长周栗',customer:'常客岚见',exit:'超市出口'};
const guideLines={home:'回家看看家人，或管理自己的住所。',school:'校内有教室和课外活动，右侧楼梯可以上楼。',bus:'去银杏路站查看交通信息。',bank:'前往原耽银行办理业务。',shop:'进店逛货架，或去服务台找乔粒。',desk:'到服务台和理货员乔粒聊聊。',manager:'找值班店长周栗聊聊。',customer:'和常来这里的岚见聊聊。',shelf:'打开超市，查看商品和价格。',exit:'走出超市，回到银杏路。'};
// Every route and every manual step use the same obstacle test. Grid edges are
// axis-aligned and validated at their midpoint. No teleport to the destination.
// A* expands only the visible route corridor, even on the regional grid.
function route(tx,ty,{maxNodes=Infinity,costAt=null,passable=walkable,cell=10,edgePassable=null,deadline=null}={}){
 return findFootPath([x,y],[tx,ty],{width:world.w,maxNodes,costAt,passable,cell,edgePassable,deadline});
}
function plan(k,tx,ty){
  if(paused()||bridgeRide)return;
  if(cycleRide){tell('请停稳下车，再步行。');return}
  if(watching)autoWalk=false;
  if(k)[tx,ty]=pois()[k];
  const mapWalk=world63OwnerPlay&&!indoor()&&Number.isFinite(tx)&&Number.isFinite(ty);
  if(mapWalk&&!car&&!cab&&!passage){
   transitGuide?.cancel();
   if(!walkable(tx,ty)){stop();tell('这里走不通，试试门口的空地。');return}
   guideWalkingDestination(k?(pois()[k][2]||'目的地'):'选定地点',tx,ty);return
  }
  if(!indoor()&&Math.hypot(tx-x,ty-y)>12000){
    tell(mapWalk?'目的地较远，已保留方向和距离，可沿指引步行或在交通里规划。':'路途较远，请用「远行」选附近车站。');return
  }
  if(car){setCar(false);if(car)return}
  if(!walkable(tx,ty)){tell('这里走不通，试试门口的空地。');return}
  nav=k;path=route(tx,ty);
  if(!path.length){nav='';tell('这条路暂时不通。')}
  else tell(k?'步行到'+pois()[k][2]+'，可随时手动转向。':'正在步行，方向键可接管。');
  refresh()
}
const buttons=new Map();
const oldStreet={...street};
const favorites=['plot-ginkgo-124','plot-ginkgo-003','plot-ginkgo-004','plot-ginkgo-008','plot-ginkgo-006','plot-ginkgo-242','入口','plot-ginkgo-241','plot-ginkgo-246'];
function rebuild(){
  if(car){setCar(false);if(car)return}city=simulate(0);world=region(city);cache.clear();grounds.clear();
  for(const k of Object.keys(street))delete street[k];
  Object.assign(street,oldStreet);world.at(coreX,coreY).stops=world63OwnerPlay?{...oldStreet}:oldStreet;
  function register(tile,add){
    for(const [id,point] of Object.entries(tile.stops)){
      if(!add){cache.delete(tile.key);grounds.delete(tile.key);delete street[id];delete locNames[id];delete guideLines[id];continue}
      street[id]=point;
      locNames[id]=id==='入口'?'湖畔公园':point[2];
      guideLines[id]=point[3]+'。'
    }
  }
  world.venues.set('school',southFronts[0]);
  for(const tile of world.tiles.values())if(tile.key)register(tile,true);
  expand(world,0,register);if(coastPilotEnabled)coastService=createCoastFerry(world);world.syncWorks(society?.tradeSnapshot()?.works);world.syncSites(development);
  if(world63OwnerPlay){
   const entry=installSilverMetro2Entrance(world,transportStops.get('银杏路'),(u,v)=>walkable(u,v,0));
   if(entry){
    street['metro-0']=entry;locNames['metro-0']='银杏路地铁站';
    guideLines['metro-0']='喜乐 2 号线，试运行至喜乐市政厅。';
   }
  }
  world.syncFronts(companyList);applyMeetings();world.at(x,y);
  lastPaint='';
}
const legacyWalkSelect=$('far');
const walkShortcuts=(nearby=[])=>walkShortcutIds(Object.keys(oldStreet),favorites,city.projects.slice(-2).map(p=>p.plotId),nearby);
function chooseRoute(){
  if(!legacyWalkSelect)return; // The formal map uses only the destination finder.
  legacyWalkSelect.replaceChildren(new Option('跨区步行…',''));
  for(const id of walkShortcuts())if(street[id])legacyWalkSelect.add(new Option(locNames[id],id));
}
if(legacyWalkSelect)legacyWalkSelect.onchange=e=>{
 if(e.target.value)plan(e.target.value);e.target.value='';canvas.focus({preventScroll:true})
};

function outdoorFarmNearby(){
 return national&&!indoor()&&!car&&!cab&&!passage&&!!(society?.tradeSnapshot()?.farmTrial?.outdoor||society?.officialFarm())&&
  inOutdoorFarmTrial({room:roomKey(),x,y});
}
function walkToOutdoorFarm(){
 if(inDetention()){tell('当前在羁押区。');return}
 if(indoor()){tell('请先走出建筑，室外示范田在原乡村步道旁。');return}
 if(paused()||passage||bridgeRide||cab)return;
 if(Math.hypot(x-outdoorFarmTrial.x,y-outdoorFarmTrial.y)>12000){
  if(world63OwnerPlay){guideWalkingDestination(outdoorFarmTrial.name,outdoorFarmTrial.x,outdoorFarmTrial.y);return}
  if(car){setCar(false);if(car)return}
  stop();clearInput();setWaypoint(null);
  const farm=address(outdoorFarmTrial.city,10);
  openTransit({name:'喜乐城农场 · 室外小麦示范田接驳',i:farm.i,j:farm.j,door:farm.id},'shuttle');return
 }
 plan('',outdoorFarmTrial.x,outdoorFarmTrial.y)
}
async function outdoorFarmDialog(){
 if(!outdoorFarmNearby()||paused()||path.length)return;
 stop();clearInput();
 const pending=await society.refreshResidents(),data=pending?.farmTrial?pending:society?.tradeSnapshot();
 if(!outdoorFarmNearby())return;
 if(!data?.farmTrial){
  const observed=society.officialFarm();
  if(!observed)return;
  const stage=observed.site===outdoorFarmTrial.id?farmCropStage(observed):null;
  $('title').textContent=outdoorFarmTrial.name+' · 只读';
  $('visit').hidden=true;$('visit').removeAttribute('href');
  $('rides').replaceChildren(button('返回田边',()=>modal.close()));
  const growth=stage==='ripe'?'本账号的记录显示小麦已成熟。':
   stage==='sprout'?'本账号记录的小麦刚出苗。':stage==='green'?'本账号记录的小麦正在生长。':
   observed.status==='unavailable'?'无法确认本账号的作物记录。':
   observed.status==='recorded'?'本账号的作物记录在农场一楼。':'本账号暂无室外作物记录。';
  $('body').textContent=growth+(observed.paused?' 世界时钟已暂停。':'')+' 正式地图暂不开放播种或收获。';
  modal.showModal();return
 }
 const trial=data.farmTrial,site=outdoorFarmTrial.id,crop=trial.plot;
 $('title').textContent=outdoorFarmTrial.name;
 $('visit').hidden=true;$('visit').removeAttribute('href');
 $('rides').replaceChildren();
 const here=crop&&trial.plotSite===site,ready=here&&crop.readyAt<=data.now;
 $('body').textContent=crop&&!here?'这一批种在农场一楼的展示台旁，需回原处收获。':
  here?(ready?'金黄色的麦穗已经成熟。':'小麦尚未成熟，可以关掉窗口看生长。'):
  '一份真实库存中的小麦可在这里播种，12 游戏分钟后回到同一地点收获。';
 if(!crop||here){
  const op=here?'harvest':'sow';
  const action=button(here?'收获室外小麦':'播种一份小麦',async()=>{
   action.disabled=true;
   await online.refresh();
   const result=await society.compete({type:'farmTrial',op,site});
   if(result?.me){modal.close();tell(result.me.history[0]);return}
   $('body').textContent=result?.error||'共享状态稍后再试。';
   action.disabled=false;
  });
  action.disabled=data.paused||(here?!ready:!trial.seed);
  $('rides').append(action);
 }
 $('rides').append(button('返回田边',()=>modal.close()));
 modal.showModal();
}
function destinations(){
  $('routes').hidden=indoor();
  $('bearing').hidden=indoor()||!waypoint;
  $('thumb').classList.toggle('inside',indoor());
  $('tools').hidden=inDetention();$('tools').classList.toggle('inside',indoor());$('task').hidden=indoor()||!job;
  $('tools').toggleAttribute('data-indoor-finder',canLookupFromRoom());
  $('places').replaceChildren();buttons.clear();
  // Outside map locations are available through Find a Place and direct
  // map taps. Keep room shortcuts and special nearby activities here.
  for(const [k,[,,name]] of (world63OwnerPlay&&!indoor()?[]:Object.entries(local()))){
    let b=document.createElement('button');b.textContent=name;b.dataset.place=k;b.setAttribute('aria-label','步行到'+name);b.onclick=()=>plan(k);buttons.set(k,b);$('places').append(b)
  }
  if(!indoor()&&national&&(society?.tradeSnapshot()?.farmTrial?.outdoor||society?.officialFarm())&&Math.hypot(outdoorFarmTrial.x-x,outdoorFarmTrial.y-y)<12000){
   const b=button(outdoorFarmTrial.name,()=>outdoorFarmNearby()?outdoorFarmDialog():walkToOutdoorFarm());
   b.dataset.place='farm-trial-outdoor';b.setAttribute('aria-label',outdoorFarmTrial.name);$('places').append(b)
  }
  $('places').hidden=world63OwnerPlay&&!$('places').children.length;
}
function refresh(){
  if(world63OwnerPlay&&indoor())syncStreetActions();
  const k=near(),point=nav||target(),guiding=hasWalkingGuide(world63OwnerPlay,waypoint);
  const canStopGuide=world63OwnerPlay&&!!waypoint?.transit;
  $('step').textContent=guiding?waypoint.name:(path.length&&!nav?'地图标记':locNames[point]);
  const tile=world.at(x,y);
  $('pin').textContent=indoor()&&!inStore()?locNames[here()]+' · '+floor+'F':locNames[k]||(!indoor()&&tile.key?(tile.area||'街区')+' '+(column(x)+1)+' · '+(y<0?'北'+(-row(y)):row(y)+1):locNames[here()]);
  $('routeMode').textContent=path.length?'正在步行':guiding?'步行导航':point===k?'已到达':world63OwnerPlay?'':'推荐目的地';
  $('routeIntro').textContent=walkingRouteHint({official:world63OwnerPlay,marker:waypoint,pathLength:path.length,namedPath:nav,localHint:guideLines[point]});
  $('guide').disabled=false;
  $('guide').textContent=canStopGuide?'停止导航':path.length?'停下':point===k?'互动':'带路';
  for(let [id,b] of buttons)b.classList.toggle('selected',id===(nav||k));
  const action=$('action');delete action.dataset.roadInspection;delete action.dataset.silverPlatform;action.disabled=!k||!!path.length;
  action.textContent=path.length?'步行中…':k?pois()[k][3]:'靠近入口互动';
  if(job&&k===job.id&&!indoor())action.textContent='交付委托';
  else if(k&&world63OwnerPlay&&!indoor()&&world.venues.get(k)?.closed&&
   shopDoorNotice(world.venues.get(k),k,companyList))action.textContent='查看店门告示';
  else if(k&&world63OwnerPlay&&!indoor()&&freightPickupCounter(world,k))action.textContent='查看提车办事点';
  streetInspectionAction(action,k);
  if(car){
    action.disabled=false;action.textContent='停车下车';
    $('guide').textContent='下车';$('routeMode').textContent='自由驾驶';
    $('routeIntro').textContent='方向键或摇杆驾驶，松开减速，空格刹车。'
  }
  if(outdoorFarmNearby())canvas.dataset.farmSite=outdoorFarmTrial.id;
  else if(canvas.dataset.farmSite)delete canvas.dataset.farmSite;
  canvas.dataset.location=here();canvas.dataset.near=k||'';canvas.dataset.route=path.length?'walking':'idle';
  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)
}
function stop(){path=[];nav='';refresh()}
function dialogAt(id){
  const bus=id==='bus'||id.startsWith('stop');
  const [msg,link,label]={
    service:indoor()&&!inStore()?[services[world.venues.get(here()).use][1]]:null,
    school:['校门外的银杏叶落了一地。公告栏目前没有开放报名的活动。'],
    home:['推开这扇门，回家看看。','/home','前往我的家 ↗'],
    bank:['开户、存取款和信用卡业务请到原耽银行办理。','/bank','进入原耽银行 ↗'],
    bus:[world63OwnerPlay?(id==='bus'?'这里是旧站牌。4 路东向改在北街南侧的右门站位上车。':'你在公交站。可查看本站班次与票务。'):'在地图内选择公交站点和换乘路线。'],
    shelf:['挑选商品或查看最新价格。','/shop#shop','逛超市 ↗']
  }[bus?'bus':id]||[world.venues.get(id)?.site?'工地已经围起，竣工后可进入。':'沿着木桥与风铃亭之间的湖岸散步。'];
  $('rides').replaceChildren();
  const routes={bus:'银杏路',stop1:'大学与医院',stop120:'东湖花市',stop121:'湖畔公园',stop122:'南湾客运站',stop2:'石桥街',stop4:'城东新街',stop1800:'郊野'};
  for(const project of city.projects.slice(-2)){
    const [u,v]=street[project.plotId];
    routes['stop'+world.at(u,v).key]=project.plotId.split('-').pop()+' 号地附近';
  }
  if(world63OwnerPlay&&id==='bus'){
   const entry=button('步行到4 路新站位',()=>requestSilverApproach(entry));
   $('rides').append(entry)
  }
  if(bus)$('rides').append(button(world63OwnerPlay?'找地点':'公交与换乘',()=>{modal.close();if(world63OwnerPlay)openDestinationFinder();else openTransit()}));
  if(bus&&!world63OwnerPlay)for(const k of Object.keys(routes)){
    if(k===id)continue;
    const button=document.createElement('button');
    button.textContent=routes[k];
    button.onclick=()=>{
     const [u,v]=street[k];modal.close();
     openTransit({name:routes[k],i:column(u),j:row(v),x:u,y:v},'shuttle')
    };
    $('rides').append(button);
  }
  $('title').textContent=locNames[id];$('body').textContent=msg;
  const v=$('visit');v.hidden=!link;if(link){v.href=link;v.textContent=label}else{v.removeAttribute('href');v.textContent=''}
  clearInput();modal.showModal()
}
modal.addEventListener('close',()=>{
 silverCurbWait.cancel();tell('回到'+locNames[here()]+'。');refresh()
});
// The camera follows the player at every magnification. No fit-world mode.
const fadeControl=$('facadeFade'),fadeKey='ginkgo.facadeFade.v1';
let fadeBuildings=true;
try{fadeBuildings=localStorage.getItem(fadeKey)!=='off'}catch{}
function showFadeChoice(){
 fadeControl.setAttribute('aria-pressed',String(fadeBuildings));
 fadeControl.querySelector('span').textContent=fadeBuildings?'开':'关'
}
showFadeChoice();
fadeControl.onclick=()=>{
 fadeBuildings=!fadeBuildings;showFadeChoice();lastPaint='';
 try{localStorage.setItem(fadeKey,fadeBuildings?'on':'off')}catch{}
};
const orbitDraw=streetscape({fade:()=>fadeBuildings,original:back.street,trees,treeStamp,frontStamp});
let yaw=0,railYawOffset=0,faces=[];
const flatTrainCabin=()=>indoor()&&!!canvas.dataset.cabin&&!!passage?.cabinYaw;
const angle=()=>flatTrainCabin()?passage.cabinYaw()*Math.PI/180:indoor()?0:streetBearing(yaw);
const worldViewport=canvas.closest('.world'),eye=$('eyeView'),eyeToggle=$('eyeToggle');
if(world63OwnerPlay)installCompactMapTools(worldViewport,$('tools'),$('mapToolsToggle'),$('inventory'));
const stickViewport=installStickViewportSync({
 world:worldViewport,stick:$('stick'),frame:worldViewport.closest('.frame'),doc:document,win:window,
 compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)')
});
if(world63ScopedPlay)installCompactMapSpace({
 main:worldViewport.closest('main'),directions:document.querySelector('.directions'),
 play:$('play'),keys:$('keys'),world:worldViewport,doc:document
});
function syncTouchKeysPanel(){
 const keys=$('keys');if(!keys)return;
 const touch=matchMedia('(pointer:coarse)').matches||matchMedia('(max-width:680px)').matches||matchMedia('(orientation:landscape) and (max-height:500px)').matches;
 keys.textContent=touch
  ?'点地图步行 · 拖动摇杆移动 · 点互动/动作 · 点上车或下车 · 点工具打开背包 · 点街坊交谈'
  :'长按重叠建筑选门口 · Q / C 旋转 · X 回正 · 方向键移动 · Shift 加速 · V 驾驶 · 空格跳跃 · E 互动 · 点街坊接委托';
}
syncTouchKeysPanel();
addEventListener('resize',syncTouchKeysPanel);
function compactDrivingDashboard({world,play,dashboard,reverse,media,doc}){
 if(!world||!play||!dashboard||!reverse)return null;
 const toggle=doc.createElement('button'),readout=doc.createElement('output');
 const anchor=doc.createComment('street dashboard');dashboard.before(anchor);
 dashboard.setAttribute('role','group');dashboard.setAttribute('aria-label','驾驶仪表与车控');
 toggle.id='dashboardExpand';toggle.type='button';toggle.hidden=true;
 toggle.setAttribute('aria-label','展开或收起车控');
 toggle.setAttribute('aria-controls','headlamp rampAssist parkAssist operate horn');
 toggle.textContent='车控';
 readout.id='mapDrivingReadout';readout.hidden=true;
 readout.setAttribute('aria-hidden','true');
 reverse.after(toggle);world.append(readout);
 let compact=false,expanded=false,running=false,inFlow=false;
 function draw(){
  toggle.hidden=!compact;
  toggle.setAttribute('aria-expanded',String(expanded));
  dashboard.toggleAttribute('data-compact-dashboard',compact);
  dashboard.toggleAttribute('data-controls-open',compact&&expanded);
  readout.hidden=!(running&&inFlow);
 }
 function place(){
  const previous=compact;
  compact=media.matches;
  inFlow=compact&&doc.fullscreenElement!==world;
  if(compact!==previous)expanded=false;
  const host=inFlow?play:world,focus=doc.activeElement;
  const moved=dashboard.parentElement!==host;
  if(moved){if(inFlow)play.prepend(dashboard);else anchor.after(dashboard)}
  draw();
  if(focus===toggle&&!compact)reverse.focus({preventScroll:true});
  else if(moved&&dashboard.contains(focus))focus.focus({preventScroll:true});
 }
 toggle.onclick=()=>{expanded=!expanded;draw()};
 media.addEventListener('change',place);
 doc.addEventListener('fullscreenchange',place);
 place();
 const speed=label=>{if(readout.textContent!==label)readout.textContent=label};
 return {speed,driving(on){
  running=on;expanded=false;if(on)speed('D · 0 km/h');draw()
 }};
}
const drivingDashboard=world63OwnerPlay?compactDrivingDashboard({world:worldViewport,play:$('play'),dashboard:$('dashboard'),
 reverse:$('reverse'),doc:document,media:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)')}):null;
function phoneWorldPresentation({frame,enter,leave,returnFocus,media,doc,notice}){
 let mode=null,pending=false;
 function show(next){
  mode=next;
  if(mode)frame.setAttribute('data-map-presentation',mode);
  else frame.removeAttribute('data-map-presentation');
  leave.hidden=!mode;
  leave.textContent=mode==='immersive'?'退出沉浸':'退出全屏';
  enter.hidden=!media.matches||!!mode;
  enter.disabled=pending;
 }
 const sync=()=>show(mode);
 const restoredFocus=()=>returnFocus.focus({preventScroll:true});
 async function open(){
  if(pending||mode||!media.matches||doc.fullscreenElement||doc.querySelector('dialog:modal'))return false;
  pending=true;sync();
  try{
   if(doc.fullscreenEnabled!==false&&frame.requestFullscreen){
    try{await frame.requestFullscreen()}catch{}
   }
   if(doc.fullscreenElement&&doc.fullscreenElement!==frame)return false;
   if(doc.fullscreenElement===frame)show('native');
   else{
    show('immersive');
    notice('浏览器未进入全屏，已切到页内沉浸。');
   }
   leave.focus({preventScroll:true});return true;
  }finally{pending=false;sync()}
 }
 async function exit(){
  if(pending||!mode)return false;
  if(mode==='native'&&doc.fullscreenElement===frame){
   try{await doc.exitFullscreen()}catch{notice('暂未退出浏览器全屏，请使用系统返回。');return false}
   if(doc.fullscreenElement===frame)return false;
  }
  // Browser exit may already have cleared the mode through its own event.
  if(mode){show(null);restoredFocus()}
  return true
 }
 media.addEventListener('change',sync);
 doc.addEventListener('fullscreenchange',()=>{
   if(mode==='native'&&doc.fullscreenElement!==frame){show(null);restoredFocus()}
  });
 doc.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||e.defaultPrevented||mode!=='immersive'||doc.fullscreenElement||doc.querySelector('dialog:modal'))return;
   e.preventDefault();exit()
  });
 enter.onclick=open;leave.onclick=exit;sync();
 return {native:()=>mode==='native'&&doc.fullscreenElement===frame};
}
let closeViewTools=()=>{},mapPresentation=null;
const worldFrame=worldViewport.closest('.frame');
if(world63OwnerPlay){
 const viewToggle=document.createElement('button');viewToggle.id='viewToolsToggle';viewToggle.type='button';
 viewToggle.textContent='视角';viewToggle.setAttribute('aria-label','地图视角设置');
 viewToggle.setAttribute('aria-controls','zoom orbit eyeToggle mapPresentationEnter');viewToggle.setAttribute('aria-expanded','false');
 $('zoom').before(viewToggle);
 const expanded=()=>worldViewport.hasAttribute('data-view-tools-open');
 const set=(open,focus=false)=>{
  worldViewport.toggleAttribute('data-view-tools-open',open);
  viewToggle.setAttribute('aria-expanded',String(open));
  if(open)worldViewport.dispatchEvent(new Event('map-view-tools-open'));
  if(focus&&viewToggle.getClientRects().length)viewToggle.focus({preventScroll:true});
 };
 closeViewTools=()=>set(false);
 worldViewport.addEventListener('rail-options-open',closeViewTools);
 viewToggle.onclick=()=>set(!expanded());
 if(worldFrame){
  const enter=document.createElement('button'),leave=document.createElement('button');
  enter.id='mapPresentationEnter';enter.type='button';enter.textContent='全屏游戏';enter.hidden=true;
  leave.id='mapPresentationExit';leave.type='button';leave.hidden=true;
  worldViewport.append(enter);worldFrame.append(leave);
  mapPresentation=phoneWorldPresentation({frame:worldFrame,enter,leave,returnFocus:viewToggle,doc:document,notice:tell,
   media:matchMedia('(pointer:coarse) and (max-width:680px), (pointer:coarse) and (orientation:landscape) and (max-height:500px)')});
  enter.addEventListener('click',closeViewTools);
 }
 document.addEventListener('pointerdown',e=>{
  if(expanded()&&!e.target.closest?.('#viewToolsToggle,#zoom,#orbit,#eyeToggle,#mapPresentationEnter'))closeViewTools()
 },true);
 addEventListener('keydown',e=>{
  if(e.key==='Escape'&&expanded()&&viewToggle.getClientRects().length&&!document.querySelector('dialog:modal')){
   e.preventDefault();e.stopImmediatePropagation();set(false,true);
  }
 },true);
}
let eyeTicket=0;
function closePerspective(){
 eyeTicket++;
 perspective?.dispose();perspective=null;eye.hidden=true;
 eyeToggle.textContent='第一人称';eyeToggle.setAttribute('aria-pressed','false');
 worldViewport.classList.remove('eye-level');clearInput();lastPaint='';
}
eyeToggle.onclick=async()=>{
 if(perspective){
  closePerspective();
  if(document.fullscreenElement===worldViewport)await document.exitFullscreen().catch(()=>{});
  return
 }
 if(car||cab||bridgeRide||paused())return;
 const realFullscreen=()=>document.fullscreenElement===worldViewport||mapPresentation?.native();
 if(!realFullscreen()&&!worldViewport.requestFullscreen){tell('当前浏览器不支持全屏第一人称。');return}
 const ticket=++eyeTicket;
 try{
  if(!realFullscreen())await worldViewport.requestFullscreen();
  if(!realFullscreen()||ticket!==eyeTicket)return;
  const {perspectiveView}=await import('./city2d-perspective.js?v=r75');
  if(ticket!==eyeTicket||!realFullscreen())return;
  // This changes only the camera. The official guide still owns its path.
  if(!world63OwnerPlay)stop();
  clearInput();
  perspective=perspectiveView(eye,{initial:-angle()+(dir<0?Math.PI:0),figure,canSee:(u,v)=>{
   const count=Math.ceil(Math.hypot(u-x,v-y)/9);
   for(let k=1;k<count;k++)if(blocker(roomKey(),x+(u-x)*k/count,y+(v-y)*k/count,world))return false;
   return true;
  }});
  eye.hidden=false;
  eyeToggle.textContent='俯视地图';eyeToggle.setAttribute('aria-pressed','true');
  closeViewTools();worldViewport.classList.add('eye-level');lastPaint='';
 }catch{
  closePerspective();tell('当前浏览器无法开启全屏。');
 }
};
document.addEventListener('fullscreenchange',()=>{
 if(document.fullscreenElement!==worldViewport&&!mapPresentation?.native()&&(perspective||worldViewport.classList.contains('eye-level')))closePerspective();
});
// Travel and camera are separate: only the presented view can restrict orbit.
const canOrbit=()=>mapEntryPainted&&(!indoor()||!!exterior())&&!perspective&&
 !worldViewport.classList.contains('flying')&&!document.querySelector('dialog:modal');
function labelOrbit(){
 $('north').textContent=yaw?yaw*22.5+'°':'北 ↑';
}
function turn(n){
 if(!canOrbit())return;
 yaw=wrap(n);
 if(exterior())railYawOffset=wrap(yaw-trainRide.bearing);
 labelOrbit();
 $('north').title='回正视角（X）';
 if(waypoint)compass()
}
$('turnLeft').onclick=()=>turn(yaw-1);
$('turnRight').onclick=()=>turn(yaw+1);
$('north').onclick=()=>turn(0);
const pointers=new Map();
let pinchSpan=0,blockTap=0;
function adjustZoom(value){
 zoom=Math.min(1.55,Math.max(.68,Math.round(value*100)/100));
 canvas.dataset.zoom=String(zoom);
 $('zoomReset').textContent=Math.round(zoom*100)+'%';
 $('zoomIn').disabled=zoom>=1.55;$('zoomOut').disabled=zoom<=.68;
}
$('zoomIn').onclick=()=>adjustZoom(zoom+.12);
$('zoomOut').onclick=()=>adjustZoom(zoom-.12);
$('zoomReset').onclick=()=>adjustZoom(1);
adjustZoom(1);
canvas.addEventListener('wheel',e=>{
 if(paused()||e.metaKey||e.ctrlKey)return;
 e.preventDefault();
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);
 adjustZoom(zoom*Math.exp(-Math.min(180,Math.max(-180,delta))*.0015))
},{passive:false});
function pinch(e){
 if(e.pointerType!=='touch')return;
 if(e.type==='pointerdown'){canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)}
 if(!pointers.has(e.pointerId))return;
 if(e.type==='pointermove')pointers.set(e.pointerId,e);
 if(!['pointerdown','pointermove'].includes(e.type)){
  if(pinchSpan)blockTap=performance.now()+400;
  pointers.delete(e.pointerId);pinchSpan=0;return
 }
 if(pointers.size!==2)return;
 const [a,b]=pointers.values(),span=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
 if(pinchSpan>8&&span>8)adjustZoom(zoom*span/pinchSpan);
 pinchSpan=span;blockTap=performance.now()+400
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,pinch);
function subway(tile){
 closeNavDialogs();
 stop();clearInput();metro=tile.terminal||tile.subway||tile.avenue.station;locationId='metro-'+tile.key;floor=1;
 x=420;y=470;
 room={service:[metro2Gate.x,metro2Gate.y,'候车区','乘地铁',[280,83,276,122]],
  transfer:[terminalGuideSign.x,terminalGuideSign.y,'换乘大厅','查询换乘',terminalGuideSign.box],
  exit:[420,499,'A 口','回到街道',store.exit[4]]};
 locNames[locationId]=metro.name+' · 地铁';locNames.service='候车区';
 locNames.transfer='换乘大厅';guideLines.transfer='查找其他线路。';
 guideLines.service='沿站台黄线内侧候车。';locNames.exit='A 口';guideLines.exit='出站回到大道。';
 if(metro.mode){
  const air=metro.mode==='航空',gate=air?'登机口':'检票口';
  if(air){room.service[0]=flightGate.x;room.service[1]=flightGate.y}
  if(!air&&hasOrdinaryRail(metro.name)){
   const {x,y}=ordinaryRailGate;
   room.ordinaryRail=[x,y,'02 普铁检票口','选择普通铁路',[x-18,y-12,36,24]];
   locNames.ordinaryRail=room.ordinaryRail[2];guideLines.ordinaryRail='检票乘坐 K102 普通旅客列车。';
  }
  room.service[2]=gate;room.service[3]=air?'选择航班':'选择高铁';
  if(world63OwnerPlay&&hasTerminalGuide(metro)){
   room.transfer[2]=locNames.transfer='站内导览';room.transfer[3]='查看站内导览';
   guideLines.transfer='可步行到真正的检票口或出站口，也可查换乘班次。';
   room['terminal-access']=[...terminalAccessCounter.point,'通行问询台','询问无障碍通行',terminalAccessCounter.box];
   locNames['terminal-access']='通行问询台';
   guideLines['terminal-access']='到现场柜台核对本层通道。'
  }
  locNames[locationId]=metro.name;locNames.service=gate;locNames.exit='出站';
  guideLines.service='走到'+gate+'选择目的地。';
  room.exit[2]='出站'
 }
 destinations();refresh();tell(metro.mode?'已到'+metro.name+'，走到'+room.service[2]+'出发。':'已进站，过闸后到候车区上车。')
}
function walkBridge(dt){
 const {tile,dir}=bridgeRide;
 const before=bridgeRide.f;
 // Retain existing manual bridge operation; a formal route crosses on
 // the same real-time walking/sprint pace as the adjoining footpaths.
 const gait=bridgeRide.automatic?footGait({wantsRun:running||down.has('ShiftLeft')||down.has('ShiftRight'),
  moving:true,outside:true,formal:true,stride,seconds:dt,alreadyRan:frameSprintSeconds}):null;
 const pt=advanceFootbridge(tile,before,dir,dt,running,gait?.pace);
 if(gait&&pt.f!==before){
  wasMoving=true;exerting||=gait.exerting;footPaceThisFrame=gait.pace;
  if(gait.sprint){sprintedThisFrame=true;frameSprintSeconds+=dt}
 }
 bridgeRide.f=pt.f;
 x=pt.x;y=pt.y;phase+=dt*14;
 canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
 canvas.dataset.height=Math.round(pt.lift);
 if(pt.done){
  const continuation=bridgeRide.continuation,marker=bridgeRide.marker;
  bridgeRide=null;delete canvas.dataset.height;refresh();
  if(continuation&&marker===waypoint&&pt.f===continuation.end){
   guideWalkingDestination(continuation.name,continuation.x,continuation.y,{allowBridge:false});return
  }
  tell('已从天桥下到人行道。')
 }
}
function marketHere(){
 if(!national||indoor()||car||cab||passage||bridgeRide)return;
 return closeStall(society?.tradeSnapshot()?.stalls,x,y)
}
// This panel belongs to the actual shopfront, not an online mall. Neither
// reading the notice nor walking to another door buys or reserves stock.
function showClosedShopNotice(id){
 const scope=society?.visualReturnScope();
 const current=()=>!document.hidden&&!!scope&&scope===society?.visualReturnScope()&&
  society?.live()===true&&!society.sessionRejected()&&canPlanAtFeet()&&!coastRide&&!trainRide&&near()===id;
 const latest=()=>society?.tradeSnapshot()?.firms;
 const doorFor=({i,j,id})=>{
  const left=i*width,top=originY(j);
  if(Math.abs(left-x)>4800+width||Math.abs(top-y)>4800+height)return null;
  const tile=world.at(left,top);
  const point=tile?.stops[id];
  return point?{lot:world.venues.get(id),point}:null;
 };
 const source=()=>current()?shopDoorNotice(world.venues.get(id),id,latest()):null;
 const notice=source();
 if(!notice||notice.open)return false;
 const choices=$('rides'),body=$('body'),read=notice.sealed?'暂停对外营业':'店铺停业';
 $('title').textContent=notice.name+' · 店门告示';
 $('visit').hidden=true;choices.replaceChildren();
 body.textContent=read+'。平时供应'+notice.product+'。';
 const alternatives=similarShopDestinations(notice,latest(),{x,y,locate:doorFor})
  .filter(p=>p.distance<=4800&&walkable(p.x,p.y,0)).slice(0,3);
 if(!alternatives.length)body.append('附近暂未找到仍在营业、有库存且设有可用入口的同类店。');
 for(const other of alternatives){
  const action=button('步行去 '+other.name,()=>{
   const active=source();
   if(!active){body.textContent='你已不在这家店门口，请回到店门再看告示。';choices.replaceChildren();return}
   if(active.open){modal.close();tell('这家店已恢复营业，可直接进店。');return}
   const fresh=similarShopDestinations(active,latest(),{x,y,locate:doorFor}).find(p=>p.id===other.id&&p.index===other.index);
   if(!fresh||fresh.distance>4800||!walkable(fresh.x,fresh.y,0)){
    body.textContent='对方已停业、缺货或入口不可达，请重新看门口告示。';action.remove();return
   }
   if(!walkingConnectionDistance({x,y},fresh,{width:world.w,walkable:(u,v)=>walkable(u,v,0)})){
    body.textContent='没找到通往这家店门口的可走路线。';action.remove();return
   }
   if(autoTrip&&!cancelAutoTrip()){body.textContent='请先结束当前行程。';return}
   modal.close();guideWalkingDestination(fresh.name,fresh.x,fresh.y);
  });
  const meta=document.createElement('small');
  meta.textContent='直线 '+destinationDistanceLabel(metresFor(other.distance))+
   (other.price!=null?' · '+other.product+' '+other.price+' 元':'')+' · 余 '+other.stock+' 份';
  action.append(meta);choices.append(action);
 }
 modal.showModal();return true;
}
import {titleLabel} from './city2d-registered-owner.js';
function showFreightPickupCounter(id){
 const scope=society?.visualReturnScope();
 const current=()=>!document.hidden&&scope&&scope===society?.visualReturnScope()&&society?.live()===true&&
  !society.sessionRejected()&&canPlanAtFeet()&&!coastRide&&!trainRide&&near()===id?freightPickupCounter(world,id):null;
 const counter=current();
 if(!counter)return false;
 const title=()=>activeCounterTitle(counter,society?.tradeSnapshot(),i=>society.canDrive(i));
 const body=$('body'),choices=$('rides'),vehicle=title();
 $('title').textContent=counter.name;
 $('visit').hidden=true;choices.replaceChildren();
 body.textContent='这是已登记营运车辆的提车办事点，不提供试驾车辆，也不是公共收费停车场。';
 if(vehicle){
  if(world63OwnerPlay)body.append(' '+titleLabel(society?.tradeSnapshot()?.me?.caravan)+'。');
  body.append(' 你的可提车型：'+cars[vehicle.model][0]+(vehicle.plate?' · 车牌 '+vehicle.plate:'')+'。须步行到实际车门才能上车。');
  choices.append(button('定位我的车辆',()=>{
   const live=current(),verified=live&&title();
   if(!verified||verified.key!==vehicle.key){
    body.textContent='车辆资格、现场位置或角色已变更，请重新到办事点核对。';choices.replaceChildren();return
   }
   modal.close();markRegisteredPickup(verified.model)
  }))
 }else body.append(' 当前没有能在本城提取的本人车辆。');
 choices.append(button('查看本城车行报价',()=>{
  if(!current()){body.textContent='请先回到办事点。';return}
  modal.close();society.open(counter.city,8,undefined,9)
 }));
 choices.append(button('进入货运站',()=>{
  const lot=current()&&world.venues.get(id);
  if(!lot||lot.site||lot.closed){body.textContent='货运站现在不可进入。';return}
  modal.close();enterFloor(lot,1);refresh()
 }));
 stop();clearInput();modal.showModal();return true
}
function showTerminalWayfinding(){
 const station=metro,layout=room,key=roomKey();
 const current=()=>world63OwnerPlay&&!document.hidden&&!passage&&inMetro()&&metro===station&&room===layout&&roomKey()===key&&near()==='transfer';
 const entries=()=>current()?terminalWayfinding(station,layout).filter(q=>walkable(...q.point,1)):[];
 const rows=entries();
 if(!rows.length)return false;
 const body=$('body'),choices=$('rides');
 $('title').textContent=station.name+' · 站内导览';
 $('visit').hidden=true;choices.replaceChildren();
 body.textContent='选择地点后会在站内步行。到达检票口仍需自行查票，不自动购票、检票或上车。';
 for(const row of rows)choices.append(button('步行到'+row.name,()=>{
  if(!entries().some(q=>q.id===row.id)){
   body.textContent='请回到站内导览牌旁，或选择仍可到达的地点。';return
  }
  modal.close();plan(row.id)
 }));
 stop();clearInput();modal.showModal();return true
}
function showTerminalAccess(){
 if(!world63OwnerPlay||document.hidden||passage||!inMetro()||near()!=='terminal-access')return false;
 const report=terminalAccessStatus(metro,room,floor,point=>{
  if(!walkable(...point,1))return false;
  const finish=route(...point,{maxNodes:4000}).at(-1);
  return !!finish&&Math.hypot(finish[0]-point[0],finish[1]-point[1])<29
 });
 if(!report)return false;
 $('title').textContent=metro.name+' · 通行问询台';
 $('visit').hidden=true;
 $('rides').replaceChildren();
 const access=report.entries.map(q=>q.name+'：'+(q.reachable?'可由本层步行到达，无需上下楼':'当前无法确认本层通道可达'));
 $('body').textContent=report.headline+'。'+access.join('；')+'。'+report.limit;
 stop();clearInput();modal.showModal();return true
}
function nearbyAssembly(){
 if(indoor()||car||cab)return;
 return society?.tradeSnapshot()?.associations?.events.find(e=>nearAssembly(e,society.sceneTime(),x,y))
}
function interact(preferStall=false){
 if(silverRide||coastRide||streetTramRide)return;
  if(cycleRide){dismountCycle();return}
  if(passage&&!paused()){
   if(exterior()){passage.view(true);return}
   if(!nearbyPerson){daily.gestures();return}
  }
  if(cab){cab.key('KeyE');return}
  if(bridgeRide){bridgeRide.dir*=-1;bridgeRide.continuation=null;if(bridgeRide.marker===waypoint)setWaypoint(null);return}
  if(paused()||path.length)return;
  const check=nearbyRoadCheck();if(check){openRoadCheck(check);return}
  const event=nearbyAssembly();
  if(event&&preferStall===true){society.open(event.city,0,undefined,12);return}
  const stall=marketHere();
  if(stall&&(preferStall===true||!near())){society.open(stall.city,6,undefined,5);return}
  if($('action').disabled&&!nearbyPerson)return;
  if(car){setCar(false);return}
  if(helper.deliver())return;
  const k=near(),localService=silverPlatformInteraction(k);
  if(localService&&(preferStall===true||preferStall?.currentTarget===$('action')||!nearbyPerson)){
   if(!society?.live()||society.boardingIssue())return tell(society?.boardingIssue()||'暂未同步公交时钟。');
   if(busWait?.route===silverRightBus.key&&busWait.from===localService.from)return tell('仍在本站候车，车辆停稳开门后请点上车。');
   return silverService.wait(localService)
  }
  if(!k){
   const scene=streetInspection();
   if(scene&&nearbyPerson&&preferStall===true)return chooseStreetInteraction();
   if(scene&&(!nearbyPerson||preferStall?.currentTarget===$('action')))return openStreetInspection(scene);
   if(nearbyPerson)return greet(nearbyPerson);
   return
  }
  if(k.startsWith('dispatch')&&world.at(x,y)?.busCourt){
   const line=cityBuses.list.find(l=>l.legs.length>2&&busTerminals.has(l.hub)&&
    transportStops.get(l.hub)?.i===column(x)&&transportStops.get(l.hub)?.j===row(y));
   if(!line)return tell('正在核对本站线路。');
   const leg=line.legs[0],point=transitPlatformPoint(transportStops.get(line.hub),'公交');
   const departure=stationWaitText({route:leg.key,from:line.hub},society.trafficTime());
   clearInput();
   $('title').textContent=line.hub+'公交场站';
   $('body').textContent=line.name+' · '+(departure||'核对班次中')+'。去程沿途停靠 '+line.stops.map(p=>p.name).join(' → ')+'。返程反向停靠。';
   $('visit').hidden=true;$('visit').removeAttribute('href');
   const buttons=[button('关闭',()=>modal.close())];
   if(point)buttons.unshift(button('走到发车位',()=>{modal.close();startAutoWalk({...point,name:line.hub},true)}));
   $('rides').replaceChildren(...buttons);modal.showModal();return
  }
  if(k.startsWith('sky')){
   const tile=world.at(x,y),north=k.startsWith('skyN-');
   bridgeRide={tile,dir:north?1:-1,f:north?0:1};
   clearInput();$('action').textContent='原路返回';tell('正在步行过街，按 E 可折返。');return
  }
  if(k.startsWith('metro-')){subway(world.at(x,y));return}
  if(k.startsWith('tram-')){openTransit(world.at(x,y).avenue.station,'有轨电车');return}
  if(k==='transfer'&&inMetro()&&showTerminalWayfinding())return;
  if(k==='terminal-access'&&inMetro()){showTerminalAccess();return}
  if(inMetro()&&k!=='exit'){openTransit(metro,k==='ordinaryRail'?'普通铁路':k==='service'?metro.mode||'地铁':k==='transfer'&&world63OwnerPlay?'地铁':null);return}
  if(k.startsWith('event-')){
    const event=streetEvents.find(e=>'event-'+e.id===k);
    if(event)society.open(event.city,event.sector,undefined,6);
    return
  }
  if(!indoor()&&finishJob(k))return;
  if(!indoor()&&world63OwnerPlay&&!world.venues.get(k)?.closed&&showFreightPickupCounter(k))return;
  if(inDetention()){
   const law=society.tradeSnapshot().me.armory.case;
   if(k==='service'){
    showCourt(law);return
   }
   if(k==='gate'){daily.detention();return}
  }
  if(k?.startsWith('cart-')){
   const city=Number(k.slice(5)),offer=society.tradeSnapshot()?.bazaars?.[city]?.find(q=>q.cart);
   if(!offer){tell('街市暂时休摊，可到同街的菜市场逛逛。');return}
   society.open(city,10,undefined,5,offer.index);return
  }
  if(officialHomeBuild&&officialHomeBuild.room===room){
   if(k==='home-build-edit'){editOfficialHome();return}
   if(k.startsWith('home-furn-')){
    if(!sameOfficialHome(officialHomeBuild.binding))return;
    const hint=officialHomeBuild.view.use(k,x,y);
    if(hint){tell(hint);lastPaint=''}
    return
   }
  }
  if(k==='mall-showcase'){openSunnyShowcase();return}
  if(k==='library-table'){readPublicLibraryTable();return}
  if(/^shelf[0-3]$/.test(k)){
   libraryPanel({lot:world.venues.get(here()),index:+k.at(-1),modal,button,society,online});return
  }
  if(/^produce[0-3]$/.test(k)){
   society.open(world.venues.get(here()).city,10,undefined,5,Number(k.at(-1)));return
  }
  if(k==='seat'){daily.classroom();return}
  if((k==='exit'||k==='stairs')&&room?.seat&&indoor()&&!inStore()&&classNow()?.attending){
   daily.depart();return
  }
  if(k==='湖心桥'||k==='风铃亭'||k.startsWith('pond-')){castLine();return}
  clearInput();
  const lot=world.venues.get(k);
  if(lot?.site&&byDoor.has(k)){
    const record=development[k],q=byDoor.get(k);
    const remaining=record?.until?Math.max(0,Math.ceil((record.until-society.sceneTime())/50000)):0;
    if(remaining){tell(record.builder+' · 预计还有 '+remaining+' 秒。');return}
    $('title').textContent=cityNames[q.city]+' · '+lot.name;
    $('visit').hidden=true;$('rides').replaceChildren();
    $('body').textContent='个人出资，完工后向街坊开放。拆除需 10 游戏分钟，新建需 30 游戏分钟。';
    const order=(label,kind)=>button(label,async()=>{
     const reply=await society.compete({type:'develop',id:k,kind});
     if(!reply?.me){$('body').textContent=reply?.error||'同步中，请稍后重试';return}
     modal.close();tell(reply.me.history[0])
    });
    if(lot.site==='derelict')$('rides').append(order('委托拆除 · 60 元',-1));
    else if(lot.site==='vacant')builds.forEach((v,i)=>$('rides').append(order('建'+v.name+' · '+v.cost+' 元',i)));
    else{society.refreshResidents();tell('正在查询竣工进度');return}
    modal.showModal();return
  }
  if(lot?.rebuilt&&lot.site){tell('工程施工中，可在公共工程里查看进度。');return}
  if(lot?.closed){
   if(world63OwnerPlay&&showClosedShopNotice(k))return;
   tell('目前停业，查看企业页了解情况。');return
  }
  if(lot&&!lot.site)enterFloor(lot,1);
  else if(k==='stairs'&&world.venues.get(here())?.tower)elevator(world.venues.get(here()));
  else if(k==='stairs')enterFloor(world.venues.get(here()),floor+1);
  else if(k==='exit'&&floor>1)enterFloor(world.venues.get(here()),world.venues.get(here()).tower?1:floor-1);
  else if(k==='counter')daily.counter();
  else if(k==='service')desk();
  else if(k==='shop'){locNames.exit='超市出口';guideLines.exit='回到银杏路。';locationId='shop';floor=1;x=420;y=490;destinations();tell('去货架选商品，或到服务台聊天。')}
  else if(k==='exit'){
   const origin=officialRentalExit();
   const stationName=inMetro()?metro?.name:null;
   if(origin===null){tell('公寓出口暂时受阻，请稍后再试。');return}
   officialHomeBuild=rentalEntryFoot=null;
   [x,y]=origin??street[locationId];locationId='street';world.syncFronts(companyList);
   delete canvas.dataset.floor;roomArt=null;destinations();tell(origin?'已回到公寓门前。':stationName?'已从'+stationName+'出站。':'回到银杏路。')
  }
  else if(residents[k])talkTo(k);
  else dialogAt(k);
  refresh()
}

$('action').onclick=interact;
$('guide').onclick=()=>{if(car){setCar(false);return}if(path.length||world63OwnerPlay&&waypoint?.transit){
  if(!cancelAutoTrip())transitGuide?.cancel();stop();tell('已停止步行导航。')
}else if(near()===target()){
  interact()
}else plan(target())};
const benchPosture=streetBenchPosture();
function benchScope(){
 return world63OwnerPlay&&mapEntryPainted&&!society?.sessionRejected()&&society?.live()===true
  ?society.visualReturnScope():null;
}
function benchOnFoot(){
 return !!world&&!indoor()&&!drawingLandscape&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&
  !silverRide&&!coastRide&&!sports.active()&&!inDetention()&&!society?.street();
}
function localBench(){
 if(!benchOnFoot()||!benchScope()||path.length||autoTrip||waypoint?.transit||busWait||jumpHeight(performance.now())||armory.held())return null;
 return reachableStreetBench(world,x,y,(a,b,u,v)=>{
  if(pedestrianVehicleBlocked(roadBodies,a,b,u,v))return false;
  const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/3));
  return Array.from({length:n+1},(_,i)=>i/n).every(p=>walkable(a+(u-a)*p,b+(v-b)*p,0));
 });
}
function useLocalBench(expected){
 const bench=localBench(),scope=benchScope();
 if(bench?.id!==expected||!benchPosture.sit(bench,scope,x,y))return {error:'请先停下，走到这张长椅正面，再坐下。'};
 return {message:'已坐在长椅上。推动摇杆或开始导航会起身。'};
}
let roadBodies=[],visibleRoadScenes=[],roadWalkers=[],contactUntil=0,staticContactUntil=0,trafficContact=null,contactSequence=0;
const streetCombat=createStreetCombatState();
const impactTracker=createImpactTracker();
const impactActors=new Map();
const impactOffsets=new Map();
let lastVehiclePose=new Map();
let playerImpact=null,hijackedCar=null,npcStreetMobility=null,streetTramRide=null;
const stolenNpcCars=new Set();
const robberyMemory=createRobberyMemory();
function recoverStreetImpacts(now){
 for(const [id,actor] of impactActors){
  const recovered=recoverImpactActor(actor,now);
  if(recovered.applied){impactActors.delete(id);impactOffsets.delete(id)}
 }
 if(playerImpact){
  const recovered=recoverImpactActor(playerImpact,now);
  if(recovered.applied)playerImpact=null;
 }
}
function applyLocalStreetShot(shot){
 if(!shot||indoor())return null;
 gunshotPanic.hear(shot.x??x,shot.y??y,performance.now(),400);
 const from={x:shot.x??x,y:shot.y??y};
 const target=raycastStreetHit(from,shot.dx,shot.dy,combatStreetTargets());
 if(!target)return null;
 const part=hitPartAlongShot(from,{x:from.x+shot.dx,y:from.y+shot.dy},target);
 const result=applyStreetHit(streetCombat,target,{
  model:shot.model,weaponClass:weaponClassOf(shot.model),
  damage:streetWeaponDamage(shot.model,weaponClassOf(shot.model))*(shot.melee?.55:1),
  part
 },performance.now());
 canvas.dataset.streetHit=target.id;
 canvas.dataset.streetHitLabel=result.label||'';
 if(target.police||/警/.test(target.job||target.name||'')){
  const immune=society?.tradeSnapshot()?.me?.armory?.gear?.worn?.immunity;
  if(!immune)void society?.compete({type:'armory',op:'streetCrime',kind:'shooting',target:target.id,message:'枪击警员'});
 }
 return result;
}
function combatStreetTargets(){
 const targets=[],seen=new Set();
 const add=(target)=>{
  if(!target?.id||seen.has(target.id)||![target.x,target.y].every(Number.isFinite))return;
  seen.add(target.id);targets.push(target);
 };
 for(const p of crowd)add({id:p.id,x:p.x,y:p.y,child:!!p.child,job:p.job,name:p.name,police:/警/.test(p.job||p.name||'')});
 const data=society?.tradeSnapshot?.(),now=society?.sceneTime?.()??0,place=roomKey();
 const peers=online?.nearby?.()||[];
 const patrols=[...peers.map(p=>p.enforcement),...(data?.npcPolicing||[]),data?.me?.armory?.case].filter(c=>c&&(!c.room||c.room===place||c.room==='street')&&!inCustody(c));
 patrols.forEach((c,index)=>{
  const o=officerAt(c,now);
  if(o)add({id:c.leadId||('police-lead-'+(c.id??c.number??index)),x:o.x,y:o.y,police:true,job:'警员',name:'警员'});
 });
 for(const unit of data?.policeUnits||[]){
  if(unit?.cruiser||unit?.room&&unit.room!==place&&unit.room!=='street')continue;
  add({id:unit.id,x:unit.x,y:unit.y,police:true,job:'警员',name:'警员'});
 }
 for(const unit of data?.me?.armory?.case?.units||[])
  add({id:unit.id,x:unit.x,y:unit.y,police:true,job:'警员',name:'警员'});
 return targets;
}
// Local street response only. No ticket, ambulance dispatch or save mutation.
const roadsideChecks=new Map();
function startRoadCheck(body,person,hit,now){
 if(!body.ordinary||!body.route||body.stopped||body.parked||body.level!=='surface'||roadsideChecks.has(body.route))return;
 roadsideChecks.set(body.route,{body,world,start:now,until:now+10000,player:!!person.player,
  victim:person.id,serious:hit.injury!=='minor',reply:'',door:null});
}
function expireRoadChecks(now){
 for(const [id,q] of roadsideChecks)if(q.world!==world||q.until<=now||now<q.start||indoor()||
  Math.hypot(x-q.body.x,y-q.body.y)>520)roadsideChecks.delete(id);
}
function nearbyRoadCheck(){
 if(!roadsideChecks.size||car||cab||passage||trainRide||bridgeRide||cycleRide||silverRide||streetTramRide||coastRide||indoor()||path.length)return null;
 for(const q of roadsideChecks.values())if(q.world===world&&!q.reply&&performance.now()<q.until&&
  Math.hypot(x-q.body.x,y-q.body.y)<110)return q;
 return null;
}
function roadCheckQuestion(q){
 if(q.player)return '司机：对不起，您还好吗？需要我留下来陪您吗？';
 return '司机：您还好吗？ '+(q.serious?'行人：我很疼，请先别走。':'行人：我有点疼，想缓一缓。');
}
function openRoadCheck(q){
 clearInput();
 $('title').textContent='路边查看';
 $('body').textContent=roadCheckQuestion(q);
 $('visit').hidden=true;$('visit').removeAttribute('href');
 const answer=(label,reply,stay)=>button(label,()=>{
  modal.close();
  if(nearbyRoadCheck()!==q){tell('现场情况已变化。');return}
  q.reply=reply;
  if(stay)q.until=Math.max(q.until,performance.now()+9000);
  tell(reply);
 });
 $('rides').replaceChildren(
  answer(q.player?'请陪我一会儿':'请司机留下照看','司机：好，我陪着您。',true),
  answer(q.player?'我能自己走':'询问行人感受',q.player?'司机：抱歉，我会注意。':q.serious?'行人：还有些疼，谢谢关心。':'行人：好多了，谢谢。',false),
  button('暂不回应',()=>modal.close()));
 modal.showModal();
}
function roadCheckDoor(body,clear){
 // Driver's left, then the curb side if the passing lane is occupied.
 for(const side of [-1,1]){
  const d=side*(body.halfWidth+12),a=body.halfLength*.24;
  const u=body.x+a*body.c-d*body.s,v=body.y+a*body.s+d*body.c;
  if(clear(u,v))return {x:u,y:v};
 }
 return null;
}
function drawRoadChecks(actors,ctx,now){
 for(const [route,q] of roadsideChecks){
  const b=roadBodies.find(v=>v.route===route&&v.ordinary&&v.stopped);
  if(!b||Math.hypot(b.x-q.body.x,b.y-q.body.y)>1||now-q.start<450)continue;
  const clear=(u,v)=>walkable(u,v,0)&&Math.hypot(x-u,y-v)>16&&
   !crowd.some(p=>Math.hypot(p.x-u,p.y-v)<16)&&
   !roadBodies.some(other=>other!==b&&other.level!=='underpass'&&vehiclePersonOverlap(other,{x:u,y:v},9));
  if(!q.door)q.door=roadCheckDoor(b,clear);
  const door=q.door;
  if(!door)continue;
  const {x:u,y:v}=door;
  roadWalkers.push({x:u,y:v,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:'aid:'+route,level:'surface'});
  const caption=q.reply||(now-q.start<2600||q.player?'司机：您还好吗？':q.serious?'行人：请先别走。':'行人：我缓一缓。');
  actors.push({x:u,y:v,draw:()=>{
   figure(ctx,u,v,'#426580',0,false,x>=u?1:-1,{gesture:'talk',wave:Math.sin(now/220)});
   ctx.save();ctx.translate(u,v);stand(ctx);
   ctx.font='bold 13px sans-serif';ctx.textAlign='center';
   const w=ctx.measureText(caption).width+18;
   ctx.fillStyle='#214d42';ctx.beginPath();ctx.roundRect(-w/2,-76,w,23,10);ctx.fill();
   ctx.fillStyle='#fff2cc';ctx.fillText(caption,0,-60);ctx.restore()
  }});
 }
}
function resolveVehicleImpacts(now){
 if(!world63OwnerPlay||indoor()||car){lastVehiclePose.clear();return}
 // The render pass applies the accumulated knockback to each fresh street
 // pose. Test that same position without mutating the crowd a second time.
 const people=crowd.map(p=>{
  const offset=impactOffsets.get(p.id);
  return {id:p.id,x:p.x+(offset?.x??0),y:p.y+(offset?.y??0),base:p};
 });
 // A rider shares the vehicle pose. Keep testing other pedestrians on the road.
 if(!silverRide&&!streetTramRide&&!trainRide&&!coastRide&&!cab&&!bridgeRide&&!passage)
  people.unshift({id:'player',x,y,player:true});
 // Compare consecutive visible samples only. A hidden tab or a vehicle
 // returning to view cannot establish a continuous approach.
 const samples=new Map();
 for(const body of roadBodies){
  // Parking snapshots can be corrected between frames. Neither correction
  // nor the first pose after leaving a bay establishes a moving approach.
  if(body.parked)continue;
  const vid=body.depotKey||body.route||body.id;
  if(!vid)continue;
  if(samples.has(vid)){samples.set(vid,null);continue}
  samples.set(vid,body);
 }
 const previous=lastVehiclePose;
 lastVehiclePose=samples;
 for(const [vid,body] of samples){
  if(!body)continue;
  const prev=previous.get(vid);
  const pose={x:body.x,y:body.y,at:now};
  lastVehiclePose.set(vid,pose);
  const elapsed=now-prev?.at;
  const speed=elapsed>0&&elapsed<=250&&!body.stopped
   ?Math.hypot(body.x-prev.x,body.y-prev.y)*1000/elapsed:0;
  if(speed<=IMPACT_CRAWL_SPEED&&!prev?.contacts)continue;
  for(const person of people){
   // Keep a contact through a stop or crawl until the bodies separate.
   // Only actual impacts start a contact, so a parked car can still pull away.
   if(prev?.contacts?.has(person.id)){
    if(vehiclePersonOverlap(body,person,8))(pose.contacts??=new Set()).add(person.id);
    continue;
   }
   if(speed<=IMPACT_CRAWL_SPEED||!vehiclePersonOverlap(body,person,8))continue;
   const tile=world.at(person.x,person.y);
   if(sidewalkSafeFromTraffic(pedestrianRoadPlace(tile,person.x,person.y)))continue;
   (pose.contacts??=new Set()).add(person.id);
   if(!impactTracker.allow(vid,person.id,now))continue;
   const pushed=knockbackPerson(body,person,{speed,walkable:(u,v)=>walkable(u,v,0)});
   if(person.player){
    x=pushed.x;y=pushed.y;
    const hit=applyImpactVitals(playerImpact||{health:society?.tradeSnapshot()?.me?.health??100,vitals:{natural:society?.tradeSnapshot()?.me?.vitals?.natural??30}},speed,now);
    if(hit.applied){
     playerImpact=hit.actor;tell(impactCaption(hit.hit));
     startRoadCheck(body,person,hit.hit,now);
    }
   }else{
    person.x=pushed.x;person.y=pushed.y;
    impactOffsets.set(person.id,{x:pushed.x-person.base.x,y:pushed.y-person.base.y});
    const hit=applyImpactVitals(impactActors.get(person.id)||{health:100,vitals:{natural:30}},speed,now);
    if(hit.applied){
     startRoadCheck(body,person,hit.hit,now);
     impactActors.set(person.id,hit.actor);
     const view=streetCombat.ensure(person.id);
     view.health=hit.actor.health;view.shield=hit.actor.vitals?.natural??0;
     view.injury=hit.actor.injury;view.downedAt=hit.actor.combatKnockdown?now:null;
     view.recoverAt=hit.actor.combatRecoverAt;view.lastHitLabel=impactCaption(hit.hit);
     streetCombat.float(impactCaption(hit.hit),pushed.x,pushed.y,now);
    }
   }
  }
 }
}
const keepRoadClear=createRoadClearance(),roadContactEpisodes=createRoadContactEpisodes();
const moveAmbientTraffic=createAmbientMotion(),busRightOfWay=createTransitPriority();
const gunshotPanic=createGunshotPanic();
const roadModels={sedan:'轿车',compact:'小型轿车',suv:'越野车',wagon:'旅行车',van:'面包车',truck:'货车'};
function streetInspection(){
 if(!world63OwnerPlay||!world||indoor()||car||cab||passage||bridgeRide||trainRide||path.length||paused()||blocker('street',x,y,world,true)==='water')return null;
 return inspectableRoadVehicle(visibleRoadScenes,x,y,(u,v,body)=>{
  const dx=u-x,dy=v-y,d=Math.hypot(dx,dy);
  // The last few units touch the body itself. Test the approach on foot.
  for(let t=8;t<d-6;t+=8)if(!walkable(x+dx*t/d,y+dy*t/d,0))return false;
  return !roadVehicleContact(visibleRoadScenes.filter(b=>b!==body),{x,y,c:1,s:0,halfLength:4,halfWidth:4,level:'surface'},{x:u,y:v,c:1,s:0,halfLength:4,halfWidth:4,level:'surface'})
 })?.vehicle??null
}
function streetInspectionAction(action,k){
 if(nearbyRoadCheck()){
  action.dataset.roadCheck='1';action.disabled=false;action.textContent='查看情况';return
 }
 if(action.dataset.roadCheck){
  delete action.dataset.roadCheck;
  action.disabled=!k||!!path.length;
  action.textContent=path.length?'步行中…':k?pois()[k][3]:'靠近入口互动'
 }
 // Street interactions are unavailable until the passenger alights.
 if(silverRide){
  delete action.dataset.roadInspection;delete action.dataset.silverPlatform;
  const pin=$('pin');
  if(pin.textContent!=='公交车内')pin.textContent='公交车内';
  if(action.textContent!=='乘车中')action.textContent='乘车中';
  action.disabled=true;return
 }
 const leg=silverPlatformInteraction(k);
 if(leg){
  delete action.dataset.roadInspection;
  if(action.dataset.silverPlatform!==leg.from)action.dataset.silverPlatform=leg.from;
  if(action.textContent!=='4 路候车')action.textContent='4 路候车';
  action.disabled=false;return
 }
 if(action.dataset.silverPlatform){
  delete action.dataset.silverPlatform;
  action.disabled=!k||!!path.length;
  action.textContent=path.length?'步行中…':k?pois()[k][3]:'靠近入口互动'
 }
 if(k||path.length||car||indoor())return;
 const v=streetInspection();
 if(!v&&action.dataset.roadInspection!=='1')return;
 if(!v){delete action.dataset.roadInspection;action.disabled=true;action.textContent='靠近入口互动';return}
 action.dataset.roadInspection='1';action.disabled=false;action.textContent='查看车辆'
}
function chooseStreetInteraction(){
 const person=nearbyPerson;
 stop();clearInput();
 $('title').textContent='街边互动';
 $('body').textContent='旁边有人，也有可以查看的车辆。';
 $('visit').hidden=true;$('visit').removeAttribute('href');
 const talk=button('与'+person.name+'交谈',()=>{
  modal.close();if(nearbyPerson?.id===person.id)greet(nearbyPerson);
  else tell('对方已经走远。')
 });
 const view=button('查看车辆',()=>{
  modal.close();const v=streetInspection();
  if(v)openStreetInspection(v);else tell('车辆已经离开。')
 });
 $('rides').replaceChildren(talk,view);
 modal.showModal()
}
import {ownershipLabel} from './city2d-vehicle-owner.js';
function openStreetInspection(v){
 const pausedWorld=(society?.roadClockPaused()??society?.tradeSnapshot()?.paused)===true;
 const model=v.bus?'公交车':catalog[v.shape]?.name||roadModels[v.shape]||'道路车辆';
 const swi=colors.indexOf(v.color),paint=swi>=0?paintNames[swi]:null;
 stop();clearInput();
 $('title').textContent=model+(paint?' · '+paint:'');
 $('body').textContent=v.bus&&v.atStop?'这辆公交正在站边停靠。乘车请走到站牌。':
  pausedWorld?'世界时钟暂停，画面中的车保持当前位置。':
  v.waiting?'这辆车正在减速或等候。':'这辆车正在沿当前车道行驶。';
 const ownership=world63OwnerPlay&&!v.bus?ownershipLabel(v):'';
 if(ownership)$('body').textContent+=' '+(v.owner?'车主 · ':'')+ownership+'。';
 $('visit').hidden=true;$('visit').removeAttribute('href');
 if(world63OwnerPlay&&v.bus){
  const services=silverService.services();
  const choices=services.map(leg=>{
   const station=transportStops.get(leg.from),point=transitPlatformPoint(station,'公交');
   return point&&walkable(point.x,point.y)&&{leg,station,point,range:Math.hypot(x-point.x,y-point.y)};
  }).filter(Boolean);
  const route=choices.filter(q=>q.leg.line.route===v.route||q.leg.line.name===v.line);
  const best=(route.length?route:choices).sort((a,b)=>a.range-b.range)[0];
  const here=best&&arrivedAtTransitPlatform(best.station,'公交');
  $('body').textContent=pausedWorld?'世界时钟暂停，暂不能上车。':
   here?'已到'+best.leg.from+'站。等这条线的实车停稳开门，地图上才会显示上车按钮。':
    best?'不能在车道上拦车上车。从当前位置走到'+best.leg.from+'站，再等'+busNumber(best.leg.line)+'停稳开门。':
     '这是路上行驶的车辆，不是当前可上车的班次。请在「找地点」查看公交班次。';
  const next=button(here?'在本站候车':best?'导航到可乘站牌':'查看已开公交',()=>{
   modal.close();
   if(here){if(!silverService.wait(best.leg))tell('请走到本站候车点。');return}
   if(best){guideWalkingDestination(best.leg.from+' · 公交站牌',best.point.x,best.point.y);return}
   openTransportDesk()
  });
  $('rides').replaceChildren(next,button('返回街道',()=>modal.close()));
  modal.showModal();return
 }
 const stay=button('在这里等候',()=>{
  stop();clearInput();
  modal.addEventListener('close',()=>tell('已停步等候。'),{once:true});
  modal.close()
 });
 $('rides').replaceChildren(stay,button('返回街道',()=>modal.close()));
 modal.showModal()
}

function reserveCampusBerths(berths,phase){
 if(!Number.isFinite(phase))return;
 const northwest=berths.find(q=>q.campusNorthwest);
 if(northwest){
  const stop=campusFederalBus.stops[1];
  const arrival=campusFederalValidation.nextArrival(world,phase,campusFederalBus.key,stop.name);
  northwest.arriving=Number.isFinite(arrival)&&arrival>=phase&&arrival-phase<=24000;
 }
 const east=berths.find(q=>q.campusEast);
 if(!east)return;
 const stop=campusFederalBus.stops[0];
 const arrival=campusFederalValidation.nextArrival(world,phase,campusFederalBus.key,stop.name);
 // Two blocks at 92 units/s plus a signal cycle. Only this real berth.
 east.arriving=Number.isFinite(arrival)&&arrival>=phase&&arrival-phase<=24000;
 // nextArrival returns its input during dwell. Probe three seconds back
 // to cover the rear of the bus as it clears the first intersection.
 const prior=phase-3000;
 east.turn=east.arriving&&arrival-phase<=3000||
  prior>=0&&campusFederalValidation.nextArrival(world,prior,campusFederalBus.key,stop.name)===prior;
}
function resumeAmbientGround(from,to,body){
 const model=[body.halfLength,body.halfWidth];
 return sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(u,v,a)=>{
  const tile=world.at(u,v);
  return !tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,model,u,v,a);
 });
}
function localRoadBody(v){
 const body=roadVehicleFootprint(v);
 if(!body)return null;
 return {...body,level:inTunnel(world.at(v.x,v.y),v.x,v.y,v.angle??0)?'underpass':'surface',kind:v.bus?'bus':'car',route:v.route,parked:!!(v.parked||v.selfParked),selfParked:!!v.selfParked,depotKey:v.depotKey}
}
function drivenStreetStyle(){
 return hijackedCar&&!hijackedCar.parked?(hijackedCar.shape||hijackedCar.style||cars[garage.selected][4]):cars[garage.selected][4]
}
function drivenStreetColor(){
 return hijackedCar&&!hijackedCar.parked?(hijackedCar.color||colors[garage.paint]):colors[garage.paint]
}
function drivenStreetLivery(){
 return hijackedCar&&!hijackedCar.parked?(hijackedCar.livery||0):liveryFor(garage,garage.selected)
}
function drivenStreetModel(){
 return models[drivenStreetStyle()]||models[cars[garage.selected][4]]||models.sedan
}
function driverBody(a=x,b=y,angle=bodyYaw){
 return localRoadBody({x:a,y:b,angle,style:drivenStreetStyle()})
}
function carContactAt(a,b,angle,prior=bodyYaw){
 if(!world63OwnerPlay||!roadBodies.length&&!roadWalkers.length)return null;
 const from=driverBody(x,y,prior),to=driverBody(a,b,angle);
 roadContactEpisodes.observe(from,roadBodies);
 roadContactEpisodes.observe(from,roadWalkers);
 return roadVehicleContact(roadBodies,from,to,{ignoreSelfParked:true})||roadVehicleContact(roadWalkers,from,to)
}
function stopOnVehicleContact(body){
 const now=performance.now();
 const speed=throttle;
 throttle=0;yawRate=0;
 brakeUntil=Math.max(brakeUntil,now+420);
 const fresh=roadContactEpisodes.enter(body);
 if(fresh===true||fresh===null&&now>=contactUntil){
  contactUntil=now+1050;
  trafficContact={key:'local-traffic-'+(++contactSequence),kind:body.kind,id:body.id,route:body.route,x:body.x,y:body.y,until:contactUntil};
  tell((body.kind==='pedestrian'?'接触到行人':body.kind==='bus'?'与公交车接触':body.kind==='tram'?'与有轨电车接触':'与另一辆车接触')+
   '，车辆已停下。请确认周围情况后再继续。');
  // Presentation hook only; never a verified crash, repair, fine or payment.
  canvas.dispatchEvent(new CustomEvent('xile:local-vehicle-contact',{
   detail:{kind:body.kind,severity:Math.min(1,Math.max(0,speed/660))}
  }));
 }
}
function manualLakeFooting(){
 return world63ScopedPlay&&!indoor()&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&!silverRide&&!coastRide&&!inDetention()
  ?lakeFooting(world?.at(x,y),x,y):null
}
function currentLakeCondition(){
 const snapshot=society?.tradeSnapshot(),actor=snapshot?.me,scope=society?.visualReturnScope();
 // The official GET binds this projection to the account and current life.
 // An old or unconfirmed read cannot certify the swimmer.
 if(snapshot?.readOnly!==true||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    snapshot.visualReturnScope!==scope||society.sessionRejected()||
    typeof actor?.cid!=='string'||!actor.cid)return null;
 const generation=actor.generation===undefined?1:actor.generation;
 return Number.isSafeInteger(generation)&&generation>=1?actor.sceneCondition:null;
}
let shoreAssist=null;
const canAssistShore=()=>!document.hidden&&!paused()&&(society?.roadClockPaused()??society?.tradeSnapshot()?.paused)!==true;
$('world63LakeAssist')?.addEventListener('click',()=>{
 if(!manualLakeFooting()||!canAssistShore())return;
 if(shoreAssist){shoreAssist=null;tell('已取消辅助，请用方向键或摇杆返回岸上。');return}
 const tile=world.at(x,y);
 shoreAssist=lakeReturnPoint(tile,x,y,(a,b,final)=>world.at(a,b)?.key===tile.key&&
  (final?walkable(a,b):!blocker('street',a,b,world,true,true)));
 if(!shoreAssist){tell('没有找到可通行的岸边，请沿原路游回或靠近另一侧。');return}
 stop();clearInput();tell('正在沿可通行方向返回岸上。');
});
function showLakeStatus(footing){
 const panel=$('world63Lake');
 if(!panel)return;
 if(!footing)shoreAssist=null;
 panel.hidden=!footing;
 if(!footing)return;
 const condition=currentLakeCondition();
 const label=condition?.waterRescue==='assisted-return'?(shoreAssist?'体力不支 · 正在辅助回岸':'体力不支 · 请使用辅助回岸'):
  footing.kind==='shore'?'湖边浅水':condition?.swimTrained===true?'湖中深水 · 已具备游泳能力':'湖中深水 · 未确认游泳能力，建议回岸';
 const message=$('world63LakeStatus'),control=$('world63LakeAssist');
 if(message.textContent!==label)message.textContent=label;
 const action=shoreAssist?'取消辅助':'辅助回岸';
 if(control.textContent!==action)control.textContent=action;
 control.disabled=!canAssistShore();
}
function steer(a,b,manual=false){
  if(!a&&!b)return;
  const [lateral]=rotate(a,b,angle());
  if(lateral)dir=Math.sign(lateral);
  let nx=x+a,ny=y+b;
  // One swept test per axis also permits walking along the edge of a bus
  // instead of getting stuck when moving diagonally.
  const road=world63OwnerPlay&&!indoor()&&roadBodies.length;
  const hitX=!!(a&&road&&pedestrianVehicleBlocked(roadBodies,x,y,nx,y));
  const fits=(u,v)=>coastService&&!indoor()&&nearCoastFerry(u,v)?walkable(u,v):manual&&world63ScopedPlay&&!indoor()
   ?!blocker('street',u,v,world,true,true):walkable(u,v);
  if(a&&!hitX&&fits(nx,y))x=nx;
  const hitY=!!(b&&road&&pedestrianVehicleBlocked(roadBodies,x,y,x,ny));
  if(b&&!hitY&&fits(x,ny))y=ny;
  if(world63OwnerPlay)canvas.dataset.blockedByVehicle=String(hitX||hitY);
}
let walkingMarch=0;
function joinWalk(e){
 if(e.id!==nearbyAssembly()?.id){tell('请步行到游行队伍旁。');return}
 if(watching)stopWatching();
 stop();clearInput();walkingMarch=e.id;tell('随队步行中，移动摇杆或按方向键可自行走动。')
}
let stride,exerting=false,wasMoving=false,sprintedThisFrame=false,frameSprintSeconds=0,footPaceThisFrame=0;
import {streetInput,steerStreet,streetMotion} from './city2d-steering.js';
function update(dt){
  if(footRoutePaused()||silverRide||coastRide)return;
  if(bridgeRide){walkBridge(dt);return}
  const [inputX,inputY]=streetMovementInput(stick,down);
  if(roadTrip&&car){
   const [,top,accel]=cars[garage.selected];
   const braking=brakePointer!==null||down.has('Space')||inputY>.26||performance.now()<brakeUntil;
   const trip=roadTrip;
   if(roadPosting)return;
   const step=driveRoad(trip,dt,inputY<-.12,clamp(inputX,-1,1),braking,reverse,top,accel);
   refreshToll(trip);
   [x,y]=step.position;heading=bodyYaw=step.heading;throttle=trip.speed;
   garage.distance+=Math.abs(step.delta);wheelRoll+=step.delta;
   canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
   canvas.dataset.routeMetres=Math.round(trip.at/24);
   canvas.dataset.speed=Math.round(kmh(throttle));canvas.dataset.heading=heading.toFixed(3);
   const label=(reverse?'R':trip.cruise?'巡航':'D')+' '+canvas.dataset.speed+' km/h';
   if($('speedometer').textContent!==label)$('speedometer').textContent=label;
   drivingDashboard?.speed((reverse?'R':trip.cruise?'巡航':'D')+' · '+canvas.dataset.speed+' km/h');
   const message=roadLabel(trip);
   if($('pin').textContent!==message)$('pin').textContent=message;
   if(trip.pullOver&&trip.at>=trip.stopAt&&!step.arrived){
    const kind=trip.pullOver;
    delete trip.pullOver;delete trip.stopAt;
    if(kind==='shoulder'&&freeway(trip))postStop(kind);
    else{setCar(false,0,false,true);tell('已驶出城际道路，在附近街道停靠。')}
    return
   }
   if(step.arrived){
    const name=cityNames[trip.destination];
    setCar(false);tell('驶入'+name+'，车辆已停靠在附近街道。')
   }
   return
  }
  // Unproject the screen direction, preserving the analogue stick magnitude.
  const pitch=angle()&&!flatTrainCabin()?cam.pitch:1;
  const strength=Math.hypot(inputX,inputY)/(Math.hypot(inputX,inputY/pitch)||1);
  const [a,b]=perspective?rotate(inputX,inputY,perspective.heading()+Math.PI/2):
   rotate(inputX*strength,inputY*strength/pitch,-angle());
  if(cab){
    [x,y]=cab.step(dt,performance.now(),inputY<-.15||Math.abs(inputX)>.25,down.has('Space')||inputY>.35);
    canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
    return
  }
  if(cycleRide){
   const active=cyclesStep(a,b,dt);
   canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
   canvas.dataset.cycleSpeed=Math.round(kmh(active.speed));
   $('cycleSpeed').textContent=twoWheelTypes[active.id].label+' · '+canvas.dataset.cycleSpeed+' km/h';
   return
  }
  let nextMarchPoint;
  if(walkingMarch){
   const e=nearbyAssembly();
   if(!e?.joined||walkingMarch!==e.id||a||b||path.length){
    if(!e?.joined||walkingMarch!==e.id)tell('暂时离开队伍，靠近后可以重新跟随。');
    walkingMarch=0
   }
   else nextMarchPoint=marchPoint(e,society.sceneTime(),0)
  }
  canvas.dataset.marching=String(walkingMarch);
  const before=near(),px=x,py=y,old=local(),waterBefore=manualLakeFooting();
  const wants=(!world63OwnerPlay||!document.hidden)&&(running||down.has('ShiftLeft')||down.has('ShiftRight'));
  const {exerting:requested,sprint,walking,pace,pathPace}=footGait({
   wantsRun:wants&&!waterBefore,moving:!!(a||b||path.length),outside:!car&&!indoor(),formal:world63OwnerPlay,stride,seconds:dt,alreadyRan:frameSprintSeconds});
  exerting||=requested;
  const fast=superWalkPaces(pace,pathPace,{authorized:world63OwnerPlay&&(society?.ownerSuperWalkAllowed()||gearHeld()),
   equipped:gear?.superWalkEquipped()||gearHeld(),focused:!document.hidden,land:!indoor()&&!waterBefore&&
    (!coastService||!nearCoastFerry(x,y)),
   freeFoot:!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&!silverRide&&!nextMarchPoint&&!watching,
   sprint:wants});
  const cabinJourney=society?.tradeSnapshot()?.me?.railJourney;
  const cabinCarry=g102CabinCarryPace(!!canvas.dataset.cabin&&isG102CabinLeg(passage?.leg),cabinJourney);
  const swimPaceTraining=waterBefore?.kind==='deep'&&currentLakeCondition()?.swimTrained===true;
  const waterPace=fast.manual*lakePace(waterBefore,swimPaceTraining)*cabinCarry;
  if(canvas.dataset.cabin&&isG102CabinLeg(passage?.leg))canvas.dataset.cabinLuggage=g102LuggageCarrying(cabinJourney)?'carrying':'stowed';
  else delete canvas.dataset.cabinLuggage;
  const noteStep=()=>{if(x!==px||y!==py){
    wasMoving=true;if(sprint&&!manualLakeFooting()){sprintedThisFrame=true;frameSprintSeconds+=dt}
    if(!car)footPaceThisFrame=waterPace
  }};

  if(car){
    const [,top,accel,turn]=cars[garage.selected];
    const control=world63OwnerPlay?streetInput(down,a,b):null;
    const moving=control?control.strength>0:a||b;
    const braking=brakePointer!==null||down.has('Space')||control?.brake||performance.now()<brakeUntil;
    if(moving&&operating)operate(false);
    if(parking&&(moving||control?.steer||braking))stopParking();
    if(parking){rollIntoBay(dt);return}
    if(planned&&!ramp&&moving){
      const ahead=world.at(x+132*Math.cos(heading),y+132*Math.sin(heading));
      const plan=rampPlan(ahead,x,y,heading);
      if(plan){ramp={...plan,distance:0};canvas.dataset.ramp='turning'}
    }
    if(ramp){
     throttle=roadMotion(throttle,dt,moving,braking,Math.min(165,top),accel).speed;
     takeRamp(dt)
    }else{
    let nextHeading;
    if(control){
     const pose=steerStreet(control,dt,heading,throttle,turn,reverse,yawRate,wheelTurn);
     nextHeading=pose.heading;yawRate=pose.yawRate;wheelTurn=pose.wheelTurn;
    }else{
     const desired=moving?Math.atan2(b,a):heading;
     const change=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));
     wheelTurn+=(clamp(change,-.48,.48)-wheelTurn)*Math.min(1,dt*11);
     const rate=throttle<30?turn*2:turn;
     const target=clamp(change*11,-rate,rate);
     yawRate+=(target-yawRate)*(1-Math.exp(-18*dt));
     const step=change*yawRate>0?Math.sign(change)*Math.min(Math.abs(change),Math.abs(yawRate*dt)):0;
     nextHeading=heading+(Math.abs(change)<.006?change:step);
    }
    if(clearRoad(x,y,world63OwnerPlay?nextHeading+laneYaw:nextHeading,false,world63OwnerPlay)&&
       !carContactAt(x,y,nextHeading+laneYaw))heading=nextHeading;
    else yawRate=0;
    let tangent=heading;
    const block=world.at(x,y),fast=block?.avenue&&!block.avenue.tram&&Math.abs(y-block.y-rail.mid)<=express.half&&!inTunnel(block,x,y,heading);
    const rawLimit=reverse?Math.min(156,top):fast?Math.min(top,80*24/3.6):top;
    const ground=world63OwnerPlay?driveSurface(world.at(x,y),x,y):'paved';
    const limit=rawLimit*(driveSurfaceSpeed(ground)||1);
    if(world63OwnerPlay)canvas.dataset.driveSurface=ground??'';
    const motion=control?streetMotion(throttle,dt,control,braking,limit,accel,heading):
     roadMotion(throttle,dt,moving,braking,limit,accel);
    throttle=motion.speed;
    const direction=reverse?-1:1;
    for(let left=motion.distance;left>0;left-=4){
      const len=Math.min(left,4),road=world.at(x,y);
      const stepX=direction*len*Math.cos(heading),stepY=direction*len*Math.sin(heading);
      const [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'
       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];
      const nx=x+dx,ny=y+dy;
      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;
      if(!clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle)){
       let movingContact=null;
       const settled=world63OwnerPlay&&approachDriveFixture(world,drivenStreetModel(),
        {x,y,heading:hullAngle},{x:nx,y:ny,heading:hullAngle},q=>{
         if(!clearRoad(q.x,q.y,hullAngle,false,false,hullAngle))return false;
         movingContact=carContactAt(q.x,q.y,hullAngle,hullAngle);
         return !movingContact
        });
       if(settled){
        const travelled=Math.hypot(settled.x-x,settled.y-y);
        x=settled.x;y=settled.y;garage.distance+=travelled;wheelRoll+=direction*travelled;
        if(movingContact)stopOnVehicleContact(movingContact);
        else{
         const now=performance.now();
         if(now>=staticContactUntil){
          brakeUntil=Math.max(brakeUntil,now+180);staticContactUntil=now+550;
          tell('碰到固定障碍，车辆已停稳。可倒车或转向。')
         }
        }
       }
       throttle=0;break
      }
      const contact=carContactAt(nx,ny,heading+laneYaw,heading+laneYaw);
      if(contact){stopOnVehicleContact(contact);break}
      tangent=Math.atan2(dy*direction,dx*direction);
      const travelled=Math.hypot(dx,dy);
      x=nx;y=ny;garage.distance+=travelled;wheelRoll+=direction*travelled
    }
    const offset=Math.atan2(Math.sin(tangent-heading),Math.cos(tangent-heading));
    const nextLaneYaw=laneYaw+(offset-laneYaw)*(1-Math.exp(-22*dt));
    if((!world63OwnerPlay||clearRoad(x,y,heading+nextLaneYaw,false,true,heading+laneYaw))&&
       !carContactAt(x,y,heading+nextLaneYaw,heading+laneYaw))laneYaw=nextLaneYaw;
    bodyYaw=heading+laneYaw;
    }
    const speed=Math.round(kmh(throttle));
    const fastRoad=world.at(x,y)?.avenue;
    const fastTag=fastRoad&&!fastRoad.tram&&!inTunnel(world.at(x,y),x,y,heading)&&Math.abs(y-world.at(x,y).y-rail.mid)<=express.half?'快 · 80 | ':'';
    $('step').textContent=fastTag+speed+' km/h';
    const condition=world63OwnerPlay&&drivingRegistered?society?.tradeSnapshot()?.me?.caravan?.condition:null;
    const label=(reverse?'R':'D')+'　'+speed+' km/h'+(Number.isSafeInteger(condition)&&condition>=0&&condition<=100?' · 车况 '+condition+'%':'');
    if($('speedometer').textContent!==label)$('speedometer').textContent=label;
    drivingDashboard?.speed(fastTag+(reverse?'R':'D')+' · '+speed+' km/h');
    canvas.dataset.heading=bodyYaw.toFixed(3);canvas.dataset.speed=speed;
    const tile=world.at(x,y),below=inTunnel(tile,x,y,heading);
    canvas.dataset.tunnel=String(below);
    if(below)$('speedometer').textContent='下穿 · '+label;
    const node=!below&&crossing(tile);
    const axis=Math.abs(Math.sin(bodyYaw))>.707?1:0;
    const delta=axis?node?.y-y:node?.x-x;
    const ahead=delta*Math.sign(axis?Math.sin(bodyYaw):Math.cos(bodyYaw));
    if(node&&ahead>0&&!reverse){
     const rule=instruction(node,transportTime()*50,dutyOrders,society?.tradeSnapshot()?.associations?.events);
     const light=['红灯','黄灯','绿灯'][rule.lights[axis]];
     $('speedometer').textContent=label+' · '+light+(rule.mode==='自动'?'':' · '+rule.mode);
     canvas.dataset.signal=light
    }else delete canvas.dataset.signal;
    if(performance.now()<contactUntil)$('speedometer').textContent+=' · 车辆接触';
    else if(performance.now()<staticContactUntil)$('speedometer').textContent+=' · 固定障碍';
  }else if(nextMarchPoint){
    const dx=nextMarchPoint.x-x,dy=nextMarchPoint.y+9-y;
    const d=Math.hypot(dx,dy);
    const step=Math.min(1,dt*walking/Math.max(d,.01));
    steer(dx*step,dy*step);
    if(d>2&&x===px&&y===py){walkingMarch=0;tell('前方有障碍，已停止跟随。')}
  }else if(shoreAssist&&waterBefore&&canAssistShore()&&!a&&!b){
    const dx=shoreAssist.x-x,dy=shoreAssist.y-y,dist=Math.hypot(dx,dy);
    const scale=Math.min(1,dt*waterPace/Math.max(.01,dist));
    steer(dx*scale,dy*scale,true);
    if(x===px&&y===py){
     shoreAssist=null;tell('回岸方向被挡住了，请手动绕开障碍。');return
    }
  }else if(a||b){
    shoreAssist=null;
    if(watching)autoWalk=false;
    if(path.length)stop();
    const d=dt*waterPace/Math.max(1,Math.hypot(a,b));
    if(fast.active)sweepOwnerSteps(a*d,b*d,(dx,dy)=>{
     const u=x,v=y;
     // Accelerated walking cannot enter water; an ordinary input can still wade in.
     steer(dx,dy);
     return x!==u||y!==v;
    });
    else steer(a*d,b*d,true);
  }else if(path.length){
    if(waterBefore){stop();tell('…70699 tokens truncated…前不能乘地铁。');return}
   const legs=plan.legs??[{from:plan.from,to:plan.to,line:{mode:'地铁',route:'metro2',label:metro2Name}}];
   const gate=plan.gate??metroStreetGate(legs[0].from);
   autoTrip={state:'metro-approach',metro:true,from:legs[0].from,to:legs[0].to,destination,longEgress:plan.longEgress,scope:society.visualReturnScope(),legs,index:1,leg:legs[0]};
   if(!gate||!startAutoWalk({...gate,name:legs[0].from},true))cancelAutoTrip();
   return
  }
  if(!partial&&plan.kind!=='bus'){
   if(plan.walkingProof)startAutoWalk({...destination,walkingProof:plan.walkingProof});
   else guideWalkingDestination(name,px,py);
   return
  }
  const scope=society.visualReturnScope();
  if(!scope||!society.live()||society.boardingIssue()){tell(society.boardingIssue()||'当前不能乘车。');return}
  const station=transportStops.get(plan.from);
  const platform=transitPlatformPoint(station,'公交');
  if(!platform){tell('这个站没有可步行到达的候车点，请另选路线。');return}
  const legs=plan.legs??[{from:plan.from,to:plan.to,line:plan.line}];
  autoTrip={state:'approach',origin:fresh.from,destination,scope,partial,longEgress:plan.longEgress||true,index:0,legs,leg:legs[0]};
  if(!startAutoWalk({name:plan.from,...platform,walkingProof:plan.accessProof},true)){
   cancelAutoTrip();tell('未能从当前位置走到最近的可乘车站。');
  }
 };
 tripConfirm.hidden=true;tripWalkInstead.hidden=true;
 tripSummary.textContent='正在规划前往 '+name+' 的路线…';
 if(openedSerial===tripApprovalSerial&&!tripApproval.open)tripApproval.showModal();
 const started=performance.now();
 setTimeout(()=>{
  if(openedSerial!==tripApprovalSerial)return;
  preview=planWithBudget();
  describe(preview.plan);
  canvas.dataset.tripPlanMs=String(Math.round(performance.now()-started));
  canvas.dataset.tripReady='1';
 },0);
}
tripApproval.addEventListener('close',()=>{tripApprovalSerial++;refreshTripPlanning=null;regionalBus.planningServices?.(world);campusFederalValidation.planningServices(world)});
bindDialogDismiss(tripApproval);
function currentRailGate(station,mode){
 if(!world63OwnerPlay||passage||!inMetro()||floor!==1||metro?.mode!=='高铁'||
    !station?.name||metro.name!==station.name||!['普通铁路','高铁'].includes(mode))return null;
 const id=mode==='普通铁路'?'ordinaryRail':'service';
 return terminalWayfinding(metro,room).find(row=>row.id===id&&walkable(...row.point,1));
}
const openTransit=transport({
 currentRailGate,
 streetBus:world63OwnerPlay?silverService:null,
 busPlatform:name=>transitPlatformPoint(transportStops.get(name),'公交'),
 busWalkingConnection:(from,to)=>canPlanAtFeet()?walkingStationDistance(from,to):null,
 findPlace:()=>$('trip').click(),
 navigateBusDestination:station=>{
  const point=transitPlatformPoint(station,'公交')??transitPlatformPoint(station,station?.mode);
  if(!point){tell('这个站没有可导航的入口。');return}
  offerAutomaticTrip(station.name,point.x,point.y,new Set(['公交']));
 },
 formalVehicles:world63OwnerPlay,
 enforcePlatforms:world63OwnerPlay,
 canDepart:()=>society?.live()===true&&!society.boardingIssue(),
 boardingIssue:()=>society?.boardingIssue()||'正在同步正式世界状态，请稍候。',
 flight:command=>society.compete(command),
 atAirportGate:name=>inMetro()&&metro?.mode==='航空'&&metro.name===name&&near()==='service',
 atTransitStop:world63OwnerPlay?arrivedAtTransitPlatform:station=>{
  if(!station||car||cab||passage||bridgeRide)return false;
  const stop=near();
  if(inMetro())return metro?.name===station.name&&stop==='service';
  if(indoor()||column(x)!==station.i||row(y)!==station.j)return false;
  const key=world.at(x,y).key;
  return stop===(key?'stop'+key:'bus')||stop==='tram-'+key||stop==='metro-'+key
 },
 guideToTransitStop:(station,mode=station?.mode??'公交',opts)=>{
  const gate=currentRailGate(station,mode);
  if(gate){plan(gate.id);return}
  if(indoor()){tell('请先出站，再从街上导航到出发站。');return}
  const point=transitPlatformPoint(station,mode);
  if(!point){tell('这个站没有可导航的上车点，请查看站内指引。');return}
  transitGuide?.start(station,mode,point,opts);
 },
 tramPlatform:name=>transitPlatformPoint(transportStops.get(name),'有轨电车'),
 metro2:async action=>{
  if(action.op==='board'){
   // Reuse only a recent acknowledgement at these exact feet and floor.
   // A changed position still needs publication before rechecking the train.
   const owner=autoTrip,scope=society.visualReturnScope();
   if(!scope||document.hidden||(!online.confirmedFooting()&&!await online.refresh()))return {error:'未同步站台位置，请稍后重试。'};
   const unit=metro2SampleAtMotion(society.trafficTime());
   if(document.hidden||owner!==autoTrip||scope!==society.visualReturnScope()||
      !society.live()||society.boardingIssue()||!inMetro()||metro?.name!==action.from||near()!=='service'||
      Math.hypot(Math.round(x)-metro2Gate.x,Math.round(y)-metro2Gate.y)>=metro2Gate.radius||
      unit?.id!==action.service||unit.from!==action.from||unit.to!==action.to||!unit.docked||unit.doors<.8)
    return {error:'当前位置或班次已变化，请在站台等候下一次开门。'};
   return society.compete({type:'metro2',...action});
  }
  for(let n=0;n<30;n++){const pending=society.compete({type:'metro2',...action});if(pending)return pending;await new Promise(r=>setTimeout(r,50))}
  return {error:'同步繁忙，请稍后重试'}
 },
 passenger:boardPassenger,
 track(route){
  if(!route){
   trainRide=null;worldViewport.classList.remove('onTrain');delete canvas.dataset.train;delete canvas.dataset.railGrade;delete canvas.dataset.railView;delete canvas.dataset.chainage;delete canvas.dataset.heading;

   yaw=railYawOffset=0;labelOrbit();lastPaint='';resize();return
  }
  if(!trainRide){
   delete canvas.dataset.floor;
   canvas.dataset.train=route.line;railYawOffset=0;resize()
  }
  trainRide=route;yaw=wrap(route.bearing+railYawOffset);labelOrbit();
  if(exterior()){
   canvas.dataset.x=Math.round(route.playerX);canvas.dataset.y=Math.round(route.playerY)
  }
 },
 railLife:async a=>{
  if(!society.tradeSnapshot())return;
  // A heartbeat may already be in flight. Only retry commands that have
  // not been submitted, never a purchase with an ambiguous response.
  for(let n=0;n<40;n++){
   const pending=society.compete({type:'railLife',...a});
   if(pending)return pending;
   await new Promise(resolve=>setTimeout(resolve,50))
  }
  return {error:'同步繁忙，请稍后重试'}
 },
 railRecord:()=>society?.tradeSnapshot()?.me,
 clock:()=>world63OwnerPlay?society?.trafficTime()??null:transportTime(),
  position:()=>indoor()&&street[locationId]?street[locationId].slice(0,2):[x,y],garage:()=>garage,
  canDrive:i=>society.canDrive(i),
  attempt:(model,city)=>{
   if(world63OwnerPlay)return;
   if(car){setCar(false);if(car)return}
   const tile=world.at(x,y);
   if(tile.lake||indoor()){tell('请先回到街上。');return}
   const u=clamp(Math.round(x-tile.x),100,548);
   society.attempt(model,city,{roadX:tile.x+u,roadY:Math.round(tile.y+throughLane(tile,u,1)),row:row(tile.y)})
  },
  dealership:i=>society.dealership(i),delay:city=>society?.delay(city),canChallenge:()=>society?.live(),
  challenge:(leg,done)=>society.challenge(leg,done),
  decorate(i,finish){
   (garage.liveries??={})[cars[i][4]]=finish;
   saveBook()
  },
  paintModel(i,paint){
   garage.paints??={};
   if(paint==null)delete garage.paints[cars[i][4]];
   else garage.paints[cars[i][4]]=paint;
   if(i===garage.selected)garage.paint=paintFor(garage,i);
   saveBook()
  },
  drive(selected,paint,dir){
   if(roadTrip||silverRide)return;
   if(world63OwnerPlay){markRegisteredPickup(selected);return}
   Object.assign(garage,{selected,paint});saveBook();setCar(true,dir)
  },
  locate(p){if(world63OwnerPlay)markRegisteredPickup();else setWaypoint({...p,name:'停车处'})},
  arrive({i,j,name,x:homeX,y:homeY,door},mode){
    bridgeRide=null;delete canvas.dataset.height;locationId='street';floor=1;delete canvas.dataset.floor;
    if(car){setCar(false);if(car)return}
    const tile=world.at(i*width,originY(j));
    setWaypoint(null);trail=[];throttle=0;
    if(world63OwnerPlay&&mode==='有轨电车'){
     const platform=transitPlatformPoint(transportStops.get(name),mode);
     if(!platform){destinations();refresh();tell('电车到站点暂不可用，已返回原上车站台。');return}
     x=platform.x;y=platform.y;
    }else [x,y]=street[tile.key?'stop'+tile.key:'bus'];
    if(door&&street[door])[x,y]=street[door];
    if(mode==='公交'&&Number.isFinite(homeX)&&Number.isFinite(homeY)){x=homeX;y=homeY}
    if(!book.visited.includes(name)){book.visited.push(name);saveBook()}
    if((mode==='地铁'||mode==='航空'||mode==='高铁'||mode==='普通铁路')&&tile.stops['metro-'+tile.key]){
     subway(tile);
     if(mode==='地铁'&&autoTrip?.metro&&autoTrip.state==='metro-riding'&&name===autoTrip.to&&
        society.tradeSnapshot()?.me?.metro2History?.id===autoTrip.service&&society.tradeSnapshot()?.me?.metro2History?.to===autoTrip.to){
      clearMetroWalk(()=>sessionStorage);
      autoTrip.state='metro-exit';
      if(!metroIndoorWalk({x:room.exit[0],y:room.exit[1],id:'exit'})){cancelAutoTrip();tell('已真实到站，请从 A 口出站。')}
     }
     return
    }
    destinations();refresh();tell('已到 '+name+'，可继续换乘。');canvas.focus({preventScroll:true})
  }
});
const metro2Board=button('候车',async()=>{
 if(metro2Board.disabled||metro2Busy)return;
 metro2Busy=true;metro2Board.disabled=true;
 try{const result=await openTransit.boardMetro2(metro?.name);if(result?.error)tell(result.error)}
 finally{metro2Busy=false}
});
metro2Board.id='metro2Board';metro2Board.hidden=true;$('orderHud').append(metro2Board);
let metro2Busy=false,legacyRailBusy=false;
const legacyRailClose=button('旧铁路行程待核对',async()=>{
 if(legacyRailBusy||legacyRailClose.disabled)return;
 legacyRailBusy=true;legacyRailClose.disabled=true;
 try{
  const packet=society?.tradeSnapshot(),reply=await openTransit.confirmLegacyRail(packet?.me,packet?.trafficClock);
  if(!reply?.ok)tell(reply?.error||'旧行程暂不能确认，请稍后再试。')
 }finally{legacyRailBusy=false}
});
legacyRailClose.hidden=true;legacyRailClose.id='legacyRailClose';
dockLegacyRailConfirmation(legacyRailClose,$('orderHud'),world63OwnerPlay?$('legacyRailMobile'):null,
 world63OwnerPlay?globalThis.matchMedia?.('(max-width:680px), (pointer:coarse) and (orientation:landscape) and (max-height:500px)'):null);
function updateMetro2(){
 const time=society?.trafficTime(),data=society?.tradeSnapshot(),me=data?.me;
 const legacy=world63OwnerPlay&&openTransit.legacyRailChoice(me,data?.trafficClock);
 legacyRailClose.hidden=!legacy||!!(passage||cab||car||cycleRide||silverRide||coastRide||roadTrip||bridgeRide||inDetention());
 if(legacy&&!legacyRailClose.hidden){
  legacyRailClose.disabled=legacyRailBusy||!legacy.ready||society?.live()!==true;
  const title=legacy.ready?'确认旧行程到达 '+legacy.to:'旧行程无法恢复在途位置 · 到原期限后可核对';
  if(legacyRailClose.textContent!==title)legacyRailClose.textContent=title
 }
 if(!passage&&!cab&&!car&&!cycleRide&&!silverRide&&!coastRide&&!inDetention()&&!document.hidden&&!metro2Busy){
  if(me?.railJourney)openTransit.resumeRail(me);
  if(!passage&&me?.metro2Journey&&openTransit.resumeMetro2(me.metro2Journey,me.generation)&&!autoTrip){
   autoTrip=resumeMetroWalk(()=>sessionStorage,society.visualReturnScope(),me);
  }
 }
 const platform=!passage&&!coastRide&&inMetro()&&metro2Stops.includes(metro?.name)&&near()==='service';
 metro2Board.hidden=!platform;
 if(!platform)return;
 const service=metro2SampleAtMotion(time);
 const ready=service?.from===metro.name&&service.doors>=.8&&society.live()&&!society.boardingIssue();
 metro2Board.disabled=!ready||metro2Busy;
 const title=ready?'乘上此班地铁 → '+service.to:'喜乐 2 号线 · 等待列车到站';
 if(metro2Board.textContent!==title)metro2Board.textContent=title
}
function openTransportDesk(){
 if(world63OwnerPlay)return openDestinationFinder();
 if(car){setCar(false);if(car)return}
 stop();clearInput();openTransit()
}
if($('mobility')){
 $('mobility').hidden=world63OwnerPlay;
 $('mobility').onclick=openTransportDesk;
}
// Official destination finder only navigates; the transport panel alone
// lists public services and checks the physical boarding point.
const coastHud=document.createElement('aside');coastHud.id='coastFerryHud';coastHud.hidden=true;
const coastCaption=document.createElement('span');
const coastScope=()=>coastPilotEnabled&&coastService&&!society?.sessionRejected()?society?.visualReturnScope():null;
const coastNow=()=>performance.now();
const coastBoard=button('上渡轮',()=>boardCoast(society?.trafficTime(),autoTrip?.coast?autoTrip:null));
function boardCoast(phase,trip){
 const boat=coastService?.at(phase);
 if(!coastCanBoard(boat))return false;
 if(trip&&!coastAutoBoard({trip,scope:coastScope(),service:coastService,voyage:boat,feet:[x,y],
  running:society?.live(),painted:coastRendered,now:coastNow()}))return false;
 coastRide={id:boat.id,cycle:boat.cycle,to:boat.to,trip};
 if(trip){transitGuide.cancel();trip.state='coast-riding'}
 canvas.dataset.coastFerry='aboard';
 [x,y]=[boat.x,boat.y];stop();clearInput();setWaypoint(null);
 return true
}
function updateAutomaticCoast(trip){
 if(society?.sessionRejected()||coastScope()&&coastScope()!==trip.scope){
  if(trip.state!=='coast-riding')cancelAutoTrip();
  return
 }
 if(!coastScope()||paused()||walkingSheetOpen()||society?.live()!==true)return;
 if(trip.state==='coast-approach'){
  const p=trip.plan.board;
  if(Math.hypot(p.x-x,p.y-y)>=.15||pedestrianVehicleBlocked(roadBodies,x,y,p.x,p.y))return;
  transitGuide.cancel();trip.state='coast-wait'
 }
 if(trip.state==='coast-wait')boardCoast(society.trafficTime(),trip);
 if(trip.state==='coast-egress'){
  // Never assume the planned destination remains walkable after docking.
  const destination=trip.destination;
  const metres=walkingStationDistance({x,y},destination);
  if(!Number.isFinite(metres)||!startAutoWalk(destination)){
   cancelAutoTrip();tell('已下船，但暂时找不到到目的地的步行路线。');return
  }
  trip.state='last'
 }
}
coastHud.append(coastCaption,coastBoard);if(coastPilotEnabled)worldViewport.append(coastHud);
function coastCanBoard(boat){
 const me=society?.tradeSnapshot()?.me,metro2Journey=me?.metro2Journey;
 const activeMetro=metro2Journey&&metro2Journey.generation===(me.generation??0);
 return !activeMetro&&!metro2Busy&&!trainRide&&!coastRide&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!silverRide&&!inDetention()&&!indoor()&&
  (!document.hidden||!!autoTrip)&&!paused()&&coastService?.canBoard(boat,[x,y],society?.live()===true,
   coastBerthVisible(boat,coastRendered,coastNow()))
}
function updateCoastRide(){
 const boat=coastService.at(society?.trafficTime());
 const stop=coastFerryStops.find(s=>Math.hypot(x-s.x,y-s.landY)<650);
 coastHud.hidden=(!coastRide&&!stop)||indoor();
 coastBoard.hidden=!coastCanBoard(boat);
 if(coastRide){
  const trip=coastRide.trip;
  if(trip&&(society?.sessionRejected()||coastScope()&&trip.scope!==coastScope())){
   coastRide=null;autoTrip=null;delete canvas.dataset.coastFerry;return
  }
  if(!boat||boat.id!==coastRide.id||trip&&(!coastScope()||society?.live()!==true))return;
  [x,y]=[boat.x,boat.y];canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
  if(coastArrival(coastRide,boat)&&(!trip||coastBerthVisible(boat,coastRendered,coastNow()))&&walkable(...boat.pier,0)&&
   !pedestrianVehicleBlocked(roadBodies,...boat.pier,...boat.pier)){
   [x,y]=boat.pier;if(trip)trip.state='coast-egress';coastRide=null;canvas.dataset.coastFerry='arrived';canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
   tell('已在'+boat.atPort+'停船靠岸'+(trip?'，继续步行导航。':'，请沿栈桥步行。'));destinations();refresh()
  }else if(coastCaption.textContent!=='海岸渡轮 · 前往 '+coastRide.to)coastCaption.textContent='海岸渡轮 · 前往 '+coastRide.to;
 }else if(stop){
  const message=society?.live()!==true?'共享世界暂停或未同步，当前不可登船。':boat?.atPort===stop.name?'已靠港，请步行至栈桥尽头上船（免费）。':'沿栈桥到泊位等候实船。';
  if(coastCaption.textContent!==message)coastCaption.textContent=message
 }
}

function indoorFinderReadOnly(){
 const finder=$('travel');
 return world63OwnerPlay&&(indoor()||finder.open&&finder.hasAttribute('data-finder-lookup-only'));
}
function canLookupFromRoom(){
 return world63OwnerPlay&&indoor()&&!inMetro()&&!inDetention()&&
  (inStore()||!!world?.venues.has(here()))&&!!finderReadOrigin(true,null,street[here()]);
}
function blockIndoorFinderRoute(){
 if(!indoorFinderReadOnly())return false;
 $('tripIntro').textContent='室内只查地点。走到街上后，再开始导航。';
 return true;
}
function selectFormalDestination(name,point){
 if(blockIndoorFinderRoute())return;
 if(!point||!Number.isFinite(point[0])||!Number.isFinite(point[1])){
  $('tripIntro').textContent='没有核对到可导航的入口，请另选地点。';return
 }
 if(car||cab||cycleRide||passage||silverRide||bridgeRide||coastRide){
  $('tripIntro').textContent=car?'本站附近尚无已接通的自动驾车路线。可先停车下车，再用自动步行或公交。':'你正在乘车；请结束当前行程后再选择目的地。';return
 }
 $('travel').close();if(autoTrip)cancelAutoTrip();transitGuide?.cancel();
 const [u,v]=point;
 canvas.dataset.destinationClickAt=String(performance.now());
 if($('autoPublicTrip')?.checked){offerAutomaticTrip(name,u,v);return}
 guideWalkingDestination(name,u,v)
}
function publicAreaGround(u,v){
 const tile=world.at(u,v);
 return !!tile&&!tile.lake&&!tile.network?.tunnel&&!pedestrianRoadPlace(tile,u,v)&&!onRoad(tile,u,v);
}
function resolveMapAccess(name,point,{approximate=true,safeArea=null}={}){
 const p=destinationAccess(point,(u,v)=>walkable(u,v,0),{approximate,safeArea});
 return p?{...p,name:p.approximate?name+'（附近）':name}:null;
}
function openCivicRoute(target,driving=false){
 // Seed the regular Finder without moving, boarding, ejecting, or selecting
 // a generic shuttle origin. Resolve the exact endpoint again at selection.
 const resolve=()=>civicDestination(target,{lookup:(i,j)=>world.at(i*width,originY(j)),walkable:(u,v)=>walkable(u,v,0),
  streetPlace:(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),approximate:true});
 const selected=resolve();
 if(!selected){tell('未核对到「'+(target?.name||'这个地点')+'」的可导航入口。');return}
 openDestinationFinder({selected,resolve,driving});
}
// Only Finder display/search use the frontage as an indoor reference.
// Route execution still uses the character's actual feet and its own guards.
function finderReadOrigin(inside,feet,door){
 const p=inside?door:feet;
 return Number.isFinite(p?.[0])&&Number.isFinite(p?.[1])?[p[0],p[1]]:null
}
const finderWorldPoint=()=>finderReadOrigin(indoor(),[x,y],street[here()]);
const mapDistanceTo=point=>{
 const at=finderWorldPoint();
 return destinationDistanceLabel(at&&point?metresFor(Math.hypot(at[0]-point[0],at[1]-point[1])):NaN)
};
const destinationShortcutIds=()=>walkShortcuts(indoor()?[]:Object.keys(local())).filter(id=>!!street[id]);
function destinationShortcut(id){
 const point=street[id],name=locNames[id]||point?.[2];
 if(!point||!name)return null;
 const label=mapDistanceTo(point),action=button(name,()=>{
  const live=resolveMapAccess(name,street[id]);
  if(live)selectFormalDestination(live.name,live.point);
  else $('tripIntro').textContent='这个地点的入口目前不可导航，请另选目的地。'
 });
 action.dataset.destination='door:'+id;action.dataset.shortcut=id;
 if(label){
  const detail=document.createElement('small');detail.textContent='直线 '+label;action.append(detail)
 }
 return action
}
// Use the same doors and physical stop projections used by the map.
const destinationAreas=[...wards,...villages];
const destinationTile=(i,j)=>world.at(i*width,originY(j));
function publicDoorPoint(tile,key){
 const door=tile?.stops?.[key];
 if(!door||!/^(road|district)-/.test(key)||walkable(door[0],door[1],0))return door;
 // Keep 16 units for the existing walking arrival threshold inside
 // the 29-unit door interaction circle. Never substitute a neighbour.
 const [a,b]=door,stops=Object.entries(tile.stops);
 for(let r=1;r<=12;r++)for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const u=a+dx*r,v=b+dy*r;
  if(world.at(u,v)!==tile||!publicAreaGround(u,v)||!walkable(u,v,0))continue;
  if(stops.some(([id,p])=>id!==key&&Math.hypot(p[0]-u,p[1]-v)<=r))continue;
  return [u,v];
 }
 return door;
}
function tileDestinationEntries(tile){
 if(!tile)return [];
 const i=column(tile.x),j=row(tile.y),city=tile.place?.area?.city??tile.urbanCity??nearestSeat(tile.x+420,tile.y+360),
  label=tile.area||cityNames[city]||'地图地点';
 return Object.entries(tile.stops).filter(([key,p])=>p?.[2]&&(!key.startsWith('stop')||p[2]!=='公交站'))
  .map(([key,p])=>({key:'door:'+key,name:p[2],near:p,detail:label,city,
   aliases:label.includes(' · ')?[label.split(' · ')[0]+p[2]]:[],
   point:()=>publicDoorPoint(destinationTile(i,j),key)}));
}
let destinationEntryCache=null,destinationEntryCacheKey='';
function destinationEntriesStamp(operating){
 const firms=society?.tradeSnapshot()?.firms??[];
 return [
  book.home?.id??'',book.home?.x??'',book.home?.y??'',
  firms.map(firm=>firm.name+':'+(firm.sites||[]).join(',')).join('|'),
  regionalBus.finderStatus?.(world)??'',
  JSON.stringify(operating.map(({from,to,line})=>[from,to,line?.route,line?.name])),
  coastScope()||'',
  society?.live()===true?'1':'0'
 ].join('~');
}
function destinationEntries(){
 // Validation can finish without changing the regional lookup status.
 const operating=[...silverService.services(),...regionalBus.finderServices(world),...campusFederalValidation.finderServices(world)].map(numberedService);
 const stamp=destinationEntriesStamp(operating);
 if(destinationEntryCache&&destinationEntryCacheKey===stamp)return destinationEntryCache;
 const rows=[];
 const place=(q,detail,aliases=[],kind='site')=>{
  rows.push({key:kind==='area'?'area:'+q.i+':'+q.j:'door:'+q.id,
   name:q.name,near:[q.i*width+420,originY(q.j)+360],detail,aliases,city:q.city,
   point:()=>{
    const tile=destinationTile(q.i,q.j);
    return q.id?publicDoorPoint(tile,q.id):tile?.stops[tile.key?'stop'+tile.key:'bus'];
   }});
 };
 const door=(id,name,near,detail,aliases=[])=>{
  const actual=()=>street[id];
  rows.push({key:'door:'+id,name,near,detail,aliases,point:actual});
 };
 // Core door metadata has short HUD labels, but the frontage is the
 // canonical place name. This includes the original in-world bank.
 for(const s of southFronts)door(s.plotId,s.name,street[s.plotId],cityNames[s.city]+' · 银杏路',[street[s.plotId]?.[2]]);
 door('shop','喜乐超市',street.shop,'喜乐城 · 银杏路',['超市']);
 if(book.home)rows.push({key:'home:registered',name:book.home.name,near:[book.home.x,book.home.y],
  detail:'我的住所',aliases:['家','回家'],point:()=>[book.home?.x,book.home?.y]});
 else door('home','家门口',street.home,'喜乐城 · 银杏路',['家']);
 const descriptors=[...landmarks,...schools];
 for(const q of descriptors)rows.push({key:'door:'+q.id,name:q.name,near:[q.i*width+420,originY(q.j)+360],
  detail:cityNames[q.city]||'喜乐城 · 联邦大道',
  point:()=>publicDoorPoint(destinationTile(q.i,q.j),q.id)});
 for(const q of destinationAreas)place(q,q.village?'乡镇 · 区域落点':'街区 · 区域落点',cityNames[q.city]?[cityNames[q.city]+q.name]:[], 'area');
 for(const [city,name] of cityNames.entries()){
  for(const [sector,product] of products.entries()){
   const q={...address(city,sector),city};
   place(q,name+' · 地图中的'+product.place,sector===10?[name+'菜市场']:[]);
   if(sector===8)rows.push({key:'pickup:'+q.id,name:q.name+' · 提车办事点',
    near:[q.i*width+420,originY(q.j)+360],detail:'货运站 · 营运车辆交付',city,
    aliases:[name+'提车点','营运车辆提车','提车点','提车办事点'],
    point:()=>freightPickupCounter(world,q.id)?.point});
  }
 }
 for(const firm of society?.tradeSnapshot()?.firms??[]){
  for(const site of firm.sites??[]){
   const q={...frontage(firm.city,site),city:firm.city,name:firm.name+(site!==firm.sites[0]?'分店':'')};
   place(q,cityNames[firm.city]+' · 企业门址',[firm.name]);
  }
 }
 const known=new Set([...southFronts.map(s=>s.plotId),'shop','home',...descriptors.map(q=>q.id)]);
 const shortcuts=new Set(destinationShortcutIds());
 for(const [id,p] of Object.entries(street)){
  if(known.has(id)||(!shortcuts.has(id)&&(id==='bus'||/^(stop|tram|metro|event|cart|sky)/.test(id)))||!p?.[2])continue;
  door(id,locNames[id]||p[2],p,'地图地点');
 }
 for(const q of [...capitals,...wilds])rows.push({key:'center:'+q.i+':'+q.j,name:cityNames[q.city]??q.name,
  near:[q.i*width+420,originY(q.j)+360],detail:q.theme||'城市中心',city:q.city,
  point:()=>{const tile=world.at(q.i*width,originY(q.j));return tile?.stops[tile.key?'stop'+tile.key:'bus']}});
 const existingRailStops=new Set(metro2Stops);
 for(const [id,q] of transportStops){
  const mode=q.mode||(existingRailStops.has(id)?'地铁':null);
  if(!mode||!['地铁','有轨电车','高铁','航空'].includes(mode))continue;
  rows.push({key:'station:'+mode+':'+id,name:id,near:[q.i*width+420,originY(q.j)+360],
   detail:mode+'入口 · 乘车条件另行核对',aliases:[id+mode+'站'],city:q.city,point:()=>{
    const p=transitPlatformPoint(q,mode);return p?[p.x,p.y]:null;
   }});
 }
 if(coastScope()&&society?.live()===true)for(const s of coastFerryStops){
  rows.push({key:'coast:'+s.name,name:s.name,near:[s.x,s.landY],detail:'晓港海岸渡轮试点 · 陆侧入口',
   aliases:['晓港渡轮','晓港码头'],point:()=>coastScope()&&society?.live()===true?[s.x,s.landY]:null});
 }
 for(const id of new Set(operating.flatMap(s=>[s.from,s.to]))){
  const q=transportStops.get(id),p=q&&transitPlatformPoint(q,'公交');
  if(!p)continue;
  const city=Number.isInteger(q.city)?q.city:nearestSeat(p.x,p.y);
  const identity=busFinderIdentity(id,cityNames[city],operating);
  if(!identity)continue;
  rows.push({key:'bus:'+id,name:id+(id.endsWith('站')?'牌':'站牌'),near:[p.x,p.y],
   ...identity,detail:identity.detail+(metroReserves.has(id)?' · 地铁预留（未开通）':''),point:()=>{
    if(![...silverService.services(),...regionalBus.finderServices(world),...campusFederalValidation.finderServices(world)].some(l=>l.from===id||l.to===id))return null;
    const p=transitPlatformPoint(q,'公交');return [p?.x,p?.y]
   }});
 }
 destinationEntryCache=rows;
 destinationEntryCacheKey=stamp;
 return rows
}
let refreshFinderBusLookup=null;
let finderNearbyTicket=0;
function requestCampusFinder(term){
 const query=term.replace(/站牌$/u,'站');
 const exact=[campusFederalBus.name,...campusFederalBus.stops.map(s=>s.name)].some(v=>destinationSearchTerm(v)===query);
 const city=cityNames[campusFederalBus.stops[0].city];
 campusFederalValidation.requestFinder(world,exact?city+query:query);
}
function distinguishMapDoors(rows,at){
 if(!at)return rows;
 const names=new Set(),repeated=new Set();
 for(const q of rows){
  if(names.has(q.name))repeated.add(q.name);
  names.add(q.name);
 }
 return rows.map(q=>{
  // Only exact street points carry the original frontage label.
  // Tile centres used to rank distant areas are not door coordinates.
  if(!repeated.has(q.name)||!q.key.startsWith('door:')||!q.near?.[2])return q;
  const dx=q.near[0]-at[0],dy=q.near[1]-at[1];
  const distance=destinationDistanceLabel(metresFor(Math.hypot(dx,dy)));
  if(!distance)return q;
  const bearing=['东','东南','南','西南','西','西北','北','东北'][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
  return {...q,detail:q.detail+' · '+(dx||dy?bearing+'侧直线 ':'')+distance};
 });
}
function regionalDirectory(specs,choose){
 const box=document.createElement('details'),title=document.createElement('summary');
 title.textContent='区域公交站网';
 const city=document.createElement('select'),rows=document.createElement('div'),info=document.createElement('p');
 city.setAttribute('aria-label','公交所在城市');rows.className='destinationMatches';
 info.setAttribute('aria-live','polite');
 const groups=new Map();
 for(const s of specs){
  const id=s.stops[0].city;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(s);
 }
 for(const id of [...groups.keys()].sort((a,b)=>a-b)){
  const opt=document.createElement('option');opt.value=String(id);opt.textContent=cityNames[id];city.append(opt);
 }
 let page=0;
 const prev=button('上一页',()=>render(page-1)),next=button('下一页',()=>render(page+1));
 function render(n){
  const lines=groups.get(Number(city.value))??[],pages=Math.max(1,Math.ceil(lines.length/6));
  page=Math.max(0,Math.min(n,pages-1));
  info.textContent=lines.length+' 条线路 · 第 '+(page+1)+' / '+pages+' 页 · 选线路核对沿途站牌及运营状态';
  prev.disabled=!page;next.disabled=page+1>=pages;
  rows.replaceChildren(...lines.slice(page*6,page*6+6).map(s=>button(s.name+(s.legs?.length>2?(busTerminals.has(s.hub)?' · 公交场站 ':' · 首末站 ')+s.hub+(metroReserves.has(s.hub)?'（地铁预留）':''):'')+' · '+s.stops.map(p=>p.name).join(' ↔ '),()=>{
   box.open=false;choose(s.legs?cityNames[s.city]+s.name:s.name);
  })));
 }
 city.onchange=()=>render(0);
 box.ontoggle=()=>{if(box.open)render(page)};
 box.append(title,city,info,rows,prev,next);
 return {box,reset(id){
  box.open=false;page=0;
  city.value=String(groups.has(id)?id:groups.keys().next().value);
 }};
}
function installDestinationSearch(){
 const group=document.createElement('div');group.id='destinationSearch';
 const label=document.createElement('label');label.htmlFor='findMapDestination';label.textContent='搜索目的地';
 const input=document.createElement('input');
 input.id='findMapDestination';input.type='search';input.maxLength=80;
 input.placeholder='例如：原耽银行、喜乐大学';input.autocomplete='off';
 const results=document.createElement('div');results.id='destinationSearchResults';results.hidden=true;
 const count=document.createElement('p');count.setAttribute('aria-live','polite');
 const list=document.createElement('div');list.className='destinationMatches';
 results.append(count,list);group.append(label,input);$('tripIntro').after(group);$('lines').before(results);
 let catalogue=[],generated=new Map(),matched=[],serial=0,busSearchName='',busLookup=null;
 const readBusLookup=()=>regionalBus.finderStatus(world)??campusFederalValidation.finderStatus(world)??xuelinFinderState(busSearchName)??apricotLocal.requestFinderStop(world,busSearchName);
 $('travel').addEventListener('close',()=>{regionalBus.requestFinder(world,'');requestCampusFinder('')});
 refreshFinderBusLookup=(servicesChanged=false)=>{
  if(!$('travel').open||!busSearchName)return;
  const next=readBusLookup();
  if(next===busLookup&&!servicesChanged)return;
  busLookup=next;catalogue=destinationEntries();renderMatches(input.value.trim(),false);
 };
 const select=entry=>{
  if(blockIndoorFinderRoute())return;
  const access={approximate:!entry.key.startsWith('bus:'),safeArea:/^(area|center):/.test(entry.key)?publicAreaGround:null};
  const live=resolveMapAccess(entry.name,entry.point(),access);
  if(!live){count.textContent='没有核对到可步行入口。你可改选附近的街道。';return}
  if($('motorwayMode')?.checked&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){
   $('travel').close();beginRoad(entry.city,()=>resolveMapAccess(entry.name,entry.point(),access));return
  }
  selectFormalDestination(live.name,live.point)
 };
 let shownMatches=[],resultPointer=null,resultRelease=null;
 function finishResultPress(){
  if(resultRelease!==null)clearTimeout(resultRelease);
  resultRelease=null;
  if(resultPointer===null&&$('travel').open)paintMatches()
 }
 list.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||!e.target.closest?.('button[data-destination]'))return;
  if(resultRelease!==null){clearTimeout(resultRelease);resultRelease=null}
  resultPointer=e.pointerId
 });
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
  if(resultPointer!==e.pointerId)return;
  resultPointer=null;
  if(type==='pointercancel')finishResultPress();
  else resultRelease=setTimeout(finishResultPress,350)
 },true);
 list.addEventListener('click',finishResultPress);
 $('travel').addEventListener('close',()=>{
  resultPointer=null;
  if(resultRelease!==null)clearTimeout(resultRelease);
  resultRelease=null
 });
 function paintMatches(){
  // A refresh may rebuild catalogue objects without changing the visible rows.
  if(matched.length===shownMatches.length&&matched.every((v,i)=>{
   const row=shownMatches[i];return v.key===row.key&&v.name===row.name&&v.detail===row.detail
  }))return;
  const focused=list.contains(document.activeElement)?document.activeElement.dataset.destination:null;
  shownMatches=matched;
  list.replaceChildren();
  let restore=null;
  for(const entry of shownMatches){
   const item=button(entry.name,()=>{
    // Keep the pressed identity, but use today’s validated entry if it still exists.
    const current=matched.find(q=>q.key===entry.key);
    if(current)select(current)
   }),about=document.createElement('small');
   item.dataset.destination=entry.key;about.textContent=entry.detail;item.append(about);list.append(item);
   if(indoorFinderReadOnly())item.setAttribute('aria-disabled','true');
   if(entry.key===focused)restore=item
  }
  if(focused)(restore??input).focus({preventScroll:true})
 }
 function renderMatches(term,searching){
  const route=numberedQuery(destinationSearchTerm(term));
  if(route)term=cityNames[route.city]+route.name;
  const at=finderWorldPoint();
  matched=distinguishMapDoors(searchDestinations([...catalogue,...generated.values()],term,at),at);
  count.textContent=matched.length?(indoorFinderReadOnly()?'室内可查看搜索结果':'选择地点查看路线')+(searching&&at?' · 继续核对附近地点':''):
   busLookup==='validating'?'正在核对该公交站的实车线路与站牌。':
   busLookup==='unavailable'?'该站实车路线未通过核验，暂不能作为候车站。可改搜街区。':
   searching?(at?'正在核对附近街区已有地点…':'正在按名称核对已登记地点…'):
   at?'未在登记地点和本次附近搜索找到。试试街区名，或在地图上选点。':'没有匹配的已登记地点。当前位置未核对到室外入口，未使用附近搜索。';
  // Never change the target underneath a press; render even when it is released without a click.
  if(resultPointer===null&&resultRelease===null)paintMatches()
 }
 function update(){
  const job=++serial,term=input.value.trim(),normalized=destinationSearchTerm(term);
  const line=numberedQuery(normalized);
  const lookup=line?destinationSearchTerm(cityNames[line.city]+line.query):normalized;
  regionalBus.requestFinder(world,lookup);requestCampusFinder(lookup);
  busSearchName=(line?.hub??normalized).replace(/站牌$/u,'站');
  xuelinFinderQuery=isXuelinFinderStop(busSearchName)?busSearchName:null;
  busLookup=readBusLookup();
  catalogue=destinationEntries();
  $('lines').hidden=!!term;results.hidden=!term;
  if(!term){matched=[];shownMatches=[];list.replaceChildren();count.textContent='';return}
  renderMatches(line?cityNames[line.city]+line.name:term,true);
  const at=finderWorldPoint();
  const namedAreas=destinationAreas.filter(q=>{
   const area=destinationSearchTerm(q.name);
   return normalized.length>=2&&(area.includes(normalized)||normalized.includes(area));
  });
  if(at)namedAreas.sort((a,b)=>Math.hypot(at[0]-a.i*width,at[1]-originY(a.j))-Math.hypot(at[0]-b.i*width,at[1]-originY(b.j)));
  const cells=destinationSurveyCells(at?{i:column(at[0]),j:row(at[1])}:null,namedAreas);
  const pump=()=>{
   if(job!==serial||!$('travel').open)return;
   for(let n=0;n<3;n++){
    const {value,done}=cells.next();
    if(done){renderMatches(term,false);return}
    for(const entry of tileDestinationEntries(destinationTile(...value))){
     if(generated.has(entry.key))continue;
     if(generated.size>=420)generated.delete(generated.keys().next().value);
     generated.set(entry.key,entry);
    }
   }
   renderMatches(term,true);setTimeout(pump,32);
  };
  setTimeout(pump,32);
 }
 const directory=regionalDirectory(cityBuses.list,name=>{
  input.value=name;update();input.focus();
 });
 group.after(directory.box);
 input.addEventListener('input',update);
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&matched.length===1){e.preventDefault();select(matched[0])}
 });
 return (term='')=>{
  directory.reset(nearestSeat(...(finderWorldPoint()??[x,y])));
  generated=new Map();input.value=term;update()
 }
}
const resetDestinationSearch=world63OwnerPlay?installDestinationSearch():null;
if(world63OwnerPlay){
 $('trip').textContent='找地点';
 const finder=$('travel');
 // These are lookup results indoors, including links to legacy local actions
 // whose handlers can clear a route before they meet the street-only guard.
 finder.addEventListener('click',event=>{
  const control=event.target.closest?.('button');
  if(!control||control.closest('.travelHeading form[method="dialog"]')||!blockIndoorFinderRoute())return;
  event.preventDefault();event.stopImmediatePropagation();
 },true);
 const locateVehicle=button('定位我的车辆',()=>{
  finder.close();markRegisteredPickup()
 });
 locateVehicle.id='findOwnedVehicle';
 const startMapPick=mode=>{
  if(!canPlanAtFeet()){tell('请先回到街上，再从地图选点。');return}
  const hint=(mode==='ground'?'请点可走的地面，屋顶不会拦截点选。':'请点地图上的建筑或路面选作目的地。')+'再点「找地点」或按 Esc 可取消。';
  mapPickSearch={term:$('findMapDestination')?.value??'',control:mode==='ground'?'findMapGround':'findMapMarker',
   hint,priorStatus:$('status').textContent};
  finder.close();mapPickPress=null;pickingDestination=mode;
  tell(hint);
  canvas.focus({preventScroll:true});
 };
 const mark=button('地图选点',()=>startMapPick('places'));
 mark.id='findMapMarker';
 const ground=button('只选地面',()=>startMapPick('ground'));
 ground.id='findMapGround';
 ground.title='忽略建筑屋顶，只选实际可走的地面';
 const controls=document.createElement('div');controls.id='findDestinationActions';controls.append(locateVehicle,mark,ground);
 $('tripIntro').before(controls);
 $('vehicle').hidden=true;
 $('vehicle').title='在正式车门旁上车，或停车后下车';
 $('travel').querySelector('h2').textContent='找地点';
}
function visit(index,city){
  bridgeRide=null;delete canvas.dataset.height;
  const [name,i,j]=city?[cityNames[city.city]??city.name,city.i,city.j]:districts[index];
  const tile=world.at(i*width,originY(j));
  const id=tile.key?'stop'+tile.key:'bus';
  if(national&&$('motorwayMode').checked&&city?.city!=null&&nearestSeat(x,y)!==city.city){
    $('travel').close();beginRoad(city.city);return
  }
  if(world63OwnerPlay){selectFormalDestination(name,street[id]);return}
  if($('navigate').checked||national&&$('motorwayMode').checked){
    const [u,v]=street[id];
    $('travel').close();setWaypoint({name,x:u,y:v});tell('按箭头方向行驶，点击方向提示可取消。');return
  }
  $('travel').close();openTransit({name,i,j},'shuttle')
}
if(national){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type='checkbox';input.id='motorwayMode';
 label.append(input,' 城际自驾 · 按实际车速走公路');
 $('mode').after(label);
 if(world63OwnerPlay){
  const row=document.createElement('label'),walk=document.createElement('input');walk.id='walkTrip';
  const arrow=$('navigate');arrow.checked=false;$('mode').hidden=true;
  const auto=document.createElement('input');auto.id='autoPublicTrip';
  for(const option of [auto,walk,arrow,input]){option.type='radio';option.name='destinationMode'}
  row.append(walk,' 只步行');label.replaceChildren(input,' 城际自驾');
  const modes=document.createElement('fieldset');modes.id='destinationModes';
  const heading=document.createElement('legend');heading.textContent='出行方式';
  const autoRow=document.createElement('label');autoRow.append(auto,' 公共交通优先');
  const filters=document.createElement('fieldset');filters.id='publicModeFilters';
  const filterTitle=document.createElement('legend');filterTitle.textContent='允许乘坐';
  const all=button('全部交通方式',()=>{});
  all.id='toggleAllTransitModes';all.type='button';
  const enabledModes=()=>[...filters.querySelectorAll('input[value]:enabled')];
  const readModes=()=>bulkTransitModes(enabledModes().map(mode=>mode.checked));
  function refreshAllModes(){
   const state=readModes();
   all.disabled=!state.enabled;all.setAttribute('aria-pressed',String(state.all));
   all.textContent='全部交通方式 · '+(state.all?'取消全选':'全选可用');
  }
  all.onclick=()=>{
   const state=readModes();if(!state.enabled)return;
   for(const mode of enabledModes())mode.checked=state.next;
   refreshAllModes();
  };
  filters.append(filterTitle,all);
  // Only actually integrated services appear here. Railway remains an
  // explicitly manual station interaction even when other modes are added.
  const connected=new Set(['公交','地铁']);
  for(const method of publicTripModes){
   if(!connected.has(method)||method==='高铁'||method==='普通铁路')continue;
   const choice=document.createElement('input');choice.type='checkbox';choice.value=method;choice.checked=true;
   const item=document.createElement('label');item.append(choice,' '+method);
   filters.append(item);
   choice.onchange=refreshAllModes;
  }
  // A closed/unverified pilot is not an available transport mode at all.
  // Detach its checkbox only; preserve its choice and every other mode.
  const ferryChoice=document.createElement('input');ferryChoice.type='checkbox';ferryChoice.value='渡轮';ferryChoice.checked=true;
  const ferryItem=document.createElement('label');ferryItem.append(ferryChoice,' 渡轮（晓港海岸试点）');
  ferryChoice.onchange=refreshAllModes;
  refreshPublicCoastMode=()=>{
   const ready=!!(coastScope()&&society?.live()===true&&coastService?.at(society.trafficTime()));
   if(ready===filters.contains(ferryItem))return;
   if(ready)filters.append(ferryItem);else ferryItem.remove();
   refreshAllModes()
  };
  const stationsOnly=document.createElement('small');stationsOnly.textContent='高铁和普通火车只导航到车站，须在站内自行检票乘车。';
  modes.append(stationsOnly);
  const guide=document.createElement('details'),head=document.createElement('summary'),info=document.createElement('div');
  head.textContent='高速公路 · 市内快速路 · ETC';info.id='roadGuide';
  guide.style.cssText='grid-column:1/-1;flex:1 0 100%;font-size:14px;padding:6px;max-height:36vh;overflow:auto;text-align:left';
  head.style.cssText='cursor:pointer;font-weight:bold;padding:5px';
  guide.append(head,info);guide.ontoggle=()=>{if(guide.open)fillRoadGuide()};
  modes.append(guide);
  refreshAllModes();
  auto.onchange=()=>{filters.hidden=!auto.checked};
  filters.hidden=true;
  modes.onchange=()=>{filters.hidden=!auto.checked};
  $('mode').before(modes);modes.append(heading,autoRow,filters,row,label);
 }
 input.onchange=()=>{if(input.checked){$('navigate').checked=false;if($('walkTrip'))$('walkTrip').checked=false}};
 $('navigate').onchange=()=>{if($('navigate').checked){input.checked=false;if($('walkTrip'))$('walkTrip').checked=false}}
}
function fillNearbyDestinationShortcuts(shortcuts,ticket,lookupOnly,localCell,worldPoint){
 if(ticket!==finderNearbyTicket||!$('travel').open||!shortcuts.isConnected)return;
 const closeEntries=[];
 // Add only confirmed operating bus stops; the generic corner marker is
 // not proof that a bus can actually be boarded there.
 for(const id of new Set(silverService.services().flatMap(s=>[s.from,s.to]))){
  const station=transportStops.get(id);
  if(!station||!localCell||Math.abs(station.i-localCell.i)>1||Math.abs(station.j-localCell.j)>1)continue;
  const point=()=>{const p=transitPlatformPoint(station,'公交');return p?[p.x,p.y]:null};
  const near=point();if(near)closeEntries.push({key:'bus:'+id,name:id+'站牌',near,point,busSide:id});
 }
 // A 3×3 local survey is enough for the first nearby list and keeps the
 // click path off the 25-tile world.at walk.
 const cells=destinationSurveyCells(localCell,[],9);
 // Resume the same iterator after a slow tile. Recreating it on each
 // timeout prevents the outer cells from ever reaching the shortlist.
 function scan(){
  if(ticket!==finderNearbyTicket||!$('travel').open||!shortcuts.isConnected)return;
  const until=performance.now()+UI_PATH_SLICE_MS;
  do{
   const step=cells.next();
   if(step.done){renderNearby();return}
   closeEntries.push(...tileDestinationEntries(destinationTile(...step.value)).filter(q=>!/^door:(?:home$|bus$|stop|metro|tram)/.test(q.key)));
  }while(performance.now()<until);
  setTimeout(scan,0);
 }
 scan();
 function renderNearby(){
  const ranked=closeEntries
   .filter(entry=>Array.isArray(entry.near)&&Number.isFinite(worldPoint?.[0]))
   .map(entry=>({entry,distance:Math.hypot(entry.near[0]-worldPoint[0],entry.near[1]-worldPoint[1])}))
   .sort((a,b)=>a.distance-b.distance||a.entry.key.localeCompare(b.entry.key))
   .slice(0,16)
   .map(row=>row.entry);
  const close=nearbyDestinations(ranked,worldPoint,{
   resolve:q=>usableDestination(q.point(),(u,v)=>walkable(u,v,0))
  });
  shortcuts.replaceChildren();
  for(const {entry,distance} of close){
   const choice=button(entry.name,()=>{
    const current=usableDestination(entry.point(),(u,v)=>walkable(u,v,0));
    if(current)selectFormalDestination(entry.name,current);
    else $('tripIntro').textContent='这个入口暂时无法步行到达，请换一个地点。';
   });
   choice.dataset.destination=entry.key;
   if(entry.busSide)choice.dataset.busSide=entry.busSide;
   const detail=document.createElement('small');detail.textContent='直线 '+destinationDistanceLabel(metresFor(distance));choice.append(detail);
   shortcuts.append(choice);
  }
  if(!shortcuts.childElementCount){
   const hint=document.createElement('p');
   hint.textContent=lookupOnly?'附近暂未核对到步行入口，可以按名称搜索。':'附近暂未核对到步行入口。可搜索地点，或在地图上选点。';
   shortcuts.append(hint);
  }
 }
}
function openDestinationFinder(shortcut=null){
  const finder=$('travel'),lookupOnly=world63OwnerPlay&&indoor();
  finder.toggleAttribute('data-finder-lookup-only',lookupOnly);
  if($('roadGuide')?.parentElement.open)fillRoadGuide();
  const resumePick=shortcut?null:mapPickSearch;
  restoreMapPickStatus(mapPickSearch);
  mapPickSearch=null;mapPickPress=null;pickingDestination=false;
  const previous=world63OwnerPlay?document.querySelector('#destinationModes input:checked')?.id:null;
  if(national&&!lookupOnly)$('motorwayMode').checked=false;
  const walkingOption=$('walkTrip');
  if(!world63OwnerPlay)nextRegisteredRoad=null;
  if(car&&!world63OwnerPlay){setCar(false);if(car)return}
  if(!world63OwnerPlay)stop();
  clearInput();if(!lookupOnly)$('navigate').checked=false;
  if(walkingOption&&!lookupOnly){
   refreshPublicCoastMode?.();
   walkingOption.disabled=!!(car||cab||cycleRide||passage||silverRide||bridgeRide||coastRide);
   $('autoPublicTrip').disabled=walkingOption.disabled;
   const restored=shortcut?.driving?$('motorwayMode'):previous?$(previous):null;
   const mode=restored&&!restored.disabled?restored:walkingOption.disabled?$('motorwayMode'):$('autoPublicTrip');
   mode.checked=true;
   $('publicModeFilters').hidden=mode.id!=='autoPublicTrip'
  }
  $('tripIntro').textContent=lookupOnly?'室内可搜索和查看附近地点，距离以建筑入口为参考。走到街上后，再开始导航。':world63OwnerPlay?'搜索或选择地点，选步行、公共交通或城际自驾。自动导航从当前位置开始。':national?'全国联调 · 63 城 · 接驳按公路里程和 50 倍世界时钟计时。城际自驾请选择其他城市，时速 99 公里时行驶 1 公里约需现实 36 秒。同城仍使用街道指路。':'地图单边约 '+kilometres(world.w).toFixed(1)+' 公里，按 '+cruiseKmh+' 公里时速直穿约需现实 '+Math.round(world.w/speed/60)+' 分钟。下列为直线距离，接驳车按世界时间行驶，勾选自驾只设导航。';
  if(!finder.open)finder.showModal();
  $('lines').replaceChildren(...districts.map(([name,i,j,,sight],n)=>{
    const distance=Math.hypot(x-i*width-300,y-originY(j)-360);
    const b=button(name,()=>visit(n)),detail=document.createElement('small');
    const label=kilometres(distance).toFixed(1)+' km';
    detail.textContent=sight+(label?' · 直线 '+label:'');
    b.append(detail);return b
  }));
  const cities=document.createElement('h3');cities.textContent=national?'全国城市中心':'十城中心';
  const other=document.createElement('h3');other.textContent='远郊与地标';
  const reserves=document.createElement('h3');reserves.textContent='原野与公路休息点';
  function tripButton(q){
    const name=cityNames[q.city]??q.name;
    const at=world63OwnerPlay?finderWorldPoint():[x,y];
    const dist=at?Math.hypot(at[0]-q.i*width-300,at[1]-originY(q.j)-360):NaN;
    const b=button(name,()=>visit(null,q)),detail=document.createElement('small');
    if(q.city!=null)b.dataset.city=String(q.city);
    else b.dataset.reserve=name;
    const km=at&&national?travelKm(at[0],at[1],q):kilometres(dist);
    const pretty=world63OwnerPlay?destinationDistanceLabel(km*1000):km.toFixed(1)+' km';
    detail.textContent=(national&&q.city!=null?seats[q.city].state+' · ':'')+q.theme+(pretty?' · '+pretty:'');
    b.append(detail);return b
  }
  const [home,park]=$('lines').children;
  $('lines').prepend(home,park,cities,...capitals.map(tripButton),reserves,...wilds.map(tripButton),other);
  if(coastService&&society?.live()===true){
   const head=document.createElement('h3');head.textContent='晓港海岸渡轮试点 · 免费';
   $('lines').prepend(head,...coastFerryStops.map(s=>button(s.name,()=>{
    selectFormalDestination(s.name,[s.x,s.landY]);
   })));
  }
  if(world63OwnerPlay){
   const familiar=document.createElement('h3');familiar.textContent='附近地点';
   const shortcuts=document.createElement('div');shortcuts.id='destinationShortcuts';
   // Indoor coordinates are local to the room, not a national map position.
   const worldPoint=finderWorldPoint();
   const localCell=Number.isFinite(worldPoint?.[0])&&Number.isFinite(worldPoint?.[1])
    ?{i:column(worldPoint[0]),j:row(worldPoint[1])}:null;
   const pending=document.createElement('p');
   pending.textContent='正在核对附近地点…';
   shortcuts.append(pending);
   const nearbyTicket=++finderNearbyTicket;
   setTimeout(()=>fillNearbyDestinationShortcuts(shortcuts,nearbyTicket,lookupOnly,localCell,worldPoint),0);
   const saved=document.createElement('details'),savedLabel=document.createElement('summary');
   saved.id='destinationSaved';
   savedLabel.textContent='家与喜乐城常用地点';saved.append(savedLabel);
   if(book.home){
    const choice=button('我的住所 · '+book.home.name,()=>{
     const current=resolveMapAccess(book.home.name,[book.home.x,book.home.y]);
     if(current)selectFormalDestination(current.name,current.point);
     else $('tripIntro').textContent='暂未核对到住所入口，请改用地图选点。'
    });
    saved.append(choice)
   }
   for(const id of new Set([...Object.keys(oldStreet),...favorites])){
    if(book.home&&id==='home')continue;
    const choice=destinationShortcut(id);if(choice)saved.append(choice)
   }
   $('lines').prepend(familiar,shortcuts,saved);
  }
  if(national){
    const city=nearestSeat(x,y),title=document.createElement('h3');
    title.textContent=cityNames[city]+' · 建设地块';
    const choices=districtSites.filter(q=>q.city===city).map(q=>{
      const current=development[q.id];
      const name=current?.phase==='open'?builds[current.kind].name:current?.phase==='vacant'?'已清场':current?'施工中':q.name.slice(2);
      return button(q.name.slice(0,2)+name,()=>{
       $('travel').close();
       if(world63OwnerPlay){
        world.at(q.i*width,originY(q.j));selectFormalDestination(name,street[q.id])
       }else if($('navigate').checked){
        world.at(q.i*width,originY(q.j));const [u,v]=street[q.id];setWaypoint({name,x:u,y:v})
       }else openTransit({...q,name,door:q.id},'shuttle')
      })
    });
    const federal=document.createElement('h3');federal.textContent='喜乐城 · 联邦大道';
    park.after(federal,...landmarks.map(q=>button(q.name,()=>{
     $('travel').close();
     if(world63OwnerPlay){
      world.at(q.i*width,originY(q.j));selectFormalDestination(q.name,street[q.id])
     }else if($('navigate').checked){
      world.at(q.i*width,originY(q.j));const [u,v]=street[q.id];setWaypoint({name:q.name,x:u,y:v})
     }else openTransit({...q,door:q.id},'shuttle')
    })),title,...choices)
  }
  if(world63OwnerPlay)$('destinationSaved').append(home,park);
  if(book.home&&!world63OwnerPlay){
    $('lines').append(button('回 '+book.home.name,()=>{
      if(world63OwnerPlay){selectFormalDestination(book.home.name,[book.home.x,book.home.y]);return}
      if($('navigate').checked){$('travel').close();setWaypoint(book.home);return}
      $('travel').close();openTransit({...book.home,i:column(book.home.x),j:row(book.home.y)},'shuttle')
    }))
  }
  $('record').textContent='已到 '+book.visited.length+' 站 · 委托 '+book.jobs+' 单 · 渔获 '+book.fish+' 条'+(book.best?' · 最快 '+book.best+' 秒':'');
  if(friend)$('lines').append(button('与'+friend.name+'道别',()=>{friend=null;trail=[];ledger();$('travel').close()}));
  if(book.race)$('record').textContent+=' · 车赛 '+book.race+' 秒';
  if(!finder.open)finder.showModal();
  const searchTerm=resumePick?.term??'';
  setTimeout(()=>{
   try{resetDestinationSearch?.(searchTerm)}catch{/* Keep the finder closable even if a catalogue refresh fails. */}
  },0);
  $('civicDestinationChoice')?.remove();
  let mapPickAction=null;
  if(shortcut){
   const panel=document.createElement('section');panel.id='civicDestinationChoice';
   const title=document.createElement('strong');title.textContent='目的地：'+shortcut.selected.name+(shortcut.selected.approximate&&!shortcut.selected.name.endsWith('（附近）')?'（附近）':'');
   const planRoute=button('查看到这里的路线',()=>{
    if(blockIndoorFinderRoute())return;
    const live=shortcut.resolve();
    if(!live){planRoute.textContent='入口已变化，请重新选择地点';planRoute.disabled=true;return}
    const town=live.city??nearestSeat(...live.point);
    if($('motorwayMode')?.checked&&nearestSeat(x,y)!==town){$('travel').close();beginRoad(town,shortcut.resolve);return}
    selectFormalDestination(live.approximate&&!live.name.endsWith('（附近）')?live.name+'（附近）':live.name,live.point);
   });
   planRoute.dataset.civicDestination=shortcut.selected.id;
   panel.append(title);if(!lookupOnly)panel.append(planRoute);
   $('destinationModes').after(panel);
   if(shortcut.mapPick&&!lookupOnly)mapPickAction=planRoute;
  }
  if(lookupOnly)for(const control of finder.querySelectorAll('#lines button,#destinationSearchResults button'))
   control.setAttribute('aria-disabled','true');
  if(!finder.open)finder.showModal();
  if(mapPickAction)mapPickAction.focus({preventScroll:true});
  else if(resumePick){
   const restore=$(resumePick.term.trim()?'findMapDestination':resumePick.control);
   restore?.focus()
  }
}
$('trip').onclick=()=>{
 if(world63OwnerPlay&&indoor()&&!canLookupFromRoom())return;
 openDestinationFinder();
};
function trackJob(){
  const d=Math.hypot(x-job.x,y-job.y),arrow='→↘↓↙←↖↑↗'[(8+Math.round(Math.atan2(job.y-y,job.x-x)*4/Math.PI))%8];
  const label=d<29?'到达 · 按 E 交付':arrow+' '+job.title+' · '+Math.ceil(d/160)+' 秒步程';
  if($('task').textContent!==label)$('task').textContent=label;
}
function finishJob(k){
  if(!job||k!==job.id)return false;
  const time=Math.round((performance.now()-job.start)/100)/10;
  const pay=friend?14:10;remember({id:job.sender,name:job.from},2);changeCredit(pay);
  book.jobs++;book.best=Math.min(book.best||Infinity,time);saveBook();
  tell(job.from+' 收到回执，获得 '+pay+' 联邦币！用时 '+time+' 秒。');
  job=null;$('task').hidden=true;refresh();return true
}
function social(p){
  const follow=button(friend?'结束同行':'邀请同行',()=>{
    if(!friend&&!book.contacts[p.id]?.level){$('body').textContent='先帮我送一件东西，或者送束花，我们熟了再一起走吧。';return}
    friend=friend?null:p;trail=[];ledger();follow.textContent=friend?'结束同行':'邀请同行';
    $('body').textContent=friend?'走吧，我在你后面。上车我也一起去。':'下次再一起散步！'
  });
  const request=button(job?'查看委托':'接个委托',()=>{
    if(!job){
      const choices=[],stations=[];
      for(const [di,dj] of [[1,0],[0,1],[-1,0],[0,-1],[2,0]]){
        const tile=world.at((column(x)+di)*width,originY(row(y)+dj));
        if(tile)for(const [id,[u,v,name]] of Object.entries(tile.stops)){
          if(id.startsWith('stop'))stations.push({id,x:u,y:v,name:'邻区公交站'});
          if(!id.startsWith('stop')&&!world.venues.get(id)?.site)choices.push({id,x:u,y:v,name})
        }
      }
      const dest=choices[(p.name.codePointAt(0)+book.jobs)%choices.length]||stations[0];
      [dest.x,dest.y]=street[dest.id];
      const item=['明信片','鲜花','借阅书','便当'][book.jobs%4];
      job={...dest,title:item+'送到'+dest.name,from:p.name,sender:p.id,start:performance.now()};
      $('task').hidden=false;trackJob()
    }
    $('body').textContent=job.from+' 的委托 · '+job.title+'。到门口下车互动即可交付。';
    request.textContent='带路';request.onclick=()=>{modal.close();guideJob()}
  });
  $('rides').append(follow,request);
  if(society.live()&&p.id.startsWith('civic-')){
   if(Number(p.id.slice(6))<180&&Math.hypot(p.x-x,p.y-y)<125){
    if(!society.trade())$('rides').append(button('帮工接单',()=>{modal.close();helper.offer(p)}));
    $('rides').append(button('街头互动',()=>{modal.close();sports.open(p)}))
   }
   $('rides').append(button('留个联系方式',()=>{modal.close();society.contact(Number(p.id.slice(6)))}))
  }
  if(indoor()&&!inStore()&&p.id.startsWith('civic-')){
    const lot=world.venues.get(here());
    $('rides').append(button('询问招聘',()=>{modal.close();society.open(lot.city,lot.sector,lot.firm)}))
  }
  if(job)$('rides').append(button('放弃委托',()=>{job=null;$('task').hidden=true;modal.close()}))
}
function guideJob(){
  if(!job)return;
  if(indoor()){tell('请先走出室内。');return}
  if(Math.hypot(x-job.x,y-job.y)>12000){tell('距离太远，请搭乘快线返回接单地区。');return}
  world.at(job.x,job.y);
  if(car){setCar(false);if(car)return}
  if(!finishJob(near()))plan(job.id)
}
$('task').onclick=guideJob;
let fishing=false,lineStart=0,hook=0;
function castLine(){
  clearInput();$('fish').showModal();
  function cast(){
    fishing=true;lineStart=performance.now();
    $('hint').textContent='当浮标进入绿色区间时收线。';$('reel').textContent='收线';
    function tick(t){
      if(!fishing||!$('fish').open)return;
      hook=.5-.49*Math.cos((t-lineStart)/510);
      $('pond').lastElementChild.style.left=hook*100+'%';requestAnimationFrame(tick)
    }
    tick(lineStart)
  }
  $('reel').onclick=()=>{
    if(!fishing){cast();return}
    fishing=false;
    if(hook>=.57&&hook<=.8){
      book.fish++;saveBook();
      $('hint').textContent='钓到了'+['一条银鲫','一尾锦鲤','一条青鱼'][book.fish%3]+'！共 '+book.fish+' 条。'
    }else $('hint').textContent='鱼跑了，等浮标进入绿色区再试试。';
    $('reel').textContent='再抛一次'
  };
  cast()
}

rebuild();chooseRoute();
const growth=$('growth'),worksDialog=$('worksDialog');
async function worksReport(){
 const data=await society.compete();
 if(!worksDialog.open)return;
 if(!data?.me){
  $('stats').textContent=data?.error||'正在同步，点击刷新工程';return
 }
 $('stats').textContent=cityNames[nearestSeat(x,y)]+' · 可用余额 '+(data.account?.deposit??0)+' 元';
 workPanel({world,x,y,data,select:Number($('projects').querySelector('select')?.value),
  send:async a=>{
   await online.refresh();
   const reply=await society.compete({type:'works',...a});
   if(reply?.me)$('stats').textContent=reply.me.history[0]+' · 余额 '+reply.account.deposit+' 元';
   return reply
  },
  travel:q=>{worksDialog.close();if(world63OwnerPlay)openCivicRoute(q);else openTransit(q,'shuttle')}
 })
}
$('grow').onclick=()=>{
 const data=society?.tradeSnapshot();
 const city=national?nearestSeat(x,y):Math.min(2,world.at(x,y)?.place?.area?.city??0);
 replay(growth,cityNames[city],data?.archive?.[city]);
 growth.showModal()
};
if(worksDialog){
 $('publicWorks').onclick=()=>{
  if(car){setCar(false);if(car)return}
  if(indoor()||passage){tell('请走到街面查看工程。');return}
  clearInput();stop();$('projects').replaceChildren();$('stats').textContent='查询本市公共工程…';
  worksDialog.showModal();worksReport()
 };
 $('reloadWorks').onclick=worksReport
}
destinations();resize();refresh();tell('点地点步行，走近门口互动。');queueMainFrame();


// Map movements never write to an account. Only this
// explicitly opened dialog can communicate with the server. No chat history,
// account IDs, credentials or movement coordinates are sent by this client.
function setupNpcDialog(){
  const open=$('npcOpen'),close=$('npcClose'),reply=$('npcReply'),status=$('npcStatus');
  const form=$('npcForm'),message=$('npcMessage'),send=$('npcSend'),count=$('npcCount');
  const login=$('npcLogin'),reload=$('npcReload'),endpoint='/api/world/npc';
  const choices=[...$('npcWho').querySelectorAll('button')];
  const admitted=()=>!world63OwnerPlay||society?.communicationsAllowed()===true;
  let controller,session=0,ready=false,busy=false,recipient=clerk;
  const pending=new Map();
  const text=()=>message.value.normalize('NFC').replace(/\s+/gu,' ').trim();
  const current=id=>id===session&&talk.open;
  function state(){
    const n=Array.from(text()).length;
    count.textContent=n+' / 240';
    for(const el of choices)el.disabled=busy;
    message.readOnly=busy;
    message.setAttribute('aria-invalid',String(n>240));
    count.style.color=n>240?'#a1371b':'';
    send.disabled=!admitted()||!ready||busy||!n||n>240;
    send.textContent=busy?'正在发送…':n>240?'请缩短至 240 字以内':'发送给'+recipient.name
  }
  function show(s){reply.textContent=s;reply.hidden=!s}
  function clear(){
    session++;controller?.abort();controller=null;
    ready=false;busy=false;status.textContent='';message.value='';show('');
    form.hidden=reload.hidden=login.hidden=true;state()
  }
  function fail(code,posting){
    const loginRequired=code===401;
    if(loginRequired){message.value='';if(posting)show('')}
    const unavailable=[401,403,404,405,503].includes(code);
    ready=posting&&!unavailable;
    login.hidden=!loginRequired;
    reload.hidden=ready;
    form.hidden=!ready;
    const problem={
      401:'请先登录，回来后点「重新连接」。',403:'当前账号无法发送消息。',
      404:'对话服务暂未开通，仍可继续逛街。',405:'对话服务暂未开通，仍可继续逛街。',
      409:'消息编号冲突，请修改内容后重新发送。',413:'这条消息太长了，请缩短后再试。',
      400:'消息格式不符合要求，请修改后再试。',422:'这条消息无法发送，请修改后再试。',
      429:'消息太频繁，请稍后再试。',503:'对话服务暂不可用，请稍后重新连接。'
    };
    status.textContent=problem[code]||(posting?'暂时无法确认是否送达。可用原文重试。':'暂时连不上对话服务，仍可继续逛街。')
  }
  async function call(id,payload){
    if(!admitted()){fail(403,!!payload);return}
    const ctrl=new AbortController();controller=ctrl;
    const timer=setTimeout(()=>ctrl.abort(),12000);
    try{
      const res=await fetch(payload?endpoint:endpoint+'?uid='+encodeURIComponent(recipient.uid),{
        signal:ctrl.signal,credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
        method:payload?'POST':'GET',
        headers:payload?{Accept:'application/json','Content-Type':'application/json'}:{Accept:'application/json'},
        body:payload?JSON.stringify(payload):undefined
      });
      if(!current(id))return;
      if(!res.ok){
        fail(res.status,!!payload);
        const wait=Number(res.headers.get('retry-after'));
        if(res.status===429&&Number.isSafeInteger(wait)&&wait>0&&wait<=86400){
          status.textContent=wait<60?'消息太频繁，请 '+wait+' 秒后再试。':'消息太频繁，请约 '+Math.ceil(wait/60)+' 分钟后再试。'
        }
        return
      }
      if(!res.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('response_type');
      const body=await res.json();
      if(!current(id))return;
      const line=payload?body.reply:body.greeting;
      if(body.ok!==true||body.npc?.uid!==recipient.uid||typeof line!=='string'||!line.trim()||line.length>2400)throw Error('invalid_reply');
      show(line);
      if(!payload&&body.authenticated===false){fail(401,false);return}
      if(!window.crypto?.subtle||!window.crypto.randomUUID){
        status.textContent='当前浏览器无法安全发送，请通过 HTTPS 打开本站。';return
      }
      if(payload){
        pending.delete(recipient.uid);message.value='';status.textContent=body.replayed?'已确认上次送达，未重复发送。':'已收到'+recipient.name+'的回复。'
      }else status.textContent=pending.has(recipient.uid)?'上次发送未确认，重发原文可核对。':'';
      ready=true;form.hidden=false;login.hidden=reload.hidden=true
    }catch{
      if(current(id))fail(0,!!payload)
    }finally{
      clearTimeout(timer);
      if(current(id)){busy=false;controller=null;state()}
    }
  }
  function connect(){
    const draft=message.value;
    clear();message.value=draft;
    status.textContent='正在联系'+recipient.name+'…';
    call(session,null)
  }
  function select(key){
    if(!Object.hasOwn(residents,key)||busy)return;
    recipient=residents[key];
    for(const el of choices)el.setAttribute('aria-pressed',String(el.dataset.actor===key));
    $('npcTitle').textContent=recipient.name;
    $('npcRole').textContent='喜乐超市 · '+recipient.role+' · '+profileLine(residentProfile(recipient.uid,society.residentAgeTime()));
    document.querySelector('#npcTalk .portrait').dataset.person=key;
    message.placeholder=key==='desk'?'比如：今天店里忙吗？':key==='manager'?'比如：当店长是什么感觉？':'比如：你喜欢看什么书？';
    message.value='';connect()
  }
  for(const el of choices)el.onclick=()=>{
    if(recipient.key===el.dataset.actor||busy)return;
    if(!form.hidden&&text()){
      status.textContent='请先发送或清空草稿，再换一位街坊。';message.focus();return
    }
    select(el.dataset.actor)
  };
  talkTo=key=>{
    if(!admitted()||talk.open||modal.open||!Object.hasOwn(residents,key))return;
    clearInput();talk.showModal();select(key)
  };
  open.onclick=()=>talkTo('desk');
  close.onclick=()=>{clear();talk.close()};
  talk.addEventListener('cancel',clear);
  talk.addEventListener('close',()=>{if(!talk.open)clear()});
  addEventListener('pagehide',()=>{if(talk.open)talk.close();clear()});
  reload.onclick=connect;
  message.addEventListener('input',state);
  form.onsubmit=async e=>{
    e.preventDefault();state();
    if(!talk.open||send.disabled)return;
    const id=session,value=text();busy=true;state();status.textContent='正在发送…';
    try{
      // Keep only an ephemeral digest and nonce after an ambiguous response;
      // retries reuse the original id for the same message, even after closing.
      const hash=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
      if(!current(id))return;
      const fingerprint=Array.from(new Uint8Array(hash)).join('.');
      if(pending.get(recipient.uid)?.fingerprint!==fingerprint)pending.set(recipient.uid,{fingerprint,id:window.crypto.randomUUID()});
      await call(id,{uid:recipient.uid,message:value,requestId:pending.get(recipient.uid).id})
    }catch{
      if(current(id)){busy=false;status.textContent='无法准备消息，未发送。';state()}
    }
  };
  if(!world63OwnerPlay)open.disabled=false
}
if(talk&&!world63ReadOnly&&(!world63ScopedPlay||world63OwnerPlay))setupNpcDialog();


gear=pocket(canvas,()=>!armory.held()&&!cab&&!car&&!bridgeRide&&!inDetention()&&!paused()&&society?.live(),tell,clearInput,{
 official:world63OwnerPlay,
 ownerSuperWalkAllowed:()=>society?.ownerSuperWalkAllowed()===true||gearHeld(),
 ownerSuperWalkIntended:()=>society?.ownerSuperWalkIntended()===true,
 ownerSuperWalkEquipped:()=>society?.ownerSuperWalkEquipped()===true||gearHeld(),
 ownerSuperWalkScope:()=>society?.ownerSuperWalkScope()||gearScope(),
 setOwnerSuperWalkIntent:(value,scope)=>{
  const ok=society?.setOwnerSuperWalkIntent(value,scope)===true;
  if(value===false)gearResume.save(scope||gearScope(),false);
  else if(ok)gearResume.save(scope||gearScope(),true);
  return ok||value===false&&gearHeld();
 },
 refreshOwnerEquipment:()=>society?.refreshOwnerEquipment(),
 confirmOwnerSuperWalk:async()=>{const r=await society?.refreshOwnerEquipment(true);return r?.ownerEquipment?.includes('super-walk')&&society?.ownerSuperWalkAllowed()===true},
 officialIdentity:()=>society?.visualReturnScope(),
 ownerAk47Ground:()=>canPlanAtFeet()&&!coastSea(x,y)&&!armory.held()&&!document.hidden,
 ownerAk47Presence:()=>online?.refresh(),
 ownerAk47Effect:scope=>{
  if(!canPlanAtFeet()||coastSea(x,y)||armory.held()||document.hidden||scope!==society?.visualReturnScope())return false;
  ownerAk47Pulse={x,y,scope,at:performance.now(),steady:matchMedia('(prefers-reduced-motion: reduce)').matches};
  return true
 },
 officialCanConsume:()=>society?.officialNutritionAllowed()===true,
 notebookAllowed:()=>!cycleRide&&!silverRide&&!passage&&!trainRide&&!cab&&!car&&!bridgeRide&&!inDetention()&&society?.officialNutritionAllowed()===true,
 openOwnedJournal:()=>{stop();clearInput();return society?.openPersonalJournal()===true},
 state:()=>society?.tradeSnapshot(),post:cmd=>society.compete(cmd),free:()=>!armory.held(),
 homeCity:()=>{
  const lot=world.venues.get(here());
  const place=indoor()?null:world.at(x,y)?.place;
  const local=lot?.city??lot?.address?.area?.city??place?.area?.city??place?.city??0;
  return local<3?local:0
 },
 travel:(city,sector)=>society.visit(city,sector),
 atCounter:firm=>atCabinet()&&near()==='counter'&&(firm==null||firm===cabinetId()),visitCounter:()=>daily.counter(),
 fish:()=>{
  const k=near();
  if(k==='湖心桥'||k==='风铃亭'||k?.startsWith('pond-'))castLine();
  else tell('请先走到湖心桥、风铃亭或池塘钓点。')
 },
 flowers:()=>book.flowers||0,
 give:()=>{
  if(!book.flowers)return '还没有鲜花。';
  if(!nearbyPerson)return '请走近要送花的街坊。';
  book.flowers--;
  return nearbyPerson.name+' 收到了花 · 交情 '+remember(nearbyPerson,2)
 }
});
const roomKey=()=>indoor()?locationId+':'+(inStore()?1:floor):'street';
const atCabinet=()=>indoor()&&!inStore()&&room?.counter;
function cabinetId(){
 const lot=world.venues.get(locationId);return lot.city*12+lot.sector
}
function neighbors(){
 const list=crowd.slice();
 if(inStore())for(const [u,v,p] of npc)list.push({id:p.uid,x:u,y:v,name:p.name,job:p.role});
 if(inMetro())for(const [i,[u,v]] of metroRidersAt(roomKey()).entries())
  list.push({id:'rider-'+i,x:u,y:v,name:'乘客'+(i+1),job:'乘客'});
 for(const p of online.nearby())if(!p.vehicle)list.push({...p,id:p.alias,peer:true});
 const dist=p=>Math.hypot(x-p.x,y-p.y);
 return list.filter(p=>dist(p)<155).sort((a,b)=>dist(a)-dist(b))
  .map(p=>({...p,invitation:streetInvite(p,society?.tradeSnapshot()?.me,society?.sceneTime()),affinity:(book.contacts[p.id]?.level||0)+(society?.tradeSnapshot()?.me.armory?.witnesses?.[p.id]?.trust||0)}))
}
function classNow(){
 if(!society?.live())return;
 const data=society.tradeSnapshot();
 if(!indoor()){
  for(const id in data.lessons){
   const city=Number(id),q=data.lessons[id];
   if(q.phase!=='window')continue;
   const [u,v]=windowFoot(city);
   if(Math.hypot(x-u,y-v)>280)continue;
   const snapshot=lessonState(city,q,data.me,society.sceneTime(),x,y,0);
   if(snapshot.pos)return snapshot
  }
 }else if(!inStore()&&room?.seat){
  const city=world.venues.get(here()).city;
  return lessonState(city,data.lessons[city],data.me,society.sceneTime(),x,y)
 }
}
let leavingClass=false;
function leaveClass(){
 leavingClass=true;plan('exit')
}
setInterval(()=>{if(!document.hidden&&/^district-(?:[0-9]|[1-5][0-9]|6[0-2])-5:[12]$/.test(roomKey())&&society?.live())society.compete()},3500);
const daily=everyday({follow:id=>watchResident(identity(id)),meetResident:greet,classNow,leaveClass,walkTo:(x,y)=>plan(null,x,y),contest:sports.open,button,modal,tell,stop,clearInput,remember,people:neighbors,
 sceneActions:(group,selected)=>{
  const data=society?.tradeSnapshot(),actions=[];
  if(group==='crime'&&world63OwnerPlay&&!inDetention()){
   actions.push({
    label:'抢车',
    confirm:'抢车可能引起追捕。请再次确认。附近没有车辆时，请先走到街边车辆旁。',
    local:()=>tryStreetCarjack()
   });
   actions.push({
    label:'抢劫',
    confirm:'抢劫可能引起旁人制止或报警。请再次确认。附近没有人时，请先走到街坊身旁。',
    local:()=>tryStreetRobbery()
   });
  }
  if(group==='scene'){
   const scope=benchScope();
   if(benchPosture.active(scope,x,y,!!scope&&benchOnFoot())){
    actions.push({label:'从长椅起身',local:()=>benchPosture.stand()
     ?{message:'已从长椅起身。'}:{error:'当前没有坐在长椅上。'}});
   }else{
    const bench=localBench();
    if(bench)actions.push({label:'坐在长椅上',local:()=>useLocalBench(bench.id)});
   }
  }
  if(!data)return actions;
  const journey=data.me.railJourney;
  if(journey&&journey.until>data.now&&group==='language'&&!journey.spoke)
   actions.push({label:'和'+journey.passenger+'打招呼',command:{type:'railLife',op:'talk',line:journey.line}});
  if(data.me.tobacco&&(data.me.lighter||data.me.matches)){
   const aboard=journey&&journey.until>data.now;
   const ban=aboard&&data.law.statutes.some(t=>t.id==='railSmoke'&&t.enabled);
   if(group===(ban?'misconduct':'scene'))actions.push({label:ban?'车内吸烟 · 违法，乘务员会制止':'吸烟 · 余 '+data.me.tobacco+' 份',
    command:{type:'railLife',op:'smoke',...(aboard?{line:journey.line}:{})}})
  }
  if(selected?.peer&&group==='kind'&&data.gifts){
   const alias=selected.alias,{incoming,outgoing}=data.gifts;
   const offer=(label,op,args={})=>actions.push({label,command:{type:'social',op,alias,...args}});
   if(incoming?.alias===alias){
    offer('收下'+counters[incoming.item][1],'giftAccept',{offer:incoming.offer});
    offer('婉拒这份礼物','giftDecline',{offer:incoming.offer});
   }
   if(outgoing?.alias===alias)offer('撤回赠送邀请','giftWithdraw',{offer:outgoing.offer});
   if(!outgoing)for(const [key,count] of Object.entries(data.me.bag||{})){
    const item=Number(key);
    if(count>0&&counters[item])offer('赠送一份'+counters[item][1],'giftOffer',{item});
   }
  }
  if(selected?.peer&&group==='kind'&&data.itemLoans){
   const alias=selected.alias,{incoming,outgoing,borrowed,lent,available}=data.itemLoans;
   const add=(label,op,args={})=>actions.push({label,command:{type:'social',op,alias,...args}});
   if(incoming?.alias===alias){
    add('同意暂借保管'+products[incoming.item].product,'loanAccept',{key:incoming.key});
    add('婉拒借物','loanDecline',{key:incoming.key});
   }
   if(outgoing?.alias===alias)add('撤回借物邀请','loanWithdraw',{key:outgoing.key});
   if(borrowed?.alias===alias)add('归还'+products[borrowed.item].product,'loanReturn',{key:borrowed.key});
   if(!outgoing&&!lent)for(const item of available)if(products[item])
    add('暂借一份'+products[item].product+'给对方','loanOffer',{item});
  }
  if(selected?.peer&&group==='language'){
   const alias=selected.alias,link=data.me.social?.[alias];
   const offer=(label,op,index)=>actions.push({label,command:{type:'social',op,index,alias,until:link?.until}});
   if(link?.until>data.now){
    const title=hobbies[link.index].name;
    if(link.incoming){
     offer('接受邀约 · '+title,'accept');
     offer('婉拒邀约','decline')
    }else offer('撤回邀约 · '+title,'withdraw')
   }else for(const [index,h] of hobbies.entries())offer('单独邀请 · '+h.name,'invite',index)
  }
  if(selected?.peer&&selected.joinUntil&&group==='scene')
   actions.push({label:'加入旅伴 · '+hobbies[selected.hobby].name+(selected.hobbyTheme?'《'+selected.hobbyTheme+'》':''),command:{type:'leisure',op:'join',index:selected.hobby,alias:selected.alias,until:selected.joinUntil,theme:selected.hobbyTheme}});
  if(selected?.worker&&group==='language'){
   const id=selected.id,offer=data.me.social?.[id];
   if(offer?.incoming&&offer.until>data.now){
    for(const [label,reply] of [['接受邀约 · '+hobbies[offer.index].name,'accept'],['婉拒邀约','decline']])
     actions.push({label,command:{type:'outing',op:'answer',resident:id,until:offer.until,reply}})
   }else actions.push({label:'听听对方想做什么',command:{type:'outing',op:'propose',resident:id}})
  }
  if(selected?.activity&&group==='language'){
   const invitation=streetInvite(selected,data.me,society.sceneTime());
   if(invitation)for(const [label,reply] of [['好，一起'+hobbies[invitation.index].action,'accept'],['今天不约了','decline']])
    actions.push({label,command:{type:'outing',op:'respond',resident:selected.id,reply,index:invitation.index,until:invitation.until}});
   for(const {label,index} of availableTopics(data.me.streetBonds?.[selected.id]))
    actions.push({label,command:{type:'outing',op:'topic',resident:selected.id,index}})
  }
  if(selected?.activity&&group==='misconduct')actions.push({label:'拦住对方耽搁行程',command:{type:'outing',op:'interrupt',resident:selected.id}});
  if(selected?.activity&&group==='kind'){
   const choice=errandChoice(data.me,selected,data.now);
   if(choice)actions.push({label:choice.label,command:{type:'outing',op:choice.op,resident:selected.id}})
  }
  if(selected?.activity&&group==='kind')actions.push({label:'停下来聊聊',command:{type:'outing',op:'chat',resident:selected.id}});
  if(selected?.activity&&group==='kind'&&data.me.servings)
   actions.push({label:'分享一份餐点',command:{type:'outing',op:'share',resident:selected.id}});
  if(group==='language'&&selected&&!inDetention()){
   actions.push({label:'针对性取向的言语攻击',command:{type:'legal',op:'verbal',target:selected.alias||selected.id}});
  }
  if(group==='crime'&&inDetention()){
   actions.push({label:'尝试越狱',command:{type:'armory',op:'escape'}});
  }
  if(group==='scene'&&!inDetention()){
   if(world63OwnerPlay&&society?.live())for(const [kind,label] of [
    ['hazard','游戏报警 · 现场险情'],['property','游戏报警 · 财物纠纷'],['help','游戏报警 · 请求协助']
   ])actions.push({label,command:{type:'legal',op:'call',kind}});
   const seen=[...(data.legalEvents||[]),...(online?.legalEvents()||[])];
   for(const event of new Map(seen.map(e=>[e.number,e])).values()){
    if(event.room!==roomKey()||event.alias===online.alias()||event.until<=society.sceneTime()||
     event.reported||Math.hypot(x-event.x,y-event.y)>195)continue;
    actions.push({label:'报警 · '+event.detail,command:{type:'legal',op:'report',number:event.number}});
   }
  }
  return actions
 },
 publicCabinetTools:world63OwnerPlay,
 location:()=>({room:roomKey(),x,y,firm:atCabinet()?cabinetId():null,counter:atCabinet()&&near()==='counter'}),
 state:()=>society?.tradeSnapshot(),post:async a=>{if(a?.type==='outing')return socialAction(a);await online.refresh();return society.compete(a)}});
$('everyday').onclick=()=>{if(!paused()&&!cab&&!car)daily.gestures()};
const armory=armoryUI({
 standalone:!world63OwnerPlay,
 snapshot:()=>society?.tradeSnapshot(),clock:()=>society?.sceneTime(),
 position:()=>({x,y,room:roomKey()}),
  submit:async command=>{
  const combat=command?.type==='armory'&&['fire','throw','strike','reload'].includes(command.op);
  const walkingAction=command?.type==='armory'&&['fire','throw','strike','reload','surrender','police'].includes(command.op);
  const walking=!car||!!drivingCannonId()&&command?.mounted===true;
  if(!combat||walkingAction||!online.walkingFresh())await online.refresh();
  let result=await society.compete(command);
  if(result?.error==='请在步行位置同步后再操作'&&walking){
   await online.refresh();
   result=await society.compete(command);
  }
  return result;
 },
 available:()=>!inDetention()&&!paused()&&!cab&&!bridgeRide&&!!society?.live()&&(!car||!!drivingCannonId()),
 drivingCannon:()=>drivingCannonId(),
 parkVehicle:id=>assignCombatVehicleBay(id,{announce:true}),
 guideVehicle:id=>guideToCombatVehicle(id),
 vehicleBay:id=>combatVehicleBayInfo(id),
 onStreetShot:shot=>applyLocalStreetShot(shot),
 clear:clearInput,notice:tell,walkable,solid:(u,v)=>projectileBlocker(roomKey(),u,v,world),ordinary:()=>gear?.pose().item,
 refreshWorld:()=>society?.compete(),
 lockPoint:([a,b])=>{
  let pick,nearest=Infinity;
  for(const target of aimSubjects){
   const [u,v]=rotate(a-target.x,b-target.y,cam.a);
   const height=v*cam.pitch;
   const distance=u*u+(height+target.height/2)**2;
   if(Math.abs(u)<=13&&height<=5&&height>=-target.height&&distance<nearest){
    pick=target;nearest=distance;
   }
  }
  return pick?pick.original||[pick.x,pick.y]:[a,b]
 },
 facing:()=>perspective?perspective.heading():-cam.a+(dir<0?Math.PI:0),
 firstPerson:()=>!!perspective,
 aimPoint:e=>{const rect=canvas.getBoundingClientRect();return cam.point(e.clientX-rect.left,e.clientY-rect.top)},
 combatViewport:()=>cam?{left:cam.left,right:cam.right,top:cam.top,bottom:cam.bottom}:null,
 combatTargets:()=>{
  const targets=[];
  for(const p of crowd){
   targets.push({
    id:p.id,x:p.x,y:p.y,child:!!p.child,nurse:!!p.nurse,attendant:!!p.attendant,job:p.job,
    sidearm:p.sidearm||null,hostile:!!p.sidearm,peaceful:!p.sidearm,kind:p.sidearm?'hostile':'civilian'
   });
  }
  for(const p of online?.nearby()||[]){
   if(p.vehicle)continue;
   targets.push({
    id:p.alias,x:p.actualX??p.x,y:p.actualY??p.y,sidearm:p.sidearm||null,
    hostile:!!p.sidearm,peaceful:!p.sidearm,kind:p.sidearm?'hostile':'player'
   });
  }
  for(const officer of combatStreetTargets()){
   if(!officer.police)continue;
   targets.push({
    id:officer.id,x:officer.x,y:officer.y,job:'警员',
    sidearm:'pistol',hostile:true,peaceful:false,kind:'hostile'
   });
  }
  return targets;
 }
});
$('shiftAlert').onclick=()=>society.open(undefined,undefined,undefined,3);
const world63Phone=world63OwnerPlay?installWorld63Phone({
 link:$('world63PhoneLink'),dialog:$('streetPhoneDialog'),frame:$('streetPhoneFrame'),button,
 scope:()=>mapEntryPainted&&!society?.sessionRejected()?society?.visualReturnScope():null,
 refreshPosition:()=>online.refresh(),
 submit:command=>society?.live()===true?society.compete(command):null,
 fetchDesk:async()=>{
  const response=await fetch('/api/world/world63/society?feed=police',{
   cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}});
  return response.ok?await response.json():null;
 }
}):null;

$('streetPhone').onclick=async()=>{
 if(world63ReadOnly||world63ScopedPlay)return;
 clearInput();stop();
 await online.refresh();
 $('streetPhoneFrame').src='/phone?embed=city2d&app=police';
 $('streetPhoneDialog').showModal();
};
const online=neighborhood(()=>({room:roomKey(),emote:daily.key(),
 x:Math.round(x),y:Math.round(y),vehicle:car||!!cab,directing:!!society?.tradeSnapshot()?.me.work?.post&&society.tradeSnapshot().me.work.post.until>society.sceneTime(),driving:car&&!roadTrip&&!parking&&!reverse,...(cab?{style:'tram',angle:cab.direction>0?0:Math.PI,paint:2}:car?{angle:bodyYaw,paint:garage.paint,livery:drivenStreetLivery(),style:drivenStreetStyle(),color:drivenStreetColor(),working:operating,brake:down.has('Space')}:gear.pose()) }),()=>!coastRide&&society?.live(),invitation=>{
 society?.refreshResidents();
 if(invitation)tell(invitation+'，在自由行动的语言栏选择对方回复。')
},result=>{
 dutyOrders=result.trafficOrders||[];
 if(result.ticket){
  tell('交警抓拍 · 闯红灯，罚款 60 元。城市生活 → 交警 查看记录');
  society.refreshResidents()
 }
},sample=>!!society?.tradeSnapshot()?.farmTrial&&!!farmPresenceSite(sample),()=>society?.visualReturnScope());
void online.refresh();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void online.refresh()});
const presenceBoot=setInterval(()=>{
 if(document.hidden||!society?.live())return;
 void online.refresh();
 if(car||online.walkingFresh(2500))clearInterval(presenceBoot);
},350);
setTimeout(()=>clearInterval(presenceBoot),10000);
society=connect((target,navigate,source)=>{
  const {i,j,id,name,field}=target??{};
  if(field===outdoorFarmTrial.id){walkToOutdoorFarm();return}
  if(inDetention()){tell('当前在羁押区。');return}
  if(world63OwnerPlay&&source!=='incident'){openCivicRoute(target,navigate);return}
  bridgeRide=null;delete canvas.dataset.height;
  if(navigate){
    if(indoor()){tell('走到街上再开始导航。');return}
    world.at(i*width,originY(j));const [u,v]=street[id];setWaypoint({name,x:u,y:v});return
  }
  if(car){setCar(false);if(car)return}
  stop();clearInput();setWaypoint(null);
  world.syncFronts(companyList);applyMeetings();
  openTransit({name,i,j,door:id},'shuttle')
},()=>{stop();clearInput()},(firms,projects,districts,sky,records)=>{
  development=records||{};
  if(registeredParked){
   const combatKey=String(registeredParked.key||'').startsWith('combat:');
   if(combatKey){
    const modelId=registeredParked.key.slice(7);
    const stillOwned=ownedCombatVehicles(society?.tradeSnapshot()?.me?.armory).includes(modelId);
    if(!stillOwned&&drivingRegistered!==registeredParked.key){
     registeredParked=null;
     if(waypoint?.depotKey)setWaypoint(null);
    }
   }else if(registeredTitle(registeredParked.model)?.key!==registeredParked.key){
    if(car&&drivingRegistered)setCar(false,0,true,true);
    parkedLocations.drop(registeredParked.scope,registeredParked.key);
    registeredParked=null;
    if(waypoint?.depotKey)setWaypoint(null);
   }
  }
  if(car&&!society.canDrive(garage.selected)){
   setCar(false,0,true);
   garage.parked=null;garage.selected=0;garage.paint=paintFor(garage,0);saveBook();
   tell('特种车使用资格已失效，车辆已收回。')
  }
  gear.enable(society.live());gear.reconcile(society.tradeSnapshot()?.me.carried);weather=sky;
  if(firms.length!==companyList.length||firms.some((f,i)=>f.sites?.length!==companyList[i]?.sites?.length))invalidateRoutines(world);
  companyList=firms;
  refreshMeetings(projects);
  if(indoor()&&!passage?.leg.controls)return;
  world.syncWorks(society?.tradeSnapshot()?.works);
  world.syncSites(development);world.syncFronts(firms);
  // A title-linked car is already at its verified bay, not created merely
  // because the player presses the navigation/vehicle control.
  if(world63OwnerPlay&&!registeredParked&&!drivingRegistered)projectRegisteredParking(registeredTitle());
  syncOwnedCombatVehicles();
  if(world63OwnerPlay&&!registeredParked&&combatParkedVehicles.size){
   const first=[...combatParkedVehicles.values()][0];
   if(first)registeredParked=first;
  }
  syncVehiclePlate();
  if(indoor())return;
  const current=world.at(x,y);
  if(current.changed){
    if(!car&&!walkable(x,y))[x,y]=street['stop'+current.key];
    destinations();refresh();current.changed=false
  }
  lastPaint=''
},online,model=>{
 if(indoor()){tell('请先走出大楼再取车。');return}
 if(world63OwnerPlay){markRegisteredPickup(model);return}
 garage.selected=model;garage.paint=paintFor(garage,model);saveBook();setCar(true)
},{
 active:()=>!!cab,
 error:msg=>tell(msg),
 observe:q=>cab?.observe(q),
 start(q){
  if(car){setCar(false);if(car)return}
  bridgeRide=null;delete canvas.dataset.height;
  locationId='street';floor=1;roomArt=null;delete canvas.dataset.floor;
  stop();clearInput();setWaypoint(null);trail=[];
  cab=tramCab(q,command=>society.tramPost(command),()=>{
   if(!cab)return;
   const tile=world.at(x,y);
   cab=null;clearInput();document.body.classList.remove('driving-tram');$('tramPanel').hidden=true;
   [x,y]=street['stop'+tile.key];destinations();refresh();
   society.open()
  });
  [x,y]=cab.position();world.at(x,y);
  document.body.classList.add('driving-tram');$('tramPanel').hidden=false;
  $('step').textContent='电车驾驶室';$('routeMode').textContent='有轨电车';
  $('routeIntro').textContent='按方向键或点牵引发车，空格制动。进站自动减速，停稳后按 E 开门。';
  $('pin').textContent=world.at(x,y).area;
  tell('离开驾驶室后可从上次停站继续。');
  canvas.focus({preventScroll:true});
  society.tramPost({type:'pulse'})
 }
},id=>watchResident(identity(id)),()=>{
 if(!indoor())return nearestSeat(x,y);
 const lot=world.venues.get(here());
 return lot?.city??lot?.address?.area?.city??metro?.city??0
},joinWalk);
for(const dialog of document.querySelectorAll('dialog'))bindDialogDismiss(dialog);
document.addEventListener('visibilitychange',()=>{
 const scope=gearScope();
 if(!world63OwnerPlay||!scope)return;
 if(document.hidden){
  if(gearHeld()||society?.ownerSuperWalkIntended()===true||society?.ownerSuperWalkEquipped()===true)gearResume.save(scope,true);
  return;
 }
 syncGearResume(gearHeld()||society?.ownerSuperWalkIntended()===true);
});
addEventListener('pageshow',()=>{
 if(document.hidden)return;
 syncGearResume(gearHeld()||society?.ownerSuperWalkIntended()===true);
 resumeMainFrame();
});
function nearbyBoardableBus(){
 for(const bus of renderedBuses?.values?.()||[]){
  if(!bus||Math.hypot(bus.x-x,bus.y-y)>78)continue;
  if(!bus.stopped||!bus.atStop||!bus.nextStop)continue;
  const queue=busWait??{route:bus.route,from:bus.atStop,to:bus.nextStop};
  if(canEnterSilver(silverTraffic(bus.route),queue))return bus;
 }
 return null;
}
function nearbyBoardableTram(){
 const tile=world?.at(x,y);
 if(!tile?.avenue?.tram||!tile.avenue.station)return null;
 const ms=society?.trafficTime?.();
 if(!Number.isFinite(ms))return null;
 for(const dir of [-1,1]){
  const tram=tramPose(tile,ms,dir);
  if(tram&&tram.doors>=.6&&(y-tram.y)*dir>0&&tile.avenue.stops[tile.avenue.station.index+dir]&&Math.hypot(tram.x-x,tram.y-y)<92&&
   roadBodies.some(b=>b.kind==='tram'&&b.c===dir&&Math.hypot(b.x-tram.x,b.y-tram.y)<.01))return {...tram,departure:ms};
 }
 return null;
}
function updateStreetTramRide(manual=false){
 const ride=streetTramRide;
 if(!ride)return false;
 const ms=society?.trafficTime?.();
 if(!Number.isFinite(ms)||ms<(ride.lastMs??ride.departure))return false;
 const {dir,departure}=ride;
 ride.originX??=ride.x;
 const clock=railClock(ms,dir),cycles=clock.cycle-railClock(departure,dir).cycle;
 // Two 1260-unit runs separate stations. A suspended tab may miss the entire door window.
 const arrived=cycles>2||cycles===2&&clock.phase>=.3;
 const f=Math.min(1,Math.max(0,(clock.phase-4)/12));
 const expected=ride.originX+dir*1260*(arrived?2:cycles+f*f*(3-2*f));
 const tile=world.at(expected,ride.y);
 // At the next stop the same opening phase repeats exactly two cycles later.
 const tram=tramPose(tile,arrived?departure:ms,dir);
 if(!tram||Math.abs(tram.x-expected)>.01||tram.y!==ride.y)return false;
 ride.lastMs=ms;
 x=ride.x=tram.x;y=ride.y=tram.y;
 canvas.dataset.passenger='有轨电车';
 if((manual||arrived)&&tram.doors>=.6&&tile.avenue.station){
  const px=tile.x+631,py=tile.y+rail.mid+dir*rail.platform;
  if(walkable(px,py,0)){
   x=px;y=py;streetTramRide=null;delete canvas.dataset.passenger;
   tell('已在'+tile.avenue.station.name+'站下车。');
  }
 }
 canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
 return !streetTramRide;
}
function alightStreetTram(){
 if(updateStreetTramRide(true))return true;
 tell('请等待电车到站开门。');
 return false;
}
function tryStreetCarjack(){
 if(inDetention())return {error:'当前处于羁押状态，暂不可使用武器或装备。'};
 if(car)return {error:'请先下车，再抢其他车辆。'};
 const target=nearbyCarjackTarget(visibleRoadScenes,x,y);
 if(!target)return {error:'请先走到附近的街边车辆旁，再选择抢车。'};
 const result=resolveCarjack({vehicle:target,immune:!!society?.tradeSnapshot()?.me?.armory?.gear?.worn?.immunity});
 if(!result.ok)return {error:result.message};
 const shape=target.shape||target.style||'sedan';
 hijackedCar={
  ...target,heading:target.angle??target.heading??0,parked:false,shape,
  color:target.color||'#8a3d32',livery:target.livery||0,route:target.route||target.id,id:target.id||target.route
 };
 const seat=hijackSeatPose(hijackedCar);
 if(seat){x=seat.x;y=seat.y;heading=seat.heading}
 const matched=cars.findIndex(row=>row[4]===shape);
 garage.selected=matched>=0?matched:0;
 setCar(true,0,true,true);
 if(!car){
  hijackedCar=null;
  return {error:'没能坐进驾驶座，请靠近车辆后再试。'};
 }
 if(target.npcOwned&&(target.route||target.id))stolenNpcCars.add(target.route||target.id);
 canvas.dataset.hijacked='1';
 canvas.dataset.hijackedShape=shape;
 canvas.dataset.hijackedColor=hijackedCar.color;
 if(result.wanted)void society?.compete({type:'armory',op:'streetCrime',kind:'carjack',message:result.message});
 return {message:result.message};
}
function tryStreetRobbery(){
 if(inDetention())return {error:'当前处于羁押状态，暂不可使用武器或装备。'};
 const npc=nearbyRobberyTarget(crowd,x,y);
 if(!npc)return {error:'请先走到附近的街坊身旁，再选择抢劫。'};
 const result=resolveRobbery({npc,now:performance.now(),memory:robberyMemory,immune:!!society?.tradeSnapshot()?.me?.armory?.gear?.worn?.immunity,seed:(npc?.x||0)+(npc?.y||0)});
 if(result.wanted)void society?.compete({type:'armory',op:'streetCrime',kind:'robbery',amount:result.amount||20,success:!!result.ok,message:result.message});
 return {message:result.message};
}
function syncStreetActions(){
 const host=$('streetActions');
 if(!host||!world63OwnerPlay)return;
 const board=$('streetBoard');
 if(indoor()){
  board.hidden=host.hidden=true;
  delete canvas.dataset.carjackTarget;
  return;
 }
 if(car||streetTramRide||silverRide){
  host.hidden=false;board.hidden=false;board.textContent='下车';
  return;
 }
 // A selected bus already owns the boarding control in silverBusHud.
 if(busWait){
  board.hidden=host.hidden=true;delete canvas.dataset.carjackTarget;return;
 }
 board.textContent='上车';
 // A parked record may exist anywhere on the map. Use the same door
 // check as the map control, including the player's current ownership.
 const boardTarget=nearbyBoardableBus()||nearbyBoardableTram()||readyOfficialVehicleDoor()||
  (hijackedCar?.parked&&Math.hypot(hijackedCar.x-x,hijackedCar.y-y)<58);
 if(boardTarget){
  board.hidden=false;host.hidden=false;return;
 }
 if(autoTrip){
  board.hidden=host.hidden=true;delete canvas.dataset.carjackTarget;return;
 }
 const jack=nearbyCarjackTarget(visibleRoadScenes,x,y);
 canvas.dataset.carjackTarget=jack?JSON.stringify({x:Math.round(jack.x),y:Math.round(jack.y),shape:jack.shape||jack.style||'',npcOwned:!!jack.npcOwned,route:jack.route||''}):'';
 board.textContent=jack?'抢车':'上车';
 board.hidden=!jack;
 host.hidden=board.hidden;
}
function installStreetActions(){
 if(!world63OwnerPlay||!$('streetActions'))return;
 const board=$('streetBoard');
 // This control changes meaning while traffic moves. A press belongs to
 // the action that was visible at the start, including keyboard activation.
 let pressed=null;
 board.onpointerdown=()=>{pressed=board.textContent};
 board.onpointercancel=()=>{pressed=null};
 board.onkeydown=e=>{
  if(!e.repeat&&(e.key===' '||e.key==='Enter'))pressed=board.textContent;
 };
 board.onclick=()=>{
  const intent=pressed??board.textContent;
  pressed=null;
  if(indoor())return;
  syncStreetActions();
  if(board.hidden||board.textContent!==intent)return;
  if(car){setCar(false);delete canvas.dataset.hijacked;return}
  if(streetTramRide){alightStreetTram();return}
  if(silverRide){
   // The destination belongs to the automatic arrival handler. While
   // still at the origin, leave only by this departure's visible door.
   const ride=silverRide,phase=society?.trafficTime();
   if(!Number.isFinite(phase)||!society?.live()||ride.waitingClock||ride.scopeChanged||
      busSeatScope(ride.scope,society.visualReturnScope(),society.sessionRejected())!=='same'){
    tell('正在核对当前乘车状态。');return
   }
   const bus=silverTraffic(ride.key,phase);
   const standing=bus?.stopped&&bus.route===ride.key&&bus.atStop===ride.from&&bus.nextStop===ride.to&&
    Number.isFinite(ride.arrivalPhase)&&bus.arrivalPhase===ride.arrivalPhase&&phase<ride.arrivalPhase&&
    phase>=ride.lastPhase&&streetBusStandingPoint(bus);
   if(standing&&visibleStreetBusBoarding(bus,renderedBuses.get(ride.key),standing.x,standing.y,{walkable,bodies:roadBodies})){
    [x,y]=[standing.x,standing.y];
    clearBoardedRide(sessionStorage,ride.scope);
    silverRide=null;busHud.hidden=true;
    delete canvas.dataset.passenger;delete canvas.dataset.busVehicle;delete canvas.dataset.busRoute;delete canvas.dataset.busPhase;
    cancelAutoTrip();stop();destinations();refresh();rememberStreetView(true);
    tell('已在 '+ride.from+' 下车。');
    return;
   }
   tell('请等本站停稳开门后再下车。');return
  }
  const bus=nearbyBoardableBus();
  if(bus&&typeof enterSilverBus==='function'){
   // Preserve the planned leg identity when a manual tap and an
   // automatic boarding attempt meet at the edge of a door window.
   busWait??={route:bus.route,from:bus.atStop,to:bus.nextStop,line:numberedService({line:{...bus.line,route:bus.route,label:bus.name,name:bus.name}}).line};
   if(enterSilverBus())return;
   tell('已在站台候车。请等公交车停稳并打开右侧车门后再上车。');
   return;
  }
  const tram=nearbyBoardableTram();
  if(tram){
   streetTramRide={dir:tram.dir,x:tram.x,y:tram.y,departure:tram.departure};
   canvas.dataset.passenger='有轨电车';
   tell('已上有轨电车，下一站将自动下车。');
   return;
  }
  if(hijackedCar?.parked&&Math.hypot(hijackedCar.x-x,hijackedCar.y-y)<58){
   hijackedCar.parked=false;setCar(true,0,true,true);return;
  }
  if(readyOfficialVehicleDoor()){setCar(true);return}
  const jack=nearbyCarjackTarget(visibleRoadScenes,x,y);
  if(jack){
   const result=tryStreetCarjack();
   if(result?.error)tell(result.error);
   else if(result?.message)tell(result.message);
   return;
  }
  tell('请先走到自己的车门、附近的街边车辆、停稳开门的公交车或电车站台旁。');
 };
}
installStreetActions();
setInterval(()=>{if(world63OwnerPlay)syncStreetActions()},180);
