import {drawStreetLightTwilight} from './city2d-twilight-visual.js';
import {configureRuralParcelShards,prepareRuralParcelDistrict,ruralParcelDistrictReady} from './city2d-rural-parcel-mount.js?v=rural-parcel-batch-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1';
import {createRuralDistrictShardLoader} from './city2d-rural-district-shard-loader.js?v=ruralDistrictShardV1-ruralDistrictShardV1';
import {createRuralTerrainGate} from './city2d-rural-terrain-gate.js?v=ruralDistrictShardV1-ruralDistrictShardV1';
import {ruralDistrictShards} from './city2d-rural-shard-index.js?v=ruralDistrictShardV1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralLongFeeder10kmBatch2V1-ruralVerifiedTownChainV1';
import {districtAtKm as ruralDistrictAtKm} from './city2d-district-infill-geography.js';
import {project as ruralProject} from './city2d-nation.js';
import {streetInset as ruralStreetInset,blockKey as originalCapitalBlockKey} from './city2d-grid.js';
import {createFormalLocalSceneOverlay,formatFormalLocalSceneStatus} from './city2d-formal-local-scene-overlay.js?v=formal-committed-scene-layer-v3';
import {sameRun,rideGroups,throughTrip,throughCandidates} from './city2d-through-service.js?v=w63owner2-r345';
import {previousService,previousLines} from './city2d-apricot-previous.js?v=w63owner2-r328-xl32bus507-7ebf1269b533-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {misplacedRailArrival,transitCabinLocation,checkpointRailArrival,confirmedPendingRailArrival,clearPendingRailArrival} from './city2d-rail-resume.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-xl58-railrole-v1';
import {schools} from './city2d-schools.js?v=w63owner2-r149-pr71';
import {busFinderIdentity,civicDestination,destinationAccess,rentalDoorAccess,destinationSurveyCells,destinationSearchTerm,searchDestinations,nearbyDestinations,usableDestination,destinationDistanceLabel,unboardedTripCaption,partialTripCaption,unreachableDestinationCaption,resolveSafeDestination,walkShortcutIds,bulkTransitModes} from './city2d-destination-search.js?v=w63owner2-r149-pr71-entry44-d81d0588cce6';
import {savePlatformWait,takePlatformWait,clearMetroWalk,rememberMetroWalk,resumeMetroWalk,metro2Name,metro2Stops,metro2Gate,metro2SampleAtMotion,installSilverMetro2Entrance,metro2AutoJourney} from './city2d-corridors.js?v=w63owner2-r149-pr71';
import {createCoastFerry,coastFerryStops,coastFerryWater,coastSea,coastDeck,nearCoastFerry,paintCoastFerry,planCoastAutoTrip,coastBerthVisible,coastArrival,coastAutoBoard} from './city2d-coast-ferry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {apricotBoardingState,stampApricotBoarding,confirmedBusResumePhase,busSeatScope,armBusClockRetry,createBusVisualContinuity} from './city2d-bus-continuation.js?v=w63owner2-r149-pr71-xl32bus507-7ebf1269b533-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {regionalGapCityBusSpecs,districtBusNetwork,districtSpokes} from './city2d-city-bus-regional-gap.js?v=w63owner2-r149-pr71';
import {apricotNetwork} from './city2d-apricot-network.js?v=w63owner2-r357-xl32bus507-7ebf1269b533-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {apricotLines,apricotMarker} from './city2d-apricot-lines.js?v=w63owner2-r328-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {transferRegistry} from './city2d-apricot-transfer.js?v=w63owner2-r328-xl32bus507-7ebf1269b533-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-rideContinuity1341-1388';
import {apricotShortBus,apricotShortSpecs} from './city2d-apricot-short-bus.js?v=w63owner2-r149-pr71-xl32bus507-7ebf1269b533-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {regionalCityBuses,registerRegionalStops,regionalFirstRelease,regionalSeparatedRelease,interlineDistricts} from './city2d-regional-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {northeastCivicBusSpecs} from './city2d-northeast-civic-bus-specs.js?v=w63owner2-r149-pr71';
import {southwestCityBusSpecs} from './city2d-city-bus-southwest.js?v=w63owner2-r149-pr71';
import {southCityBusSpecs} from './city2d-city-bus-south.js?v=w63owner2-r149-pr71';
import {westCityBusSpecs} from './city2d-city-bus-west.js?v=w63owner2-r149-pr71';
import {flightGate} from './city2d-aviation.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {civicFeeder,civicFeederRegistry,civicFeederRideProof} from './city2d-apricot-civic-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-civicRideProof-r838';
import {civicFeederPhasePolicy} from './city2d-apricot-civic-geometry.js?v=w63owner2-r149-pr71';
import {interlinedCityBus,qingheSpecs,linkDistrict} from './city2d-interlined-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {apricotBus,apricotBusAt,apricotBusNextArrival,apricotSixSurvey,resolveSurveyedBusCurb,surveyedBusCurbPaint,
 silverRightBus,silverRightBusSurvey,silverRightWalkFor,silverRightApproachWait,silverRightRunAt,silverRightNextArrival,silverRightArrival} from './city2d-physical-bus.js?v=w63owner2-r328-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {federalAvenueBus} from './city2d-federal-bus.js?v=w63owner2-r149-pr71';
import {campusFederalBus,campusFederalWalkLimit} from './city2d-campus-federal-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {xuelinBus,xuelinCivicBusRegistry,isXuelinFinderStop} from './city2d-xuelin-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-rideContinuity1341-1388';
import {silverBusAt,silverBusStops,currentTripPlanner,walkingConnectionDistance,longWalkingConnection,nextProvenWalkingChunk,verifyBusConnector,verifyBusContinuation,publicTripModes} from './city2d-traffic-clock.js?v=w63owner2-r149-pr71-xl32bus507-7ebf1269b533-zebra-foot-4d0cf160bec8-entry44-e16efe6909ed-obliqueCross1340';
import {twoWheelTypes,twoWheelProps,createTwoWheelRack,cycleCanMount,cycleAccessPoint,advanceCycle,cycleCanDismount,drawTwoWheel} from './city2d-two-wheel.js?v=w63owner2-r149-pr71';
import {activeCounterTitle,activeDepotTitle,ownerVehiclePlate,registeredParkedLocations} from './city2d-depot-title.js?v=w63owner2-r149-pr71';
import {unsignedCabinIdentity,unsignedCabinJournal,ordinaryDrivePending,verifiedOrdinaryDrive,atOrdinaryDrive,sameOrdinaryDrive,recoverOrdinaryDrive,registeredDepartureClaim,verifiedRegisteredDeparture,knownRegisteredDepartureRefusal,verifiedUnstartedRegisteredDeparture} from './city2d-rebuild-vehicle-resume.js';
import {chooseRegisteredDepotBay,freightApron,heavyFreightApronsAt,freightPickupCounter} from './city2d-depot-bays.js?v=w63owner2-r347-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-heavyYard-d8a55aa1c993';
import {lightModes,vehicleLights} from './city2d-vehicle-lights.js?v=w63owner2-r149-pr71';
import {screenBearing,walkingSegmentBearing} from './city2d-waypoint.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215';
import {walkingOverlaySuspends,pocketFootRoute,pocketModalOpen,navigationFrameSlot,journeyGuide,markedDetour,frontageWalk,outwardFootSegment,nextFootSegment,findFootPath,roadsideWalkingPath,surveyedRuralShoulderPath,localMarkedCrossing,preferPedestrianPath,buildingDoorDetour,localFootObstacleDetour,streetMovementInput,footGait,createProgressFootQueue} from './city2d-journey-guide.js?v=w63owner2-r331-xl32bus507-7ebf1269b533-zebra-foot-4d0cf160bec8-progress-foot-r561-metro-80b261ec9a69-rural-shoulder-4be610e06815-obliqueCross1340';
import {createPathBudget,UI_PATH_SLICE_MS} from './city2d-path-budget.js?v=w63owner2-r149-pr71';
import {createGunshotPanic} from './city2d-traffic-panic.js?v=w63owner2-r149-pr71';
import {driverClosingSpeed,impactDamage,applyImpactVitals,createImpactTracker,impactCaption,knockbackPerson,recoverImpactActor,vehiclePersonOverlap,streetImpactIdentity,createStreetImpactContinuity} from './city2d-vehicle-impact.js?v=street-dr-2';
import {createRobberyMemory,nearbyCarjackTarget,nearbyRobberyTarget,resolveCarjack,resolveRobbery} from './city2d-street-actions.js?v=w63owner2-r149-pr71';
import {sampleNpcStreetMobility,hijackSeatPose,tramPose,sidewalkSafeFromTraffic,isSpecialStreetShape,npcCarFootprint} from './city2d-npc-street-mobility.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-legacy-street-density-v1-signed-bay-v1-visible-clock-carry-v1-road-clock-hold-v1-shared-door-v1-npc-curb-witness-v1';
import {applyStreetHit,createStreetCombatState,hitPartAlongShot,raycastStreetHit,streetCombatView,streetWeaponDamage} from './city2d-street-combat.js?v=w63owner2-r149-pr71';
import {weaponClassOf} from './city2d-gear-catalog.js?v=w63owner2-r149-pr71';
import {autoNavElapsedSeconds,integrateElapsedSteps,autoNavSampleElapsed} from './city2d-auto-nav-progress.js?v=w63owner2-r149-pr71-r838-background-boundary';
import {rideClockPhase,boardedBusShouldAlight,boardedAlightPoint,persistBoardedRide,readBoardedRide,clearBoardedRide,restoreBoardedRide} from './city2d-bus-ride-resume.js?v=w63owner2-r354-xl32bus507-7ebf1269b533-xl29-329-e50dd7b764cb';
import {clearDriveHull,sweptDriveGround,easingDriveHull,approachDriveFixture,createDriveFixtureCue,driveSurface,driveSurfaceSpeed,vehicleDoor,pickupDoorPoint,waterHullClear,clearManualWaterHull,vehicleWaterExitPoint} from './city2d-drive-ground.js?v=w63owner2-r356-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-fixtureCue-aa6c9b3d0391';
import {outdoorFarmTrial,inOutdoorFarmTrial,farmPresenceSite} from './city2d-farm-sites.js?v=w63owner2-r149-pr71';
import {farmCropStage,drawFarmCrop} from './city2d-farm-visual.js?v=w63owner2-r149-pr71';
import {saveMetroApproach,takeMetroApproach,saveBusQueue,takeBusQueue,saveWalkIntent,takeWalkIntent,visualReturnMemory,streetReentryStatus,preferLocalPose,originPose} from './city2d-visual-return.js?v=w63owner2-r330-ruralDistrictShardV1-metro261-1d45b321fa39';
import {reviewedScopeStatus} from './city2d-rebuild-scope-read.js';
import {drawCameras} from './city2d-road-camera.js?v=w63owner2-r356-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {crossing,installation,instruction,vanPosition,departure} from './city2d-junction.js?v=w63owner2-r356-zebra-foot-4d0cf160bec8';
import {streetDesk} from './city2d-traffic-desk.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
let dutyOrders=[];
import {activeAssembly,nearAssembly,marchers,marchPoint,placard,assemblyBounds,attendance} from './city2d-associations.js?v=w63owner2-r149-pr71';
import {stacks,libraryPanel,libraryFloor,libraryTable,librarySpread,tableReader,paintLibraryReadingBook} from './city2d-reading.js?v=w63owner2-r149-pr71';
import {residentProfile,profileLine,showHeights,crown} from './city2d-avatar.js?v=w63owner2-r149-pr71';
import {cartAgent,cartBay,counters as marketStands} from './city2d-market.js?v=w63owner2-r149-pr71-produce-currency-v1';
import {replay} from './city2d-replay.js?v=w63owner2-r149-pr71';
import {workPanel} from './city2d-works.js?v=w63owner2-r149-pr71';
import {drawStall,closeStall} from './city2d-stalls.js?v=w63owner2-r149-pr71-currency-label-r1058';
import {coreX,coreY,blockCoords} from './city2d-grid.js?v=w63owner2-r149-pr71';
import {silverRightStationAt} from './city2d-physical-bus.js?v=w63owner2-r328-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';
import {approach,stopPanel,motorway,drive as driveRoad,paintRoad,roadLabel,verifiedRoadMouth,roadMotion,passGate,roadAccount,expressLinks} from './city2d-highway.js?v=road297-toll81c04cfb';
import {availableTopics,streetInvite} from './city2d-life.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {directoryPanel,landmarks} from './city2d-institutions.js?v=w63owner2-r149-pr71';
import {shopCounter,createLicensedShopViewGuard,shopDoorNotice,similarShopDestinations,nearbyShopChoices,currentOriginalDevelopmentOrder,sunnyMallFloor,sunnyShowcase,showcaseLight,paintSunnyShowcaseLight} from './city2d-enterprise.js?v=w63owner2-r149-pr71-licensed-scope-v2-nearby-price-v1-development-order-v1-licensed-service-state-v1';
import {byDoor,districtSites,builds,developmentEntrance} from './city2d-development.js?v=w63owner2-r149-pr71';
import {nearestSeat,travelKm,streetPoint,inland} from './city2d-nation.js?v=w63owner2-r149-pr71';
import {land,routes as aerialRoads,seats} from './city2d-nation-data.js?v=w63owner2-r149-pr71';
import {national,kilometres,metresFor,kmh,cruiseKmh} from './city2d-grid.js?v=w63owner2-r149-pr71';
import {capitals,cityNames,wilds} from './city2d-cities.js?v=w63owner2-r149-pr71';
import {streetSurface as railStreet,pedestrianRoadPlace,pedestrianWalkingPenalty,layout as streetLayout,localFootwaySpan,surveyedCurbExit,surveyedZebraExit} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {railAxes,stationing,railProfile,coveredAt,hasOrdinaryRail,ordinaryRailGate} from './city2d-hubs.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {g102CabinCarryPace,g102LuggageCarrying,g102NearbyWindow,g102WindowCamera,isG102CabinLeg,nextG102CabinYaw} from './city2d-g102-cabin.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533';
import {flyover,stationSign,cabinScene,g102WindowFrame,g102WindowDark,terminalHall,terminalGuideSign,terminalWayfinding,terminalAccessStatus,hasTerminalGuide,cabFraming,followTrain,paintAlignment,tunnelRide,deckHeight,projectedHeight} from './city2d-terminal.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-civilRailBridgeEye-v1';
import {hobbies,activeHobby,favorite,drawHobby,cultureAt,addVenueActivity} from './city2d-leisure.js?v=w63owner2-r149-pr71-culture532-0bf2e4940e';
import {errandChoice,fillScene,roomTile,identity,locate,nearbyRoutineReply,invalidateRoutines,npcSceneSample} from './city2d-routine.js?v=w63owner2-r361-xl32bus507-7ebf1269b533-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32frontage581-bd4dddcc83e0-xl32junction514-6058e30dfe09-districtInfill692-8e069f14-legacy-street-density-v1-ruralIndependent572v1-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1-obliqueCross1340';
import {confinement,custodyHoldsMovement,detention,detentionReleaseStop,detentionRoom,inCustody,nearestStreetFallback,createReviewedLawHud} from './city2d-law.js?v=w63owner2-r149-pr71-law-hud2-empty-role-v1';
import {drawCombatBars,drawFloatingCombatText,hitLocationLabel} from './city2d-combat-fx.js?v=w63owner2-r149-pr71';
import {armoryUI} from './city2d-armory-ui.js?v=pursuit-1183';
import {catalogItem,isArmoredVehicle} from './city2d-gear-catalog.js?v=w63owner2-r149-pr71';
import {combatVehicleFleetIndex,ownedCombatVehicles} from './city2d-combat-vehicles.js?v=w63owner2-r149-pr71';
import {chooseCombatVehicleBay,combatParkLabel,combatParkingKey,occupiesThroughLane,combatBayConflict} from './city2d-combat-parking.js?v=w63owner2-r347-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-heavyYard-d8a55aa1c993-measured-curb-v1';
import {hasWalkingGuide,walkingRouteHint,suppressPassByPrompt,southFronts,blocker,projectileBlocker,reachableStreetBench,streetBenchPosture,lakeFooting,lakePace,lakeReturnPoint,streetStops as coreStops,inside,metroRidersAt,shopStaff,trees,terminalAccessCounter} from './city2d-geometry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {market,nearMarket,officerAt} from './city2d-armory.js?v=w63owner2-r149-pr71';
import {createPoliceMotionTracker,drawPoliceHeldWeapon,policeOfficerVisual,policePerspectivePerson} from './city2d-police-visual.js?v=w63owner2-r149-pr71';
import {seat,lessonState,classmates,drawPencil,reactInClass,windowFoot} from './city2d-lesson.js?v=w63owner2-r149-pr71';
import {quay} from './city2d-quay.js?v=w63owner2-r149-pr71';
import {errands} from './city2d-trades.js?v=w63owner2-r149-pr71';
import {upright as stand,screenLift,coversPerson,groundPitch,createDrivingLook} from './city2d-projection.js?v=w63owner2-r149-pr71-civil-contact-camera-v1';
import {sport} from './city2d-sport.js?v=w63owner2-r149-pr71';
import {camera,rotate,streetBearing,wrap,streetscape,hitFace} from './city2d-orbit.js?v=w63owner2-r340-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215';
import {pickup} from './city2d-escort.js?v=w63owner2-r149-pr71';
import {streetResponse,streetScene} from './city2d-incident.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-hospital-clock-r1056-custody-clock-r1060';
import {avenues,rail,express,pavement,railClock} from './city2d-corridors.js?v=w63owner2-r149-pr71';
import {paintFor,liveryFor,paintNames,specialPermit} from './city2d-fleet.js?v=w63owner2-r149-pr71';
import {catalog,workingKits} from './city2d-catalog.js?v=w63owner2-r149-pr71';
import {tunnelView} from './city2d-network.js?v=w63owner2-r149-pr71';
import {tramCab,peerTram} from './city2d-cab.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
let cab,perspective,trainRide,passage,drawingLandscape=false;
const policeMotion=createPoliceMotionTracker();
const exterior=()=>trainRide&&!canvas.dataset.cabin;
import {restoreResidentialLot,corridorLabel,activeHousing as verifiedHousing,matchesHomeAddress,homeReturnFeet} from './city2d-housing-return.js?v=home532-1d65680711';
import {residentialUnits} from './city2d-residential-units.js';
import {drawElevation,floorLabel,skylineReach,towerExtent} from './city2d-towers.js?v=w63owner2-r149-pr71';
import {boulevard,bridgePoint,footbridge,subwayScene} from './city2d-boulevard.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-nativeTramEye-v1910-nativeStationPlatform-v1';
import {advanceFootbridge,footbridgeRoute,footbridgeEntryReady} from './city2d-footbridge-nav.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {roadDetails,arterialHalf,rampPlan,rampPoint} from './city2d-network.js?v=w63owner2-r149-pr71';
import {parkingBays,onRoad,followLane,throughLane,drawStreetLight,streetLightPoints} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {frontageEscapePoint,confirmFrontageEscape,confirmedFrontageEscape} from './city2d-reviewed-frontage-hold.js?v=reviewed-frontage-foot-v1';
import {models,beams,transitVehicle,tramGroundBody,tramLength} from './city2d-vehicles.js?v=w63owner2-r338';
const manageQueues=junctionTraffic();
import {occupiedLanding,flows,drawTraffic,visibleStreetBusBoarding,streetBusStandingPoint,ordinaryApproachGuard,responseTraffic,junctionTraffic,roadVehicleFootprint,busOcclusionBounds,pedestrianVehicleBlocked,roadVehicleContact,stationaryRoadOverlap,createRoadClearance,createRoadContactEpisodes,inspectableRoadVehicle} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1-ambient-bus-pace-v1-shared-door-v1';
import * as roadClosureTraffic from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1-ambient-bus-pace-v1-shared-door-v1';
import {createAmbientMotion,createTransitPriority} from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1';
import * as roadClosureMotion from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1';
import {pocket,renderItem,installCompactMapTools,installWorld63Phone} from './city2d-pocket.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32pack533-b6d4bc03fb4c-g10-direct-gear-hud-v1-currency-label-r1058';
import {readStickGeometry,stickFromDelta,installStickViewportSync,installCompactMapSpace} from './city2d-map-hud.js?v=w63owner2-r149-pr71-g10-direct-gear-hud-v1-short-stick-clamp-v1';
import {bindSceneCondition} from './city2d-scene-condition.js?v=w63owner2-r149-pr71';
let gear;
import {everyday,cabinet,parcel} from './city2d-everyday.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r834-user-ui-7653210ebaa8-currency-label-r1058';
import {wards,villages,apartment} from './city2d-atlas.js?v=w63owner2-r149-pr71';
import {post as workplacePost} from './city2d-service.js?v=w63owner2-r149-pr71';
import {address,frontage,counters,industries as products,jobAt as workplaceJob} from './city2d-jobs.js?v=w63owner2-r149-pr71';
import {neighborhood,closeDialog,bindDialogDismiss,closeMapDialogs} from './city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-registered-drive-gap-v1';
import {dockLegacyRailConfirmation,cars,colors,lines as transportLines,stops as baseTransportStops,transitPlatformKind,tramPlatformAnchor,transport} from './city2d-transit.js?v=w63owner2-r354-xl32bus507-7ebf1269b533-xl32rail507-54fbdc7d3533-railqueryfix-30fec83c68cd-zebra-foot-4d0cf160bec8-xl32frontage581-bd4dddcc83e0-xl32junction514-6058e30dfe09-districtInfill692-8e069f14-ruralIndependent572v1-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1-xl58-railrole-v1-obliqueCross1340-civilRailBridgeEye-v1';
import * as societyModule from './city2d-society.js?v=case-clock-1180';
const {connect,createCityShopCheckout}=societyModule;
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
import {expand,districts,across,deep,speed} from './city2d-roam.js?v=w63owner2-r329-xl32rail507-54fbdc7d3533-inside-07fd2b062d-zebra-foot-4d0cf160bec8-xl32frontage581-bd4dddcc83e0-xl32junction514-6058e30dfe09-districtInfill692-8e069f14-ruralIndependent572v1-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1';
import {makeRuralInteriorView} from './city2d-rural-interior.js?v=rural-layout-ruralIndependent572v1-ruralFeederTyped595v1';
import {makeRuralVisitView,restoreRuralVisit,ruralVisitDoor,ruralVisitPose,ruralVisitReturnFoot} from './city2d-rural-visit.js?v=rural-visit-scoped-r797-v1-single-visit-v1';
import {superWalkPaces,sweepOwnerSteps} from './city2d-super-walk.js?v=w63owner2-r149-pr71';
import {observers,speech,incidentSignal} from './city2d-witness.js?v=w63owner2-r149-pr71';
const witnesses=observers();
import {outsideCrowd,indoorCrowd,rosterPeople,person as streetPerson} from './city2d-crowd.js?v=w63owner2-r360-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {frontStamp,treeStamp,weatherLayer,reliefPost,streetMeeting,cityBackdrops,figure,isLocalStreetArtworkModel,paintLocalStreetArtworkBadge,upperRoom,motor,animateBlock,raceGate,shelves,fieldPhase,blockArt,lobby,furniture,detentionArt} from '/world63-assets/city2d-art.js?v=w63owner2-r359-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-localArtworkBadge-v1-nativeTramEye-v1910-nativeStationPlatform-v1';
import {region,simulate,services,width,height,column,row,originY} from './city2d-region.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';

const world63ReadOnly=document.body.hasAttribute('data-world63-auth-readonly');
import {lazyCrosstown} from './city2d-crosstown.js?v=w63owner2-r345-compact-route-v1';
const world63OwnerPlay=document.body.hasAttribute('data-world63-owner-play');
// Only a national host with an explicit revision binding may mount a new
// map. Leave the existing world, storage and resource graph alone otherwise.
const rebuildBinding=world63OwnerPlay&&national&&document.getElementById('nationalMapBinding');
// Temporary startup visibility for the specifically admitted QA5 page only.
// No account, location, journey or returned private value is displayed.
const qa5StartupDiagnostic=(()=>{if(location.origin!=='https://qa5.xn--fjqs1p.shop'||!rebuildBinding)return false;
 try{return JSON.parse(rebuildBinding.textContent).mode==='approved'}catch{return false}})();
function qa5StartupPhase(phase){
 if(qa5StartupDiagnostic&&document.body.dataset.qa5StartupStage!==phase)document.body.dataset.qa5StartupStage=phase;
}
function qa5StartupFrame(state,changed,painted,waiting,society,locked){
 if(!qa5StartupDiagnostic||painted)return;
 const scope=society?.visualReturnScope?.(),read=society?.mapScopeReadState?.();
 const value=JSON.stringify({state:['ready','waiting','identity-changed'].includes(state)?state:'unknown',
  changed:!!changed,resumeWaiting:!!waiting,society:!!society,clockReady:!!society?.sceneClockReady?.(),
  pending:!!society?.visualReturnPending?.(),scope:typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope),
  hasMe:!!society?.tradeSnapshot?.()?.me,rejected:!!society?.sessionRejected?.(),locked:!!locked,hidden:!!document.hidden,
  scopeRead:['initial','confirmed','transient','rejected','unavailable'].includes(read)?read:'unknown'});
 if(document.body.dataset.qa5StartupFrame!==value)document.body.dataset.qa5StartupFrame=value;
 qa5StartupPhase(waiting?'frame-resume-wait':changed?'frame-resume-change':state==='ready'?'frame-ready':'frame-waiting');
}
qa5StartupPhase('map-loading');
// Limit only the module fetch. The position reader keeps its own full
// budget. Neither a late import nor the retry may call prepare twice.
async function loadMapModule(note){
 let deadline,delay,expired=false;
 const until=Date.now()+45000;
 const timeout=()=>Object.assign(Error('map module timeout'),{code:'map-module-timeout'});
 const checkDeadline=()=>{
  if(expired||Date.now()>=until){expired=true;throw timeout()}
 };
 let onReconnect;
 const limit=new Promise((_,reject)=>{
  deadline=setTimeout(()=>{
   expired=true;
   reject(timeout())
  },45000)
 });
 // On wake a finished download may settle before the queued timeout.
 const loadWithinLimit=async request=>{
  const module=await Promise.race([request,limit]);
  checkDeadline();
  return module;
 };
 try{
  if(note)note.textContent='正在加载全国地图。';
  try{return await loadWithinLimit(import('./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1'))}
  catch(error){
   // A failed module URL can stay failed in this document's module map.
   // Only retry a download failure on this exact version, never evaluation.
   if(expired||!(error instanceof TypeError)||!/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i.test(error.message))throw error;
   if(note)note.textContent='地图下载中断，正在重新加载。';
   // Keep the only retry for a live connection. An online event may be
   // stale after a quick disconnect, so recheck before spending the retry.
   await Promise.race([new Promise(resolve=>{delay=setTimeout(resolve,750)}),limit]);
   checkDeadline();
   while(navigator.onLine===false){
    if(note)note.textContent='网络已断开，恢复后会自动继续下载地图。';
    await Promise.race([new Promise(resolve=>{
     onReconnect=()=>resolve();
     window.addEventListener('online',onReconnect,{once:true});
    }),limit]);
    checkDeadline();
   }
   if(note)note.textContent='正在重新下载全国地图。';
   return await loadWithinLimit(import('./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1&retry=1'))
  }
 }catch(error){
  if(expired)throw error;
  throw Object.assign(Error('map module unavailable',{cause:error}),{code:'map-module-unavailable'})
 }finally{
  clearTimeout(deadline);
  clearTimeout(delay);
  if(onReconnect)window.removeEventListener('online',onReconnect);
 }
}
async function loadRebuild(){
 if(typeof societyModule.registeredVehicleReleaseReason!=='function'){
  const note=document.getElementById('world63LoadingText');
  if(note)note.textContent='车辆交易与地图版本需要同步，请刷新页面。原存档及车辆记录均保留。';
  qa5StartupPhase('map-module-incompatible');
  throw Error('registered vehicle release gate not loaded');
 }
 try{
  const binding=JSON.parse(rebuildBinding.textContent);
  const note=document.getElementById('world63LoadingText');
  const {prepareRebuildGame}=await loadMapModule(note);
  if(note)note.textContent='正在核对角色位置和行程。';
  const game=await prepareRebuildGame(binding);
  if(note)note.textContent='正在核对角色和世界时间。';
  return game;
 }catch(error){
  const note=document.getElementById('world63LoadingText');
  if(note)note.textContent=error?.code==='map-module-timeout'?'地图下载超过45秒，尚未开始读取行程。请检查网络。':
   error?.code==='map-module-unavailable'?'地图程序未能载入，尚未开始读取行程。请检查网络或刷新页面。':
   error?.code==='map-startup-timeout'?'地图初始化超过45秒，暂时无法核实角色位置。没有重发操作。':'全国地图或行程尚未核实。原存档已保留。';
  qa5StartupPhase(['map-startup-timeout','map-module-timeout'].includes(error?.code)?'map-timeout':'map-rejected');
  throw error;
 }
}
const rebuilt=rebuildBinding?await loadRebuild():null;
qa5StartupPhase('map-prepared');
const ruralShardLoader=world63OwnerPlay&&national&&!rebuilt?createRuralDistrictShardLoader(ruralDistrictShards,{origin:location.origin,maxResident:8}):null;
if(ruralShardLoader)configureRuralParcelShards(ruralShardLoader);
const ruralDistrictCache=new Map();
function ruralTileDistrict(u,v){const i=column(u),j=row(v),k=i+':'+j;if(ruralDistrictCache.has(k))return ruralDistrictCache.get(k);const d=ruralDistrictAtKm(ruralProject(i*width+width/2,originY(j)+280+ruralStreetInset(j)));if(ruralDistrictCache.size>=4096)ruralDistrictCache.delete(ruralDistrictCache.keys().next().value);ruralDistrictCache.set(k,d);return d}
const ruralTerrain=ruralShardLoader?createRuralTerrainGate({loader:ruralShardLoader,prepareDistrict:prepareRuralParcelDistrict,districtAt:ruralTileDistrict,isReady:ruralParcelDistrictReady}):null;
let ruralResumeWaiting=false,ruralRestoreCandidate=null,ruralViewKey='',ruralViewPoints=[],ruralViewDistricts=[],ruralPendingRoute=0;
function ruralPointReady(u,v){return !ruralTerrain||ruralTerrain.guardPoint(u,v)}
function ruralLoadingState(info){
 const section=$('world63Loading'),note=$('world63LoadingText');if(!section||!note)return;
 canvas.dataset.ruralShardState=info.state;canvas.dataset.ruralShardLoaded=String(ruralShardLoader?.metrics().resident.length??0);
 if(info.state==='ready'){
  if(document.body.hasAttribute('data-rural-map-loading')){document.body.removeAttribute('data-rural-map-loading');document.querySelector('#ruralMapRetry')?.remove();if(mapEntryPainted){section.setAttribute('hidden','');canvas.parentElement.removeAttribute('aria-busy')}}
  return
 }
 document.body.setAttribute('data-rural-map-loading','');section.removeAttribute('hidden');canvas.parentElement.setAttribute('aria-busy','true');
 const msg=info.state==='failed'?'乡村地图未载入，请重试。当前位置与存档均保留。':'正在核验附近乡村地图，完成后继续。';if(note.textContent!==msg)note.textContent=msg;
 if(info.state==='failed'&&!document.querySelector('#ruralMapRetry')){
  const b=document.createElement('button');b.id='ruralMapRetry';b.type='button';b.textContent='重试乡村地图';
  b.onclick=()=>{b.remove();for(const e of info.errors||[])if(e.district)void ruralTerrain.retry(e.district);};note.after(b);
 }
}
function ruralRegionReady(u,v,{view=false}={}){
 if(!ruralTerrain||!Number.isFinite(u)||!Number.isFinite(v))return !ruralTerrain;
 // Cover actual visible camera and one surrounding tile. Existing building
 // footprints are admitted only after the entire needed shard verifies.
 const dims=view?size:{w:840,h:720},base=Math.min(2.15,Math.max(dims.w/840,dims.h/560,.93)),s=Math.max(base*(view?zoom:1),Math.max(dims.w/1280,dims.h/960)),radius=Math.min(5,Math.max(1,Math.ceil((Math.hypot(dims.w,dims.h)/s/2+540)/Math.min(width,height))));
 const i=column(u),j=row(v),key=i+':'+j+':'+radius+':'+(visualScope??'');
 if(key!==ruralViewKey){ruralViewKey=key;ruralViewPoints=[];for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){const px=(i+a)*width+width/2,py=originY(j+b)+height/2;if(px>=0&&py>=world.top&&px<world.w&&py<world.h)ruralViewPoints.push([px,py])}ruralViewPoints.push([u,v]);const vstate=ruralTerrain.viewport(ruralViewPoints);ruralViewDistricts=vstate.districts??vstate.missing??[]}
 const info=ruralTerrain.statusDistricts(ruralViewDistricts);ruralLoadingState(info);return info.state==='ready'
}
function deferRuralRoute(name,u,v,action,{keepRoute=false}={}){
 if(!ruralTerrain||ruralPointReady(u,v))return false;
 const id=++ruralPendingRoute,from=[x,y],room=locationId;
 tell(keepRoute?'正在加载目的地区域地图，原路线暂时保留；位置变化后请重新确认目的地。':'正在加载目的地区域地图，位置不变。');
 void ruralTerrain.route([[u,v]],()=>{if(id!==ruralPendingRoute||x!==from[0]||y!==from[1]||locationId!==room)return;action()}).then(r=>{if(id===ruralPendingRoute&&r.state==='failed')tell('目的地区域地图未载入，请重试导航。')});
 return true
}
function ruralHullReady(u,v,a){if(!ruralTerrain)return true;const [l,w]=drivenStreetModel(),c=Math.cos(a),s=Math.sin(a);for(const i of [-l,0,l])for(const j of [-w,0,w])if(!ruralPointReady(u+i*c-j*s,v+i*s+j*c))return false;return true}

const formalLocalScene=createFormalLocalSceneOverlay(),formalSceneReadout=document.getElementById('formalSceneStatus');
// Leave the existing counters and all provenance qualifiers intact. Read
// the complete snapshot only on demand, outside the street controls.
const streetDetail=world63OwnerPlay&&national&&formalSceneReadout&&installStreetDetail();
function installStreetDetail(){
 const clock=document.getElementById('wallet');
 if(!clock||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return null;
 const sheet=document.createElement('dialog'),title=document.createElement('h2');
 const close=document.createElement('button'),copy=document.createElement('p');
 sheet.id='streetSceneDetail';title.id='streetSceneHeading';title.textContent='居民日程';
 sheet.setAttribute('aria-labelledby',title.id);
 close.type='button';close.textContent='关闭';close.onclick=()=>sheet.close();
 sheet.append(title,close,copy);document.body.append(sheet);
 let shownScope=null;
 const scope=()=>society?.sessionRejected()?null:society?.visualReturnScope();
 const checkScope=()=>{
  if(sheet.open&&(!shownScope||shownScope!==scope()||document.hidden))sheet.close();
 };
 sheet.addEventListener('close',()=>{copy.textContent='';shownScope=null});
 document.addEventListener('visibilitychange',checkScope);
 function refresh(){
  const active=!formalSceneReadout.hidden;
  clock.classList.toggle('sceneClock',active);
  if(active){
   clock.setAttribute('aria-label','查看时间与居民日程');clock.tabIndex=0;clock.setAttribute('role','button');
   clock.setAttribute('aria-haspopup','dialog');clock.setAttribute('aria-controls',sheet.id);
  }else{
   for(const attr of ['role','tabindex','aria-haspopup','aria-controls','aria-label'])clock.removeAttribute(attr);
   if(sheet.open)sheet.close();
  }
 }
 function open(){
  if(formalSceneReadout.hidden||sheet.open||!scope())return;
  shownScope=scope();
  clearInput();
  const sync=document.querySelector('#xlMapInformation.streetSyncHint:not([hidden])');
  copy.textContent=[clock.textContent,sync?.textContent,formalSceneReadout.textContent||'当前街景尚未确认。'].filter(Boolean).join('\n\n');
  sheet.showModal();
 }
 clock.addEventListener('click',open);
 clock.addEventListener('keydown',e=>{
  if(!clock.classList.contains('sceneClock')||e.repeat||!['Enter',' '].includes(e.key))return;
  e.preventDefault();e.stopPropagation();open()
 });
 const observer=new MutationObserver(refresh);
 observer.observe(formalSceneReadout,{attributes:true,attributeFilter:['hidden']});
 formalSceneReadout.classList.add('sceneSnapshot');
 formalSceneReadout.setAttribute('aria-live','off');
 refresh();return {get open(){return sheet.open},checkScope}
}

const transportStops=world63OwnerPlay&&national?new Map(baseTransportStops):baseTransportStops;
const coastPilotEnabled=world63OwnerPlay&&document.body.hasAttribute('data-world63-coast-pilot');
let coastService=null,coastRide=null,coastRendered=null;
const mapEntryStarted=world63OwnerPlay?performance.now():0;
let mapEntryPainted=!world63OwnerPlay;
let formalEncounterView=null,formalEncounterLoad=false;
const motionModalActive=()=>!!formalEncounterView?.active();
function prepareFormalEncounter(){
 if(rebuilt?.managed)return;
 if(!world63OwnerPlay||!national||!mapEntryPainted||!society?.visualReturnScope())return;
 if(formalEncounterView){formalEncounterView.refresh();return}
 if(formalEncounterLoad)return;formalEncounterLoad=true;
 void import("./city2d-formal-encounter.js?v=formal-motion-v7-pending").then(({installFormalEncounterUI})=>{formalEncounterView=installFormalEncounterUI({host:$('routes'),scope:()=>!society?.sessionRejected()&&mapEntryPainted?society?.visualReturnScope()??null:null,canEnter:()=>mapEntryPainted&&!document.hidden&&!paused()&&!indoor()&&!car&&!cab&&!cycleRide&&!roadTrip&&!bridgeRide&&!trainRide&&!passage&&!streetTramRide&&!silverRide&&!coastRide&&!autoTrip&&!busWait&&!path.length&&!walkingMarch&&!perspective&&!streetMovementInput(stick,down).some(Boolean),paint:paintPrivateMotionMap});formalEncounterView.refresh()}).catch(()=>{});
}
const world63FixturePlay=false; // Never issue a separate fleet via a page marker.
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
let ruralInterior=null;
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
 if(!i&&ruralTerrain&&!ruralPointReady(x,y))return false;
 if(i&&ruralInterior&&ruralInterior.room===room)return ruralInterior.view.canWalk(x,y);
 if(i&&officialHomeBuild&&officialHomeBuild.room===room)return officialHomeBuild.view.canWalk(x,y);
 if(!i&&coastService&&nearCoastFerry(x,y)){
  if(coastFerryWater(x,y))return false;
  if(coastSea(x,y))return coastService.walkable(x,y);
 }
 return !blocker(i?roomKey():'street',x,y,world,true);
}
const pois=()=>inStore()?store:indoor()?room:street;
const local=()=>indoor()?pois():world.at(x,y).stops;
let x=coreX+160,y=coreY+200,nav='',path=[],dir=0,phase=0,zoom=1,last=0,stick=[0,0],stickPointer=null;
let crossingWaitNotice=null;
let transferArrivalNotice=null;
function tellCrossingWait(message){
 crossingWaitNotice={route:path,message};
 tell(message);
}
if(rebuilt)[x,y]=rebuilt.session.nativeArrivalVisual?.()??rebuilt.session.street();
let reviewedFrontageHold=null;
let ownerAk47Pulse=null;
const down=new Set();
let curbEgressPath=null;
const cycleRack=world63FixturePlay?createTwoWheelRack(coreX,coreY):[];
let cycleRide=null;
function localStreetMarker(tile){
 return world63OwnerPlay&&tile?.key&&apricotMarker(column(tile.x),row(tile.y))&&tile.stops['stop'+tile.key]?.[2]==='公交站'
}
function fieldAt(tile){
 return fieldPhase(tile,society?.npcWorldTime())
}
function renderedBlock(tile){return localStreetMarker(tile)?{...tile,streetMarker:true}:tile}
const near=()=>{
 if(indoor()&&ruralInterior?.visit&&ruralInterior.room===room)return ruralInterior.view.near(x,y);
 if(officialHomeBuild&&officialHomeBuild.room===room&&indoor())return officialHomeBuild.view.near(x,y);
 const points=pois(),keys=Object.keys(local());
 if(indoor()||!world63OwnerPlay)return keys.find(k=>Math.hypot(points[k][0]-x,points[k][1]-y)<29);
 // Nearby doors can share part of their interaction circles. Keep the
 // original order only for ties, never let a farther door steal the action.
 let best,distance=29;
 for(const key of keys){
  if(key.startsWith('stop')&&localStreetMarker(world.at(points[key][0],points[key][1])))continue;
  const point=points[key],d=Math.hypot(point[0]-x,point[1]-y);
  if(d<distance){best=key;distance=d}
 }
 return best
};
function target(){
  if(indoor())return inStore()?'desk':'service';
  if(!rebuilt&&!world.at(x,y).key)return 'shop';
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
const paused=(allowPocketFoot=false,allowedPlaceNote=null)=>!!streetDetail?.open||motionModalActive()||!mapEntryPainted||!!$('atelier')?.open||!!$('cycleMenu')?.open||!!$('autoTripApproval')?.open||!!$('xlCityGuide')?.open||!allowPocketFoot&&($('streetPhoneDialog').open||$('armory').open)||society?.tradeSnapshot()?.me?.armory?.case?.stage==='custody'||!$('contest').hidden||!$("incident").hidden||!allowPocketFoot&&$("inventory").open||$("photo").open||($("transport").open&&!passage)||$("society").open||$("travel").open||$("fish").open||growth.open||worksDialog?.open||(modal.open&&allowedPlaceNote!==modal)||!!talk?.open;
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
 if(registeredParkAwaitingCurrent()){tell('车辆已停车或等待原停车回执，请先核对合法下车侧门。');return}
  if(paused()||bridgeRide)return;
  if(cycleRide){tell('请停稳下车，再步行。');return}
  if(watching&&(!world63OwnerPlay||indoor()||car||cab||passage))autoWalk=false;
  if(rebuilt&&k&&!indoor()&&!pois()[k]){
   if(rebuilt.measuredKey('door:'+k))openDestinationFinder(null,k);
   else tell('入口已经更改，请在找地点中重新选择。');
   return
  }
  if(k)[tx,ty]=pois()[k];
  if(rebuilt&&k&&!car&&!indoor()&&(rebuilt.world.door(k)||rebuilt.world.gate(k))){
   const route=rebuilt.world.walk([x,y],[tx,ty],{limit:4200});
   if(route){
    if(watching)autoWalk=false;
    transitGuide?.cancel();
    // A confirmed new building walk supersedes an ordinary direction arrow,
    // but does not discard other task, transport, pickup or rescue markers.
    if(waypoint?.directionOnly===true)setWaypoint(null);
    nav=k;path=rebuilt.crossing.follow(route.points);
    if(!path.length)nav='';
    refresh();tell((path.length?'沿人行道前往':'已到达')+street[k][2]+' · '+Math.ceil(route.distanceM)+' 米。');
    return;
   }
  }
  const mapWalk=world63OwnerPlay&&!indoor()&&Number.isFinite(tx)&&Number.isFinite(ty);
  if(mapWalk&&!car&&!cab&&!passage){
   const name=k?(pois()[k][2]||'目的地'):'选定地点';
   // Keep the old navigation until a new, validated destination is selected.
   // The deferred loader already rejects stale points/rooms; re-enter plan
   // so a new modal, vehicle or unavailable destination is checked again.
   if(deferRuralRoute(name,tx,ty,()=>plan(k,tx,ty),{keepRoute:true}))return;
   if(!walkable(tx,ty)){tell('这里走不通，试试门口的空地。');return}
   if(watching)autoWalk=false;
   transitGuide?.cancel();
   guideWalkingDestination(name,tx,ty);return
  }
  if(watching)autoWalk=false;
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
  const originalCore=world.at(coreX,coreY);
  originalCore.stops=world63OwnerPlay?{...oldStreet}:oldStreet;
  if(rebuilt)register(originalCore,true);
  else Object.assign(street,oldStreet);
  function register(tile,add){
    if(rebuilt)tile=rebuilt.world.project(tile);
    // A tile can have no doors (wide frontage, link road, bridge). Its
    // baked image is still obsolete when its geometry is unmounted.
    if(!add){cache.delete(tile.key);grounds.delete(tile.key)}
    for(const [id,point] of Object.entries(tile.stops)){
      if(rebuilt&&!tile.rebuild&&rebuilt.measuredKey('door:'+id))continue;
      if(!add){delete street[id];delete locNames[id];delete guideLines[id];continue}
      street[id]=point;
      locNames[id]=id==='入口'?'湖畔公园':point[2];
      guideLines[id]=point[3]+'。'
    }
  }
  world.venues.set('school',southFronts[0]);
  for(const tile of world.tiles.values())if(tile.key)register(tile,true);
  expand(world,0,register,false,cross?.fringe,()=>locationId);if(coastPilotEnabled)coastService=createCoastFerry(world);world.syncWorks(society?.tradeSnapshot()?.works);world.syncSites(development);
  if(world63OwnerPlay){
   const entry=installSilverMetro2Entrance(world,routeStop('银杏路'),(u,v)=>walkable(u,v,0));
   if(entry){
    street['metro-0']=entry;locNames['metro-0']='银杏路地铁站';
    guideLines['metro-0']='喜乐 2 号线，试运行至喜乐市政厅。';
   }
  }
  world.syncFronts(companyList);applyMeetings();
  if(rebuilt)world=rebuilt.world.install(world,register);
  world.at(x,y);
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
 return national&&!indoor()&&!car&&!cab&&!passage&&!!(society?.tradeSnapshot()?.farmTrial?.outdoor||society?.tradeSnapshot()?.farmAccess||society?.officialFarm())&&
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
 if(data?.farmAccess&&outdoorFarmNearby()){society.open(0,10,undefined,5,undefined,true);return}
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
const workplaceDirectory=(()=>{
// Indoor wayfinding consumes the same furniture and public actions as the
// current scene. It cannot enter a building, update a character or check in.
// Semantics for the furniture already drawn by lobby() / upperRoom().
// A place fits one person. Several eligible roles can share it across shifts.
// No vacancy, employee, licence, paid time or item is created by this map.
const workAreas = [
  ['社区走访','政务受理','材料审核','许可复核','预算办公室'],
  ['接警','巡逻交接','调查','勤务编排','警务指挥'],
  ['法律服务','案卷审阅','听证','监察','书记登记'],
  ['银行柜台','信贷','会计','保险','行务'],
  ['门诊','护理','药房核验','急救交接','院务'],
  ['教学','指导实习','实验记录','教务','校务'],
  ['门店服务','收银','采购验收','门店管理','经营管理'],
  ['车间操作','工艺设计','质量检查','设备维修','生产管理'],
  ['班次交接','货运交接','快件交接','调度','仓储'],
  ['施工交接','设计','测绘','房产服务','工程验收'],
  ['农产品交接','渔获交接','牧场交接','林场交接','农场管理'],
  ['采访','编辑','摄影器材','旅游咨询','接待管理']
];
const offices = ['市政会议室','勤务调度室','监察听证厅','信贷审批室','院务办公室','教务处',
  '经理室','生产计划室','调度室','工程项目部','经营室','新闻编辑室'];
const furnitureFeet = [[420,153],[107,244],[704,244],[107,297],[704,297]];
// For each fixed job, related catalogue entries may use the same physical
// work area. Names come from the occupation owner. Missing roles stay closed.
const byArea = [
  ['community-worker social-worker municipal-inspector','civil-servant administrative-assistant registry-clerk public-receptionist','tax-clerk archives-clerk','emergency-coordinator','budget-analyst statistician'],
  ['dispatch-operator lost-property-clerk police-clerk','traffic-officer community-officer security-guard','case-assistant','guard-supervisor safety-inspector',''],
  ['public-defender legal-assistant legal-adviser','notary legal-researcher','court-interpreter mediator','compliance-officer protection-officer audit-clerk','court-clerk case-registrar'],
  ['cashier-bank bank-receptionist','credit-assistant loan-officer','financial-analyst bookkeeper payroll-clerk','insurance-claim-clerk underwriter risk-officer','bank-operations financial-manager'],
  ['family-doctor surgeon','medical-care-worker','','public-health-worker','clinic-manager medical-records-clerk'],
  ['assistant-teacher language-instructor sports-instructor','vocational-teacher','lab-assistant research-assistant','school-counsellor','campus-administrator'],
  ['chef baker barista','waiter sales-associate','stock-clerk food-quality-clerk','merchandiser','shop-manager'],
  ['factory-worker assembly-worker packaging-worker food-processing-worker','industrial-designer machinist','warehouse-worker','electrician welder mechanic','production-supervisor production-planner'],
  ['taxi-driver ridehail-driver tram-driver metro-driver train-driver conductor','delivery-driver','delivery-sorter','station-agent ticket-clerk parking-attendant','fleet-maintainer'],
  ['plumber carpenter mason painter','architect','surveyor','cleaner sanitation-worker property-manager facility-technician gardener','site-supervisor'],
  ['crop-grower vegetable-grower orchard-worker','aquaculture-worker fisheries-worker irrigation-worker','livestock-worker','forestry-worker nursery-worker','farm-mechanic agricultural-technician produce-grader'],
  ['news-reporter','proofreader publisher','graphic-designer video-editor audio-technician','museum-guide curator tour-receptionist','hotel-receptionist hotel-housekeeper event-planner']
];
const medical = [
  ['intake','导诊',[396,250],['medical-receptionist']],
  ['pediatrics','儿科诊室',[210,244],['pediatrician']],
  ['dental','口腔诊室',[644,244],['dentist']],
  ['lab','检验交接',[640,297],['lab-technician','radiographer']],
  ['rehab','康复接待',[170,297],['physiotherapist']]
];
const teams = [
  ['dispatch','值班调度',['dispatch-operator']],
  ['fire','消防出勤',['firefighter']],
  ['rescue','救援交接',['rescue-worker']],
  ['inspection','消防巡查',['fire-inspector']],
  ['supplies','装备清点',['safety-inspector']]
];
const extra = list => list.map(s => 'extra:' + s);

// Callers supply the installed map and its own room points, never client
// coordinates. Keep ordinary service interactions and staff feet separate.
function workplaceLayout(lot, floor, {services, counters, seat, schools,
  libraryTable, stacks, sunnyShowcase, marketStands, jobAt, isDevelopment=false}) {
  const plotId = lot.plotId, room = plotId + ':' + floor;
  const district = lot.sector != null && plotId === 'district-' + lot.city + '-' + lot.sector;
  const branch = lot.branch === 2 && plotId === 'post-' + lot.city + '-2';
  const shopFront = lot.firm != null && plotId.startsWith('front-');
  const school = plotId === 'school' || lot.schoolIndex != null;
  const classroom = district && lot.sector === 5 && floor === 2;
  const library = school && floor === 3;
  const clinic = district && lot.sector === 4;
  const developed = isDevelopment && !lot.site && !lot.closed && /^road-\d+$/.test(plotId) && lot.sector == null &&
    lot.schoolIndex == null && lot.firm == null;
  const shop = developed && lot.use === 'retail' && lot.name === '生鲜小店';
  const community = developed && lot.use === 'healthcare' && lot.name === '社区诊所';
  const classes = developed && lot.use === 'education' && lot.name === '社区学堂';
  const sector = branch ? 1 : school || classes ? 5 : community ? 4 : shop ? 6 : lot.sector ?? null;
  const stations = [];
  const station = (key, title, position, kind, roles = [], action = null) => {
    stations.push({id:room + '/' + key, key, title, room, kind, position:[...position],
      role:roles[0] ?? null, roles, action, capacity:1});
  };
  const deskTitle = library ? '图书馆' : classroom ? '讲台' :
    floor === 3 && (district || shopFront) ? offices[sector] :
    floor === 2 ? (lot.schoolIndex != null ? '实训台' : '值班台') : services[lot.use][0];
  const deskRoles = classroom ? ['base:0'] : school && floor === 2 ? ['base:2','extra:research-assistant'] :
    floor !== 1 ? [] : branch ? extra(['firefighter','rescue-worker']) :
    district ? ['base:0'] : [];
  station('service', deskTitle, [420,250], 'service', deskRoles, 'service');
  if (floor === 1 && district) {
    station('counter', counters[sector][0], [166,236], 'service',
      clinic ? ['base:2'] : sector === 5 ? ['base:3'] : [], 'counter');
    // Coordinates are shared with the existing fixed civic crew. Never
    // turn their scheduled projection into a record of actual attendance.
    workAreas[sector].forEach((title, index) => {
      const feet = index === 0 && sector === 5 ? [359,153] : furnitureFeet[index];
      const related = extra(byArea[sector][index].split(' ').filter(Boolean));
      station('base-' + index, title, feet, 'staff', ['base:' + index,...related]);
    });
    if (sector === 10) marketStands.forEach(({x,y,label},i) =>
      station('produce-' + i, label + '摊', [x,y], 'service', [], 'produce' + i));
  }
  if (floor === 1 && shopFront) {
    for (const [index, feet] of furnitureFeet.entries()) {
      const job = jobAt(lot, index);
      if (job) station('base-' + index, job.title, feet, 'staff', ['base:' + index]);
    }
  }
  if (floor === 1 && branch) {
    teams.forEach(([key, title, roles], index) =>
      station(key, title, furnitureFeet[index], 'staff', extra(roles)));
  }
  if (floor === 1 && clinic) {
    station('waiting', '候诊', [420,290], 'visitor');
    station('child','儿科候诊',[210,294],'visitor');
    station('companion','陪同席',[246,294],'visitor');
    station('dental-wait','口腔候诊',[644,276],'visitor');
    for (const [key, title, p, roles] of medical) station(key, title, p, 'staff', extra(roles));
  }
  if (floor === 1 && sunnyShowcase) {
    station('showcase', '橱窗展柜', [sunnyShowcase.x,sunnyShowcase.y], 'service', [], 'mall-showcase');
  }
  if (floor === 1 && shop) {
    station('fresh','生鲜交接',[107,244],'staff',extra(['fishmonger','greengrocer','butcher-shop-clerk']));
    station('till','收银',[704,244],'staff',['base:1']);
  }
  if (floor === 1 && community) {
    station('reception','门诊接待',[107,244],'staff',extra(['family-doctor','medical-receptionist']));
    station('waiting','候诊',[420,290],'visitor');
  }
  if (floor === 1 && classes) {
    // A teaching area can host a preschool group only after the academic
    // owner has approved that course. This does not create a kindergarten.
    station('class','教学区',[359,153],'staff',extra(['kindergarten-teacher','assistant-teacher']));
    station('student','学习座位',seat,'visitor');
  }
  if (classroom) {
    station('student', '旁听座位', seat, 'visitor', [], 'seat');
    station('assistant', '助教', [298,225], 'staff', extra(['assistant-teacher']));
    station('research', '实验记录', [616,258], 'staff', ['base:2',...extra(['lab-assistant','research-assistant'])]);
  }
  if (school && !library) {
    const stage = plotId === 'school' ? 1 : schools[lot.schoolIndex].stage;
    const subject = stage === 0 ? 'primary-teacher' : stage <= 2 ? 'secondary-teacher' : 'research-assistant';
    station('teacher', floor === 1 ? '教师备课' : '实训指导', [359,153], 'staff',
      floor === 1 ? extra([subject,'assistant-teacher']) : extra(['vocational-teacher','lab-assistant']));
    station('student', '学习座位', seat, 'visitor');
  }
  if (library) {
    station('library', '阅览桌', [libraryTable.x,libraryTable.y], 'visitor', [], 'library-table');
    stacks.forEach(({x,y,label},i) => station('shelf-' + i, label + '书架', [x,y], 'service', [], 'shelf' + i));
    station('librarian', '借阅登记', [107,244], 'staff', extra(['school-librarian']));
  }
  return {room, sector, stations, landing:classroom ? [161,490] : [420,490],
    stairs:classroom ? [665,490] : [630,450]};
}


const same=(a,b)=>Array.isArray(a)&&b[0]===a[0]&&b[1]===a[1];
const sq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

function roomDirectory({lot,floor,room,points,fixtures,walkable}) {
  if (!lot || lot.tower || lot.site || lot.closed || lot.terminal || lot.rebuilt ||
      !Number.isSafeInteger(floor) || floor<1 || floor>3 || room!==lot.plotId+':'+floor ||
      !fixtures?.services?.[lot.use] || typeof walkable!=='function') return null;
  const id=lot.plotId;
  const district=id==='district-'+lot.city+'-'+lot.sector && lot.sector!=null;
  const school=id==='school' || (lot.schoolIndex!=null && fixtures.schools[lot.schoolIndex]?.id===id);
  const fire=id==='post-'+lot.city+'-2' && lot.branch===2;
  const firm=Number.isSafeInteger(lot.firm) && lot.firm>=0 && /^front-\d+-\d+$/.test(id);
  const shop=fixtures.isDevelopment && ['生鲜小店','社区诊所','社区学堂'].includes(lot.name);
  const top=school ? 3 : Math.min(lot.levels??(fire?2:1),lot.sector!=null && lot.h>=140 ? 3 : 2);
  if (!(district||fire||school||firm||shop) || !Number.isSafeInteger(top) || floor>top) return null;
  const layout=workplaceLayout(lot,floor,fixtures);
  if (!same(points?.exit,layout.landing) || !same(points.service,[420,250])) return null;
  const staff=[],targets=[];
  for (const s of layout.stations) {
    if (!walkable(...s.position)) continue;
    if (s.kind==='staff') {
      staff.push(s);
      continue;
    }
    if (s.action && !same(points[s.action],s.position)) continue;
    // An unlabelled floor mark must not masquerade as a host interaction.
    if (!s.action && Object.values(points).some(p=>sq(p,s.position)<29)) continue;
    targets.push({...s,title:s.action?points[s.action][2]:s.title});
  }
  for (const [action,p] of [['stairs',layout.stairs],['exit',layout.landing]]) {
    if (action==='stairs' && floor>=top) continue;
    if (same(points[action],p) && walkable(...p))
      targets.push({key:action,action,title:points[action][2],position:p,kind:'passage'});
  }
  if (!targets.some(s=>s.action==='exit')) return null;
  const walls=district&&lot.sector===5&&floor===2 ? [[30,418,300,43],[455,418,355,43]] : [];
  const tables=[...fixtures.furniture];
  if (school && floor===3) tables.push(fixtures.libraryTable.box);
  return {room,name:lot.name,floor,targets,staff,walls,tables};
}

// Only current floor coordinates are read, never the names, account IDs,
// schedules or attendance of other visitors. The server remains authoritative.
function checkFloorPoint(directory,target,{position,people,room,points,walkable}) {
  if (!directory || directory.room!==room || !directory.targets.includes(target) ||
      !Array.isArray(people) || !Array.isArray(position) || !position.every(Number.isFinite) ||
      (target.action && !same(points?.[target.action],target.position)) ||
      !walkable(...target.position)) return 'changed';
  // The normal in-room walker stops on a ten-unit cell. A visual position
  // inside its half-diagonal does not confer an employee attendance stamp.
  if (sq(position,target.position)<=Math.SQRT2*5) return 'here';
  if (people.some(p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1])&&sq(p,target.position)<17)) return 'busy';
  return 'available';
}

function floorMap(directory,position) {
  const svg=(tag,attrs)=> {
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    return el;
  };
  const panel=svg('svg',{viewBox:'0 60 840 490',width:'100%',role:'img',
    'aria-label':directory.name+' '+directory.floor+' 楼。蓝色是你，绿色是可走到的位置，棕色是工作区。'});
  const box=([x,y,width,height],fill,rx=10)=>panel.append(svg('rect',{x,y,width,height,rx,fill}));
  box([0,60,840,490],'#f0ebda',28);
  box([30,90,780,435],'#fffaf0',18);
  directory.tables.forEach(b=>box(b,'#e4dac4'));
  directory.walls.forEach(b=>box(b,'#a6aba2',3));
  directory.staff.forEach(({position:[x,y]})=>box([x-10,y-10,20,20],'#a46738',5));
  const marker=(p,r,fill,stroke='#fff')=>panel.append(svg('circle',{cx:p[0],cy:p[1],r,fill,stroke,'stroke-width':4}));
  for(const [i,s] of directory.targets.entries()){
    const [x,y]=s.position;
    const close=directory.targets.find(other=>other!==s && sq(other.position,s.position)<54);
    const spot=close?[x+Math.sign(x-close.position[0])*11,y+Math.sign(y-close.position[1])*11]:s.position;
    marker(spot,25,s.kind==='passage'?'#446359':'#15634e');
    const digit=svg('text',{x:spot[0],y:spot[1]+12,fill:'white','font-size':36,'font-weight':700,'text-anchor':'middle'});
    digit.textContent=String(i+1);
    panel.append(digit);
  }
  const onPoint=directory.targets.some(s=>sq(s.position,position)<25);
  marker(position,onPoint?33:15,onPoint?'none':'#265ebe',onPoint?'#265ebe':'#fff');
  return panel;
}

function appendFloorGuide(host,api) {
  // Built only when the room shortcuts change. No timers or frame loop.
  const current=api.snapshot();
  if (!current || !roomDirectory(current)) return;
  const back=()=>api.dialog.close();
  const open=()=>{
    if (!entry.isConnected || api.paused() || api.dialog.open) return;
    const scene=api.snapshot();
    const directory=scene && scene.points===current.points && roomDirectory(scene);
    if (!directory) return api.tell('楼层已变化，请重新查看。');
    api.stop();
    const {title,body,rides,visit,dialog}=api;
    title.textContent=directory.name+' · '+directory.floor+' 楼';
    body.textContent=directory.targets.some(s=>!s.action)?
      '蓝色是你。点选地点步行前往，座位仅供停留。':'蓝色是你。点选下方地点，步行前往。';
    visit.hidden=true;
    visit.removeAttribute('href');
    const container=document.createElement('section');
    container.setAttribute('aria-label','本层工作点');
    container.style.cssText='grid-column:1/-1;min-width:0;text-align:left';
    const map=floorMap(directory,scene.position);
    map.style.cssText='display:block;max-height:25dvh;margin:0 auto 10px';
    container.append(map);
    const grid=document.createElement('div');
    grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px';
    container.append(grid);
    const note=document.createElement('p');
    note.setAttribute('role','status');
    note.style.cssText='font-size:13px;line-height:1.55;margin:10px 2px 0;color:#5d5140';
    const areas=directory.staff.map(s=>s.title);
    note.textContent=areas.length?'棕色为员工工作区 · '+areas.join('、'):'按出口或楼梯标记离开本层。';
    container.append(note);
    for(const [i,target] of directory.targets.entries()){
      const label=target.title;
      const go=api.button((i+1)+'  '+label,()=>{
        if (!dialog.open || !container.isConnected) return;
        const now=api.snapshot();
        const status=now && now.points===scene.points && !api.paused(dialog) ?
          checkFloorPoint(directory,target,now) : 'changed';
        if(status==='changed'){
          back();
          api.tell('楼层或通道已变化，请重新查看。');
          return;
        }
        if(status==='busy'){
          note.textContent=label+'附近有人，请稍候或选择其他位置。';
          return;
        }
        back();
        if(status==='here') return api.tell('已在'+label+'。');
        api.plan(target.action||'',...target.position);
      });
      go.setAttribute('aria-label','走到'+label);
      go.style.minHeight='44px';
      go.dataset.floorPoint=target.key;
      grid.append(go);
    }
    rides.replaceChildren(container);
    dialog.showModal();
    dialog.scrollTop=0;
  };
  const entry=api.button('楼层图',open);
  entry.setAttribute('aria-label','查看本层工作点');
  entry.setAttribute('aria-haspopup','dialog');
  entry.dataset.workplace='directory';
  host.append(entry);
}

return appendFloorGuide;
})();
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
  if(!indoor()&&national&&(society?.tradeSnapshot()?.farmTrial?.outdoor||society?.tradeSnapshot()?.farmAccess||society?.officialFarm())&&Math.hypot(outdoorFarmTrial.x-x,outdoorFarmTrial.y-y)<12000){
   const b=button(society?.tradeSnapshot()?.farmAccess?'室外农田 · 种植与收获':outdoorFarmTrial.name,()=>outdoorFarmNearby()?outdoorFarmDialog():walkToOutdoorFarm());
   b.dataset.place='farm-trial-outdoor';b.setAttribute('aria-label',outdoorFarmTrial.name);$('places').append(b)
  }
  if(world63OwnerPlay && indoor() && !inStore() && !inMetro() && !inDetention() && !passage) {
   const snapshot=()=>{
    if(!indoor() || inStore() || inMetro() || inDetention() || passage || !society?.live())return null;
    const id=here(),lot=world.venues.get(id);
    if(!lot || lot.plotId!==id || lot.closed || lot.site || lot.rebuilt || lot.terminal || lot.tower)return null;
    if(lot.firm!=null && id.startsWith('front-')){
     const f=companyList[lot.firm];
     if(f?.open!==true || f.sealed || f.sector!==lot.sector || f.city!==lot.city ||
       !f.sites?.some(n=>Number.isSafeInteger(n) && n>=0 && frontage(f.city,n).id===id))return null;
    }
    return {lot,floor,room:id+':'+floor,points:pois(),position:[x,y],walkable,
     fixtures:{services,counters,seat,schools,libraryTable,stacks,marketStands,furniture,jobAt:workplaceJob,
      isDevelopment:byDoor.has(id),sunnyShowcase:sunnyMallFloor(lot,floor)?sunnyShowcase:null},
     get people(){
      return [...crowd,...(online?.nearby()||[])].map(p=>[p.actualX??p.x,p.actualY??p.y]);
     }};
   };
   workplaceDirectory($('places'),{snapshot,dialog:modal,button,tell,plan,
    title:$('title'),body:$('body'),visit:$('visit'),rides:$('rides'),
    stop:()=>{stop();clearInput()},paused:allowed=>paused(false,allowed)});
  }
  if(world63OwnerPlay&&inMetro()&&metro?.mode==='高铁'&&parkingArrivalOffered()){
   const b=button('出站后正式步行提车',()=>void startRegisteredArrivalFoot());b.dataset.place='registered-parking-arrival';$('places').append(b)
  }
  if(world63OwnerPlay&&!indoor()&&!car&&parkingFootAtCurrent()){
   const b=button(registeredFootMode?'结束正式提车步行':'正式提车步行',()=>{if(registeredFootPending)return;registeredFootMode=!registeredFootMode;registeredFootLast=0;stop();clearInput();destinations();tell(registeredFootMode?'使用方向键沿可行走道路步行；到车门后正常上车。':'已恢复普通移动；正式提车步行位置不会被普通位置覆盖。')});b.dataset.place='registered-parking-foot';$('places').append(b)
  }
  $('places').hidden=world63OwnerPlay&&!$('places').children.length;
}
function fieldCaption(tile){
 if(!tile?.place?.area?.village||tile.portBasin)return '';
 const stage=fieldAt(tile);
 if(stage===null||!tile.lots.some(l=>!l.use&&!l.tower&&Math.abs(x-tile.x-l.u)<128&&Math.abs(y-tile.y-l.v+60)<85))return '';
 const crop=tile.landscape?.crop??'小麦';
 const names=['萌芽','生长','旺盛','成熟','采收后'];
 return tile.place.area.name+' · '+crop+' · '+names[stage]
}
let lastFieldCaption='';
function refresh(){
  if(world63OwnerPlay&&indoor())syncStreetActions();
  const k=near(),point=nav||target(),guiding=hasWalkingGuide(world63OwnerPlay,waypoint);
  const canStopGuide=world63OwnerPlay&&!!waypoint?.transit;
  $('step').textContent=guiding?waypoint.name:(path.length&&!nav?'地图标记':locNames[point]);
  const tile=indoor()?null:world.at(x,y);
  $('pin').textContent=indoor()&&!inStore()?locNames[here()]+' · '+floor+'F':locNames[k]||(!indoor()&&fieldCaption(tile))||(!indoor()&&tile.key?(tile.area||'街区')+' '+(column(x)+1)+' · '+(y<0?'北'+(-row(y)):row(y)+1):locNames[here()]);
  if(world63OwnerPlay&&!indoor()&&!locNames[k]&&/^YD-[A-Z0-9-]+ /.test($('pin').textContent)){
   $('pin').textContent=$('pin').textContent.replace(/^YD-[A-Z0-9-]+ /,'街区 ');
  }
  $('routeMode').textContent=path.length?'正在步行':guiding?'步行导航':point===k?'已到达':world63OwnerPlay?'':'推荐目的地';
  $('routeIntro').textContent=walkingRouteHint({official:world63OwnerPlay,marker:waypoint,pathLength:path.length,namedPath:nav,localHint:guideLines[point]});
  $('guide').disabled=!!rebuilt&&!point&&!canStopGuide&&!path.length;
  if(rebuilt&&!point&&!guiding&&!path.length){
   $('step').textContent='街道';$('routeMode').textContent='';
   $('routeIntro').textContent='点地图步行，或在找地点中选择入口。';
  }
  const guide=$('guide');
  guide.textContent=canStopGuide?'停止导航':path.length?'停下':point===k?'互动':'带路';
  if(world63OwnerPlay){
   // A measured door route can have path/nav but no transit marker. The
   // retired recommendation card is hidden, so its stop button needs a
   // real touch target on the existing walk/interaction surface.
   const showStop=!!path.length&&!car&&!cab&&!passage&&!bridgeRide&&!cycleRide&&
    !canvas.dataset.passenger&&!inDetention()&&(!canStopGuide||$('bearing').hidden);
   guide.hidden=!showStop;
   if(showStop)guide.textContent='停止步行';
  }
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
function stop(){if(ruralTerrain){ruralTerrain.cancelRoute();ruralPendingRoute++}path=[];nav='';refresh()}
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
 silverCurbWait.cancel();
 // The rebuilt interior owns its prompt. The legacy street key here
 // still names the previous outdoor scene.
 if(rebuilt?.inside())return;
 if(!rebuilt||here()!=='street')tell('回到'+locNames[here()]+'。');
 refresh()
});
// The camera follows the player at every magnification. No fit-world mode.
const fadeControl=$('facadeFade'),fadeKey='ginkgo.facadeFade.v1';
let fadeBuildings=true;
try{fadeBuildings=localStorage.getItem(fadeKey)!=='off'}catch{}
function showFadeChoice(){
 fadeControl.setAttribute('aria-pressed',String(fadeBuildings));
 fadeControl.lastElementChild.textContent=fadeBuildings?'开':'关'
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
if(world63OwnerPlay)installCompactMapTools(worldViewport,$('tools'),$('mapToolsToggle'),$('armory'));
const stickViewport=installStickViewportSync({
 world:worldViewport,stick:$('stick'),frame:worldViewport.closest('.frame'),doc:document,win:window,
 compactMedia:matchMedia('(max-width:680px), (orientation:landscape) and (max-height:500px)'),
 afterSync:releaseDisplacedStick
});
const compactPanels=world63ScopedPlay&&installCompactMapSpace({
 main:worldViewport.closest('main'),directions:document.querySelector('.directions'),
 play:$('play'),keys:$('keys'),world:worldViewport,doc:document
});
// Keep the real city controls and their handlers in place. Never fold an
// urgent notice, an unfamiliar control, or a dashboard into the toolbar.
function installStreetCityMenu(){
 const main=worldViewport.closest('main'),toolbar=$('mapSpaceToggles'),keys=$('mapKeysToggle');
 const routes=$('routes'),civic=$('civic'),works=$('publicWorks'),growth=$('grow');
 const frame=worldViewport.closest('.frame'),body=document.body,directions=routes?.closest('.directions');
 if(!main||!toolbar||!keys||!directions||!frame||!civic||!works||!growth||
    !globalThis.MutationObserver||!globalThis.CSS?.supports('selector(:has(*))'))return;
 const media=matchMedia('(pointer:coarse) and (orientation:portrait) and (max-width:680px)');
 const toggle=document.createElement('button');
 toggle.type='button';toggle.id='mapCityToggle';toggle.textContent='城市';toggle.hidden=true;
 toggle.setAttribute('aria-controls','routes');toggle.setAttribute('aria-expanded','false');
 const expanded=()=>toggle.getAttribute('aria-expanded')==='true';
 let previousScroll=null;
 const set=open=>{
  toggle.setAttribute('aria-expanded',String(open));
  if(!open){
   if(previousScroll!==null)directions.scrollLeft=previousScroll;
   previousScroll=null;
  }else if(directions.hasAttribute('data-street-choice-dock')){
   // This toolbar scrolls horizontally. Keep the original transit choices
   // mounted and advance only the toolbar, never the map or page.
   previousScroll=directions.scrollLeft;
   const delta=routes.getBoundingClientRect().left-directions.getBoundingClientRect().left;
   directions.scrollLeft+=delta;
  }
 };
 const eligible=()=>media.matches&&worldViewport.dataset.mapScene==='street'&&
  !document.fullscreenElement&&!frame.hasAttribute('data-map-presentation')&&
  !body.matches('.case-admin,.handling,.competing,.driving-tram,[data-world63-auth-readonly]')&&
  !worldViewport.matches('.riding,.eye-level,.onHighway,.flying')&&
  canvas.dataset.car!=='true'&&!canvas.hasAttribute('data-passenger')&&
  retryJourney.hidden&&
  (!directions.hasAttribute('data-street-choice-dock')||
   !!directions.querySelector(':scope > :is(#xlMapChoices,#xlStreetSign):not([hidden])'))&&
  !routes.hidden&&!keys.hidden&&civic.textContent==='城市生活'&&
  [civic,works,growth].every(b=>b.parentNode===routes&&!b.hidden)&&
  [...routes.children].every(b=>b.hidden||b===civic||b===works||b===growth);
 function sync(){
  const show=eligible();
  if(!show&&expanded())set(false);
  const transfer=show&&toggle.hidden&&routes.contains(document.activeElement);
  const leaving=!media.matches&&document.activeElement===toggle;
  if(toggle.hidden===show)toggle.hidden=!show;
  if(leaving&&!document.querySelector('dialog:modal')){
   const target=[civic,works,growth].find(b=>!b.disabled&&b.getClientRects().length);
   (target||canvas).focus({preventScroll:true});
  }
  // A landscape dialog can restore focus to a desktop button. On
  // rotation give it to the new trigger before the next real activation.
  if(transfer&&!document.querySelector('dialog:modal'))toggle.focus({preventScroll:true});
 }
 toggle.addEventListener('click',e=>{
  if(!eligible())return sync();
  compactPanels.closeAll();
  set(!expanded());
  if(expanded()&&!e.detail)([civic,works,growth].find(b=>!b.disabled)||toggle).focus();
 });
 keys.addEventListener('click',()=>set(false));
 // Transfer focus before showModal records a soon-to-be-hidden invoker.
 routes.addEventListener('click',e=>{
  if(expanded()&&[civic,works,growth].includes(e.target.closest?.('button')))toggle.focus({preventScroll:true});
 },true);
 routes.addEventListener('click',e=>{
  if(!expanded()||![civic,works,growth].includes(e.target.closest?.('button')))return;
  set(false);
 });
 document.addEventListener('keydown',e=>{
  if(!expanded()||e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog:modal'))return;
  e.preventDefault();e.stopPropagation();set(false);toggle.focus({preventScroll:true});
 });
 const watch=new MutationObserver(sync);
 // Keep the short phone's dock one row high even when choices
 // disappear. Its original buttons fill that row when there is no transit.
 watch.observe(directions,{childList:true,subtree:true,characterData:true,
  attributeFilter:['hidden','data-street-choice-dock']});
 for(const [node,attributeFilter] of [[retryJourney,['hidden']],
  [frame,['data-map-presentation']],[keys,['hidden']],
  [body,['class','data-world63-auth-readonly']],[worldViewport,['class','data-map-scene']],
  [canvas,['data-car','data-passenger']]])watch.observe(node,{attributeFilter});
 document.addEventListener('fullscreenchange',sync);
 media.addEventListener?.('change',sync);
 if(!media.addEventListener)media.addListener?.(sync);
 toolbar.insertBefore(toggle,keys);
 sync();
}
function syncTouchKeysPanel(){
 const keys=$('keys');if(!keys)return;
 const touch=matchMedia('(pointer:coarse)').matches||matchMedia('(max-width:680px)').matches||matchMedia('(orientation:landscape) and (max-height:500px)').matches;
 keys.textContent=touch
  ?'点地图步行 · 拖动摇杆移动 · 点互动/动作 · 点上车或下车 · 点背包或装备 · 点街坊交谈'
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
 // A genuinely short portrait has room for the core gauges and one
 // secondary toolbar, never two stacked control trays. Move the exact
 // existing buttons, preserving their handlers/hidden states and anchors.
 const directions=world.closest('main')?.querySelector(':scope > .directions');
 const frame=world.closest('.frame'),win=doc.defaultView;
 const small=win?.matchMedia?.('(pointer:coarse) and (orientation:portrait) and (min-width:320px) and (max-width:430px) and (min-height:480px) and (max-height:640px)');
 const wideShort=win?.matchMedia?.('(pointer:coarse) and (orientation:portrait) and (width > 430px) and (max-width:480px) and (min-height:480px) and (max-height:640px)');
 const wideGame=world.querySelector(':scope > #game');
 const wideOrdinary=()=>wideShort?.matches&&world.dataset.mapScene==='street'&&wideGame?.dataset.car==='true'&&!wideGame.hasAttribute('data-passenger')&&doc.body?.hasAttribute('data-world63-owner-play')&&!doc.body.hasAttribute('data-world63-auth-readonly')&&!world.classList.contains('riding')&&!world.classList.contains('combat-armed');
 const anchors=new Map();
 let cameraTray=null,extraTray=null;
 const cameraIds=['zoom','orbit','mapPresentationEnter'],extraIds=['headlamp','rampAssist','parkAssist','operate','horn'];
 const nodes=ids=>ids.map(id=>doc.getElementById(id)).filter(Boolean);
 function moveShort(element,host){
  if(element.parentElement===host)return false;
  if(!anchors.has(element)){const marker=doc.createComment('short driving original control');element.before(marker);anchors.set(element,marker)}
  host.append(element);return true
 }
 function restoreShort(element){
  const marker=anchors.get(element);
  if(!marker)return false;
  marker.after(element);marker.remove();anchors.delete(element);return true
 }
 function makeShortTray(id,label){
  const tray=doc.createElement('div');tray.id=id;tray.hidden=true;tray.setAttribute('role','group');tray.setAttribute('aria-label',label);directions.append(tray);return tray
 }
 function syncShortTools(){
  if(!small||!directions||!frame)return;
  const active=(small.matches||wideOrdinary())&&running&&compact&&inFlow&&!doc.fullscreenElement&&!frame.hasAttribute('data-map-presentation')&&
   !world.classList.contains('eye-level')&&!world.classList.contains('onHighway')&&!world.classList.contains('flying')&&
   !doc.body?.classList.contains('handling')&&!doc.body?.classList.contains('competing')&&!doc.body?.classList.contains('driving-tram');
  const camera=active&&world.hasAttribute('data-view-tools-open'),extra=active&&expanded;
  const focus=doc.activeElement;let moved=false;
  if(camera){
   cameraTray??=makeShortTray('shortDrivingCameraTools','驾驶视角设置');
   for(const el of nodes(cameraIds))moved=moveShort(el,cameraTray)||moved
  }else for(const el of nodes(cameraIds))moved=restoreShort(el)||moved;
  if(extra){
   extraTray??=makeShortTray('shortDrivingExtraTools','其他驾驶车控');
   for(const el of nodes(extraIds))moved=moveShort(el,extraTray)||moved
  }else for(const el of nodes(extraIds))moved=restoreShort(el)||moved;
  if(cameraTray)cameraTray.hidden=!camera;
  if(extraTray)extraTray.hidden=!extra||camera;
  const mode=camera?'camera':extra?'controls':'';
  if(mode)directions.dataset.shortDrivingTools=mode;else directions.removeAttribute('data-short-driving-tools');
  if(moved&&focus?.isConnected&&focus.getClientRects?.().length)focus.focus?.({preventScroll:true});
 }
 if(small&&directions&&frame){
  small.addEventListener('change',syncShortTools);wideShort?.addEventListener('change',syncShortTools);
  if(win.MutationObserver){
   const visibility=new win.MutationObserver(syncShortTools);
   visibility.observe(world,{attributes:true,attributeFilter:['data-view-tools-open','class','data-map-scene']});
   visibility.observe(frame,{attributes:true,attributeFilter:['data-map-presentation']});
   visibility.observe(doc.body,{attributes:true,attributeFilter:['class','data-world63-owner-play','data-world63-auth-readonly']});
   if(wideGame)visibility.observe(wideGame,{attributes:true,attributeFilter:['data-car','data-passenger']})
  }
 }
 function draw(){
  toggle.hidden=!compact;
  toggle.setAttribute('aria-expanded',String(expanded));
  dashboard.toggleAttribute('data-compact-dashboard',compact);
  dashboard.toggleAttribute('data-controls-open',compact&&expanded);
  readout.hidden=!(running&&inFlow);
  syncShortTools();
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
 const win=doc.defaultView,history=win?.history,historyKey='__xileMapImmersiveBack';
 let backTicket=null,knownTicket=null,backTimer=null,serial=0;
 const historyTicket=()=>history?.state?.[historyKey]??null;
 function armImmersiveBack(){
  if(!history?.pushState)return;
  // Forward may revisit our own same-document guard. Reuse it instead of
  // stacking another entry, and never touch a non-owned history entry.
  if(knownTicket&&historyTicket()===knownTicket){backTicket=knownTicket;return}
  const ticket=win?.crypto?.randomUUID?.()??('xile-immersive-'+Date.now()+'-'+(++serial));
  const previous=history.state;
  const state=previous&&Object.getPrototypeOf(previous)===Object.prototype?{...previous}:{};
  try{
   history.pushState({...state,[historyKey]:ticket},'');
   knownTicket=backTicket=ticket
  }catch{}
 }
 function clearBackTimer(){
  if(backTimer!==null){win?.clearTimeout(backTimer);backTimer=null}
 }
 function leaveImmersive(){
  clearBackTimer();backTicket=null;pending=false;show(null);restoredFocus()
 }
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
    show('immersive');armImmersiveBack();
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
  if(mode==='immersive'&&backTicket&&historyTicket()===backTicket){
   const ticket=backTicket;pending=true;show(null);restoredFocus();
   try{
    // Pop only our known same-URL entry. Do not replay Back on timeout:
    // an unusually late browser traversal must not leave the actual map.
    backTimer=win.setTimeout(()=>{if(pending&&backTicket===ticket)leaveImmersive()},1000);
    history.back();return true
   }catch{leaveImmersive();return true}
  }
  backTicket=null;
  // Browser exit may already have cleared the mode through its own event.
  if(mode){show(null);restoredFocus()}
  return true
 }
 win?.addEventListener('popstate',()=>{
  if((mode==='immersive'||pending&&mode===null)&&backTicket&&historyTicket()!==backTicket)leaveImmersive()
 });
 media.addEventListener('change',sync);
 doc.addEventListener('fullscreenchange',()=>{
   if(mode==='native'&&doc.fullscreenElement!==frame){show(null);restoredFocus()}
  });
 doc.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||e.defaultPrevented||mode!=='immersive'||doc.fullscreenElement||doc.querySelector('dialog:modal'))return;
   e.preventDefault();e.stopPropagation();exit()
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
  // Keep the same authorized phone opener reachable when its header is hidden.
  // Never duplicate its session, readback, or original submit handlers.
  const phone=$('world63PhoneLink'),tools=$('tools');
  if(phone&&tools&&phone.parentElement){
   const home=document.createComment('street-phone-header-home');
   phone.before(home);
   const syncPhoneDock=()=>{
    const dock=worldFrame.hasAttribute('data-map-presentation')&&
     worldViewport.dataset.mapScene==='street'&&!worldViewport.matches('.eye-level,.onHighway,.flying,.riding,.driving-tram')&&
     !document.body.matches('[data-world63-auth-readonly],.handling,.competing,.driving-tram')&&
     canvas.dataset.car!=='true'&&!canvas.hasAttribute('data-passenger')&&
     !tools.hidden&&!tools.classList.contains('inside')&&!phone.hidden;
    const focus=document.activeElement===phone;
    if(dock&&phone.parentElement!==tools)tools.append(phone);
    else if(!dock&&phone.parentElement!==home.parentElement)home.after(phone);
    else return;
    if(focus&&phone.getClientRects().length)phone.focus({preventScroll:true});
   };
   const phoneDockObserver=new MutationObserver(syncPhoneDock);
   phoneDockObserver.observe(worldFrame,{attributes:true,attributeFilter:['data-map-presentation']});
   phoneDockObserver.observe(worldViewport,{attributes:true,attributeFilter:['data-map-scene','class']});
   phoneDockObserver.observe(canvas,{attributes:true,attributeFilter:['data-car','data-passenger']});
   phoneDockObserver.observe(tools,{attributes:true,attributeFilter:['hidden','class']});
   phoneDockObserver.observe(phone,{attributes:true,attributeFilter:['hidden']});
   phoneDockObserver.observe(document.body,{attributes:true,attributeFilter:['class','data-world63-auth-readonly']});
   syncPhoneDock();
  }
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
let eyeTicket=0,eyeOpening=null;
function closePerspective(){
 eyeTicket++;eyeOpening=null;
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
 eyeOpening=ticket;
 try{
  if(!realFullscreen())await worldViewport.requestFullscreen();
  if(!realFullscreen()||ticket!==eyeTicket)return;
  const {perspectiveView}=await import('./city2d-perspective.js?v=w63owner2-r149-pr71-door533-314145bc5f-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-sealed-street-perspective-v1-nativeTramEye-v1910-coastFerryEye-v1-nativeStationPlatform-v1-civilRailBridgeEye-v1-signedStaticGround-r1059');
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
  // A stale fullscreen/import failure must not close a newer camera.
  if(ticket===eyeTicket){closePerspective();tell('当前浏览器无法开启全屏。')}
 }finally{
  if(eyeOpening===ticket)eyeOpening=null;
 }
};
document.addEventListener('fullscreenchange',()=>{
 // Leaving fullscreen invalidates a still-loading perspective too. An
 // old import must not resurrect first person after an unrelated re-entry.
 if(document.fullscreenElement!==worldViewport&&!mapPresentation?.native()&&(eyeOpening!==null||perspective||worldViewport.classList.contains('eye-level')))closePerspective();
});
// Travel and camera are separate: only the presented view can restrict orbit.
const canOrbit=()=>!rebuilt?.active()&&mapEntryPainted&&(!indoor()||!!exterior())&&!perspective&&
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
 const scope=society?.visualReturnScope(),opening=society?.tradeSnapshot(),cid=opening?.me?.cid;
 const generation=opening?.me?.generation??opening?.life?.generation;
 const latest=()=>{
  const q=society?.tradeSnapshot();
  return q?.visualReturnScope===scope&&q?.me?.cid===cid&&(q?.me?.generation??q?.life?.generation)===generation?q.firms:null;
 };
 const current=()=>!document.hidden&&!!scope&&scope===society?.visualReturnScope()&&
  typeof cid==='string'&&!!cid&&Number.isSafeInteger(generation)&&society?.mapScopeReadState?.()==='confirmed'&&
  !!latest()&&society?.live()===true&&!society.sessionRejected()&&canPlanAtFeet()&&!coastRide&&!trainRide&&near()===id;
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
 const alternatives=nearbyShopChoices(notice,latest(),{x,y,locate:doorFor,walkable:(u,v)=>walkable(u,v,0)});
 if(!alternatives.length)body.append('附近暂未找到仍在营业、有库存且设有可用入口的同类店。');
 else{
  const lowest=alternatives.find(p=>p.lowestKnown);
  body.append(lowest?' 附近已核同品有货最低报价 '+lowest.price+' 联邦币/份（限当前门点检查范围）；可自行选择其他门店。':
   ' 附近暂没有已核实的同品价格；仍可自行选择有库存的门店。');
 }
 for(const other of alternatives){
  const action=button('步行去 '+other.name,()=>{
   const active=source();
   if(!active){body.textContent='你已不在这家店门口，请回到店门再看告示。';choices.replaceChildren();return}
   if(active.open){modal.close();tell('这家店已恢复营业，可直接进店。');return}
   const fresh=similarShopDestinations(active,latest(),{x,y,locate:doorFor}).find(p=>p.id===other.id&&p.index===other.index);
   if(!fresh||fresh.distance>4800||!walkable(fresh.x,fresh.y,0)){
    body.textContent='对方已停业、缺货或入口不可达，请重新看门口告示。';action.remove();return
   }
   if(other.price!=null&&fresh.price!==other.price){
    body.textContent='这家店的报价已变化或暂未核实，请重新查看门口告示再选择。';action.remove();return
   }
   if(!walkingConnectionDistance({x,y},fresh,{width:world.w,walkable:(u,v)=>walkable(u,v,0)})){
    body.textContent='没找到通往这家店门口的可走路线。';action.remove();return
   }
   if(autoTrip&&!cancelAutoTrip()){body.textContent='请先结束当前行程。';return}
   modal.close();guideWalkingDestination(fresh.name,fresh.x,fresh.y);
  });
  const meta=document.createElement('small');
  meta.textContent='直线 '+destinationDistanceLabel(metresFor(other.distance))+
   (other.price!=null?' · '+other.product+' '+other.price+' 联邦币':' · 报价待核实')+
   (other.lowestKnown?' · 附近已核最低报价':'')+' · 余 '+other.stock+' 份'+(other.sharedInventory?' · 同企业分店共享库存':'');
  action.append(meta);choices.append(action);
 }
 modal.showModal();return true;
}
let officialDevelopmentCheckout,developmentOrderCleanup;
function developmentReceiptMatches(ticket,snapshot){
 return !!snapshot?.me&&society?.mapScopeReadState?.()==='confirmed'&&!society.sessionRejected()&&
  society.visualReturnScope()===ticket.scope&&snapshot.visualReturnScope===ticket.scope&&
  snapshot.me.cid===ticket.cid&&(snapshot.me.generation??snapshot.life?.generation)===ticket.generation;
}
function developmentCheckout(){
 if(!officialDevelopmentCheckout)officialDevelopmentCheckout=createCityShopCheckout({
  current:t=>t.current(),isBusy:()=>society?.developmentOrderReady?.()!==true,
  validate:(snapshot,_city,args)=>currentOriginalDevelopmentOrder(snapshot,byDoor.get(args.id),args,builds),
  prepare:(t,args)=>t.prepare(args),label:'建设订单',details:'原建设地块、阶段或银行余额',
  verifyDetails:'原施工状态及银行流水',
  commandFor:(t,args)=>({command:{type:'develop',id:args.id,kind:args.kind},ticket:t}),
  send:({command,ticket})=>society.tryDevelopmentOrder(command,ticket),refresh:()=>society.compete(),
  confirmed:(t,reply)=>reply===society.tradeSnapshot()&&developmentReceiptMatches(t,reply),
  changed:t=>t.paint(),feedback:(t,text)=>t.feedback(text)
 });
 return officialDevelopmentCheckout;
}
function openOfficialDevelopmentNotice(k,lot){
 const q=byDoor.get(k),board=developmentEntrance(k);
 if(!q||!board||!lot||modal.open)return false;
 const atBoard=()=>!document.hidden&&canPlanAtFeet()&&near()===k&&world.venues.get(k)?.plotId===k&&
  Math.hypot(x-board.x,y-board.y)<86;
 const guard=createLicensedShopViewGuard({at:atBoard,read:()=>({scope:society.visualReturnScope(),
  state:society.mapScopeReadState?.()??'unavailable',rejected:society.sessionRejected(),hidden:document.hidden,
  snapshot:society.tradeSnapshot()})});
 const opening=guard.snapshot();
 if(!opening){tell('请先同步当前正式角色，并徒步到原建设地块告示牌前。');return false}
 developmentOrderCleanup?.();
 const openingRole={scope:opening.visualReturnScope,cid:opening.me.cid,generation:opening.me.generation??opening.life?.generation};
 const title=$('title'),body=$('body'),actions=$('rides'),link=$('visit'),gate=developmentCheckout();
 let active=true,feedback='';
 function cleanup(){
  if(!active)return;active=false;
  window.removeEventListener('xile-npc-communication-scope',invalidate);
  document.removeEventListener('visibilitychange',visibility);
  modal.removeEventListener('close',closed);
  if(developmentOrderCleanup===cleanup)developmentOrderCleanup=null;
 }
 function invalidate(){
  if(!active)return;
  cleanup();
  if(!modal.open)return;
  title.textContent='建设地块';body.textContent='原建设角色或位置已变化，旧订单已隐藏，请在原告示牌重新查看。';
  actions.replaceChildren();link.hidden=true;link.removeAttribute('href');
 }
 function visibility(){if(document.hidden||!atBoard())invalidate()}
 function closed(){if(!modal.open)cleanup()}
 const alive=()=>active&&modal.open&&guard.status()==='ready'&&atBoard();
 function ticket(){
  const snapshot=guard.snapshot();
  const t={...openingRole,snapshot,city:q.city,paint,feedback:text=>{if(alive())feedback=text}};
  t.current=()=>alive()&&snapshot===society.tradeSnapshot()&&developmentReceiptMatches(t,snapshot);
  t.prepare=async args=>{
   const exact=()=>t.current()&&world.venues.get(k)?.site===args.phase;
   if(!exact())return false;
   // Reuse the real acknowledged walking presence at the original board.
   // A role change or loss of the modal remains fatal across this await.
   const refreshed=await online.refresh();
   return refreshed===true&&online.confirmedFooting()===true&&exact();
  };
  return t;
 }
 function paint(){
  if(!active||!modal.open)return;
  if(!alive()){invalidate();return}
  const t=ticket(),snapshot=t.snapshot,entry=snapshot.development?.[k],phase=entry?.phase??q.phase;
  const phaseGate=gate.phase(t);
  title.textContent=cityNames[q.city]+' · 建设地块';
  body.textContent=[feedback,'个人出资、营造社承包；建设不等于租铺、土地/房屋产权或营业执照。新建完工后按原规则公开进入，经营需另办原执照。'].filter(Boolean).join('\n');
  link.hidden=true;link.removeAttribute('href');actions.replaceChildren();
  if(phaseGate==='verify'){
   body.append('\n上一笔建设订单结果未核实。');
   actions.append(button('只读刷新施工与银行记录',()=>gate.verify(ticket())));return
  }
  if(phaseGate==='busy'){body.append('\n上一笔建设订单正在办理，不重复提交。');return}
  if(phase==='building'||phase==='clearing'){
   const worldMs=society.sceneTime(),remaining=Number.isFinite(entry?.until)&&Number.isFinite(worldMs)?Math.max(0,Math.ceil((entry.until-worldMs)/60000)):null;
   body.append('\n原工程正在施工'+(remaining===null?'（时间待核实）':' · 预计剩 '+remaining+' 游戏分钟')+'。');return
  }
  if(phase!=='vacant'&&phase!=='derelict'){body.append('\n本址无可办理的新建设订单。');return}
  if(world.venues.get(k)?.site!==phase){body.append('\n本址原图和正式施工阶段尚待同步，请重新查看。');return}
  function order(label,kind){
   const args={type:'develop',id:k,kind,phase},control=button(label,async()=>{
    if(control.disabled||!actions.contains(control)||!alive())return;
    control.disabled=true;
    const approved=ticket();
    const reply=await gate.purchase(approved,args);
    if(!active||!modal.open)return;
    if(reply?.me&&developmentReceiptMatches(approved,reply)&&reply===society.tradeSnapshot()){
     cleanup();modal.close();tell(reply.me.history?.[0]??'原建设订单已同步，请核对施工状态。');return
    }
    paint();
   });
   control.disabled=!currentOriginalDevelopmentOrder(snapshot,q,args,builds);
   actions.append(control);
  }
  if(phase==='derelict')order('委托拆除 · 60 联邦币',-1);
  else builds.forEach((plan,i)=>order('建'+plan.name+' · '+plan.cost+' 联邦币',i));
 }
 developmentOrderCleanup=cleanup;
 window.addEventListener('xile-npc-communication-scope',invalidate);
 document.addEventListener('visibilitychange',visibility);
 modal.addEventListener('close',closed);
 modal.showModal();paint();
 return true;
}

import {titleLabel,rescueMotionPlan} from './city2d-registered-owner.js?v=w63-r316-rescueAuto-febf80c1c409';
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
 if(society?.tradeSnapshot()?.me?.armory?.case?.stage==='custody')return;
 if(rebuilt&&!indoor()&&!car&&!cab&&!paused()&&!path.length&&rebuilt.interact(near()))return;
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
  if(indoor()&&ruralInterior&&ruralInterior.room===room){
   if(k==='exit'){
    const entry=ruralInterior.entry,door=street[ruralInterior.door];
    if(!entry||!door||Math.hypot(entry[0]-door[0],entry[1]-door[1])>45||!walkable(...entry,0)||pedestrianRoadPlace(world.at(...entry),...entry)!==null){tell('原住宅出口目前受阻，请稍后再试。');return}
    clearInput();[x,y]=entry;locationId='street';floor=1;roomArt=null;ruralInterior=null;delete canvas.dataset.floor;delete canvas.dataset.ruralBeds;delete canvas.dataset.ruralRooms;delete canvas.dataset.ruralHome;destinations();refresh();tell('已返回原民居门口。');rememberStreetView(true);return
   }
   if(k==='rural-stairs-up'||k==='rural-stairs-down'){
    const lot=world.venues.get(ruralInterior.door),delta=k==='rural-stairs-up'?1:-1,n=floor+delta;
    if(lot?.ruralHousingProfile!=='spacious'||!lot.residentialRegistrationPending||n<1||n>lot.levels||!room[k]||Math.hypot(x-room[k][0],y-room[k][1])>42){tell('请先走到本层楼梯。');return}
    const visit=ruralInterior.visit;
    const view=visit?safeRuralVisitView(lot,n):makeRuralInteriorView(lot,n);
    const opposite=delta>0?'rural-stairs-down':'rural-stairs-up',landing=view?.stops[opposite]?.slice(0,2);
    if(!view||!landing||!view.canWalk(...landing)){tell('楼梯落脚点暂不可通行。');return}
    if(visit){
     showRuralVisit({home:visit,lot,floor:n,feet:landing,streetFoot:ruralInterior.entry},view);
     tell('已走过民居楼梯 · 第 '+n+' 层');return
    }
    clearInput();floor=n;room=view.stops;roomArt=view.art;ruralInterior={...ruralInterior,room,view};[x,y]=landing;
    for(const [id,[,,name,action]] of Object.entries(room)){locNames[id]=name;guideLines[id]=action}
    canvas.dataset.floor=n;canvas.dataset.ruralBeds=view.plan.wholeHouseCapacity??view.plan.sleepingCapacity;canvas.dataset.ruralRooms=view.plan.roomCount;
    destinations();refresh();lastPaint='';tell('已走过民居楼梯 · 第 '+n+' 层 · 本层 '+view.plan.sleepingCapacity+' 个实际床位');rememberStreetView(true);return
   }
   if(ruralInterior.visit){
    const message=ruralInterior.view.use(k,x,y);
    if(message){tell(message);lastPaint=''}
    return
   }
   if(k?.startsWith('rural-bed-')){tell('独立床位存在；本民居尚未完成正式入住登记，不可在此登记休息或取得产权。');return}
   if(k?.startsWith('rural-bedroom')||k==='rural-table'){tell('民居实际房间和设施；尚未完成正式入住登记。');return}
   return
  }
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
   const original=oldBusBook.list.find(l=>l.legs.length>2&&busTerminals.has(l.hub)&&
    routeStop(l.hub)?.i===column(x)&&routeStop(l.hub)?.j===row(y));
   if(!original)return tell('本站暂时没有挂牌线路。');
   const line=cityBusNumberEntry(original.city,original.number);
   if(line.id){
    clearInput();
    $('title').textContent=original.hub+'公交场站';
    $('body').textContent=line.name+' · 单程 '+(line.metres/1000).toFixed(2)+' 公里 · 请选择方向，步行到附近的站牌候车。';
    $('visit').hidden=true;
    const buttons=[button('关闭',()=>modal.close())];
    for(const d of [1,-1]){
     const stop=line.stops.filter(p=>p.d===d).sort((a,b)=>Math.abs(a.i-column(x))-Math.abs(b.i-column(x)))[0];
     const point=transitPlatformPoint(stop,'公交');
     if(point)buttons.unshift(button(stop.name+' · 直线 '+Math.round(metresFor(Math.hypot(point.x-x,point.y-y)))+' 米',()=>{
      modal.close();startAutoWalk({...point,name:stop.name},true)
     }))
    }
    $('rides').replaceChildren(...buttons);modal.showModal();return
   }
   const leg=line.legs[0],point=transitPlatformPoint(routeStop(line.hub),'公交');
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
    const home=officialHomeBuild;
    const ui=placeSession(k,()=>officialHomeBuild===home&&sameOfficialHome(home.binding));
    const hint=home.view.use(k,x,y,ui);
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
    if(world63OwnerPlay){openOfficialDevelopmentNotice(k,lot);return}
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
   const marker=locationId.startsWith('road-')&&street[locationId];
   const shopFoot=marker?wardShopFoot(world.at(marker[0],marker[1]),world.venues.get(locationId)):undefined;
   // Only a proven replacement may override the ordinary exit. Leave
   // unchanged doors with no such approach to their existing resolver.
   const foot=origin??shopFoot??workplaceContinuity.exit(locationId,lastSafeStreet);
   if(foot===null){tell('门前暂时无法通行，请稍后再试。');return}
   officialHomeBuild=rentalEntryFoot=null;
   [x,y]=foot??street[locationId];locationId='street';world.syncFronts(companyList);
   delete canvas.dataset.floor;roomArt=null;destinations();tell(origin?'已回到公寓门前。':stationName?'已从'+stationName+'出站。':'回到银杏路。')
  }
  else if(residents[k])talkTo(k);
  else dialogAt(k);
  refresh()
}

$('action').onclick=()=>{
 // An explicit stop-and-exit tap must not open a nearby shop.
 if(world63OwnerPlay&&car&&$('action').textContent==='停车下车'&&!paused()&&!path.length&&!inDetention()){
  setCar(false);return
 }
 interact()
};
$('guide').onclick=()=>{
 if(world63OwnerPlay&&($('guide').hidden||car||rebuilt?.inside()))return;
 if(car){setCar(false);return}if(path.length||world63OwnerPlay&&waypoint?.transit){
  const focusGuide=document.activeElement===$('guide');
  if(!cancelAutoTrip())transitGuide?.cancel();stop();tell('已停止步行导航。');
  if(world63OwnerPlay&&focusGuide&&$('guide').hidden)canvas.focus({preventScroll:true})
}else if(world63OwnerPlay){
  // On the official map this control is a stop button only. A late tap
  // after the final stride must never fall through to a door or purchase.
  refresh();return;
}else if(near()===target()){
  interact()
}else plan(target())};
if(world63OwnerPlay){
 const guide=$('guide');
 guide.dataset.mapWalkStop='';guide.hidden=true;
 $('action').after(guide)
}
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
let roadBodies=[],visibleRoadScenes=[],roadWalkers=[],contactUntil=0,staticContactUntil=0,trafficContact=null,contactSequence=0,driveCameraContactUntil=0;
// A deferred outdoor paint has cleared its dynamic hull arrays but has
// not completed the current ground/frame. Feet must not enter that gap.
let pedestrianRoadFramePending=false;
const streetCombat=createStreetCombatState();
const impactTracker=createImpactTracker();
const impactActors=new Map();
const impactOffsets=new Map();
const streetImpactContinuity=createStreetImpactContinuity();
let lastHitRead=null,hitReadAfter=0;
let injuryReadAfter=0,injuryReadCount=0,injuryReadKey=null;
let playerImpact=null,hijackedCar=null,npcStreetMobility=null,streetTramRide=null;
const stolenNpcCars=new Set();
const robberyMemory=createRobberyMemory();
const driverFeedback=new Map();
function recoverStreetImpacts(now){
 for(const [id,stamp] of driverFeedback){
  const current=crowd.find(p=>p.id===id);
  const valid=world===stamp.world&&!indoor()&&society?.visualReturnScope?.()===stamp.scope&&
   streetImpactIdentity(current,companyList)?.key===stamp.key;
  if(valid&&now<stamp.due)continue;
  driverFeedback.delete(id);
  if(impactActors.get(id)===stamp.actor){impactActors.delete(id);impactOffsets.delete(id)}
  const view=streetCombat.get(id);
  if(!valid&&view?.recoverAt===stamp.due&&view.hitFlashAt===stamp.at)streetCombat.actors.delete(id)
 }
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
 // The official fire command has already resolved the first obstruction,
 // damage and police response. A later street frame may contain different
 // actors. Never charge another offence or apply local HP to that frame.
 if(world63OwnerPlay&&shot.melee===false){
  const hit=shot.hit===true?shot.impact:null;
  const person=hit&&['npc','player','police'].includes(hit.kind);
  canvas.dataset.streetHit=person?hit.id??'':'';
  canvas.dataset.streetHitLabel=person?hit.label||hit.feedback?.label||'命中人物':'';
  return hit;
 }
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
 for(const p of crowd)if(interactiveNpc(p))add({id:p.id,x:p.x,y:p.y,child:!!p.child,job:p.job,name:p.name,police:/警/.test(p.job||p.name||'')});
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
function showStreetImpact(body,person,pushed,speed,now,prior){
 impactOffsets.set(person.id,{x:pushed.x-person.base.x,y:pushed.y-person.base.y});
 const hit=applyImpactVitals(impactActors.get(person.id)||prior||{health:100,vitals:{natural:30}},speed,now);
 if(hit.applied){
  startRoadCheck(body,person,hit.hit,now);
  impactActors.set(person.id,hit.actor);
  const view=streetCombat.ensure(person.id);
  view.hitFlashAt=now;view.health=hit.actor.health;view.shield=hit.actor.vitals?.natural??0;
  view.injury=hit.actor.injury;view.downedAt=hit.actor.combatKnockdown?now:null;
  view.recoverAt=hit.actor.combatRecoverAt;view.lastHitLabel=impactCaption(hit.hit);
  streetCombat.float(impactCaption(hit.hit),pushed.x,pushed.y,now);
 }
 return hit.applied?hit.hit:null
}
// Painted rebuild walkers have no combat identity. A near car only changes
// the drawing pose. Never add them to contacts, scene targets or snapshots.
const ambientDodges=new Map();
// Keep art samples apart from roadWalkers, the signed roster and health.
// Test only accepted driver translations against the last drawn, dodged
// feet. A blocked probe, spawn, turn in place or near miss has no impulse.
let paintedFeet=new Map(),lastPaintedFeet=null;
function sweepArtwork(nx,ny,angle,speed,frameAt){
 if(!Number.isFinite(frameAt)||!lastPaintedFeet||!paintedFeet.size||speed<=28||!driverScene?.scope||
    document.hidden||society?.sessionRejected?.()||driverScene.world!==world||
    driverScene.room!==roomKey()||driverScene.scope!==society?.visualReturnScope?.()||
    driverScene.revision!==world.busGroundRevision?.())return;
 const now=performance.now(),from=driverBody(x,y,angle),to=driverBody(nx,ny,angle);
 for(const [key,sample] of paintedFeet){
  const old=lastPaintedFeet.get(key);
  if(!old||!sample||sample.at>=frameAt||now-sample.at>250||ambientDodges.get(key)?.swept)continue;
  const foot=sample.foot;
  if(!roadVehicleContact([foot],from,to)||stationaryRoadOverlap(from,foot))continue;
  const pace=driverClosingSpeed(from,to,foot,old.foot,sample.at-old.at,speed);
  if(!pace||!ambientDodges.has(key)&&ambientDodges.size>=24)continue;
  // Roll toward the nearer flank while carrying part of the actual
  // forward or reverse motion. Start at the offset seen before contact.
  const side=(foot.y-y)*from.c-(foot.x-x)*from.s;
  const sign=side<0?-1:1,d=Math.hypot(nx-x,ny-y);
  const carry=Math.min(26,7+pace*.08),out=Math.max(6,from.halfWidth+11-Math.abs(side));
  // The existing street speed bands control the pose only. Freeze
  // the visual contact origin briefly so a falling walker cannot
  // keep marching at full speed. Never alter the trip or the roster.
  const fall=impactDamage(pace).down;
  ambientDodges.set(key,{swept:true,fall,at:frameAt,originX:foot.x,originY:foot.y,
   x:(nx-x)/d*carry-sign*from.s*out,y:(ny-y)/d*carry+sign*from.c*out,
   strength:Math.min(1,.34+pace/200)});
  tell(fall?'碰到街区行人，行人跌倒了。':'碰到街区行人，请减速。');
 }
}
let driverSlowUntil=0;
// A contact has one impulse. Only the accepted free step gets a brief
// coast at the remaining speed. Brake lamps must not apply a second brake.
function pedestrianRecoil(contact,t){
 const age=t-(contact.at);
 if(age<0||age>=760)return 0;
 const rise=Math.min(1,age/90),fall=Math.min(1,(760-age)/670);
 return Math.sin(rise*Math.PI/2)*fall*fall*(3-2*fall)
}
function ambientStep(p,vehicle,t){
 if(!vehicle||!isLocalStreetArtworkModel(p))return null;
 let cue=ambientDodges.get(p.id);
 if(!cue&&throttle>28&&ambientDodges.size<24){
  const dx=p.x-vehicle.x,dy=p.y-vehicle.y;
  const ahead=(dx*vehicle.c+dy*vehicle.s)*(reverse?-1:1)-vehicle.halfLength;
  const side=dy*vehicle.c-dx*vehicle.s;
  if(ahead< -8||ahead>Math.min(78,12+throttle*.2)||Math.abs(side)>vehicle.halfWidth+10)return null;
  const sign=side<0?-1:1;
  cue={at:t,x:-sign*vehicle.s,y:sign*vehicle.c};
  ambientDodges.set(p.id,cue)
 }
 if(!cue)return null;
 const age=Math.max(0,t-cue.at);
 const duration=cue.fall?1360:880;
 if(age>=duration)return null;
 if(cue.swept&&Math.hypot(cue.originX-p.x,cue.originY-p.y)>96){
  ambientDodges.delete(p.id);return null
 }
 const ease=f=>f*f*(3-2*f);
 const rise=ease(Math.min(1,age/(cue.swept?115:210)));
 const fall=ease(Math.min(1,(duration-age)/(cue.fall?560:360)));
 const wave=cue.swept?cue.strength*fall:rise*fall;
 const dx=cue.swept?(cue.originX-p.x+rise*cue.x)*fall:17*wave*cue.x;
 const dy=cue.swept?(cue.originY-p.y+rise*cue.y)*fall:17*wave*cue.y;
 const x0=cue.swept?(cue.lastX??cue.originX):p.x,y0=cue.swept?(cue.lastY??cue.originY):p.y;
 const ax=p.x+dx-x0,ay=p.y+dy-y0,steps=Math.ceil(Math.hypot(ax,ay));
 let u=x0,v=y0;
 for(let i=1;i<=steps;i++){
  const a=x0+ax*i/steps,b=y0+ay*i/steps;
  if(!walkable(a,b,0)||pedestrianRoadPlace(world.at(a,b),a,b)==='road'||
     roadBodies.some(q=>q.level==='surface'&&vehiclePersonOverlap(q,{x:a,y:b},6)))break;
  u=a;v=b
 }
 if(cue.swept){cue.lastX=u;cue.lastY=v}
 return [u,v,wave,!!cue.fall&&age>=115&&age<800]
}
let driverSamples=new Map(),previousDriverSamples=null,driverScene=null;
function resetDriverSamples(){
 driverSlowUntil=0;ambientDodges.clear();paintedFeet.clear();lastPaintedFeet=null;driverSamples=new Map();previousDriverSamples=driverScene=null
}
function driverHit(body,step,speed,now){
 const sample=driverSamples.get(body.id),prior=previousDriverSamples?.get(body.id);
 if(!sample||!prior||sample.body!==body||prior.key!==sample.key||!step||
    !driverScene||!car||indoor()||document.hidden||society?.sessionRejected?.()||
    !driverScene.scope||driverScene.world!==world||driverScene.room!==roomKey()||
    driverScene.scope!==society?.visualReturnScope?.()||driverScene.revision!==world.busGroundRevision?.()||
    now<sample.at||now-sample.at>250||sample.down||impactActors.has(body.id)||
    pedestrianRoadPlace(world.at(body.x,body.y),body.x,body.y)!=='road')return null;
 const from=driverBody(x,y,step.angle),to=driverBody(step.x,step.y,step.angle);
 // The initial probe starts before the clear prefix. Recheck the final
 // segment itself and never choose between simultaneous feet by array order.
 if(step.fixture&&(roadVehicleContact([body],from,to)!==body||
    roadVehicleContact(roadWalkers.filter(other=>other!==body),from,to)))return null;
 const pace=driverClosingSpeed(from,to,body,prior.body,sample.at-prior.at,speed);
 if(!pace||!impactTracker.allow('local-driver',body.id,now))return null;
 const pushed=knockbackPerson(from,body,{speed:pace,walkable:(u,v)=>{
  if(!walkable(u,v,0))return false;
  const next={...body,x:u,y:v};
  return !stationaryRoadOverlap(from,next)&&!roadBodies.some(q=>stationaryRoadOverlap(q,next))&&
   !roadWalkers.some(q=>q!==body&&stationaryRoadOverlap(q,next))
 }});
 const hit=showStreetImpact(from,{id:body.id,base:sample.base},pushed,pace,now,sample.vitals);
 if(!hit)return null;
 const actor=impactActors.get(body.id);
 driverFeedback.set(body.id,{actor,at:now,due:actor.combatRecoverAt,world,scope:driverScene.scope,key:sample.key});
 body.x=pushed.x;body.y=pushed.y;
 // The first body may have moved clear with another walker just
 // behind it. Never announce a clear step through either body.
 return {hit,clear:!stationaryRoadOverlap(to,body)&&!roadVehicleContact(roadWalkers,from,to)}
}
function resolveVehicleImpacts(now){
 if(!world63OwnerPlay||indoor()||car||document.hidden){streetImpactContinuity.clear();return}
 // Newly rendered models, old ambient walkers and unverified frontage
 // projections keep their physical silhouettes, but do not acquire life
 // or shield injuries merely from a client-side fictional scene pose.
 const people=[];
 for(const p of crowd){
  const proof=interactiveNpc(p)&&streetImpactIdentity(p,companyList);
  if(!proof)continue;
  const offset=impactOffsets.get(p.id);
  people.push({id:p.id,x:p.x+(offset?.x??0),y:p.y+(offset?.y??0),base:p,identity:proof.kind+':'+proof.key});
 }
 if(!silverRide&&!streetTramRide&&!trainRide&&!coastRide&&!cab&&!bridgeRide&&!passage){
  const proof=streetImpactIdentity({player:true,scopeKey:society?.visualReturnScope()});
  people.unshift({id:'player',x,y,player:true,identity:proof.kind+':'+proof.key});
 }
 const hits=streetImpactContinuity.sample({scope:world,topology:world.busGroundRevision?.()??null,now,bodies:roadBodies,people,
  placeAt:(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v)});
 for(const {vehicleId,personId,body,person,speed} of hits){
  if(!impactTracker.allow(vehicleId,personId,now))continue;
  const pushed=knockbackPerson(body,person,{speed,walkable:(u,v)=>walkable(u,v,0)});
  if(person.player){
   x=pushed.x;y=pushed.y;
   const hit=applyImpactVitals(playerImpact||{health:society?.tradeSnapshot()?.me?.health??100,vitals:{natural:society?.tradeSnapshot()?.me?.vitals?.natural??30}},speed,now);
   if(hit.applied){playerImpact=hit.actor;tell(impactCaption(hit.hit));startRoadCheck(body,person,hit.hit,now)}
  }else{
   showStreetImpact(body,person,pushed,speed,now);
  }
 }
}
const keepRoadClear=createRoadClearance(),roadContactEpisodes=createRoadContactEpisodes(),fixedFixtureCue=createDriveFixtureCue();
// A deployed host and its two modules must agree on accepted-body closure
// support. Named imports remain the original compatible exports. If an old
// cache is actually mixed in, keep normal unclosed traffic entirely intact;
// only the affected area's ordinary solver receives conservative solids.
function roadClosureFrame(trafficModule,motionModule,scenes,closures,world,solid){
 if(typeof trafficModule.responseTrafficGuard==='function'&&motionModule.ordinaryRoadClosureContract===1)
  return {solid,permit:trafficModule.responseTrafficGuard(scenes,closures,world),stale:false};
 const boxes=closures.map(b=>[b.l,b.r,b.t,b.b]);
 for(const s of scenes){
  if(s.e?.stage==='warning')continue;
  if(s.tram){
   const mid=s.y-s.dir*rail.offset;
   boxes.push([Math.min(s.x-215,s.policeX-78),Math.max(s.x+215,s.policeX+78),mid-rail.half,mid+rail.half]);
  }else{
   const u=s.policeX??s.x;
   boxes.push([Math.min(s.x,u)-90,Math.max(s.x,u)+90,s.y-84,s.y+84])
  }
 }
 const blocked=boxes.filter(b=>b.every(Number.isFinite)&&b[0]<b[1]&&b[2]<b[3]).map(([l,r,t,b])=>({
  x:(l+r)/2,y:(t+b)/2,c:1,s:0,halfLength:(r-l)/2,halfWidth:(b-t)/2,kind:'closed-road-compat'
 }));
 // Without both certified modules the old solver cannot prove a local
 // grade-separated crossing. Conservatively stop at the affected box on
 // either deck until the matched assets return; no synthetic road body is
 // drawn or passed to the manual driver's collision collection.
 return {solid:blocked.length?solid.concat(blocked):solid,permit:undefined,stale:!!blocked.length}
}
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
import {ownershipLabel} from './city2d-vehicle-owner.js?v=w63-r312';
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
  const services=v.layover?[]:silverService.services();
  const choices=services.map(leg=>{
   const station=routeStop(leg.from),point=transitPlatformPoint(station,'公交');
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
// Near an actual grade-separated portal the centre label changes before
// the vehicle's full body clears the deck. Keep this projection local to
// ordinary road contact; the original rendered pose, route and levels stay put.
function portalRoadPeers(world,from,to,bodies){
 if(!from||!to||!bodies.length||!world?.at)return bodies;
 const t=world.at(to.x,to.y);
 if(!t?.network?.tunnel||!t.network.spine||!t.avenue||t.avenue.tram||t.rebuild)return bodies;
 const same=b=>{
  if(b.x<t.x||b.x>=t.x+840||b.y<t.y||b.y>=t.y+560+(t.dy??0))return false;
  const q=world.at(b.x,b.y);
  return !!q?.network?.tunnel&&q.x===t.x&&q.y===t.y;
 };
 if(!same(from))return bodies;
 const mid=t.y+rail.mid,lower=b=>Math.abs(b.s)>.98&&Math.abs(b.x-t.x-420)<arterialHalf,
  upper=b=>Math.abs(b.c)>.98&&Math.abs(b.y-mid)<express.half,
  portal=b=>lower(b)&&Math.abs(b.y-mid)<express.half+
    Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
 const down=lower(from)&&lower(to),across=upper(from)&&upper(to);
 if(!down&&!across)return bodies;
 let projected;
 for(let i=0;i<bodies.length;i++){
  const q=bodies[i];
  if(!q?.ordinary||q.kind!=='car'||q.parked||q.selfParked||!q.route||
     !['surface','underpass'].includes(q.level))continue;
  const v=/^v[0-9]/.test(q.route)&&lower(q),a=/^a[0-9]/.test(q.route)&&upper(q);
  if(!v&&!a||!same(q))continue;
  let level=q.level;
  if(down&&v&&(portal(from)||portal(to)||portal(q)))level=to.level;
  else if(down&&a&&(portal(from)||portal(to))||across&&v&&portal(q))level='separate';
  if(level===q.level)continue;
  projected??=bodies.slice();
  projected[i]={...q,level};
 }
 return projected??bodies;
}
// The currently controlled civilian player's original solid is the only
// obstacle allowed this query-local projection. No peer, parked car,
// pedestrian, anonymous identity or persistent state is changed.
function portalTrafficSolidProjector(world,player){
 if(!player)return null;
 const t=world.at(player.x,player.y);
 if(!t?.network?.tunnel||!t.network.spine||!t.avenue||t.avenue.tram||t.rebuild)return null;
 return (actor,pose,other)=>{
  if(other!==player||!pose||!actor||actor.bus||actor.special||actor.npcOwned||
     !/^[av][0-9]/.test(actor.route)||isSpecialStreetShape(actor.shape??actor.style))return other;
  const probe={...pose,ordinary:true,kind:'car',route:actor.route};
  const q=portalRoadPeers(world,player,player,[probe])[0];
  if(q===probe)return other;
  const level=q.level==='separate'?'separate':pose.level;
  return level===other.level?other:{...other,level}
 }
}
function carContactAt(a,b,angle,prior=bodyYaw){
 if(!world63OwnerPlay)return null;
 const from=driverBody(x,y,prior);
 // Empty stretches still count towards separation from a previous
 // contact. Observe the actual car, never a proposed or blocked move.
 if(!roadBodies.length&&!roadWalkers.length){
  roadContactEpisodes.observe(from,roadBodies);
  return null;
 }
 const to=driverBody(a,b,angle);
 const civil=!String(drivingRegistered??'').startsWith('combat:')&&!isSpecialStreetShape(drivenStreetStyle());
 // A parked street body is not necessarily this driver's own previous
 // rendered car. Keep all other parked/civilian vehicle bodies solid.
 const ownDepot=civil&&typeof drivingRegistered==='string'&&drivingRegistered||null;
 const ownStreet=civil&&!ownDepot&&hijackedCar&&!hijackedCar.parked&&
  typeof hijackedCar.route==='string'&&hijackedCar.route||null;
 const peers=civil&&(ownDepot||ownStreet)?roadBodies.filter(body=>!(body?.kind==='car'&&(
  ownDepot&&body.depotKey===ownDepot||ownStreet&&body.route===ownStreet))):roadBodies;
 const roads=civil?portalRoadPeers(world,from,to,peers):peers;
 const observed=civil&&from.level!==to.level?portalRoadPeers(world,from,from,peers):roads;
 roadContactEpisodes.observe(from,observed);
 roadContactEpisodes.observe(from,roadWalkers);
 return roadVehicleContact(roads,from,to,{ignoreSelfParked:!civil})||roadVehicleContact(roadWalkers,from,to)
}
function stopOnVehicleContact(body,step=null){
 const now=performance.now();
 const speed=throttle;
 throttle=0;yawRate=0;
 const priorBrake=brakeUntil;
 brakeUntil=Math.max(priorBrake,now+420);
 const fresh=roadContactEpisodes.enter(body);
 // Physical stopping still applies to every probe, but a single continuing
 // contact must not repeatedly pin the independent camera.
 if(fresh===true||fresh===null&&now>=contactUntil){
  const result=body.kind==='pedestrian'&&fresh===true&&step&&driverHit(body,step,speed*step.damagePace,now);
  // Even if a pedestrian moved aside, a fixed obstacle still ends this step.
  const coast=result?.clear&&!step?.fixture;
  if(coast){
   throttle=speed*.45;brakeUntil=priorBrake;driverSlowUntil=now+100
  }else driverSlowUntil=0
  driveCameraContactUntil=now+550;
  contactUntil=now+1050;
  trafficContact={key:'local-traffic-'+(++contactSequence),kind:body.kind,id:body.id,route:body.route,x:body.x,y:body.y,at:now,until:contactUntil};
  if(result)tell(impactCaption(result.hit)+(step?.fixture?'，前方有障碍，已停车。':coast?'，车辆已减速。':'，车辆已停稳。'));
  else tell((body.kind==='pedestrian'?'接触到行人':body.kind==='bus'?'与公交车接触':body.kind==='tram'?'与有轨电车接触':'与另一辆车接触')+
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
  const fits=(u,v)=>{
   const wet=world63OwnerPlay&&manual&&!indoor()&&!car?currentWetVehicle():null;
   // Only the affected driver may wade/swim along the short verified exit
   // corridor towards the dry entry; other pedestrian rules stay unchanged.
   if(wet&&Math.hypot(x-wet.pose.x,y-wet.pose.y)<=110&&
      Math.hypot(u-wet.entry.x,v-wet.entry.y)<Math.hypot(x-wet.entry.x,y-wet.entry.y)&&
      Math.hypot(u-wet.pose.x,v-wet.pose.y)<=110){
    const hit=blocker('street',u,v,world,true,true);
    if(!hit||hit==='water')return true
   }
   return coastService&&!indoor()&&nearCoastFerry(u,v)?walkable(u,v):manual&&world63ScopedPlay&&!indoor()
   ?!blocker('street',u,v,world,true,true):walkable(u,v)
  };
  if(a&&!hitX&&fits(nx,y)){
   x=nx;
   if(rebuilt&&!indoor()&&!car)rebuilt.session.mark([x,y]);
  }
  const hitY=!!(b&&road&&pedestrianVehicleBlocked(roadBodies,x,y,x,ny));
  if(b&&!hitY&&fits(x,ny)){
   y=ny;
   if(rebuilt&&!indoor()&&!car)rebuilt.session.mark([x,y]);
  }
  if(world63OwnerPlay)canvas.dataset.blockedByVehicle=String(hitX||hitY);
}
// A car already across the paint can still be clearing it. Leave its
// near corner room before stepping into its lane. This short anticipation
// must never trap a foot already inside the lane or prolong a real wait.
const zebraAnticipation=new WeakMap();
function yieldAtZebra(i,j,d,s){
 if(!roadBodies.length)return false;
 const stripe=rebuilt.crossing.priority(path,x,y,world.at(x,y));
 if(!stripe)return false;
 // One budget for this crossing on this path, even with short strides
 // or a moving queue. The physical collision guard remains independent.
 const prior=zebraAnticipation.get(path);
 const same=prior&&stripe.x===prior.x&&stripe.y===prior.y;
 if(same&&performance.now()-prior.since>=2500)return false;
 const ahead=Math.min(s+4,d)/d;
 const pending=roadBodies.some(car=>{
  if(!(car.ordinary||car.crossingCoach)||car.parked||car.level!=='surface'||Math.abs(car.c*stripe.c+car.s*stripe.s)>.05||
     !stationaryRoadOverlap(car,stripe))return false;
  // Only the front needs a corridor to the far edge. Do not extend
  // a tail back over a crossing that has already cleared.
  const along=(stripe.x-car.x)*car.c+(stripe.y-car.y)*car.s;
  const extend=Math.max(0,along+stripe.halfWidth-car.halfLength)/2;
  const lane={...car,x:car.x+car.c*extend,y:car.y+car.s*extend,halfLength:car.halfLength+extend};
  return !occupiedLanding([lane],x,y)&&pedestrianVehicleBlocked([lane],x,y,x+(i-x)*ahead,y+(j-y)*ahead);
 });
 if(pending&&!same)zebraAnticipation.set(path,{x:stripe.x,y:stripe.y,since:performance.now()});
 return pending;
}
// A parked resident car can project beyond the kerb. Only add a short
// walk around it on the same pavement. Neither crossings nor route
// vertices are replaced, and every step still uses the live car sweep.
const curbWaits=new WeakMap();
function stepAroundParkedCar(i,j,d,u,v){
 const now=performance.now(),old=curbWaits.get(path);
 if(old?.inserted?.includes(path[0])||!Number.isFinite(d)||d<28)return;
 const car=roadBodies.find(b=>b.selfParked&&b.kind==='car'&&b.level==='surface'&&
  /^npc-car-[0-9]+$/.test(b.route)&&pedestrianVehicleBlocked([b],x,y,u,v));
 if(!car){curbWaits.delete(path);return}
 if(!old||old.world!==world||old.first!==path[0]||x!==old.x||y!==old.y||
    now<old.last||now-old.last>400||old.id!==car.route||
    old.cx!==car.x||old.cy!==car.y||old.c!==car.c||old.s!==car.s||
    old.length!==car.halfLength||old.width!==car.halfWidth){
  curbWaits.set(path,{world,x,y,first:path[0],id:car.route,cx:car.x,cy:car.y,c:car.c,s:car.s,
   length:car.halfLength,width:car.halfWidth,since:now,last:now});
  return;
 }
 old.last=now;
 if(now-old.since<1400||old.tried||now<old.retryAt)return;
 old.tried=true;
 const a=(i-x)/d,b=(j-y)/d,dx=car.x-x,dy=car.y-y;
 const ahead=dx*a+dy*b,side=dy*a-dx*b;
 const half=Math.abs(a*car.c+b*car.s)*car.halfLength+Math.abs(a*car.s-b*car.c)*car.halfWidth;
 const past=ahead+half+16,sign=side>0?-1:1;
 if(!Number.isFinite(past)||ahead<0||past>160||past>d)return;
 // NPC parking here belongs to a retained horizontal street. The
 // apron may extend a few units beyond the walkway at both endpoints.
 // Apply the original eight-unit seam tolerance only to the approach.
 const tile=world.at(x,y);
 if(!tile?.key||tile.rebuild||tile.avenue||tile.rural||tile.lake||tile.water||tile.harbor||
    tile.busCourt||tile.roadWorks||tile.fourLane||tile.place?.canal||tile.place?.promenade||
    tile.network?.spine||tile.network?.tunnel||Math.abs(b)>.001||Math.abs(car.s)>.001||
    car.route!=='npc-car-'+tile.key)return;
 const bays=parkingBays(tile),bank=Math.sign(y-tile.y-streetLayout(tile).cy);
 if(!bank||Math.sign(a*sign)!==bank||!bays.some(q=>q.dir===bank&&
    Math.abs(car.x-tile.x-q.x)<1&&Math.abs(car.y-tile.y-q.y)<1))return;
 const dry=(p,q,connector)=>{
  if(world.at(p,q)?.key!==tile.key||pedestrianRoadPlace(tile,p,q)!==null||!walkable(p,q,0))return false;
  const band=localFootwaySpan(tile,'horizontal',p-tile.x,bank,bays),offset=q-tile.y;
  if(!band||offset<band[0]-(connector?8:0)||offset>band[1]+(connector?8:0))return false;
  return connector||!onRoad(tile,p,q)&&(!tile.footwayRail?.length||pedestrianWalkingPenalty(tile,p,q)===0)
 };
 let busy=false;
 const ground=rebuilt.world.ground();
 const clear=(p,q,r,s,connector=false)=>{
  if(pedestrianVehicleBlocked(roadBodies,p,q,r,s)||pedestrianVehicleBlocked(roadWalkers,p,q,r,s)){
   busy=true;return false
  }
  if(!ground.clear([p,q],[r,s]))return false;
  const count=Math.max(1,Math.ceil(Math.hypot(r-p,s-q)/2));
  for(let k=0;k<=count;k++)if(!dry(p+(r-p)*k/count,q+(s-q)*k/count,connector))return false;
  return true
 };
 // A pedestrian can clear the bypass late in the original 30 s wait.
 // Retry transient conflicts without resetting that deadline.
 const retry=()=>{old.tried=false;old.retryAt=now+1500};
 if(occupiedLanding(roadBodies,x,y)||occupiedLanding(roadWalkers,x,y))return retry();
 const end=[x+past*a,y+past*b];
 for(const shift of [12,20,28,36,44]){
  const hx=-b*shift*sign,hy=a*shift*sign;
  const near=[x+hx,y+hy],far=[end[0]+hx,end[1]+hy];
  if(!clear(x,y,...near,true)||!clear(...near,...far)||!clear(...far,...end,true))continue;
  old.inserted=[near,far,end];
  path.unshift(...old.inserted);return;
 }
 if(busy)retry();
}
// A planned outdoor segment was swept along its actual line. Manual steer()
// intentionally slides along one axis at a wall, but consuming an entire
// navigation stride for such a slide loses distance and leaves that line.
function steerPlannedFoot(a,b){
 if(!a&&!b)return;
 const [lateral]=rotate(a,b,angle());
 if(lateral)dir=Math.sign(lateral);
 const nx=x+a,ny=y+b,hit=pedestrianVehicleBlocked(roadBodies,x,y,nx,ny);
 canvas.dataset.blockedByVehicle=String(hit);
 if(hit)return;
 // Match the planner's existing two-unit ground sweep, including the
 // endpoint. Do not snap or change the static walkability predicate.
 const n=Math.max(1,Math.ceil(Math.hypot(a,b)/2));
 for(let i=1;i<=n;i++)if(!walkable(x+a*i/n,y+b*i/n))return;
 x=nx;y=ny;
 if(rebuilt&&!indoor())rebuilt.session.mark([x,y]);
}

let walkingMarch=0;
function joinWalk(e){
 if(e.id!==nearbyAssembly()?.id){tell('请步行到游行队伍旁。');return}
 if(watching)stopWatching();
 stop();clearInput();walkingMarch=e.id;tell('随队步行中，移动摇杆或按方向键可自行走动。')
}
let stride,exerting=false,wasMoving=false,sprintedThisFrame=false,frameSprintSeconds=0,footPaceThisFrame=0;
let sprintCaption=false,directionAt=null;
import {streetInput,steerStreet,streetMotion,createStreetTransmission,highwayManualReason,highwayTransmissionFrame,transmissionPreference,saveTransmissionPreference,laneStepWithinDistance} from './city2d-steering.js?v=street-dr-2';
function streetInstruction(node,events,motion){
 const shared=world63OwnerPlay||world63ReadOnly;
 if(motion===undefined)motion=shared?society?.trafficTime():transportTime();
 const calendar=shared?society?.npcWorldTime():motion*50;
 if(!Number.isFinite(motion)||!Number.isFinite(calendar))return {mode:'等待同步',lights:[0,0]};
 return instruction(node,calendar,dutyOrders,events,motion)
}
function update(dt,frameAt){
  // A new frame without lawful street control is not a held brake input.
  streetControlBrake=false;
  if(highwayStartHeld()){throttle=0;if(!document.hidden&&!roadPosting)highwayStartPanel(highwayStartPending);return}
  if(registeredParkAwaitingCurrent()||registeredDepartureAwaitingCurrent()||car&&registeredParkingPending){throttle=0;return}
  if(reviewedRegisteredDriveGap()){throttle=0;return}
  if(reviewedGroundAwaiting()&&rebuilt?.session.localMovementAllowed?.()!==true){
   if(!canvas.dataset.groundReceiptWaiting)tell('正在同步当前位置，原步行路线已保留。');
   canvas.dataset.groundReceiptWaiting='true';return;
  }
  if(canvas.dataset.groundReceiptWaiting){
   delete canvas.dataset.groundReceiptWaiting;
   if(reviewedGroundWalk())tell(path.length?'位置已核对，继续原步行路线。':'位置已核对，可以继续行走。');
  }
  if(motionModalActive())return;
  if(footRoutePaused()||silverRide||coastRide)return;
  if(bridgeRide){walkBridge(dt);return}
  if(pedestrianRoadFramePending&&world63OwnerPlay&&!indoor()&&!car&&!cycleRide&&!cab&&!passage&&!trainRide&&!streetTramRide&&!roadTrip)return;
  const [inputX,inputY]=streetMovementInput(stick,down);
  const civilController=car&&!String(drivingRegistered??'').startsWith('combat:')&&!isSpecialStreetShape(drivenStreetStyle());
  // On city streets a physical joystick requests automatic D/R;
  // the stored selector is a keyboard preference, not a touch lockout.
  const joystickAuto=(civilController||world63OwnerPlay&&car&&!roadTrip)&&stickPointer!==null&&Boolean(stick[0]||stick[1]);
  if(roadTrip&&car){
   const [,top,accel]=cars[garage.selected];
   const explicitBrake=brakePointer!==null||down.has('Space')||performance.now()<brakeUntil;
   const trip=roadTrip;
   if(roadPosting||trip.commandHold){streetTransmission.reset();throttle=0;return}
   let control={gas:inputY<-.12,brake:explicitBrake||inputY>.26};
   if(world63OwnerPlay||joystickAuto){
    const opposed=(down.has('ArrowUp')||down.has('KeyW'))&&(down.has('ArrowDown')||down.has('KeyS'));
    control=highwayTransmissionFrame(streetTransmission,{mode:joystickAuto?'auto':transmissionMode,trip,inputY,reverse,dt,brake:explicitBrake,opposed});
    setHighwayTransmissionReason(control.reason);
    if(control.shiftTo!==null&&control.shiftTo!==reverse)toggleReverse();
   }
   const step=driveRoad(trip,dt,control.gas,clamp(inputX,-1,1),control.brake,reverse,top,accel);
   [x,y]=step.position;heading=bodyYaw=step.heading;throttle=trip.speed;
   if(trip.terminalRefusal&&Math.abs(trip.at-trip.terminalRefusal.at)>1)delete trip.terminalRefusal;
   garage.distance+=Math.abs(step.delta);wheelRoll+=step.delta;
   canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
   canvas.dataset.routeMetres=Math.round(trip.at/24);
   refreshToll(trip);
   if(trip.official&&!trip.waitingGate&&performance.now()-(trip.lastCheckpoint??0)>2500)void syncHighway(trip);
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
   if(trip.official&&reverse&&trip.at<=(trip.entryAt??0)&&trip.speed===0){
    if(!roadPosting&&!trip.terminalRefusal)void syncHighway(trip).then(ok=>ok&&syncHighway(trip,'abort'));return
   }
   if(step.arrived){
    const name=cityNames[trip.destination];
    if(trip.official){if(!trip.terminalRefusal)void syncHighway(trip,'finish');return}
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
  let arrivedAtTransfer=false;
  const wants=(!world63OwnerPlay||!document.hidden)&&(running||down.has('ShiftLeft')||down.has('ShiftRight'));
  const {exerting:requested,sprint,walking,pace,pathPace}=footGait({
   wantsRun:wants&&!waterBefore,moving:!!(a||b||path.length),outside:!car&&!indoor(),formal:world63OwnerPlay,stride,seconds:dt,alreadyRan:frameSprintSeconds});
  exerting||=requested;
  const fast=superWalkPaces(pace,pathPace,{authorized:world63OwnerPlay&&society?.ownerSuperWalkAllowed()===true,
   equipped:gear?.superWalkEquipped(),focused:!document.hidden,land:!indoor()&&!waterBefore&&
    (!coastService||!nearCoastFerry(x,y)),
   freeFoot:!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&!silverRide&&!nextMarchPoint&&!watching,
   sprint:wants});
  const cabinJourney=society?.tradeSnapshot()?.me?.railJourney;
  const cabinCarry=g102CabinCarryPace(!!canvas.dataset.cabin&&isG102CabinLeg(passage?.leg),cabinJourney);
  const swimPaceTraining=waterBefore?.kind==='deep'&&currentLakeCondition()?.swimTrained===true;
  const damagePace=armory.field.terrain(x,y,roomKey()).speed;
  const waterPace=fast.manual*lakePace(waterBefore,swimPaceTraining)*cabinCarry*damagePace;
  if(canvas.dataset.cabin&&isG102CabinLeg(passage?.leg))canvas.dataset.cabinLuggage=g102LuggageCarrying(cabinJourney)?'carrying':'stowed';
  else delete canvas.dataset.cabinLuggage;
  const noteStep=()=>{if(x!==px||y!==py){
    if(officialHomeRead?.returnPose&&officialHomeRead.ordinary===room)officialHomeRead.returnPose=null;
    wasMoving=true;if(sprint&&!manualLakeFooting()){sprintedThisFrame=true;frameSprintSeconds+=dt}
    if(!car)footPaceThisFrame=waterPace
  }};

  if(registeredFootMode){
   if(registeredFootPending)return;
   if(indoor()||car||cab||cycleRide||bridgeRide||passage||path.length||!parkingFootAtCurrent()){registeredFootMode=false;registeredFootLast=0;destinations()}
   else {if((a||b)&&Date.now()-registeredFootLast>=180)void stepRegisteredFoot(Math.abs(a)>=Math.abs(b)?(a>0?'east':'west'):(b>0?'south':'north'));return}
  }
  if(car){
    if(world63OwnerPlay)fixedFixtureCue.observe(drivenStreetModel(),x,y,bodyYaw);
    const [,normalTop,accel,turn]=cars[garage.selected];
    const recoveryMotion=world63OwnerPlay&&drivingRegistered?rescueMotionPlan(society?.tradeSnapshot()?.vehicleRescueBoard,cars[garage.selected]?.[4],{x,y,angle:bodyYaw},rescueMotionFailure):null;
    if(recoveryMotion?.clearFailure)rescueMotionFailure=null;
    const top=Math.min(normalTop,recoveryMotion?.speedCap??Infinity);
    if(recoveryMotionPending){throttle=0;canvas.dataset.rescueMotion='pending';return}
    if(recoveryMotion?.op){throttle=0;void submitRescueMotion(recoveryMotion.q,recoveryMotion.op);return}
    if(recoveryMotion?.blocked)canvas.dataset.rescueMotion='return-last-checkpoint';else delete canvas.dataset.rescueMotion;
    if(registeredParkingPending){throttle=0;return}
    const recovered=society?.tradeSnapshot()?.me?.caravan?.waterIncident;
    const heldBrake=brakePointer!==null||down.has('Space')||performance.now()<brakeUntil;
    // Take the wheel before selecting D/R. An active ramp owns its path.
    const requestAxis=joystickAuto||world63OwnerPlay&&transmissionMode==='auto';
    const longitudinal=joystickAuto?inputY:Number(down.has('KeyS')||down.has('ArrowDown'))-Number(down.has('KeyW')||down.has('ArrowUp'));
    const opposedAxis=requestAxis&&Math.abs(longitudinal)>.085&&(longitudinal>0)!==reverse;
    if(!ramp&&requestAxis&&!heldBrake&&Math.abs(longitudinal)>.085){
     if(parking)stopParking();
     if(operating)operate(false);
     if(planned&&longitudinal>0){
      planned=false;$('rampAssist').setAttribute('aria-pressed','false');canvas.dataset.ramp='off'
     }
    }
    let control=world63OwnerPlay||joystickAuto?streetInput(down,a,b):null;
    if(world63OwnerPlay||joystickAuto){
     const automatic=streetTransmission.frame({mode:joystickAuto?'auto':transmissionMode,
      enabled:!parking&&!ramp&&!operating&&!recoveryMotion&&!waterCommandPending&&!currentWetVehicle()&&!recovered?.recoveryDeparturePending,
      keys:down,inputX:civilController||joystickAuto?inputX:null,inputY:civilController||joystickAuto?inputY:null,
      touchTime:joystickAuto?performance.now():null,
      touchWheelbase:joystickAuto?drivenStreetModel()[0]*1.4:null,a,b,heading,reverse,speed:throttle,dt,brake:heldBrake});
     control=automatic.input;
     if(automatic.shiftTo!==null&&automatic.shiftTo!==reverse)toggleReverse();
    }else streetTransmission.reset();
    const moving=control?control.strength>0:a||b;
    const braking=heldBrake||control?.brake||Boolean(ramp&&opposedAxis);
    streetControlBrake=Boolean(braking);
    if(world63OwnerPlay&&drivingRegistered&&recovered?.recoveryDeparturePending===true){throttle=0;if(moving&&!braking&&!waterCommandPending)void submitVehicleWater('departRecovered',{x:Math.round(x),y:Math.round(y),angle:bodyYaw});return}
    if(world63OwnerPlay&&drivingRegistered&&(waterCommandPending||currentWetVehicle())){
     const wet=currentWetVehicle();throttle=0;
     const label=wet?.stage==='wading'?'涉水 · 低速':wet?.stage==='rescue-requested'?'待救援 · 发动机停机':'车辆进水 · 已熄火';
     $('speedometer').textContent=label;drivingDashboard?.speed(label);canvas.dataset.speed='0';canvas.dataset.vehicleWaterStage=wet?.stage??'checking';
     if(wet?.stage==='wading'&&moving&&!braking&&!waterCommandPending){
      const desired=steerStreet(control,.1,heading,35,turn,reverse,0,0).heading,angle=heading+clamp(Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading)),-.15,.15),len=20*(reverse?-1:1);
      const to={x:Math.round(x+Math.cos(angle)*len),y:Math.round(y+Math.sin(angle)*len),angle};
      if(ruralHullReady(to.x,to.y,angle)&&clearManualWaterHull(world,drivenStreetModel(),to.x,to.y,angle)&&!carContactAt(to.x,to.y,angle))void submitVehicleWater('step',to);
     }
     return
    }
    if(canvas.dataset.vehicleWaterStage)delete canvas.dataset.vehicleWaterStage;
    if(moving&&operating)operate(false);
    if(parking&&(moving||control?.steer||braking))stopParking();
    if(parking){rollIntoBay(dt);return}
    if(planned&&!ramp&&!reverse&&moving&&!braking&&!(recoveryMotion?.speedCap<Infinity)){
      const ahead=world.at(x+132*Math.cos(heading),y+132*Math.sin(heading));
      const plan=rampPlan(ahead,x,y,heading);
      if(plan){ramp={...plan,distance:0};canvas.dataset.ramp='turning'}
    }
    if(ramp){
     throttle=roadMotion(throttle,dt,moving&&!braking,braking,Math.min(165,top),accel).speed;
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
    let tangent=world63OwnerPlay&&!String(drivingRegistered??'').startsWith('combat:')&&!isSpecialStreetShape(drivenStreetStyle())?heading+laneYaw:heading;
    const block=world.at(x,y),fast=block?.avenue&&!block.avenue.tram&&Math.abs(y-block.y-rail.mid)<=express.half&&!inTunnel(block,x,y,heading);
    const rawLimit=reverse?Math.min(156,top):fast?Math.min(top,80*24/3.6):top;
    const ground=world63OwnerPlay?driveSurface(world.at(x,y),x,y):'paved';
    const limit=rawLimit*(driveSurfaceSpeed(ground)||1);
    if(world63OwnerPlay)canvas.dataset.driveSurface=ground??'';
    // Keep the true limit for partial-stick and corner speed targets.
    const pickup=performance.now()<driverSlowUntil?0:accel;
    const motion=control?streetMotion(throttle,dt,control,braking,limit,pickup,heading):
     roadMotion(throttle,dt,moving,braking,limit,pickup);
    throttle=motion.speed;
    const direction=reverse?-1:1;
    const manualImpact=!planned&&!operating&&!recoveryMotion&&!parking&&!waterCommandPending;
    for(let left=motion.distance*damagePace;left>0;left-=4){
      const len=Math.min(left,4),road=world.at(x,y);
      const stepX=direction*len*Math.cos(heading),stepY=direction*len*Math.sin(heading);
      const [dx,dy]=world63OwnerPlay
       ?driveSurface(road,x,y)==='paved'?laneStepWithinDistance(stepX,stepY,
        (a,b)=>followLane(road,x-road.x,y-road.y,a,b)):[stepX,stepY]
       :followLane(road,x-road.x,y-road.y,stepX,stepY);
      const nx=x+dx,ny=y+dy;
      const hullAngle=world63OwnerPlay?heading+laneYaw:heading;
      if(ruralTerrain&&!ruralHullReady(nx,ny,hullAngle)){throttle=0;break}
      if(!clearRoad(nx,ny,hullAngle,false,world63OwnerPlay,hullAngle)){
       if(world63OwnerPlay&&drivingRegistered&&!String(drivingRegistered).startsWith('combat:')&&!waterHullClear(world,drivenStreetModel(),nx,ny,hullAngle)&&clearManualWaterHull(world,drivenStreetModel(),nx,ny,hullAngle)&&!carContactAt(nx,ny,hullAngle)){
        throttle=0;void submitVehicleWater('enter',{x:Math.round(nx),y:Math.round(ny),angle:hullAngle});break
       }
       let movingContact=null,contactStep=null,fixedFixtures=null;
       const settled=world63OwnerPlay&&approachDriveFixture(world,drivenStreetModel(),
        {x,y,heading:hullAngle},{x:nx,y:ny,heading:hullAngle},q=>{
         if(!clearRoad(q.x,q.y,hullAngle,false,false,hullAngle))return false;
         movingContact=carContactAt(q.x,q.y,hullAngle,hullAngle);
         // Only this intermediate pose passed both ground checks. The full
         // endpoint is blocked and cannot establish a person contact.
         if(manualImpact&&movingContact?.kind==='pedestrian')
          contactStep={x:q.x,y:q.y,angle:hullAngle,damagePace,fixture:true};
         return !movingContact
        },boxes=>fixedFixtures=boxes);
       if(settled){
        const travelled=Math.hypot(settled.x-x,settled.y-y);
        // Artwork can react only along the actual clear prefix. From that
        // new origin use the normal identity and closing-speed checks for
        // the first solid pedestrian, never the rejected fixture endpoint.
        if(manualImpact&&travelled>0&&paintedFeet.size)
         sweepArtwork(settled.x,settled.y,hullAngle,throttle*damagePace,frameAt);
        x=settled.x;y=settled.y;garage.distance+=travelled;wheelRoll+=direction*travelled;
        if(movingContact)stopOnVehicleContact(movingContact,contactStep);
        else{
         const now=performance.now();
         if(now>=staticContactUntil){
          brakeUntil=Math.max(brakeUntil,now+180);staticContactUntil=now+550;
         }
         if(fixedFixtureCue.enter(fixedFixtures)){
          driveCameraContactUntil=now+550;
          tell('碰到固定障碍，车辆已停稳。可倒车或转向。')
         }
        }
       }
       throttle=0;break
      }
      const contact=carContactAt(nx,ny,heading+laneYaw,heading+laneYaw);
      if(contact){
       stopOnVehicleContact(contact,manualImpact?
        {x:nx,y:ny,angle:hullAngle,damagePace}:null);
       break
      }
      if(manualImpact&&paintedFeet.size)
       sweepArtwork(nx,ny,hullAngle,throttle*damagePace,frameAt);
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
    const speed=Math.round(kmh(throttle)*damagePace);
    const terrainTag=damagePace<1?'弹坑减速 · ':'';
    const fastRoad=world.at(x,y)?.avenue;
    const fastTag=fastRoad&&!fastRoad.tram&&!inTunnel(world.at(x,y),x,y,heading)&&Math.abs(y-world.at(x,y).y-rail.mid)<=express.half?'快 · 80 | ':'';
    $('step').textContent=fastTag+speed+' km/h';
    const condition=world63OwnerPlay&&drivingRegistered?society?.tradeSnapshot()?.me?.caravan?.condition:null;
    const label=terrainTag+(reverse?'R':'D')+'　'+speed+' km/h'+(Number.isSafeInteger(condition)&&condition>=0&&condition<=100?' · 车况 '+condition+'%':'');
    if($('speedometer').textContent!==label)$('speedometer').textContent=label;
    drivingDashboard?.speed(terrainTag+fastTag+(reverse?'R':'D')+' · '+speed+' km/h');
    canvas.dataset.heading=bodyYaw.toFixed(3);canvas.dataset.speed=speed;
    const tile=world.at(x,y),below=inTunnel(tile,x,y,heading);
    canvas.dataset.tunnel=String(below);
    if(below)$('speedometer').textContent='下穿 · '+label;
    const node=!below&&crossing(tile);
    const axis=Math.abs(Math.sin(bodyYaw))>.707?1:0;
    const delta=axis?node?.y-y:node?.x-x;
    const ahead=delta*Math.sign(axis?Math.sin(bodyYaw):Math.cos(bodyYaw));
    if(node&&ahead>0&&!reverse){
     const rule=streetInstruction(node,society?.tradeSnapshot()?.associations?.events);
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
    if(waterBefore){stop();tell('请先手动返回岸上，再继续导航。');return}
    // The navigation route chooses direction, not speed or stamina.
    let m=dt*fast.navigation*damagePace;
    while(m>0&&path.length){
      const [i,j]=path[0],d=Math.hypot(i-x,j-y);
      if(d<.01){path.shift();continue}
      const s=Math.min(m,d,fast.active?2:4);
      const u=x+(i-x)*s/d,v=y+(j-y)*s/d;
      const x0=x,y0=y;
      const guided=rebuilt&&world63OwnerPlay&&!indoor()&&path!==curbEgressPath;
      const detour=guided&&curbWaits.get(path)?.inserted?.includes(path[0]);
      const yielding=guided&&(yieldAtZebra(i,j,d,s)||detour&&pedestrianVehicleBlocked(roadWalkers,x,y,u,v));
      if(yielding)canvas.dataset.blockedByVehicle='true';
      else if(path!==curbEgressPath||!pedestrianVehicleBlocked(roadWalkers,x,y,u,v)){
       if(world63OwnerPlay&&!indoor())steerPlannedFoot(u-x,v-y);
       else steer(u-x,v-y);
      }
      m-=s;
      if(x0===x&&y0===y){
       noteStep();
       const waiting=guided&&(yielding||pedestrianVehicleBlocked(roadBodies,x,y,u,v));
       if(waiting&&rebuilt.crossing.wait(path,x,y,performance.now(),tellCrossingWait)){
        if(!yielding&&!detour)stepAroundParkedCar(i,j,d,u,v);
        return;
       }
       if(waypoint?.mode==='步行'&&transitGuide?.obstruct(path,{x:x0+(i-x0)*s/d,y:y0+(j-y0)*s/d}))return;
       const timedOut=waiting&&crossingWaitNotice?.route===path;
       if(timedOut)crossingWaitNotice=null;
       stop();tell(timedOut?'等车超时，步行已停止。车辆通过后请重新导航。':'这里走不通，请换个方向。');return
      }
      // This stride moved; only retire the notice owned by this same route.
      if(crossingWaitNotice?.route===path){
       const {message}=crossingWaitNotice;
       crossingWaitNotice=null;
       if($('status').textContent===message)tell('');
      }
    }
    if(!path.length){
      nav='';refresh();
      if(transferArrivalNotice?.route===path){
        arrivedAtTransfer=true;
        tell(transferArrivalNotice.message);
        transferArrivalNotice=null;
      }else if(!waypoint?.transit)tell(near()?'到了。'+$('action').textContent+'。':'已到达。');
    }
  }else{phase=0;return}
  const k=near();
  const dist=Math.hypot(px-x,py-y);phase=dist?phase+dist*.15:0;noteStep();
  if(old!==local())destinations();
  if(old!==local()||before!==k||canvas.dataset.location!==here()) {
    refresh();
    if(!arrivedAtTransfer&&!path.length&&!car&&!suppressPassByPrompt(k,{official:world63OwnerPlay,outside:!indoor(),manual:!!(a||b)}))
     tell(k?'到了。'+$('action').textContent+'。':'请走近入口，或点「带路」。')
  }
  const waterHere=manualLakeFooting();
  if(waterHere)canvas.dataset.water=waterHere.kind;else delete canvas.dataset.water;
  if(waterHere?.kind!==waterBefore?.kind){
   if(!waterHere)tell('已回到岸上。');
   else if(waterHere.kind==='shore')tell('湖边浅水 · 用方向键或摇杆可返回岸上。');
   else tell('进入湖中深水。需要时可使用辅助回岸。');
  }
  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)
}
let size,cam,lastTick,lastPaint='',crowd=[],aimSubjects=[],staggerUntil=0;
// Newly expanded local street models are visual pedestrians only. Keep
// their collision silhouettes, but never treat them as an authoritative
// person, witness, conversation, transaction or equipment target.
let streetCards=[];
const interactiveNpc=p=>!!p&&!p.modelOnly;
const clamp=(n,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,n));
function resize(){
  const {width:w,height:h}=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
  canvas.width=w*d;canvas.height=h*d;size={w,h,d};lastPaint=''
}
new ResizeObserver(resize).observe(canvas);
// Passing scenery samples the actual map. Reuse tree and facade artwork
// without allocating full-resolution street canvases for fleeting blocks.

function streetRails(blocks){
 const profiles=[];
 for(const r of railAxes){
  if(!r.near(x,y,2000))continue;
  const at=stationing(r,x,y);
  if(at< -2000||at>r.length+2000)continue;
  const {surface,piers,underpasses}=railProfile(r,blocks,at-2000,at+2000,!cam.a);
  const eyeBridge=world63OwnerPlay&&perspective&&!drawingLandscape?[]:null;
  paintAlignment(ctx,r,surface,piers,underpasses,eyeBridge);
  if(surface.length)profiles.push({r,surface,...(eyeBridge?{eyeBridge}:{})})
 }
 return profiles
}
// Clip passing traffic in world space before either renderer sorts it.
// A bus entering a subway disappears progressively, including its tail.
function beneathTracks(actors,profiles){
 for(const {r,surface} of profiles)for(const actor of actors){
  const {at,cross,x,y,axis}=r.project(actor.x,actor.y);
  const range=actor.range||190;
  if(Math.abs(cross)>range+135||!surface.some(([a,b])=>at+range>=a&&at-range<b))continue;
  // The overhead deck has a different projected grade mask. Do not
  // admit this currently masked ordinary tram to an unverified eye layer.
  if(actor.civilTramVisual)actor.civilTramVisual.gradeMasked=true;
  const draw=actor.draw;
  const [liftX,liftY]=screenLift(cam.a,projectedHeight(cam.a,deckHeight*r.grade(at).rise));
  actor.draw=()=>{
   ctx.save();ctx.beginPath();ctx.rect(actor.x-4000,actor.y-4000,8000,8000);
   const matrix=ctx.getTransform();
   ctx.translate(x-liftX,y-liftY);ctx.rotate(axis);
   const edge=127;
   for(const [a,b] of surface)ctx.rect(a-at,-edge,b-a,edge*2);
   ctx.clip('evenodd');ctx.setTransform(matrix);
   draw();ctx.restore()
  }
 }
}
function drawBore(){
 canvas.dataset.railGrade='tunnel';
 canvas.dataset.railView='tunnel';
 tunnelRide(ctx,trainRide,transitVehicle)
}
function trainLandscape(t,ride=trainRide,fromWindow=false){
 const blocks=[];
 const {alignment:r,at}=ride;
 canvas.dataset.chainage=at.toFixed(1);
 canvas.dataset.heading=ride.axis.toFixed(5);
 if(coveredAt(r,at)){
  if(!fromWindow)drawBore();
  return false
 }
 const grade=r.grade(at);
 const [liftX,liftY]=screenLift(cam.a,projectedHeight(cam.a,deckHeight*grade.rise));
 ctx.save();ctx.translate(liftX,liftY);
 for(let j=row(Math.max(world.top,cam.top-liftY));j<=row(cam.bottom-liftY)&&j<deep;j++)
  for(let i=column(Math.max(0,cam.left-liftX));i<=column(cam.right-liftX)&&i<across;i++){
   const tile=world.at(i*width,originY(j));
   if(!tile)continue;
   ctx.save();ctx.translate(tile.x,tile.y);
   ctx.fillStyle=tile.lake?'#75bbbd':tile.climate==='snow'?'#dce7d5':tile.rural?'#b2ce75':'#e7cd9e';
   ctx.fillRect(0,0,width+1,561+tile.dy);
   for(const lot of tile.lots){
    if(lot.terrain==='farmland'){
     for(let k=0;k<6;k++){
      ctx.fillStyle=k%2?'#e4b757':'#d49445';ctx.fillRect(lot.u-110,lot.v-k*18,220,15)
     }
    }
   }
   if(tile.avenue)boulevard(ctx,tile,true);
   else if(!tile.lake)railStreet(ctx,tile);
   if(tile.network)roadDetails(ctx,tile);
   blocks.push(tile);
   ctx.restore()
  }

 // Bound the visible rail in world space, including the camera lead,
 // sloping deck and the width of the road cut at each end.
 const span=420+Math.hypot(Math.max(cam.sx,size.w-cam.sx),size.h/(2*cam.pitch))/cam.scale;
 const {surface,underground,piers,underpasses}=railProfile(r,blocks,at-span,at+span);

 if(underground.some(([a,b])=>a<=at&&at<=b)){
  ctx.restore();
  if(!fromWindow)drawBore();
  return false
 }
 canvas.dataset.railGrade=grade.type;
 canvas.dataset.railView=fromWindow?'window':'street';
 const coaches=[];
 if(!fromWindow)followTrain(ctx,{...ride,surface,piers,underpasses},transitVehicle,coaches);
 orbitDraw(ctx,blocks,cam,x,y,hour()>=19||hour()<6,size.w,size.h+2*deckHeight,coaches,t,{
  alignment:r,draw:()=>paintAlignment(ctx,r,surface,piers,underpasses)
 });
 ctx.restore();return true
}
function paintRailCabinWindow(t,ride,side){
 const eye=g102WindowCamera(ride,side),{w,h,d}=size,old=cam;
 if(!eye)return;
 const magnification=Math.min(1.35,Math.max(.56,w/1270,h/980));
 ctx.setTransform(d,0,0,d,0,0);
 g102WindowFrame(ctx,w,h,()=>{
  cam=camera(eye.angle,eye.x,eye.y,w,h,magnification,0,0);
  ctx.save();
  let scenery;
  try{cam.apply(ctx);scenery=trainLandscape(t,ride,true)}
  finally{ctx.restore();cam=old}
  if(!scenery){
   canvas.dataset.railGrade='tunnel';canvas.dataset.railView='window';
   g102WindowDark(ctx,w,h,ride.distance*side)
  }
 });
}
// Render low passes from live address tiles. Flight thumbnails have their
// own bounded cache and never displace the full-resolution pedestrian art.
function localFlight(leg,east,south,altitude,t){
 if(!inland(east,south))return;
 const [cx,cy]=streetPoint(east,south),center=world.at(cx,cy);
 if(!center)return;
 const {w,h}=size,images=leg.thumbnails??=new Map();
 const scale=Math.max(w/2900,h/1850,.72/(1+altitude/420));
 const left=cx-w/2/scale,right=cx+w/2/scale,top=cy-h/2/scale,bottom=cy+h/2/scale;
 ctx.save();ctx.translate(w/2,h/2);ctx.scale(scale,scale);ctx.translate(-cx,-cy);
 const towers=[],actors=[];
 for(let j=row(top);j<=row(bottom+skylineReach);j++)for(let i=column(left);i<=column(right);i++){
  const tile=world.at(i*width,originY(j));
  if(!tile)continue;
  if(tile.towers)towers.push(tile);
  if(tile.y>bottom)continue;
  let image=images.get(tile);
  if(!image||tile.key&&image.fieldPhase!==fieldAt(tile)){
   image=tile.key?blockArt(renderedBlock(tile),false,.5,fieldAt(tile)):back.street();
   if(images.size>=30)images.delete(images.keys().next().value);
   images.set(tile,image)
  }
  ctx.drawImage(image,tile.x,tile.y,width,560+tile.dy);
  animateBlock(ctx,tile,t,undefined,actors)
 }
 for(const actor of actors)actor.draw();
 for(const tile of towers)for(const lot of tile.towers){
  if(tile.y+lot.v-towerExtent(lot)<=bottom)drawElevation(ctx,tile,lot,Infinity,Infinity,hour()>=19||hour()<6)
 }
 ctx.restore();
 canvas.dataset.flightGround=String(center.key);
 return center.terminal?.name||center.area||'银杏路'
}
const drivingLook=createDrivingLook(),paintSurveyedCurb=surveyedBusCurbPaint();
function crossingWalkers(walkers,elapsed,placeAt,sameScene=true){
 // A delayed rendering frame still advances traffic by up to its capped
 // physical step. Dropping every actually painted crossing foot would
 // let that step enter an occupied zebra. Preserve this one frame only;
 // no extrapolated foot or previous scene receives collision authority.
 if(sameScene!==true||!Number.isFinite(elapsed)||elapsed<0)return [];
 const visible=[];
 for(const p of walkers){
  if(p.kind!=='pedestrian'||p.level!=='surface'||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
  // Injury checks include an 8-unit radius, even at exact contact.
  // Pad only this traffic copy, leaving the interaction footprint intact.
  const roadPlace=placeAt(p.x,p.y);
  if(roadPlace==='zebra'||roadPlace==='road')visible.push({...p,roadPlace,
   halfLength:Math.max(p.halfLength??0,8.25),halfWidth:Math.max(p.halfWidth??0,8.25)});
 }
 return visible;
}
// Keep actual painted 2D crossing feet beyond the local interaction radius
// only for the ambient vehicle solver. No IDs, peer history, or sealed
// model dots are collected; the original player-contact range stays intact.
function visibleAmbientCrossing(u,v,x,y,cam,w,h,placeAt){
 if(Math.abs(u-x)<=570&&Math.abs(v-y)<=570)return null;
 if(![u,v,x,y,cam?.scale,cam?.pitch,cam?.a,cam?.sx,cam?.sy,w,h].every(Number.isFinite)||
    cam.scale<=0||cam.pitch<=0)return null;
 const c=Math.cos(cam.a),s=Math.sin(cam.a),dx=u-x,dy=v-y;
 const sx=cam.sx+(dx*c-dy*s)*cam.scale,sy=cam.sy+(dx*s+dy*c)*cam.scale*cam.pitch;
 // Use the actual existing seven-unit foot body, not the tall sprite
 // or a hypothetical person outside the currently painted viewport.
 const rx=7*(Math.abs(c)+Math.abs(s))*cam.scale,ry=rx*cam.pitch;
 if(sx+rx<=0||sx-rx>=w||sy+ry<=0||sy-ry>=h)return null;
 const roadPlace=placeAt(u,v);
 if(roadPlace!=='road'&&roadPlace!=='zebra')return null;
 return {x:u,y:v,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'}
}
// Only the actual two-dimensional painted civilian vehicle hull may
// be retained for the next ambient step, never a private owner or trip.
function visibleNpcRoadBody(b,cam,x,y,w,h){
 if(!b||![b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth,cam?.scale,cam?.pitch,cam?.a,cam?.sx,cam?.sy,x,y,w,h].every(Number.isFinite)||
    cam.scale<=0||cam.pitch<=0)return false;
 const c=Math.cos(cam.a),s=Math.sin(cam.a),dx=b.x-x,dy=b.y-y;
 const sx=cam.sx+(dx*c-dy*s)*cam.scale,sy=cam.sy+(dx*s+dy*c)*cam.scale*cam.pitch;
 const alongX=b.c*c-b.s*s,alongY=b.c*s+b.s*c;
 const rx=(Math.abs(alongX)*b.halfLength+Math.abs(alongY)*b.halfWidth)*cam.scale;
 const ry=(Math.abs(alongY)*b.halfLength+Math.abs(alongX)*b.halfWidth)*cam.scale*cam.pitch;
 return sx+rx>0&&sx-rx<w&&sy+ry>0&&sy-ry<h
}
// Only the already accepted ordinary surface car from *this* paint
// pass supplies the far end of the anonymous NPC's existing occupancy test.
// Not a historical held renderer, train/bus, special vehicle or formal title.
// The player's 410-unit interactions and the original near list are untouched.
function visibleFarNpcOccupied(v,cam,x,y,w,h,makeBody){
 const shape=v?.shape??v?.style,spec=catalog[shape];
 // The real retained background news van is a civilian workspace body,
 // though the existing presentation class marks that catalog kit special.
 // Only this evidenced exception, and normal known civilian car shapes.
 const civil=shape==='v-news'||(!isSpecialStreetShape(shape)&&
  (['compact','sedan','suv','wagon','van','truck'].includes(shape)||spec?.group>=1&&spec.group<=5));
 if(!v||!civil||![v.x,v.y,v.angle,x,y].every(Number.isFinite)||
    Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410||v.bus||v.special||v.npcOwned||
    v.parked||v.selfParked||v.depotKey||
    !/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/.test(v.route))return null;
 const body=makeBody({x:v.x,y:v.y,style:shape,angle:v.angle,route:v.route});
 return body?.level==='surface'&&visibleNpcRoadBody(body,cam,x,y,w,h)?body:null
}
// Keep the actual accepted native car's near-screen physical fringe
// at the same 120 world-unit reach already used by ordinary road flow.
// This is collision input only, never a painted identity, visual carry,
// clock hold, interaction target or historical vehicle.
function visibleNpcRoadFringeBody(body,cam,x,y,w,h){
 if(!cam||!Number.isFinite(cam.scale)||!Number.isFinite(cam.pitch)||cam.scale<=0||cam.pitch<=0)return false;
 const u=120*cam.scale,v=u*cam.pitch;
 return visibleNpcRoadBody(body,{...cam,sx:cam.sx+u,sy:cam.sy+v},x,y,w+2*u,h+2*v)
}
function previousNpcRoadBodies(prior,current,cam,x,y,w,h,tileAt,stolen,hijacked){
 if(!prior||!current||!sameCrossingScene(prior,current,current.at-prior.at)||
    !Array.isArray(prior.bodies)||![prior.clock,current.clock,prior.at,current.at].every(Number.isFinite)||
    current.at<prior.at||current.clock<prior.clock||current.clock-prior.clock>30000)return [];
 const fringe=!!current.scope&&Array.isArray(prior.fringeBodies)?prior.fringeBodies:[];
 const eligible=!!current.scope?visibleNpcRoadFringeBody:visibleNpcRoadBody;
 return prior.bodies.concat(fringe).filter(({body,tile})=>!stolen?.has(body.route)&&hijacked!==body.route&&
  eligible(body,cam,x,y,w,h)&&tileAt(body.x,body.y)===tile).map(q=>q.body)
}
// A confirmed forward authority catch-up can exhaust the ordinary
// anonymous car's 30s *visual* cache despite a short real painted frame.
// This proof is not an elapsed-world or transport clock adjustment.
// A transient missing road phase is not permission to borrow the
// absolute NPC-art epoch. Only a proven continuously painted anonymous
// local car may stand still for one bounded recovery window.
function npcCarClockHold(prior,current,cam,x,y,w,h,tileAt,stolen,hijacked){
 if(!prior||!current||current.clock!==null||!current.scope||!Array.isArray(prior.bodies)||
    ![prior.at,current.at].every(Number.isFinite)||current.at<prior.at||current.at-prior.at>250||
    !sameCrossingScene(prior,current,current.at-prior.at))return null;
 const clock=Number.isFinite(prior.clock)?prior.clock:prior.holdClock;
 const since=Number.isFinite(prior.clock)?prior.at:prior.holdSince;
 if(![clock,since].every(Number.isFinite)||current.at<since||current.at-since>8000)return null;
 const routes=new Set(prior.bodies.filter(({body,tile})=>!stolen?.has(body.route)&&hijacked!==body.route&&
  visibleNpcRoadBody(body,cam,x,y,w,h)&&tileAt(body.x,body.y)===tile).map(q=>q.body.route));
 return routes.size?{routes,clock,since}:null
}
function npcCarVisualCarry(prior,current,cam,x,y,w,h,tileAt,stolen,hijacked,paused){
 if(!prior||!current||typeof paused!=='boolean'||!Array.isArray(prior.bodies)||
    ![current.clock,prior.at,current.at].every(Number.isFinite)||
    current.at<prior.at||current.at-prior.at>250||
    !sameCrossingScene(prior,current,current.at-prior.at))return null;
 const restoring=prior.clock===null&&!!current.scope&&Number.isFinite(prior.holdClock)&&
  Number.isFinite(prior.holdSince)&&current.at>=prior.holdSince&&current.at-prior.holdSince<=8000;
 const fromClock=restoring?prior.holdClock:prior.clock;
 if(!Number.isFinite(fromClock)||current.clock<fromClock||!restoring&&current.clock-fromClock<=30000)return null;
 const routes=new Set(prior.bodies.filter(({body,tile})=>!stolen?.has(body.route)&&hijacked!==body.route&&
  visibleNpcRoadBody(body,cam,x,y,w,h)&&tileAt(body.x,body.y)===tile).map(q=>q.body.route));
 return routes.size?{routes,fromClock,toClock:current.clock,
  advance:paused?0:Math.min(current.at-prior.at,current.clock-fromClock),restoring}:null
}
function sameCrossingScene(a,b,elapsed=0){
 // Opaque local scene affinity, not an identity or position snapshot.
 // A long interrupted frame needs a still-confirmed formal role scope.
 return !!a&&!!b&&a.world===b.world&&a.room===b.room&&a.scope===b.scope&&
  (elapsed<=250||!!b.scope)
}
// Only expand the ambient crossing sample. Keep the player's nearby
// driving, parking and foot-contact list at its original distance.
let lastFootFrame=null,lastFootScene=null,outerCrossings=[],wideTrafficCrossings=[];
// Only skip the ground raster. Keep the lot, roofs, hit boxes, traffic
// and actors even when the ground rectangle misses a rotated screen.
function visibleGround(tile,cam,w,h,x,y){
 const c=Math.cos(cam.a),s=Math.sin(cam.a),a=width/2,b=(560+tile.dy)/2;
 const u=tile.x+a-x,v=tile.y+b-y;
 const px=cam.sx+(u*c-v*s)*cam.scale,py=cam.sy+(u*s+v*c)*cam.scale*cam.pitch;
 const dx=(a*Math.abs(c)+b*Math.abs(s))*cam.scale+2;
 const dy=(a*Math.abs(s)+b*Math.abs(c))*cam.scale*cam.pitch+2;
 return !(px+dx<0||px-dx>w||py+dy<0||py-dy>h)
}
let walkingClockScale=1,npcTrafficFrame=null;
// Paint only the existing selected destination's cue above ordinary exterior
// facades. The verified door position, ground ring and hit targets stay put.
function drawSelectedMapCue(ctx,u,v){
 ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);
 ctx.fillStyle='#ffcf50';ctx.strokeStyle='#815815';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(u-9,v-27);ctx.lineTo(u+9,v-27);ctx.lineTo(u,v-15);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
}
function draw(t){
 const priorNpcTrafficFrame=npcTrafficFrame; npcTrafficFrame=null;
  // Use the last painted street actors. The current crowd still includes
  // drivers and riders until the mobility pass has settled their poses.
  if(roadsideChecks.size)expireRoadChecks(performance.now());
  const footScene=world63OwnerPlay&&!indoor()&&!society?.sessionRejected?.()
   ?{world,room:roomKey(),scope:society?.visualReturnScope?.()??null}:null;
  const elapsed=lastFootFrame===null?-1:t-lastFootFrame;
  const crossers=footScene&&lastFootFrame!==null
   ?crossingWalkers(outerCrossings.length||wideTrafficCrossings.length?roadWalkers.concat(outerCrossings,wideTrafficCrossings):roadWalkers,elapsed,
    (u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),sameCrossingScene(lastFootScene,footScene,elapsed)):[];
  const revision=car&&footScene?world.busGroundRevision?.():null;
  if(ambientDodges.size){
   if(!car||document.hidden||elapsed<0||elapsed>250||driverScene?.revision!==revision||!sameCrossingScene(driverScene,footScene,elapsed))ambientDodges.clear();
   else for(const [key,cue] of ambientDodges)if(t<cue.at||t-cue.at>1400)ambientDodges.delete(key)
  }
  previousDriverSamples=car&&footScene&&driverScene?.revision===revision&&sameCrossingScene(driverScene,footScene,elapsed)
   ?driverSamples:null;
  lastPaintedFeet=previousDriverSamples&&elapsed>0&&elapsed<=250&&!document.hidden?paintedFeet:null;
  paintedFeet=new Map();
  driverScene=car&&footScene?{...footScene,revision}:null;driverSamples=new Map();
  lastFootFrame=footScene?t:null;lastFootScene=footScene;
  // Snapshot the actual rendered road actors, not a second clock/queue
  // simulation. The next movement step tests the same poses as the screen.
  roadBodies=[];visibleRoadScenes=[];roadWalkers=[];outerCrossings=[];wideTrafficCrossings=[];
  // This stays local to this frame; never add peer/registered parking
  // visuals to the ambient interaction/inspection list.
  const civilEyeExtras=[];
  // Distant current traffic is a view-only projection, not another road body.
  const civilEyeAmbient=[];
  const appendCivilEye=(body,shape,color,brake,npcOwned=false)=>{
   if(!body||body.level!=='surface'||!perspective?.civilRoadStyle?.(shape))return;
   const {x,y,c,s,halfLength,halfWidth,level}=body;
   civilEyeExtras.push({x,y,c,s,halfLength,halfWidth,level,shape,color,brake:!!brake,...(npcOwned?{npcOwned:true}:{})})
  };
  const addRoadBody=(v,ambient=false)=>{
   if(!world63OwnerPlay||indoor()||Math.abs(v.x-x)>410||Math.abs(v.y-y)>410)return;
   const body=localRoadBody(v);
   if(body){
    body.stopped=!!v.stopped;
    body.ordinary=ambient&&!v.bus&&!v.special&&!v.npcOwned&&!isSpecialStreetShape(v.shape??v.style);
    // Long-distance coaches also occur in ordinary through traffic.
    // Keep special-vehicle rights and scheduled bus motion unchanged.
    if(ambient&&!v.bus&&!v.special&&!v.npcOwned&&(v.shape??v.style)==='v-coach'&&/^[hv][0-9]+\/-?[0-9]+\/-?1$/.test(v.route))
     body.crossingCoach=true;
    roadBodies.push(body);
    if(ambient)visibleRoadScenes.push({...body,shape:v.shape??v.style,bus:!!v.bus,color:v.color,
     livery:v.livery||0,dx:v.dx||0,dy:v.dy||0,brake:!!v.brake,stopped:!!v.stopped,yielding:!!v.yielding,
     angle:v.angle??v.heading??Math.atan2(body.s,body.c),heading:v.heading??v.angle??Math.atan2(body.s,body.c),
     special:!!v.bus||isSpecialStreetShape(v.shape??v.style),npcOwned:!!v.npcOwned,
     atStop:!!v.stopped,waiting:!!(v.brake||v.stopped||v.hazard)})
   }
   return body;
  };
  const room=roomKey(),observed=society?.officialFarm();
  // Client position chooses only where to draw a private server snapshot.
  const officialCrop=observed?.status==='recorded'&&farmPresenceSite({room,x,y})===observed.site
   ?{...observed,site:room==='street'?observed.site:undefined}:null;
  const crop=online?.farmCrop(room)||officialCrop,cropStage=farmCropStage(crop);
  if(canvas.dataset.cropStage!==cropStage){
   if(cropStage)canvas.dataset.cropStage=cropStage;
   else if(canvas.dataset.cropStage)delete canvas.dataset.cropStage;
  }
  const scene=society?.street();
  if(scene){
   x=scene.x;y=scene.y;locationId='street';
   canvas.dataset.transfer=scene.phase||'';
   canvas.dataset.encounter=scene.escort>=0?'escort':scene.e.stage;
   canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)
  }else{delete canvas.dataset.encounter;delete canvas.dataset.transfer}
  if(ruralTerrain&&!indoor()&&!ruralRegionReady(x,y,{view:true})){
   if(world63OwnerPlay&&!drawingLandscape)pedestrianRoadFramePending=true;
   return
  }
  const {w,h,d}=size,base=Math.min(2.15,Math.max(w/840,h/560,.93));
  const scale=Math.max(base*zoom,indoor()?Math.min(w/840,h/560):Math.max(w/1280,h/960));
  // Street camera look-ahead eases toward heading/speed. Collision still
  // zeros throttle on the same frame; only the cosmetic offset is damped.
  const [driveLookX,driveLookY]=drivingLook.sample(t,{
   active:car&&!indoor()&&!roadTrip&&!scene&&!drawingLandscape&&!yaw&&!perspective,heading:world63OwnerPlay&&reverse&&!String(drivingRegistered??'').startsWith('combat:')&&!isSpecialStreetShape(drivenStreetStyle())?heading+Math.PI:heading,speed:throttle,scale,contact:t<driveCameraContactUntil
  });
  const ox=clamp(w/2-(x+(scene?scene.dir*Math.min(80,w/scale*.18):0)+driveLookX)*scale,w-(indoor()?840:world.w)*scale,0);
  // Retain the original framing on Silver Ginkgo Road, ease into the north at the junction.
  const lead=!indoor()&&x>=coreX&&x<coreX+840&&y>coreY?Math.min(1,(y-coreY)/190)*Math.min(1,(840+coreX-x)/160)*Math.max(0,h/2-200*scale):0;
  const gateFocus=!indoor()&&!car?clamp(1-Math.hypot(x-coreX-190,y-coreY-520)/295,0,1):0;
  const framing=lead-(lead+Math.max(0,Math.min(h*.72,h-123,343*scale)-h/2))*gateFocus;
  const oy=clamp(h/2-framing-(y+driveLookY)*scale,h-(indoor()?560:world.h)*scale,indoor()?0:-world.top*scale);
  const flatCabin=flatTrainCabin(),yawAngle=angle(),actors=[];
  $('orbit').hidden=indoor();
  canvas.dataset.yaw=indoor()?0:yaw;
  if(flatCabin)canvas.dataset.cabinYaw=passage.cabinYaw();else delete canvas.dataset.cabinYaw;
  const cabLead=drawingLandscape?cabFraming(trainRide,yawAngle,w,scale):0;
  cam=camera(yawAngle,x,y,w,h,scale,ox,oy,!flatCabin&&!drawingLandscape&&!yaw,cabLead,flatCabin);
  const shake=armory?.cameraShake?.();
  if(shake&&(shake.x||shake.y)){cam.sx+=shake.x;cam.sy+=shake.y}
  faces=[];
  ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#264f43';ctx.fillRect(0,0,w,h);
  if(roadTrip&&car&&!scene){
   paintRoad(ctx,roadTrip,w,h,zoom,yawAngle,transportTime(),{
    style:drivenStreetStyle(),color:drivenStreetColor(),livery:drivenStreetLivery(),
    spin:wheelRoll/models[drivenStreetStyle()][10],...currentVehicleLights(t),time:t,plate:hijackedCar&&!hijackedCar.parked?null:localRegisteredPlate(drivingRegistered)
   },treeStamp);
   return
  }
  if(passage?.leg.controls&&!passage.leg.inside&&!scene){
   delete canvas.dataset.flightGround;
   flyover(ctx,w,h,t,passage.leg,seats,aerialRoads,land,localFlight);
   return
  }
  cam.apply(ctx);
  if(drawingLandscape){trainLandscape(t);return}
  const viewKey=indoor()?'':[x,y,scale,cam.sx,cam.sy,yawAngle,w,h,d].join(',');
  const reuse=viewKey&&viewKey===groundView&&groundSources.every(([tile,img])=>
   world.at(tile.x,tile.y)===tile&&(!tile.key||img.fieldPhase===fieldAt(tile))&&(!tile.key&&!yawAngle?back.street():(yawAngle?grounds:cache).get(tile.key))===img);
  if(reuse){
   ctx.save();ctx.resetTransform();ctx.drawImage(groundFrame,0,0);ctx.restore();
  }else groundSources=[];
  if(yawAngle&&!reuse&&!indoor()){
   ctx.fillStyle='#8fc7bf';ctx.fillRect(cam.left-1,cam.top-1,cam.right-cam.left+2,cam.bottom-cam.top+2);
   ctx.fillStyle='#f8f7cf94';
   for(let u=Math.floor(cam.left/77)*77;u<cam.right;u+=77)
    for(let v=Math.floor(cam.top/42)*42;v<cam.bottom;v+=42)
     if(u<0||u>=world.w||v<world.top||v>=world.h)ctx.fillRect(u+13*Math.sin(v),v,10+8*Math.cos(u),2)
  }
  const streetTime=transportTime();
  // Ambient road flow shares the official clock in authenticated 63-city views.
  // The loopback fixture and legacy world keep their separate existing clocks.
  const roadTime=(world63OwnerPlay||world63ReadOnly)?society?.trafficTime()??null:streetTime;
  const npcRoadContext=footScene&&!indoor()&&!perspective&&!document.hidden
   ?{world,room:roomKey(),scope:society?.visualReturnScope?.()??null,at:t}:null;
  const npcRoadScene=npcRoadContext&&Number.isFinite(roadTime)?{...npcRoadContext,clock:roadTime}:null;
  const npcVisualScene=npcRoadScene??(npcRoadContext&&roadTime===null?{...npcRoadContext,clock:null}:null);
  const priorNpcBodies=previousNpcRoadBodies(priorNpcTrafficFrame,npcRoadScene,cam,x,y,w,h,(u,v)=>world.at(u,v),stolenNpcCars,hijackedCar?.route);
  const carVisualCarry=npcCarVisualCarry(priorNpcTrafficFrame,npcRoadScene,cam,x,y,w,h,(u,v)=>world.at(u,v),stolenNpcCars,hijackedCar?.route,society?.roadClockPaused());
  const carVisualHold=npcCarClockHold(priorNpcTrafficFrame,npcVisualScene,cam,x,y,w,h,(u,v)=>world.at(u,v),stolenNpcCars,hijackedCar?.route);
  if(carVisualHold){npcVisualScene.holdClock=carVisualHold.clock;npcVisualScene.holdSince=carVisualHold.since}
  if(npcVisualScene&&roadTime===null){
   const status=carVisualHold?'held':'unavailable';
   if(canvas.dataset.npcCarClockStatus!==status)tell(carVisualHold?'道路时钟暂未同步，当前本地街车已暂停。':'道路时钟未恢复，本地街车暂不显示。');
   canvas.dataset.npcCarClockStatus=status
  }else if(canvas.dataset.npcCarClockStatus){
   if(npcRoadScene)tell('道路时钟已同步，本地街车恢复。');
   delete canvas.dataset.npcCarClockStatus
  }
  const nextNpcBodies=[],farNpcOccupiedBodies=[],nextNpcFringeBodies=[];
  let npcPlayerFoot=null;
  // Only ordinary ambient targets/step cadence use the display estimate.
  // Actual signal rules, all scheduled vehicles and boarding retain roadTime.
  const ambientTime=world63OwnerPlay?society?.roadVisualTime()??roadTime:roadTime;
  const npcFrame=world63OwnerPlay||world63ReadOnly?npcSceneSample(society?.npcWorldTime()):null;
  const driverView=car&&rebuilt&&!rebuilt.managed?society?.tradeSnapshot():null;
  // The sealed street projection remains on foot only. Give the existing
  // local artwork clock an independent, explicit surface-driver context.
  const streetDriver=car&&rebuilt&&!rebuilt.managed?
   world63OwnerPlay&&national&&mapEntryPainted&&society?.live()&&!society.sessionRejected()&&
    !document.hidden&&!indoor()&&!cab&&!bridgeRide&&!cycleRide&&!roadTrip&&!trainRide&&!passage&&
    !streetTramRide&&!silverRide&&!coastRide&&!ramp&&!parking&&!operating&&!recoveryMotionPending&&
    !waterCommandPending&&driverView?.me&&!driverView.me.suspended&&driverScene?.scope&&
    driverView.visualReturnScope===driverScene.scope&&driverBody()?.level==='surface'?
     {scope:driverScene.scope,x,y}:false:null;
  const rate=npcFrame&&society?.tradeSnapshot()?.trafficClock?.rate;
  if(rate===1.5||rate===50)walkingClockScale=rate/50;
  const npcArtTime=npcFrame?.artMs??streetTime,npcHour=npcFrame?.hour??hour();
  const post=society?.tradeSnapshot()?.me.work?.post;
  const observing=post?.until>streetTime*50&&!indoor()&&Math.hypot(x-post.x,y-post.y)<=265;
  function cameraFocus(p){
   if(!observing||Math.hypot(p.x-post.x,p.y-post.y)>260)return;
   const half=models[p.style]?.[0]||46;
   return [-half,half].map(d=>[p.x+d*Math.cos(p.angle||0),p.y+d*Math.sin(p.angle||0)])
  }
  const freightRuns=society?.tradeSnapshot()?.couriers||[];
  const streetEventsNow=society?.tradeSnapshot()?.associations?.events||[];
  const vans=[];
  for(const run of freightRuns){
   const time=streetTime*50;
   if(time<run.arrive-120000||time>=run.arrive+1800000)continue;
   const go=departure(run,time,dutyOrders,streetEventsNow);
   const vehicle=vanPosition({...run,go},time);
   if(vehicle)vans.push({...vehicle,driver:'civic-'+run.index})
  }
  canvas.dataset.railPhase=Math.round(streetTime%16000);
  const fx=ownerAk47Pulse;
  if(fx){
   const age=t-fx.at;
   if(age<850&&!indoor()&&!document.hidden&&fx.scope===society?.visualReturnScope()&&!drawingLandscape){
    ctx.save();ctx.globalAlpha=(1-Math.max(0,age)/850)*.83;ctx.strokeStyle='#a9ebfe';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.ellipse(fx.x,fx.y,fx.steady?16:9+age/33,fx.steady?11:6+age/46,0,0,2*Math.PI);
    ctx.stroke();ctx.restore()
   }else ownerAk47Pulse=null;
  }
  const visible=[],blocks=[],players=online?.nearby()||[],npcMobilityTiles=[];
  const scenes=scene?[scene]:[];
  const seenCases=new Set();
  for(const p of players){
   const other=streetScene(p.encounter,society.sceneTime());
   if(p.encounter)seenCases.add(p.encounter.number);
   if(other)scenes.push({...other,avatar:p.avatar})
  }
  crowd=indoor()&&!inStore()&&!inMetro()&&!inDetention()&&(!ruralInterior||ruralInterior.room!==room)?indoorCrowd(world.venues.get(here()),npcArtTime,npcHour,floor,undefined,walkingClockScale):[];
  if(crowd.length&&companyList.length){
   const lot=world.venues.get(here());
   if(lot.sector!=null&&!lot.tower){
    const team=rosterPeople(null,lot,companyList,npcArtTime,floor);
    if(floor!==2){
     crowd=crowd.filter(v=>!v.id.startsWith('civic-'));
     crowd.unshift(...team)
    }
   }
  }
  if(indoor()&&vans.length)crowd=crowd.filter(p=>!vans.some(v=>v.driver===p.id));
  if(inMetro()){
   if(passage)cabinScene(ctx,passage.leg,streetTime);
   else if(metro.mode)terminalHall(ctx,metro,streetTime,world63OwnerPlay);
   else subwayScene(ctx,metro,streetTime,world63OwnerPlay&&metro2Stops.includes(metro.name)?society?.trafficTime()??null:undefined);
   visible.push(pois());
   for(const [n,[u,v]] of metroRidersAt(roomKey()).entries())figure(ctx,u,v,['#b75339','#395d77','#e6a843'][n%3],0,n===2,0,{avatar:residentProfile(roomKey()+'-'+n,society?.residentAgeTime())})
  }
  else if(indoor()){
   ctx.drawImage(inStore()?back.store():roomArt,0,0,840,560);
   if(libraryReaderPage!==null)paintLibraryReadingBook(ctx,libraryReaderPage);
   if(sunnyShowcaseLit)paintSunnyShowcaseLight(ctx,furniture[sunnyShowcase.fixture]);
   if(cropStage&&!crop?.site)drawFarmCrop(ctx,cropStage);
   if(officialHomeBuild&&officialHomeBuild.room===room)officialHomeBuild.view.drawUse(ctx,x,y);
   visible.push(pois())
  }
  else for(let j=row(Math.max(world.top,cam.top));j<=row(cam.bottom)&&j<deep;j++)
    for(let i=column(Math.max(0,cam.left));i<=column(cam.right)&&i<across;i++){
      const tile=world.at(i*width,originY(j));
      if(!tile)continue;
      if(!reuse&&visibleGround(tile,cam,w,h,x,y)){
       const store=yawAngle?grounds:cache;
       let img=tile.key||yawAngle?store.get(tile.key):back.street();
       // A neighbouring district or revised native street profile can
       // replace a tile under the same stable key. The old raster belongs
       // to the previous actual tile object, not just to that address.
       if(!img||tile.key&&(img.sourceTile!==tile||img.fieldPhase!==fieldAt(tile))){
        img=blockArt(renderedBlock(tile),!!yawAngle,2,fieldAt(tile));
        img.sourceTile=tile;
        store.delete(tile.key);store.set(tile.key,img);
        if(store.size>16)store.delete(store.keys().next().value);
       }else if(tile.key||yawAngle){
        // Keep currently painted tiles recent; the fixed 16-image budget
        // should evict the least-recently used raster, not the oldest bake.
        store.delete(tile.key);store.set(tile.key,img);
       }
       ctx.drawImage(img,tile.x,tile.y,width,560+tile.dy);
       groundSources.push([tile,img]);
      }
      visible.push(tile.stops);blocks.push(tile);
      if(tile.rebuild){
       crowd.push(...rebuilt.walkers(tile,streetPerson,npcFrame,walkingClockScale,streetDriver));continue;
      }
      const residents=outsideCrowd(tile,npcArtTime,npcHour,!!cab||scenes.some(s=>s.tram&&Math.abs(s.x-tile.x-631)<720&&Math.abs(s.y-tile.y-rail.mid)<rail.half),companyList.length>0,roadTime??streetTime,walkingClockScale);
      if(!companyList.length)crowd.push(...residents);
      else{
       crowd.push(...residents.filter(v=>!v.id.startsWith('civic-')||(!tile.key&&v.id==='civic-32'&&companyList[6]?.open&&!companyList[6].sealed)));
       crowd.push(...rosterPeople(tile,null,companyList,npcArtTime))
      }
      if(world63OwnerPlay)npcMobilityTiles.push(tile);
    }
  if(!reuse){
   groundView='';
   if(viewKey&&viewKey===priorView&&canvas.width*canvas.height<=4000000){
    if(groundFrame.width!==canvas.width||groundFrame.height!==canvas.height){
     groundFrame.width=canvas.width;groundFrame.height=canvas.height;
    }
    groundFrame.getContext('2d',{alpha:false}).drawImage(canvas,0,0);
    groundView=viewKey;
   }
  }
  priorView=viewKey;
  if(coastService&&!indoor()){
   paintCoastFerry(ctx,cam);
   coastRendered=null;
  }
  if(!indoor()&&cropStage&&crop?.site===outdoorFarmTrial.id)drawFarmCrop(ctx,cropStage,outdoorFarmTrial);
  const railLayers=blocks.length?streetRails(blocks):[];
  const sceneHour=hour(),nightMix=lighting(),night=nightMix>=.5;
  if(world63OwnerPlay)canvas.dataset.worldHour=sceneHour===null?'':String(sceneHour);
  const rules=new Map(),berths=[],paintSpecial=world63OwnerPlay?operatingSurveyedCurbs():[];
  const silverCurb=world63OwnerPlay&&silverRightSurvey.relevant(x,y)?silverRightPlatform(silverRightBus.stops[0].name):null;
  if(silverCurb)paintSpecial.push({i:column(silverCurb.x),j:row(silverCurb.y),name:'4路 · 东向',resolved:silverCurb});
  for(const tile of blocks){
   if(yawAngle)quay(ctx,tile,actors,t);
   if(tile.terminal||tile.subway){
    const [x,y]=tile.stops['metro-'+tile.key];
    actors.push({x,y:y-8,draw:()=>stationSign(ctx,tile)})
   }
   const track=scenes.find(s=>s.tram&&s.y>=tile.y&&s.y<tile.y+720);
   const node=installation(tile);
   if(node)drawCameras(ctx,node,actors);
   const rule=node?.signal&&streetInstruction(node,streetEventsNow,roadTime);
   if(rule)rules.set(tile,{...rule,node});
   // The tram and its collision hull must follow the same traffic phase
   // used at its doors. Keep unrelated street animation on scene time.
   const blockTime=tile.avenue?.tram&&Number.isFinite(roadTime)?roadTime:streetTime;
   animateBlock(ctx,tile,blockTime,track?.dir??cab?.direction,actors,rule?.lights);
   for(const station of paintSpecial){
    if(station.i!==column(tile.x)||station.j!==row(tile.y))continue;
    const p=station.resolved??paintSurveyedCurb(world,station,tile);
    if(p&&station.busCurb&&[campusFederalBus,federalAvenueBus].some(service=>
     service.stops.some(stop=>stop.busCurb.id===station.busCurb.id))){
     const index=campusFederalBus.stops.findIndex(stop=>stop.busCurb.id===station.busCurb.id);
     berths.push({...p,campusEast:index===0,campusNorthwest:index===1});
    }
    if(p)actors.push({x:p.x+16,y:p.y-16,range:85,draw:()=>{
     ctx.save();const u=p.x+16,v=p.y-16;stand(ctx,u,v);
     ctx.fillStyle='#274f42';ctx.fillRect(u-1,v-28,2,28);ctx.fillRect(u-37,v-41,74,15);
     ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff7d4';
     ctx.fillText(station.name,u,v-30);ctx.restore()
    }})
   }
   for(const p of tile.streetLights??[]){
    const u=tile.x+p.x,v=tile.y+p.y;
    actors.push({x:u,y:v,range:85,draw:()=>drawStreetLightTwilight(ctx,p,u,v,nightMix,drawStreetLight)})
   }
   if(world63OwnerPlay&&!indoor()){
    const freight=tile.lots.find(lot=>lot.sector===8&&tile.stops?.['district-'+lot.city+'-8']);
    const bay=freight&&freightApron(world,freight.city);
    for(const heavy of heavyFreightApronsAt(world,tile)){
     ctx.save();ctx.translate(heavy.x,heavy.y);ctx.rotate(heavy.heading);
     ctx.fillStyle='#827d68';ctx.fillRect(-heavy.length/2,-heavy.width/2,heavy.length,heavy.width);
     ctx.strokeStyle='#fff0c2';ctx.lineWidth=2;ctx.strokeRect(3-heavy.length/2,3-heavy.width/2,heavy.length-6,heavy.width-6);
     ctx.fillStyle='#fff0c2';ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('重型营运提车 / 清障接收位',0,0);ctx.restore()
    }
    if(bay&&world.at(bay.x,bay.y)===tile){
     ctx.save();ctx.translate(bay.x,bay.y);ctx.rotate(bay.heading);
     ctx.fillStyle='#827d68';ctx.fillRect(-bay.length/2,-bay.width/2,bay.length,bay.width);
     ctx.strokeStyle='#fff0c2';ctx.lineWidth=2;ctx.strokeRect(3-bay.length/2,3-bay.width/2,bay.length-6,bay.width-6);
     ctx.fillStyle='#fff0c2';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.fillText('营运提车',0,0);ctx.restore()
    }
   }
   for(const lot of tile.lots)if(lot.sector===8&&weather[lot.city]){
    ctx.save();ctx.translate(tile.x,tile.y);reliefPost(ctx,lot,t,weather[lot.city]);ctx.restore()
   }
  }
  if(!indoor()){

   for(const e of society?.alerts?.()||[]){
    if(e.mine||seenCases.has(e.number))continue;
    const nearby=streetScene(e,society.sceneTime());
    if(nearby&&Math.abs(x-nearby.x)<1400&&Math.abs(y-nearby.y)<1100)scenes.push(nearby)
   }
   // The official scene never asks the renderer to shove or despawn cars.
   // Local legacy scenes retain their prior traffic presentation untouched.
   const wideBlocks=new Set(blocks.filter(t=>t.fourLane).map(t=>t.key));
   const ambientTargetTime=world63OwnerPlay&&society?.roadClockPaused()===false&&Number.isFinite(ambientTime)?Math.max(roadTime,ambientTime):roadTime;
   const traffic=!Number.isFinite(roadTime)||!Number.isFinite(ambientTargetTime)?[]:blocks.flatMap(tile=>flows(tile,ambientTargetTime,
    world63OwnerPlay?undefined:car?{x,y}:garage.parked,wideBlocks,world));
   const closures=[];
   const stamp=society?.npcWorldTime();
   for(const e of society?.tradeSnapshot()?.associations?.events||[]){
    const box=assemblyBounds(e,stamp);
    if(box&&box.l<cam.right+250&&box.r>cam.left-250&&box.t<cam.bottom+250&&box.b>cam.top-250)closures.push(box)
   }
   let onScreenRuns=0;
   for(const v of vans){
    if(v.x<cam.left-180||v.x>cam.right+180||v.y<cam.top-180||v.y>cam.bottom+180)continue;
    onScreenRuns++;
    traffic.push({...v,shape:v.style,color:colors[v.paint],spin:v.x/8})
   }
   if(vans.length)crowd=crowd.filter(p=>!vans.some(v=>v.driver===p.id));
   canvas.dataset.couriers=onScreenRuns;
   const watchedRoadCar=v=>v.x>cam.left-180&&v.x<cam.right+180&&v.y>cam.top-180&&v.y<cam.bottom+180;
   const readRetainedRoadSignal=node=>{
    const tile=world.at(node.x,node.y),current=tile&&installation(tile);
    if(!current?.signal||current.key!==node.key||current.x!==node.x||current.y!==node.y||
       current.median!==node.median||current.bars.some((v,i)=>v!==node.bars[i])||
       current.widths.some((v,i)=>v!==node.widths[i]))return {invalidGeometry:true};
    return {...streetInstruction(current,streetEventsNow,roadTime),tile};
   };
   const scheduled=responseTraffic(manageQueues(traffic,rules,ambientTime??streetTime,world,
    world63OwnerPlay?watchedRoadCar:undefined,readRetainedRoadSignal),scenes,closures,world);
   const parkedVehicle=registeredParked&&!drivingRegistered?registeredParked:null;
   const streetParking=parkedVehicle?.spot??(!car?garage.parked:null);
   const parked=streetParking?localRoadBody({...streetParking,angle:streetParking.heading,style:cars[parkedVehicle?.model??garage.selected][4]}):null;
   // The vehicle supplies its own hull. A seated rider has no separate feet on the road.
   const feet=!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&
    !silverRide&&!streetTramRide&&!coastRide&&!sports.active()
    ?{x,y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:pedestrianRoadPlace(world.at(x,y),x,y)}:null;
   // The original physical own-foot body is also an obstacle for the
   // local anonymous NPC's bay exit; no other role or collision rule.
   npcPlayerFoot=feet;
   const controlledRoadBody=car?driverBody():null;
   const portalTrafficSolid=world63OwnerPlay&&controlledRoadBody&&!String(drivingRegistered??'').startsWith('combat:')&&!isSpecialStreetShape(drivenStreetStyle())?portalTrafficSolidProjector(world,controlledRoadBody):null;
   const obstacles=[car?controlledRoadBody:cycleRide?twoWheelProps(cycleRide):feet,parked].filter(Boolean);
   const forcedStop=trafficContact&&t<trafficContact.until?trafficContact.route:null;
   const localBuses=[],busPhase=world63OwnerPlay?society?.trafficTime():null;
   const busTile=world63OwnerPlay?world.at(x,y):null;
   const busFrame=world63OwnerPlay?{world,city:busTile?.place?.city??busTile?.urbanCity??nearestSeat(x,y),
    scope:society?.visualReturnScope(),rejected:society?.sessionRejected(),now:t,phase:busPhase}:null;
   if(Number.isFinite(busPhase)){
    if(cross){
     localBuses.push(...cross.nearby(world,busPhase,x,y),...apricotLocal.nearby(world,busPhase,x,y));
     if(silverRide&&!cross.owns(silverRide.key)&&!apricotLocal.owns(silverRide.key)){
      const old=silverTraffic(silverRide.key,busPhase)??retiredApricot.at(world,busPhase,silverRide.key);
      if(old)localBuses.push(old)
     }
    }else{
    reserveCampusBerths(berths,busPhase);
    const silver=silverTraffic(undefined,busPhase);if(silver)localBuses.push(silver);
    localBuses.push(...qingheBus.nearby(world,busPhase,x,y),
     ...regionalBus.nearby(world,busPhase,x,y),...apricotLocal.nearby(world,busPhase,x,y),
     ...campusFederalValidation.nearby(world,busPhase,x,y),...xuelinValidation.nearby(world,busPhase,x,y));
    if(previousApricot.owns(silverRide?.key)||retiredApricot.owns(silverRide?.key)){
     const old=silverTraffic(silverRide.key,busPhase)??retiredApricot.at(world,busPhase,silverRide.key);
     if(old)localBuses.push(old)
    }
    for(const route of (silverRide?.key===apricotBus.key?[apricotBus,civicFeeder]:[civicFeeder])){
     const bounds=route.bounds;
     if(cam.right>=bounds.west&&cam.left<=bounds.east&&cam.bottom>=bounds.north&&cam.top<=bounds.south){
      const service=silverTraffic(route.key,busPhase);if(service)localBuses.push(service);
     }
    }
   }
   }
   const combatSolids=[...combatParkedVehicles.values()].filter(record=>record.key!==drivingRegistered)
    .map(record=>localRoadBody({...record.spot,angle:record.spot.heading,style:cars[record.model][4],depotKey:record.key})).filter(Boolean);
   const solid=[...obstacles,...crossers,...priorNpcBodies,...combatSolids,...localBuses.map(localRoadBody).filter(Boolean)];
   const busPriority=world63OwnerPlay&&society?.roadClockPaused()===false?busRightOfWay(localBuses,busPhase,{
    world,sample:silverTraffic,footprint:localRoadBody,
    view:v=>v.x>cam.left-900&&v.x<cam.right+900&&v.y>cam.top-900&&v.y<cam.bottom+900}):[];
   // The existing crossing reservation admits traffic already inside,
   // while keeping new perpendicular traffic behind the measured stripe.
   const stripe=feet&&rebuilt?.crossing.priority(path,x,y,busTile);
   if(stripe)busPriority.push([stripe]);
   const closureFrame=world63OwnerPlay?roadClosureFrame(roadClosureTraffic,roadClosureMotion,scenes,closures,world,solid):{solid,permit:undefined,stale:false};
   if(closureFrame.stale){
    if(canvas.dataset.roadClosureCompatibility!=='stale')tell('交通组件版本暂不同步，附近封闭道路按保守规则通行；可刷新页面重新同步。');
    canvas.dataset.roadClosureCompatibility='stale'
   }else delete canvas.dataset.roadClosureCompatibility;
   const moving=world63OwnerPlay?moveAmbientTraffic(keepRoadClear(scheduled,closureFrame.solid,ambientTime,localRoadBody,forcedStop,world,berths,portalTrafficSolid),
    ambientTime,{world,viewport:cam,footprint:localRoadBody,solid:closureFrame.solid,busPriority,berths,resumeGround:resumeAmbientGround,aidStops:roadsideChecks,canAdvance:ordinaryApproachGuard(rules),closurePermit:closureFrame.permit,contactStop:forcedStop,projectSolid:portalTrafficSolid,
     panic:(vehicle,now)=>gunshotPanic.sample(vehicle,now),
     isVisible:v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120}):scheduled;
   if(hijackedCar?.route){
    for(let i=moving.length-1;i>=0;i--)if(moving[i]?.route===hijackedCar.route&&!moving[i].bus)moving.splice(i,1);
   }
   renderedBuses.clear();
   delete canvas.dataset.visibleBus;
   moving.push(...localBuses);
   canvas.dataset.queued=moving.reduce((n,v)=>n+Number(!!v.brake),0);
   const cos=Math.cos(cam.a),sin=Math.sin(cam.a);
   const held=busFrame?busVisualContinuity.visualOnly(busFrame):[];
   const paintVehicles=held.length?moving.concat(held):moving;
   for(let i=0;i<paintVehicles.length;i++){
    const v=paintVehicles[i],visualOnly=i>=moving.length;
    const dx=v.x-x,dy=v.y-y,r=v.bus?155:106;
    const sx=cam.sx+(dx*cos-dy*sin)*scale,sy=cam.sy+(dx*sin+dy*cos)*cam.pitch*scale;
    if(sx< -r*scale||sx>w+r*scale||sy< -r*scale||sy>h+(r+55)*scale){
     // The physical body may be wider on screen than the old scalar
     // sprite guard (a civil coach can have a 132-unit half length).
     // Only rejected edge candidates need this projection; the existing
     // inner viewport and roof/near/occlusion margins stay untouched.
     const roadBody=roadVehicleFootprint(v);
     if(!roadBody)continue;
     const bx=roadBody.c*cos-roadBody.s*sin,by=roadBody.c*sin+roadBody.s*cos;
     const rx=Math.max(r,Math.abs(bx)*roadBody.halfLength+Math.abs(by)*roadBody.halfWidth);
     const ry=Math.max(r,Math.abs(cam.pitch)*(Math.abs(by)*roadBody.halfLength+Math.abs(bx)*roadBody.halfWidth));
     if(sx< -rx*scale||sx>w+rx*scale||sy< -ry*scale||sy>h+(ry+55)*scale)continue;
    }
    if(!visualOnly){
     if(localBuses.includes(v)){renderedBuses.set(v.route,v);canvas.dataset.visibleBus=v.route}
     addRoadBody(v,true);
     if(npcRoadScene){
      const body=visibleFarNpcOccupied(v,cam,x,y,w,h,localRoadBody);
      if(body)farNpcOccupiedBodies.push(body)
     }
    }
    // Keep the original 410-unit interaction envelope, but an actual
    // painted ordinary vehicle may fit the eye frustum well beyond it.
    // Never promote a held/historical visual or an uncertain source clock.
    const farAmbientEye=world63OwnerPlay&&!!perspective&&!drawingLandscape&&!visualOnly&&
     !v.visualOnly&&!v.historical&&!v.held&&Number.isFinite(v.bus&&localBuses.includes(v)?busPhase:ambientTime)&&
     (Math.abs(v.x-x)>410||Math.abs(v.y-y)>410);
    let ambientEyeAdded=false;
    actors.push({x:v.x,y:v.y,focus:v.driver?cameraFocus(v):undefined,...(v.bus?busOcclusionBounds(v):null),draw:()=>{
     if(visualOnly){ctx.save();ctx.globalAlpha*=v.opacity}
     drawTraffic(ctx,[v],t,{lowBeam:night&&(world63OwnerPlay||world63ReadOnly)});
     if(visualOnly)ctx.restore();
     if(farAmbientEye&&!ambientEyeAdded){
      ambientEyeAdded=true;
      const shape=v.shape??v.style;
      if(v.bus||(!v.special&&!isSpecialStreetShape(shape)&&perspective?.civilRoadStyle?.(shape))){
       const body=localRoadBody(v);
       if(body?.level==='surface'){
        const {x,y,c,s,halfLength,halfWidth,level}=body;
        // Only current anonymous physical appearance; do not copy route,
        // occupancy, identity, authorization or other business fields.
        civilEyeAmbient.push({x,y,c,s,halfLength,halfWidth,level,shape,bus:!!v.bus,color:v.color,
         brake:!!v.brake,special:!!v.bus,npcOwned:!!v.npcOwned})
       }
      }
     }
    }});
   }
   if(busFrame)busVisualContinuity.remember(busFrame,renderedBuses.values());
  }
  if(!indoor())for(const event of streetEvents){
   if(Math.abs(event.x-x)<2000&&Math.abs(event.y-y)<1600)streetMeeting(ctx,event,t)
  }
  if(race)raceGate(ctx,...race.gates[race.index],race.index+1);
  ctx.save();ctx.beginPath();ctx.moveTo(x,y);for(const p of path.slice(0,450))ctx.lineTo(...p);
  ctx.lineWidth=4;ctx.lineCap='round';ctx.strokeStyle='#fff4bf';ctx.setLineDash([2,10]);ctx.stroke();ctx.restore();
  let selectedExteriorCue=null;
  for(const group of visible)for(const [id,[u,v]] of Object.entries(group)){
    const focus=(nav||target())===id;
    ctx.fillStyle=focus?'#ffcf50':'#fff2c9';ctx.strokeStyle=focus?'#815815':'#486951';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(u,v,focus?20:13,focus?8:5,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(focus&&near()!==id){
      if(!indoor()&&!scene&&!perspective&&!cab&&!bridgeRide&&!sports.active())selectedExteriorCue=[u,v];
      else drawSelectedMapCue(ctx,u,v)
    }
  }
  if(inStore())for(let [u,v,p,color] of npc){
    figure(ctx,u,v,color,0,p===clerk,0,{avatar:residentProfile(p.uid,society?.residentAgeTime())});ctx.fillStyle='#164437';ctx.beginPath();ctx.roundRect(u-26,v-69,52,21,6);ctx.fill();
    ctx.fillStyle='#fff5d5';ctx.font='bold 14px "Noto Sans CJK SC",sans-serif';ctx.textAlign='center';ctx.fillText(p.name,u,v-54)
  }
  if(companyList.length&&!inDetention()&&!inMetro()&&(!indoor()||floor===1||floor===3)){
   const place=roomKey();
   crowd=fillScene(world,indoor()?[roomTile(world,place)]:rebuilt?blocks.filter(t=>!t.rebuild):blocks,place,companyList,npcFrame?.worldMs??society.sceneTime(),changes(),crowd,walkingClockScale*50);
  }
  if(world63OwnerPlay&&!indoor()){
   const metroTile=blocks.find(tile=>(tile.subway||tile.terminal)&&tile.stops?.['metro-'+tile.key]);
   const gate=metroTile?.stops['metro-'+metroTile.key];
   const clearFootway=(u,v)=>!pedestrianRoadPlace(world.at(u,v),u,v)&&walkable(u,v,0);
   const metroStop=gate&&clearFootway(gate[0],gate[1])?{x:gate[0],y:gate[1]}:null;
   const occupiedCars=[
    ...visibleRoadScenes,...farNpcOccupiedBodies,...(npcPlayerFoot?[npcPlayerFoot]:[]),
    ...[...combatParkedVehicles.values()].filter(record=>record.key!==drivingRegistered).map(record=>({
     ...record.spot,heading:record.spot.heading,...npcCarFootprint(cars[record.model]?.[4]||'sedan')
    })),
    registeredParked&&!drivingRegistered?{...registeredParked.spot,heading:registeredParked.spot.heading,...npcCarFootprint(cars[registeredParked.model]?.[4]||'sedan')}:null,
    hijackedCar?.parked?{...hijackedCar,...npcCarFootprint(hijackedCar.shape||hijackedCar.style||'sedan')}:null,
    car?{x,y,heading:bodyYaw,...npcCarFootprint(drivenStreetStyle())}:null
   ].filter(Boolean);
   const buses=[...renderedBuses.values()];
   const waitingStops=[];
   for(const bus of buses){
    if(bus.stopped||!bus.nextStop)continue;
    const station=routeStop(bus.nextStop);
    if(!station||!blocks.some(tile=>column(tile.x)===station.i&&row(tile.y)===station.j))continue;
    const curb=transitPlatformPoint(station,'公交');
    if(curb&&Math.hypot(curb.x-bus.x,curb.y-bus.y)<520)waitingStops.push(curb);
   }
   npcStreetMobility=sampleNpcStreetMobility({
    tiles:npcMobilityTiles.length?npcMobilityTiles:rebuilt?blocks.filter(t=>!t.rebuild):blocks,crowd,ms:roadTime??npcArtTime,
    buses,busPhase:roadTime,waitingStops,metroDoors:0.8,metroStop,clearFootway,occupied:occupiedCars,stolen:stolenNpcCars,continuityScope:world,carVisualCarry,carClock:roadTime,carVisualHold
   });
   crowd=crowd.filter(p=>!npcStreetMobility.hidden.has(p.id));
   crowd.push(...npcStreetMobility.people);
   canvas.dataset.npcCarBoard=String(npcStreetMobility.stats.carBoard);
   canvas.dataset.npcCarAlight=String(npcStreetMobility.stats.carAlight);
   canvas.dataset.npcCarDrive=String(npcStreetMobility.stats.carDrive);
   canvas.dataset.npcTransitWait=String(npcStreetMobility.stats.transitWait);
   canvas.dataset.npcTransitBoard=String(npcStreetMobility.stats.transitBoard);
   canvas.dataset.npcTransitAlight=String(npcStreetMobility.stats.transitAlight);
   canvas.dataset.npcCars=JSON.stringify((npcStreetMobility.cars||[]).map(car=>({
    x:Math.round(car.x),y:Math.round(car.y),parked:!!car.selfParked,shape:car.shape,color:car.color,livery:car.livery||0,id:car.id||car.route
   })));
  }else npcStreetMobility=null;
  // Let the player pass without losing the NPC's click target.
  for(const p of crowd){
    const dx=p.x-x,dy=p.y-y,dist=Math.hypot(dx,dy);
    if(dist<30&&!p.activity){
      const turn=dx<0?-1:1;
      p.x+=turn*(30-dist);
    }
  }
  if(friend)crowd=crowd.filter(p=>p.id!==friend.id);
  if(friend&&!indoor()&&!car){
    const p=trail.find(p=>Math.hypot(p.x-x,p.y-y)>43);
    if(p)crowd.push({...friend,...p,step:Math.sin(phase)*2});
  }
  const lesson=classNow();
  if(lesson?.outside)drawPencil(ctx,lesson,t);
  else if(lesson){
   crowd=classmates(lesson.city);
   lesson.line=reactInClass(lesson,crowd[1],t);
   drawPencil(ctx,lesson,t)
  }else if(indoor()&&!inStore()&&!inDetention()&&floor===2){
    const lot=world.venues.get(here()),owner=crowd[0];
    owner.job=shifts[lot.use][2];owner.greeting='来值班台帮忙'+shifts[lot.use][1]+'吧。';
    crowd=crowd.slice(0,3)
  }
  const place=roomKey();
  const data=society?.tradeSnapshot(),carried=data?.me.carried,now=society?.sceneTime();
  function cartActor(q){
   actors.push({x:q.x,y:q.y,draw:()=>{
    const [dx,dy]=rotate(q.x-x,q.y-y,yawAngle);
    drawStall(ctx,q,pedestrianPainted?{dx,dy:dy*groundPitch}:null)
   }})
  }
  if(national&&!indoor())for(const rows of Object.values(data?.bazaars||{})){
   const offer=rows.find(q=>q.cart);
   if(!offer)continue;
   const bay=cartBay(offer.city);
   if(Math.abs(bay.x-x)>1500||Math.abs(bay.y-y)>1400)continue;
   const seller=cartAgent(offer);
   crowd.push(seller);
   // Draw vendors and carts in ordinary street depth. Interaction range must
   // never switch the entire block into a multi-subject facade cutaway.
   cartActor({...bay,produce:offer.item,price:offer.price,left:1,item:10})
  }
  let assembly;
  if(national&&!indoor())for(const e of data?.associations?.events||[]){
   if(!activeAssembly(e,now))continue;
   const area=assemblyBounds(e,now);
   if(area.r<cam.left-90||area.l>cam.right+90||area.b<cam.top-90||area.t>cam.bottom+160)continue;
   assembly=e;
   const group=marchers(e,now,cam);
   const ids=new Set(e.volunteers.map(n=>'civic-'+n));
   crowd=crowd.filter(p=>!ids.has(p.id));
   crowd.push(...group);
   break
  }
  canvas.dataset.turnout=assembly?attendance(assembly,now):0;
  canvas.dataset.assembly=assembly?String(assembly.id):'';
  const signals=[...(data?.armorySignals||[]),...(online?.signals()||[])];
  const alias=online?.alias();
  const combatClock=world63OwnerPlay?society?.caseClock():null;
  const visualClock=world63OwnerPlay?{worldMs:combatClock?.world,rate:combatClock?.rate,
   paused:combatClock?.paused??true}:undefined;
  // Both filters must compare server timestamps with the same scene sample
  // as the tracer. The incident clock can run far ahead between overviews.
  const signalNow=world63OwnerPlay?visualClock.worldMs:now;
  const signalWindow=world63OwnerPlay?visualClock.rate*6000:300000;
  const readyForSignals=!world63OwnerPlay||visualClock.paused===false&&
   (visualClock.rate===1.5||visualClock.rate===50)&&Number.isFinite(signalNow);
  const events=readyForSignals?[...new Map(signals.filter(e=>e.room===place&&
   (!world63OwnerPlay||Number.isSafeInteger(e.at)&&e.at>=0&&e.at<=signalNow)&&
   (signalNow-e.at<signalWindow||world63OwnerPlay&&visualClock.rate===1.5&&alias&&
    e.impact?.id===alias&&e.impact.damage>0&&signalNow-e.at<visualClock.rate*10000)).map(e=>[e.key,e])).values()]:[];
  const combat=armory.frameEffects(events,t,signalNow,alias,visualClock);
  if(!scene)armory.field.drawGround(ctx,cam,combat.reduced);
  else ctx.fieldDamage=null;
  const ownHit=combat.hits.get(alias);
  // If another request occupied the initial 500 ms, catch up once when
  // idle. Never post an action or infer player vitals from the signal.
  if(alias&&ownHit?.damage&&ownHit.age>=600&&combatClock&&!combatClock.paused&&
     t>=hitReadAfter&&society.developmentOrderReady()&&society.tradeSnapshot()===data){
   const event=events.findLast(e=>e.impact?.id===alias&&e.impact.damage>0);
   const scope=society.visualReturnScope();
   if(scope&&event?.key&&event.at>data.now&&combatClock.world-event.at<10000*combatClock.rate){
    const key=scope+'@'+event.key;
    if(key!==lastHitRead){
     lastHitRead=key;hitReadAfter=t+1500;
     void society.compete()?.catch(()=>{});
    }
   }
  }
  if(ownHit?.damage&&ownHit.age<650)staggerUntil=t+(650-ownHit.age);
  const hit=events.findLast(e=>e.impact)?.impact;
  canvas.dataset.impact=hit?.kind||'';
  canvas.dataset.impactTarget=hit?.id||'';
  aimSubjects=[];
  function combatStateFor(id){
   const street=streetCombatView(streetCombat.get(id));
   if(street)return street;
   const stored=data?.npcCombat?.[id];
   if(stored)return stored;
   const hit=combat.hits.get(id);
   if(!hit)return null;
   return {
    health:hit.bars?.health?.value??hit.theoretical?.health??Math.max(1,100-(hit.health||0)),
    shield:hit.bars?.shield?.value??hit.theoretical?.shield?.value??Math.max(0,30-(hit.shield||0)),
    shieldMax:hit.bars?.shield?.max??30,
    injury:hit.injury,down:!!hit.down,recoverAt:hit.recoverAt
   };
  }
  function paintOffset(actor,hit){
   const persist=combatStateFor(actor.id||actor.alias);
   if(persist?.down)return [actor.x,actor.y,1];
   if(!hit||!['npc','player'].includes(hit.kind)||hit.age>630)return [actor.x,actor.y,0];
   const bounce=hit.down?Math.min(1,hit.age/230):Math.sin(Math.min(1,hit.age/530)*Math.PI);
   const distance=Math.max(1,Math.hypot(hit.dx,hit.dy));
   const offset=9*bounce;
   const [u,v]=screenLift(yawAngle,5*bounce);
   return [actor.x+offset*hit.dx/distance-u,actor.y+offset*hit.dy/distance-v,bounce];
  }
  function propPose(object,key){
   const impact=combat.hits.get(key);
   if(!impact?.to)return {x:object.x,y:object.y,lift:0,turn:0};
   const step=Math.max(0,Math.min(1,impact.age/580));
   return {x:impact.x+(impact.to.x-impact.x)*step,y:impact.y+(impact.to.y-impact.y)*step,
    lift:Math.sin(step*Math.PI)*14,turn:Math.sin(step*Math.PI)*.8};
  }
  for(const o of data?.lostObjects||[]){
   if(o.room!==place||Math.hypot(o.x-x,o.y-y)>1800)continue;
   const flight=o.landing?Math.max(0,Math.min(1,(now-o.thrown)/(o.landing-o.thrown))):1;
   const pos=flight===1?propPose(o,'parcel:'+o.number):{
    x:o.fromX+(o.x-o.fromX)*flight,y:o.fromY+(o.y-o.fromY)*flight,
    lift:Math.sin(flight*Math.PI)*47,turn:Math.sin(flight*Math.PI)*2.6};
   if(flight===1)aimSubjects.push({x:pos.x,y:pos.y,height:11});
   actors.push({x:pos.x,y:pos.y,draw:()=>{
    ctx.save();ctx.translate(pos.x,pos.y);stand(ctx);
    ctx.fillStyle='#654b3244';ctx.beginPath();ctx.ellipse(0,0,14,5,0,0,2*Math.PI);ctx.fill();
    ctx.translate(-12,5-pos.lift);
    ctx.rotate(pos.turn);
    parcel(ctx,o.firm%12);ctx.restore();
   }});
  }
  if(atCabinet()){
   const i=cabinetId();
   cabinet(ctx,i%12,data.firms[i].onShelf??4)
  }
  for(const shot of combat.drawing){
   actors.push({x:shot.x+shot.dx*.5,y:shot.y+shot.dy*.5,draw:()=>armory.flight(ctx,shot,stand)});
  }
  for(const drop of data?.armoryDrops||[]){
   if(drop.room!==place||drop.expires<=now||Math.hypot(drop.x-x,drop.y-y)>900)continue;
   const pos=propPose(drop,'drop:'+drop.key);
   aimSubjects.push({x:pos.x,y:pos.y,height:11});
   actors.push({x:pos.x,y:pos.y,draw:()=>{
    ctx.save();ctx.translate(pos.x,pos.y);stand(ctx);
    ctx.translate(0,-pos.lift);ctx.rotate(pos.turn);
    armory.groundItem(ctx,drop.item);ctx.restore();
   }});
  }
  if(nearMarket({room:place,x,y})){
   ctx.save();ctx.translate(market.x,market.y);stand(ctx);
   ctx.font='bold 12px system-ui';ctx.textAlign='center';
   ctx.fillStyle='#624638';ctx.fillText('地下交易点',0,20);ctx.restore();
  }
  const police=data?.me.armory?.case;
  const livePoliceUnits=(data?.policeUnits||[]).filter(unit=>!unit.room||unit.room===place);
  const clearPolicePose=pose=>{
   if(!pose||walkable(pose.x,pose.y))return pose;
   for(const radius of [12,24,36,48,64]){
    for(const [dx,dy] of [[radius,0],[-radius,0],[0,radius],[0,-radius],[radius,radius],[-radius,radius],[radius,-radius],[-radius,-radius]]){
     if(walkable(pose.x+dx,pose.y+dy))return {...pose,x:pose.x+dx,y:pose.y+dy};
    }
   }
   return pose;
  };
  const patrols=[...players.map(p=>p.enforcement),...(data?.npcPolicing||[]),...(livePoliceUnits.length?[]:[police])].filter(c=>c?.room===place&&now>=c.arrival&&!inCustody(c));
  const policeCase=data?.me?.armory?.case||police;
  const policeVisuals=[];
  const policeVisualById=new Map();
  const rememberPoliceVisual=(visual,extra={})=>{
   policeVisualById.set(visual.id,visual);
   policeVisuals.push({id:visual.id,weapon:visual.weapon?.model||'',state:visual.state,stride:+visual.stride.toFixed(3),phase:+visual.phase.toFixed(3),speed:+visual.speed.toFixed(2),facing:visual.facing,...extra});
  };
  // Keep feet, active shots and every hit position at the supplied pose.
  // Tuck idle weapons close to the body when officers stand shoulder to shoulder.
  function patrolWeapon(unit,visual,shot){
   const close=!visual.firing&&!visual.downed&&livePoliceUnits.some(other=>
    !other.cruiser&&other.id!==unit.id&&Math.abs(other.x-unit.x)<40&&Math.abs(other.y-unit.y)<46);
   if(!close)return drawPoliceHeldWeapon(ctx,stand,unit,visual,shot);
   drawPoliceHeldWeapon(ctx,c=>{
    stand(c);c.translate(0,-16);c.scale(.68,.68);c.translate(0,16);
   },unit,visual,shot);
  }
  function drawOfficerCondition(id,state){
   const hit=combat.hits.get(id);
   const recent=hit&&hit.age<1400&&hit.kind!=='protected';
   const line=recent&&(hit.line||hit.label||hit.feedback?.label);
   if(state&&((state.health??100)<100||state.down||state.label||recent||
      Number.isFinite(state.shield)&&state.shield<(state.shieldMax??30)))drawCombatBars(ctx,state);
   if(line)drawFloatingCombatText(ctx,line,hit.age);
   else if(state?.label)drawFloatingCombatText(ctx,state.label,200);
  }
  for(const [index,police] of patrols.entries()){
   const officer=clearPolicePose(officerAt(police,now));
   const leadId=police.leadId||('police-lead-'+(police.id??police.number??index));
   police.leadId=leadId;
   const persist=combatStateFor(leadId);
   const sample=policeMotion.sample(leadId,officer.x,officer.y,t);
   const visual=policeOfficerVisual({
    officer,id:leadId,index,t,now,speed:sample.speed,player:{x,y},persist,
    shot:combat.shots.get(leadId),caseFile:police,lead:true
   });
   rememberPoliceVisual(visual);
   actors.push({...officer,id:leadId,draw:()=>{
    figure(ctx,officer.x,officer.y,'#365781',visual.stride,true,visual.facing,visual.style);
    drawPoliceHeldWeapon(ctx,stand,officer,visual,combat.shots.get(leadId));
    ctx.save();ctx.translate(officer.x,officer.y);stand(ctx);
    ctx.fillStyle=Math.sin(t/80+visual.phase)>0?'#ff3b3b':'#3b7bff';
    ctx.beginPath();ctx.arc(0,-40,3.2,0,Math.PI*2);ctx.fill();
    drawOfficerCondition(leadId,persist);
    ctx.restore();
   }});
  }
  for(const [index,raw] of (data?.policeUnits||[]).entries()){
   if(raw.room&&raw.room!==place)continue;
   const unit=raw.cruiser?raw:clearPolicePose(raw);
   const verified=Number.isFinite(unit.health)&&Number.isFinite(unit.shield);
   const persist=unit.cruiser?null:verified?unit:(combatStateFor(unit.id)||unit);
   let visual=null;
   if(!unit.cruiser){
    const sample=policeMotion.sample(unit.id,unit.x,unit.y,t);
    visual=policeOfficerVisual({
     officer:unit,id:unit.id,index,t,now,speed:sample.speed,player:{x,y},persist,
     shot:combat.shots.get(unit.id),caseFile:policeCase,lead:!!unit.lead
    });
    rememberPoliceVisual(visual,{lead:!!unit.lead,armed:!!unit.armed});
   }
   // Sort the parked vehicle at its back edge when people are beside it.
   const beside=unit.cruiser&&livePoliceUnits.some(o=>!o.cruiser&&Math.abs(o.x-unit.x)<30&&Math.abs(o.y-unit.y)<50);
   actors.push({x:unit.x,y:beside?unit.y-50:unit.y,draw:()=>{
    if(unit.cruiser){
     // The public cruiser has a location but no bearing. Park parallel
     // to the street axis, projecting the roof lights with the sedan.
     const angle=-Math.PI/2,theta=angle+(ctx.orbit||0);
     const pitch=ctx.orbit?groundPitch:.54;
     ctx.save();ctx.translate(unit.x,unit.y);ctx.scale(.84,.84);
     motor(ctx,0,0,angle,'#224b74',true,'sedan',{livery:1,time:t});
     stand(ctx);ctx.translate(-4*Math.cos(theta),-4*Math.sin(theta)*pitch-34*Math.sqrt(1-pitch*pitch));
     ctx.transform(-Math.sin(theta),Math.cos(theta)*pitch,-Math.cos(theta),-Math.sin(theta)*pitch,0,0);
     ctx.fillStyle='#122739';ctx.beginPath();ctx.roundRect(-13,-5,26,10,3);ctx.fill();
     const left=Math.floor(t/390)%2===0;
     for(const i of [-1,1]){
      const lit=(i<0)===left;
      ctx.shadowColor=i<0?'#ff4646':'#5bb6ff';ctx.shadowBlur=lit?6:0;
      ctx.fillStyle=i<0?(lit?'#ff6963':'#ac3034'):(lit?'#6ec5ff':'#28579f');
      ctx.fillRect(i*6-5,-3,10,6);
      if(lit){ctx.fillStyle='#fff8ee';ctx.fillRect(i*6-4,-2,8,2)}
     }
     ctx.restore();
     return;
    }
    figure(ctx,unit.x,unit.y,'#365781',visual.stride,true,visual.facing,visual.style);
    patrolWeapon(unit,visual,combat.shots.get(unit.id));
    ctx.save();ctx.translate(unit.x,unit.y);stand(ctx);
    ctx.fillStyle=Math.sin(t/80+visual.phase)>0?'#ff3b3b':'#3b7bff';
    ctx.beginPath();ctx.arc(8,-40,3.2,0,Math.PI*2);ctx.fill();
    drawOfficerCondition(unit.id,persist);
    ctx.restore();
   }});
  }
  canvas.dataset.policeVisual=JSON.stringify(policeVisuals);
  nearbyAid(scenes);
  const stimuli=scenes.map(incidentSignal);
  const localContact=world63OwnerPlay&&!indoor()&&trafficContact&&t<trafficContact.until?trafficContact:null;
  if(localContact)stimuli.push({kind:'traffic-contact',room:place,key:localContact.key,
   x:localContact.x,y:localContact.y,target:localContact.id});
  if(data?.law.statutes.find(l=>l.id==='theft')?.enabled&&carried?.missing&&atCabinet()&&carried.firm===cabinetId()&&society.sceneTime()-carried.at<350000)
   stimuli.push({kind:'missing',x:166,y:236,key:'counter-'+carried.firm+'-'+carried.ticket});
  const contest=sports.signal(t,x,y,place);
  if(contest&&(contest.kind!=='seize'||data?.law.statutes.find(l=>l.id==='theft')?.enabled))stimuli.push(contest);
  stimuli.push(...events);
  if(armory.held()&&!car&&!cab)stimuli.push({kind:'armed',key:'armed-self',x,y});
  for(const peer of players)if(peer.sidearm)stimuli.push({kind:'armed',key:'armed-'+peer.alias,x:peer.x,y:peer.y});
  const originalPositions=new Map();
  const memories=data?.armoryWitnesses||{};
  const personal=data?.me.armory?.witnesses||{};
  const residentAgeTime=society?.residentAgeTime();
  for(const p of crowd){
   p.avatar=residentProfile(p.residentKey||p.id,residentAgeTime,p.child,p.schoolStage);
   originalPositions.set(p.id,[p.x,p.y]);
   p.affinity=(book.contacts[p.id]?.level||0)+(personal[p.id]?.trust||0);
   const memory=personal[p.id]||memories[p.id];
   if(memory)p.greeting=p.sharedMemory=personal[p.id]?memory.kind==='shot'?'我还记得你开枪的那件事。':'我还记得储物箱失窃的事。':
    memory.kind==='shot'?'我见过这里发生枪击，那之后一直很留意周围。':'店里的人还记得那次失窃。';
  }
  for(const p of players)if(p.dispute)stimuli.push(p.dispute);
  const interactivePeople=crowd.filter(interactiveNpc);
  const talking=witnesses.update(interactivePeople,stimuli,t,walkable,place);
  for(const police of patrols){
   const officer=clearPolicePose(officerAt(police,now));
   talking.unshift({...officer,speech:'警察，请停下配合。'});
  }
  if(lesson?.line&&!crowd[1].witness)talking.unshift({...crowd[1],speech:lesson.line});
  if(lesson?.line&&lesson.response==='confront'&&lesson.elapsed>4&&lesson.elapsed<10)
   talking.push({...crowd[0],speech:'都冷静一下，别动手！'});
  canvas.dataset.witnesses=talking.length;
  daily.reactions(interactivePeople,players,talking,t);
  if(canvas.dataset.inviter)delete canvas.dataset.inviter;
  if(!talking.length&&!stimuli.length&&!paused()&&!car&&!cab&&data&&!indoor()){
   const host=interactivePeople.find(p=>p.activity&&Math.abs(p.x-x)<130&&Math.abs(p.y-y)<95&&
    !p.gesture&&Math.hypot(p.x-x,p.y-y)<141&&streetInvite(p,data.me,now));
   if(host){
    const offer=streetInvite(host,data.me,now);
    canvas.dataset.inviter=host.id;
    talking.push({...host,speech:offer.line})
   }
  }
  canvas.dataset.reaction=[...new Set(talking.map(p=>p.gesture))].join(',');
  if(!stimuli.length&&!lesson?.line)daily.ambient(interactivePeople,now,talking,t,x,y);
  nearbyPerson=null;
  if(!car&&!cab&&!bridgeRide&&!paused()&&!path.length&&!scene&&!near()){
   let best=58;
   for(const p of interactivePeople){
    const d=Math.hypot(p.x-x,p.y-y);
    // The grocery buyer stands by the starting gate. Passing neighbours
    // must not steal the E prompt while approaching this fixed contact.
    if(p.id==='civic-32'&&d<50){nearbyPerson=p;break}
    if(d<best){best=d;nearbyPerson=p}
   }
  }
  const meet=$('meet');
  meet.hidden=!nearbyPerson;
  if(nearbyPerson){
   const bond=data?.me.streetBonds?.[nearbyPerson.id];
   const invite=nearbyPerson.activity&&bond?.trust>0&&!data?.me.outing&&!indoor();
   const offer=streetInvite(nearbyPerson,data?.me,now);
   const label=offer?'E · '+nearbyPerson.name+' · '+offer.line:invite?nearbyPerson.name+' · 一起去'+nearbyPerson.destination+'吗？':'E · '+nearbyPerson.name+' · '+nearbyPerson.job;
   if(meet.textContent!==label)meet.textContent=label
  }
  if(inStore())for(const [u,v,p] of npc)aimSubjects.push({x:u,y:v,height:33});
  if(inMetro())for(const [u,v] of metroRidersAt(roomKey()))aimSubjects.push({x:u,y:v,height:31});
  streetCombat.recover(performance.now());
  recoverStreetImpacts(performance.now());
  resolveVehicleImpacts(performance.now());
  if(roadsideChecks.size)drawRoadChecks(actors,ctx,performance.now());
  crowd.sort((a,b)=>a.y-b.y);
  const approaching=driverScene&&!roadTrip&&!ramp&&!parking&&!operating?driverBody():null;
  const surfaceCar=approaching?.level==='surface'?approaching:null;
  // Preserve the original identities and collision feet. Both cameras
  // consume one pose, including reactions outside the overhead viewport.
  const eyeReactions=perspective?new Map():null;
  streetCards=[];
  let visiblePeople=0,visibleVisitors=0,visibleStreetArtwork=0;
  for(const p of crowd){
   const knock=impactOffsets.get(p.id);
   if(knock){p.x+=knock.x;p.y+=knock.y}
   const panic=streetCombat.get(p.id);
   if(panic?.panicUntil>performance.now()){p.x+=((p.x-x)||1)*0.02;p.activity='惊慌躲避'}
   // Keep the participant clickable immediately after closing the activity.
   if(p.id===sports.active())continue;
   const dance=!p.gesture&&(p.hobby===3||gear?.dancing()&&Math.hypot(p.x-x,p.y-y)<175);
   const impact=combat.hits.get(p.id);
   const persist=combatStateFor(p.id);
   const [u,v,otherBounce,fallen]=ambientStep(p,surfaceCar,t)??paintOffset(p,impact);
   const artwork=surfaceCar&&isLocalStreetArtworkModel(p);
   if(artwork&&Math.abs(u-x)<225&&Math.abs(v-y)<225){
    const foot={x:u,y:v,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'};
    paintedFeet.set(p.id,paintedFeet.has(p.id)?null:{foot,at:t})
   }
   const recoils=localContact?.kind==='pedestrian'&&localContact.id===p.id;
   const contactWave=recoils?pedestrianRecoil(localContact,t):0;
   const bounce=otherBounce||contactWave;
   const downed=!!fallen||!!persist?.down||!!impact?.down&&persist?.down!==false&&(persist?.down||impact?.age<10000);
   const limp=persist?.injury==='major'?.4:persist?.injury==='minor'?.65:1;
   const swept=artwork&&otherBounce&&ambientDodges.get(p.id)?.swept;
   const flinch=swept?otherBounce*2.6:contactWave&&!otherBounce?contactWave*2.6:bounce;
   if(eyeReactions&&(bounce||downed||limp!==1)){
    const pose=downed?{downed:true}:bounce?{gesture:'back',wave:bounce,flinch}:null;
    eyeReactions.set(p,{...p,...pose,x:u,y:v,step:downed||bounce?0:(p.step||0)*limp})
   }
   if(world63OwnerPlay&&!indoor()&&interactiveNpc(p)&&Math.abs(u-x)<=570&&Math.abs(v-y)<=570)
   {
    const close=Math.abs(u-x)<225&&Math.abs(v-y)<225;
    const body={x:u,y:v,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:p.id,level:'surface'};
    (close?roadWalkers:outerCrossings).push(body);
    if(close&&driverScene){
     const proof=streetImpactIdentity(p,companyList),base=originalPositions.get(p.id);
     const valid=proof?.kind==='legacy-roster'&&base&&!driverSamples.has(p.id);
     driverSamples.set(p.id,valid?{body,key:proof.key,base:{x:base[0],y:base[1]},at:t,down:downed,
      vitals:{health:persist?.health??100,vitals:{natural:persist?.shield??30}}}:null)
    }
   }
   if(interactiveNpc(p))aimSubjects.push({x:u,y:v,height:p.child?26:33,original:originalPositions.get(p.id)});
   const screenX=cam.sx+((u-x)*Math.cos(cam.a)-(v-y)*Math.sin(cam.a))*scale;
   const screenY=cam.sy+((u-x)*Math.sin(cam.a)+(v-y)*Math.cos(cam.a))*scale*cam.pitch;
   if(screenX< -70*scale||screenX>w+70*scale||screenY< -10*scale||screenY>h+80*scale)continue;
   if(world63OwnerPlay&&!indoor()&&!perspective&&!isLocalStreetArtworkModel(p)){
    const foot=visibleAmbientCrossing(u,v,x,y,cam,w,h,(a,b)=>pedestrianRoadPlace(world.at(a,b),a,b));
    if(foot)wideTrafficCrossings.push(foot)
   }
   visiblePeople++;if(p.visitor)visibleVisitors++;
   const localArtwork=isLocalStreetArtworkModel(p);
   if(localArtwork)visibleStreetArtwork++;
   const resident=localArtwork&&p.residentKey;
   if(resident&&!perspective&&!indoor()){
    streetCards.push({p,screenX,screenY,scale,at:t,scope:society?.visualReturnScope(),world});
   }
   const rain=p.activity&&!indoor()&&weather[p.city]?.sky?.endsWith('雨');
   const chatting=!p.gesture&&(p.activity==='和家人聊天'||p.activity==='驻足聊天'||p.activity==='停下交谈');
   const style=downed?{...p,downed:true}:bounce?{...p,gesture:'back',wave:bounce,flinch}:chatting?
    {...p,gesture:'talk',wave:Math.sin(t/255),umbrella:rain}:rain?{...p,umbrella:true}:p;
   const drawPerson=()=>{
    figure(ctx,u,v-(dance&&!bounce&&!downed?Math.abs(Math.sin(t/140))*9:0),p.color,
     downed||bounce?0:dance?4*Math.sin(t/73):(p.step||0)*limp,p.hat,p.dir,style);
    if(resident){
     ctx.save();ctx.translate(u,v);stand(ctx);
     ctx.textAlign='center';ctx.font='bold 10px sans-serif';ctx.lineWidth=3;
     ctx.strokeStyle='#fff9e8';ctx.fillStyle='#15544b';
     const label='模型 · '+resident.slice(0,4).toUpperCase();
     ctx.strokeText(label,0,-43);ctx.fillText(label,0,-43);ctx.restore();
    }else if(localArtwork)paintLocalStreetArtworkBadge(ctx,u,v,p);
    if(persist&&((persist.health??100)<100||persist.down||impact||persist.label)){
     ctx.save();ctx.translate(u,v);stand(ctx);
     drawCombatBars(ctx,persist||{health:100,shield:30,shieldMax:30});
     const line=persist?.label||impact?.line||impact?.label&&((impact.label)+' · '+(impact.location||hitLocationLabel(impact.feedback?.location)));
     if(line&&(impact?.age<1400||persist?.label))drawFloatingCombatText(ctx,line,impact?.age??200);
     if(persist?.recoverAt&&(panic?.recoverAt===persist.recoverAt||data?.now)){
      const local=panic?.recoverAt===persist.recoverAt;
      const remain=Math.max(0,Math.ceil(local?(persist.recoverAt-performance.now())/1000:(persist.recoverAt-data.now)/50000));
      if(remain>0)drawFloatingCombatText(ctx,(persist.down?'倒地':'受伤')+' · '+remain+'秒',200);
     }
     ctx.restore();
    }
    if(showHeights&&p===nearbyPerson&&!p.assembly&&p.avatar&&Math.hypot(u-x,v-y)>40){
     ctx.save();ctx.translate(u,v);stand(ctx);heightLabel(p.avatar,-crown(p.avatar,p.hat)-14,'#175745');ctx.restore()
    }
    if(p.placard)placard(ctx,u,v,p.placard,true);
    if(!bounce&&!p.gesture&&p.hobby!=null){
     ctx.save();ctx.translate(u,v);stand(ctx);drawHobby(ctx,p.hobby,t);ctx.restore()
    }
    if(!bounce&&!p.gesture&&p.activity==='给家人留话'){
     ctx.save();ctx.translate(u,v);stand(ctx);
     // A folded note with three strokes and a pencil that travels along it.
     ctx.translate(10,-13);ctx.rotate(-.18);
     ctx.fillStyle='#fff1be';ctx.strokeStyle='#965d38';ctx.lineWidth=1;
     ctx.beginPath();ctx.roundRect(-7,-5,14,11,1.4);ctx.fill();ctx.stroke();
     const progress=(t/780)%4;
     ctx.fillStyle='#805333';
     for(let row=0;row<3;row++){
      const fraction=clamp(progress-row,0,1);
      ctx.fillRect(-5,-3+row*3,fraction*(row===2?6:10),1)
     }
     if(progress<3){
      const row=Math.floor(progress),px=-5+(progress-row)*(row===2?6:10),py=-3+row*3;
      ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+5,py-8);
      ctx.strokeStyle='#cc6d22';ctx.lineWidth=2.4;ctx.stroke();
      ctx.fillStyle='#ffca91';ctx.beginPath();ctx.arc(px+3,py-4,2.6,0,Math.PI*2);ctx.fill()
     }
     ctx.restore()
    }
    if(watching?.id===p.id||p.activity==='一起吃饭'||p.activity==='驻足聊天'){
     ctx.save();ctx.translate(u,v);stand(ctx);
     const caption=p.name+' · '+p.activity+(p.hobby!=null&&!p.activity.startsWith('一起')?' · '+hobbies[p.hobby].action:'');
     ctx.font='bold 13px sans-serif';ctx.textAlign='center';
     const w=ctx.measureText(caption).width+18;
     ctx.fillStyle='#214d42';ctx.beginPath();ctx.roundRect(-w/2,-67,w,23,10);ctx.fill();
     ctx.fillStyle='#fff2cc';ctx.fillText(caption,0,-51);
     if(p.activity==='一起吃饭'){
      ctx.translate(10,-18+Math.sin(t/220)*4);
      ctx.fillStyle='#db9040';ctx.strokeStyle='#86491d';ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(0,0,7,4,-.3,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.strokeStyle='#ffdda1';for(const a of [-3,0,3]){ctx.beginPath();ctx.moveTo(a-1,-2);ctx.lineTo(a+1,1);ctx.stroke()}
     }
     ctx.restore()
    }
    if(p.foundItem!=null){
     ctx.save();ctx.translate(u,v);stand(ctx);parcel(ctx,p.foundItem%12);ctx.restore();
    }
   };
   actors.push({x:artwork?u:p.x,y:artwork?v:p.y,draw:drawPerson})
  }
  // A missing or ambiguous drawing sample ends this response. Never
  // revive an old impulse after an interrupted route or a layer change.
  for(const [key,cue] of ambientDodges)if(cue.swept&&!paintedFeet.get(key))ambientDodges.delete(key);
  // Registered identity, model-planned visual position only. Never joins the
  // interactive crowd, collision shapes, target subjects, witnesses or duties.
  const registeredScene=formalLocalScene.update({active:!rebuilt?.managed&&world63OwnerPlay&&national&&mapEntryPainted&&society?.live()&&!society?.sessionRejected()&&!document.hidden&&!indoor()&&!car&&!cab&&!bridgeRide&&!cycleRide&&!roadTrip&&!trainRide&&!passage&&!streetTramRide&&!silverRide&&!coastRide&&!data?.me?.suspended,
   actorScope:society?.visualReturnScope(),readScope:data?.visualReturnScope,cid:data?.me?.cid,generation:data?.me?.generation,worldVersion:data?.worldVersion,worldMs:society?.npcWorldTime(),processedMs:data?.now,x,y,viewportWidth:canvas.clientWidth,viewportHeight:canvas.clientHeight,topology:world.busGroundRevision?.()});
  let formalVisualCount=0,formalAppendVisualCount=0,formalCommittedVisualCount=0;
  for(const q of registeredScene){
   const tile=world.at(q.x,q.y);
   if(!tile||!walkable(q.x,q.y,0)||pedestrianRoadPlace(tile,q.x,q.y)==='road'||Math.hypot(q.x-x,q.y-y)<25||
    crowd.some(p=>p.id===q.registeredCid||p.cid===q.registeredCid||p.registeredCid===q.registeredCid||Math.hypot(q.x-p.x,q.y-p.y)<20)||players.some(p=>Math.hypot(q.x-p.x,q.y-p.y)<20))continue;
   const sx=cam.sx+((q.x-x)*Math.cos(cam.a)-(q.y-y)*Math.sin(cam.a))*scale;
   const sy=cam.sy+((q.x-x)*Math.sin(cam.a)+(q.y-y)*Math.cos(cam.a))*scale*cam.pitch;
   if(sx< -70*scale||sx>w+70*scale||sy< -10*scale||sy>h+80*scale)continue;
   formalVisualCount++;if(q.admissionRange==='append')formalAppendVisualCount++;if(q.committedRoutine)formalCommittedVisualCount++;
   actors.push({x:q.x,y:q.y,draw:()=>{
    const started=performance.now();figure(ctx,q.x,q.y,q.color||'#617e72',q.step||0,false,q.dir,q);
    ctx.save();ctx.translate(q.x,q.y);stand(ctx);ctx.fillStyle='#345346';ctx.font='bold 10px sans-serif';ctx.textAlign='center';
    ctx.fillText((q.committedRoutine?'已提交日程 · ': '日程推演 · ')+(q.waiting?'等候 ':'步行 ')+q.ordinal,0,-47);ctx.restore();formalLocalScene.observeRenderCost(performance.now()-started)
   }});
  }
  let perspectiveStreetModels=[],perspectiveStreetModelsHistorical=false;
  if(rebuilt?.population){
   const population=rebuilt.population,painted=[],contacts=[],validatedStreetIds=new Set();
   perspectiveStreetModelsHistorical=population.historical();
   const models=population.sample({active:world63OwnerPlay&&national&&mapEntryPainted&&society?.live()&&!society?.sessionRejected()&&
    !document.hidden&&!indoor()&&!car&&!cab&&!bridgeRide&&!cycleRide&&!roadTrip&&!trainRide&&!passage&&!streetTramRide&&
    !silverRide&&!coastRide&&!data?.me?.suspended&&society?.visualReturnScope()===rebuilt.session.scope&&data?.visualReturnScope===rebuilt.session.scope,
    x,y,worldMs:society?.npcWorldTime()});
   for(const q of models){
    // Physical map and owner-view eligibility are unchanged. Proximity
    // alone is only a visual overlap: no identity or model is removed.
    if(!world.at(q.x,q.y)?.rebuild||!walkable(q.x,q.y,0)||validatedStreetIds.has(q.id))continue;
    validatedStreetIds.add(q.id);
    if(perspective){perspectiveStreetModels.push(q);continue;}
    const sx=cam.sx+((q.x-x)*Math.cos(cam.a)-(q.y-y)*Math.sin(cam.a))*scale;
    const sy=cam.sy+((q.x-x)*Math.sin(cam.a)+(q.y-y)*Math.cos(cam.a))*scale*cam.pitch;
    if(!population.inViewport(sx,sy,w,h,scale))continue;
    const historical=population.historical();
    const contact=population.visualContact(q,{x,y},[crowd,players,registeredScene,painted],cam.a);
    if(!contact&&population.artworkInViewport?.(ctx,q,sx,w,scale,cam.a,historical,sy,h)===false)continue;
    painted.push(q);
    const marker=contact?population.groupContact(q,contact,contacts):null;
    if(marker&&!marker.first)continue;
    actors.push({x:q.x,y:q.y,draw:()=>{
     ctx.save();if(historical)ctx.globalAlpha*=.78;
     if(marker){
      ctx.translate(q.x,q.y);stand(ctx);population.paintContact(ctx,marker.group,historical);ctx.restore();return;
     }
     figure(ctx,q.x,q.y,q.color||'#4d8079',q.step||0,false,q.dir,q);
     ctx.translate(q.x,q.y);stand(ctx);ctx.font='bold 10px sans-serif';ctx.textAlign='center';
     ctx.lineWidth=3;ctx.strokeStyle='#fff8e5';ctx.fillStyle=historical?'#744804':'#195d52';
     const tag=historical?'历史快照':q.activity;
     ctx.strokeText(tag,0,-47);ctx.fillText(tag,0,-47);ctx.restore();
    }});
   }
   if(!perspective){population.rendered(painted.length);canvas.dataset.sealedStreetCount=String(painted.length);}
  }
  canvas.dataset.formalLocalSceneCount=String(formalVisualCount);canvas.dataset.formalCommittedLocalSceneCount=String(formalCommittedVisualCount);
  const formalSceneStatus=formalLocalScene.status();canvas.dataset.formalSceneDiagnostic=formalSceneStatus.diagnostic;canvas.dataset.formalSceneProbePending=formalSceneStatus.pending?'yes':'no';canvas.dataset.formalLocalScenePlans=String(formalSceneStatus.plans);canvas.dataset.formalLocalSceneAppendPlans=formalSceneStatus.rangeKnown?String(formalSceneStatus.appendPlans):'';canvas.dataset.formalLocalSceneAppendCount=formalSceneStatus.rangeKnown?String(formalAppendVisualCount):'';if(formalSceneReadout){const enabled=!rebuilt?.managed&&world63OwnerPlay&&national&&mapEntryPainted&&!indoor()&&!car&&!cab&&!bridgeRide&&!cycleRide&&!roadTrip&&!trainRide&&!passage&&!streetTramRide&&!silverRide&&!coastRide;formalSceneReadout.hidden=!enabled;if(enabled){const label=formatFormalLocalSceneStatus(formalSceneStatus,formalVisualCount,formalAppendVisualCount,formalCommittedVisualCount);if(formalSceneReadout.textContent!==label)formalSceneReadout.textContent=label;}}
  canvas.dataset.people=visiblePeople;
  if(canvas.dataset.residentCards!==String(streetCards.length))canvas.dataset.residentCards=String(streetCards.length);
  if(!perspective)canvas.dataset.streetArtworkModelCount=String(visibleStreetArtwork);
  canvas.dataset.visitors=visibleVisitors;
  canvas.dataset.nearby=players.length;
  // Project in the same camera as the sprites. Reserve the player and
  // already drawn labels, then try the two shoulders before dropping a tag.
  const nameRects=[],peerTags=[];
  function peerLabel(name,u,v,player){
   const a=ctx.getTransform(),scale=Math.hypot(a.a,a.b);
   if(!Number.isFinite(scale)||scale<=0)return;
   const px=a.a*u+a.c*v+a.e,py=a.b*u+a.d*v+a.f;
   if(px<0||px>canvas.width||py<0||py>canvas.height+32*scale)return;
   const ox=(player.x-px)/scale,oy=(player.y-py)/scale;
   // Street north is a full turn. Wait for this frame's facade polygons,
   // using the same CSS-pixel to camera conversion as pointer selection.
   function blocked(dx,dy){
    return faces.length&&hitFace(faces,((px+dx*scale)/d-cam.sx)/cam.scale,
     ((py+dy*scale)/d-cam.sy)/cam.scale)!=null;
   }
   const draw=()=>{
    if(blocked(0,-17))return;
    const wide=car||cab||cycleRide;
    ctx.save();ctx.setTransform(scale,0,0,scale,px,py);
    ctx.font='bold 12px system-ui';ctx.textAlign='center';
    const half=Math.ceil(ctx.measureText(name).width/2)+8;
    const call=talking.some(q=>q.speech==='警察，请停下配合。');
    const above=call?-82:-57;
    const slots=[[0,above],[-18,above],[18,above],[-(half+18),-23],[half+18,-23],[0,21]];
    // Below the top HUD and clear of the officer's speech bubble.
    if(call&&h<510&&py/d<220)slots.unshift([-(half+26),0],[half+26,0]);
    for(const [dx,dy] of slots){
     if(Math.abs(dx-ox)<half+(wide?57:24)&&dy-oy>(wide?-85:-64)&&dy-oy<(wide?54:23))continue;
     const l=px+(dx-half)*scale,r=px+(dx+half)*scale,b=py+(dy+10)*scale,top=b-20*scale;
     if(l<3*d||r>canvas.width-3*d||top<3*d||b>canvas.height-3*d||
        nameRects.some(q=>q.r>=l&&q.l<=r&&q.b>=top&&q.top<=b))continue;
     if(blocked(dx-half,dy)||blocked(dx+half,dy)||blocked(dx,dy))continue;
     nameRects.push({l,r,b,top});
     ctx.fillStyle='#522f4ae8';ctx.beginPath();ctx.roundRect(dx-half,dy-10,2*half,20,8);ctx.fill();
     ctx.fillStyle='#fff7dc';ctx.fillText(name,dx,dy+4);break
    }
    ctx.restore()
   };
   if(indoor())draw();else peerTags.push(draw);
  }
  for(const [i,p] of players.entries()){
    if(streetScene(p.encounter,society.sceneTime()))continue;
    const tram=p.style==='tram';
    const [u,v,bounce]=paintOffset(p,combat.hits.get(p.alias));
    const shot=combat.shots.get(p.alias);
    const facing=shot&&shot.age<320?Math.sign(rotate(shot.dx,shot.dy,cam.a)[0])||1:Math.sign(-p.dx||1);
    if(!p.vehicle)aimSubjects.push({x:u,y:v,height:34,original:[p.actualX??p.x,p.actualY??p.y]});
    if(p.vehicle&&!tram){
     const body=addRoadBody({x:u,y:v,style:p.style,angle:p.angle});
     appendCivilEye(body,p.style,colors[p.paint]||'#bc6241',p.brake);
    }
    if(world63OwnerPlay&&!indoor()&&!p.vehicle&&Math.abs(u-x)<=570&&Math.abs(v-y)<=570)
     (Math.abs(u-x)<225&&Math.abs(v-y)<225?roadWalkers:outerCrossings).push({x:u,y:v,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:p.alias,level:'surface'});
    if(world63OwnerPlay&&!indoor()&&!perspective&&!p.vehicle){
     const foot=visibleAmbientCrossing(u,v,x,y,cam,w,h,(a,b)=>pedestrianRoadPlace(world.at(a,b),a,b));
     if(foot)wideTrafficCrossings.push(foot)
    }
    actors.push({x:p.x,y:p.y,focus:p.vehicle&&!tram?cameraFocus(p):undefined,range:tram?300:145,long:tram,rx:tram?tramLength/2:9,ry:tram?23:6,
     tramBody:tram?tramGroundBody(u,v,Math.cos(p.angle||0)):null,draw:()=>{
     if(tram)peerTram(ctx,u,v,p.angle,t);
     else if(p.vehicle){
      const cannon=shot&&catalogItem(shot.item?.model)?.cannon&&catalogItem(shot.item.model).garageStyle===p.style;
      motor(ctx,u,v,p.angle||0,colors[p.paint]||'#bc6241',p.brake,p.style,{livery:p.livery,working:p.working,time:t,
       turretYaw:cannon?Math.atan2(shot.dy,shot.dx):undefined,cannonAge:cannon?shot.age:undefined,spin:p.dx||p.dy?t*.015:0});
     }
     else{
      const style=bounce?{gesture:'back',wave:bounce,flinch:bounce}:
       p.sidearm?{heldSide:facing}:daily.pose(p.emote,t);
      figure(ctx,u,v,['#365781','#59724b','#c94a2e'][p.team]||'#9b5077',p.dx||p.dy?Math.sin(t/90)*2:0,p.team!=null,facing,{...style,avatar:p.avatar});
      if(p.sidearm||p.bundle!=null){
       ctx.save();ctx.translate(u,v);stand(ctx);
       if(p.sidearm)armory.weapon(ctx,p.sidearm,facing,shot,true);
       else parcel(ctx,p.bundle);
       ctx.restore();
      }
      if(!bounce&&p.hobby!=null&&!p.sidearm&&p.bundle==null&&!p.item){
       ctx.save();ctx.translate(u,v);stand(ctx);drawHobby(ctx,p.hobby,t);ctx.restore()
      }
      if(p.item&&!p.sidearm){
       ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);
       renderItem(ctx,{...p,y:v},u,t);ctx.restore()
      }
     }
     const sign=assembly&&p.assembly===assembly.id&&!p.vehicle&&nearAssembly(assembly,now,u,v);
     if(sign)placard(ctx,u,v,assembly.kind?'示威':'游行');
     const playerAt=ctx.getTransform().transformPoint({x,y});
     ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);
     if(sign)ctx.translate(0,-28);
     else if(!p.vehicle&&p.avatar){
      ctx.translate(0,32-crown(p.avatar,p.team!=null));
      if(showHeights){
       ctx.translate(u,v);heightLabel(p.avatar,-43,'#734766');ctx.translate(-u,-v-6)
      }
     }
     if(p.item==='umbrella'||p.vehicle)ctx.translate(0,-23);
     peerLabel(p.name,u,v,playerAt);ctx.restore()
    }})
  }
  if(national&&!indoor())for(const q of data?.stalls||[]){
   if(Math.abs(q.x-x)<1900&&Math.abs(q.y-y)<1500)
    cartActor(q)
  }
  if(!indoor())for(const v of cycleRack){
   if(v.id===cycleRide?.id||Math.abs(v.x-x)>630||Math.abs(v.y-y)>440)continue;
   const hull=twoWheelProps(v);
   if(hull)roadBodies.push(hull);
   actors.push({x:v.x,y:v.y,draw:()=>drawTwoWheel(ctx,v)});
  }
  const combatMocks=[...combatParkedVehicles.values()]
   .filter(record=>record.key!==drivingRegistered)
   .map(record=>({spot:record.spot,model:record.model,key:record.key}));
  const parkMocks=[
   ...combatMocks,
   ...(world63OwnerPlay
    ?(registeredParked&&!drivingRegistered&&!String(registeredParked.key||'').startsWith('combat:')
      ?[{spot:registeredParked.spot,model:registeredParked.model,key:registeredParked.key}]:[])
    :!car&&garage.parked?[{spot:garage.parked,model:garage.selected}]:[])
  ];
  if(!indoor()&&npcStreetMobility)for(const npcCar of npcStreetMobility.cars){
   if(Math.abs(x-npcCar.x)>=1900||Math.abs(y-npcCar.y)>=1500)continue;
   if(stolenNpcCars.has(npcCar.route||npcCar.id))continue;
   if(npcVisualScene){
    const body=localRoadBody({x:npcCar.x,y:npcCar.y,style:npcCar.shape||'sedan',
     angle:npcCar.heading,selfParked:!!npcCar.selfParked,route:npcCar.route});
    const painted=visibleNpcRoadBody(body,cam,x,y,w,h);
    const fringe=!painted&&!!npcRoadScene?.scope&&visibleNpcRoadFringeBody(body,cam,x,y,w,h);
    if(painted||fringe){
     const tile=world.at(body.x,body.y);
     if(tile&&!tile.rebuild)(painted?nextNpcBodies:nextNpcFringeBodies).push({body,tile})
    }
   }
   addRoadBody({...npcCar,style:npcCar.shape||'sedan',angle:npcCar.heading,selfParked:!!npcCar.selfParked,route:npcCar.route});
   if(world63OwnerPlay&&Math.abs(npcCar.x-x)<=410&&Math.abs(npcCar.y-y)<=410){
    const body=localRoadBody({...npcCar,style:npcCar.shape||'sedan',angle:npcCar.heading,selfParked:!!npcCar.selfParked,route:npcCar.route});
    if(body)visibleRoadScenes.push({
     ...body,shape:npcCar.shape||'sedan',style:npcCar.shape||'sedan',color:npcCar.color,livery:npcCar.livery||0,
     heading:npcCar.heading,angle:npcCar.heading,npcOwned:true,selfParked:!!npcCar.selfParked,route:npcCar.route,
     id:npcCar.id||npcCar.route,ownerId:npcCar.ownerId,driverInside:!!npcCar.driverInside,yielding:!!npcCar.yielding,
     stopped:!!npcCar.selfParked||!!npcCar.yielding,special:false,bus:false
    });
   }
   // The 410-unit list above remains the original interaction/collision
   // envelope. The exact same already-painted ordinary NPC may be visible
   // further away in the eye camera. Keep that appearance anonymous and
   // frame-local, leaving actor generation, authority and road bodies alone.
   const farEye=world63OwnerPlay&&!!perspective&&!drawingLandscape&&Number.isFinite(roadTime)&&
    npcCar.npcOwned===true&&npcCar.special!==true&&!npcCar.visualOnly&&!npcCar.historical&&!npcCar.held&&
    (Math.abs(npcCar.x-x)>410||Math.abs(npcCar.y-y)>410);
   let eyeAdded=false;
   actors.push({x:npcCar.x,y:npcCar.y,draw:()=>{
    const shape=npcCar.shape||'sedan',color=npcCar.color||'#c45b3a';
    motor(ctx,npcCar.x,npcCar.y,npcCar.heading,color,false,shape,{spin:(npcCar.spin||0),livery:npcCar.livery||0});
    if(farEye&&!eyeAdded){
     eyeAdded=true;
     appendCivilEye(localRoadBody({...npcCar,style:shape,angle:npcCar.heading}),shape,color,false,true)
    }
   }});
  }
  if(!indoor()&&hijackedCar?.parked){
   addRoadBody({...hijackedCar,style:hijackedCar.shape||'sedan',angle:hijackedCar.heading,selfParked:true,depotKey:'hijacked',ownVehicle:true});
   actors.push({x:hijackedCar.x,y:hijackedCar.y,draw:()=>{
    motor(ctx,hijackedCar.x,hijackedCar.y,hijackedCar.heading,hijackedCar.color||'#8a3d32',false,hijackedCar.shape||'sedan',{livery:hijackedCar.livery||0});
   }});
  }
  if(world63OwnerPlay)canvas.dataset.nearbyRoad=JSON.stringify(visibleRoadScenes.filter(v=>!v.bus).slice(0,8).map(v=>({
   x:Math.round(v.x),y:Math.round(v.y),shape:v.shape||v.style||'sedan',route:v.route||'',npcOwned:!!v.npcOwned
  })));
  if(world63OwnerPlay&&!indoor())for(const q of data?.vehicleRescueBoard??[]){
   if(!q.pose||!q.dispatch||!cars[q.model]||Math.abs(x-q.pose.x)>=1900||Math.abs(y-q.pose.y)>=1500)continue;
   const spot=q.pose,style=cars[q.model][4];
   addRoadBody({...spot,style,angle:spot.angle,parked:true,selfParked:true});
   actors.push({x:spot.x,y:spot.y,draw:()=>{motor(ctx,spot.x,spot.y,spot.angle,'#637386',false,style,{plate:q.plate});ctx.save();ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#173e36ee';ctx.fillRect(spot.x-55,spot.y-58,110,18);ctx.fillStyle='#fff6d1';ctx.fillText('实际待救车辆',spot.x,spot.y-45);ctx.restore()}})
  }
  if(!indoor())for(const {spot,model,key} of parkMocks){
   if(Math.abs(x-spot.x)>=1900||Math.abs(y-spot.y)>=1500)continue;
   const body=addRoadBody({...spot,style:cars[model][4],angle:spot.heading,parked:true,selfParked:!key&&!drivingRegistered,depotKey:key});
   if(world63OwnerPlay&&registeredParked&&!String(registeredParked.key||'').startsWith('combat:')&&spot===registeredParked.spot&&key===registeredParked.key&&model===registeredParked.model&&!drivingRegistered)
    appendCivilEye(body,cars[model][4],colors[paintFor(garage,model)],false);
   const plate=localRegisteredPlate(key);
   actors.push({x:spot.x,y:spot.y,draw:()=>{
    const equipmentCar=String(key||'').startsWith('combat:');
    const close=equipmentCar&&!car&&!cab&&Math.hypot(x-spot.x,y-spot.y)<90;
    const cover=close&&pedestrianPainted&&body&&coversPerson(spot.x-x,spot.y-y,yawAngle,
     Math.abs(body.c)*body.halfLength+Math.abs(body.s)*body.halfWidth+8,
     Math.abs(body.s)*body.halfLength+Math.abs(body.c)*body.halfWidth+8,70);
    if(cover){ctx.save();ctx.globalAlpha*=.36}
    motor(ctx,spot.x,spot.y,spot.heading,colors[paintFor(garage,model)],false,cars[model][4],{livery:liveryFor(garage,model),plate});
    if(cover)ctx.restore();
    if(equipmentCar&&!close){
     const spec=catalogItem(String(key).slice(7));
     ctx.save();ctx.font='bold 12px system-ui';ctx.textAlign='center';
     ctx.fillStyle='#173e36ee';ctx.fillRect(spot.x-52,spot.y-58,104,18);
     ctx.fillStyle='#fff6d1';ctx.fillText((spec?.name||'载具')+' 停靠点',spot.x,spot.y-45);ctx.restore();
    }
   }});
  }

  let pedestrianPainted=false,occluded=false;
  function drawPlayer(){
   if(silverRide||coastRide||streetTramRide)return;
   if(cab){cab.paint(ctx,x,y,t,figure);return}
   if(cycleRide){drawTwoWheel(ctx,cycleRide,true);return}
   ctx.beginPath();ctx.ellipse(x,y,16,6,0,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();
   if(car){
    gear?.paint(ctx,t,x,y,false);
    const style=drivenStreetStyle();
    const road=world.at(x,y),below=inTunnel(road,x,y,heading);
    if(below)tunnelView(ctx,road,heading);
    const lights=currentVehicleLights(t,below,road);
    beams(ctx,x,y,bodyYaw,style,lights.beam);
    const turret=drivingCannonId(),salvo=combat.shots.get(alias);
    const recoil=turret&&salvo?.item?.model===turret?salvo:null;
    const turretAge=turret?armory.turretAge(turret,recoil):undefined;
    motor(ctx,x,y,bodyYaw,drivenStreetColor(),lights.brake,style,{livery:drivenStreetLivery(),working:operating,
     turretYaw:recoil&&turretAge<180&&recoil.age<180?Math.atan2(recoil.dy,recoil.dx):turret?armory.aimAngle():undefined,
     cannonAge:turretAge,spin:wheelRoll/(models[style]||models.sedan)[10],steer:wheelTurn,time:t,...lights,plate:hijackedCar&&!hijackedCar.parked?null:localRegisteredPlate(drivingRegistered)});

    if(t<honkUntil){
     ctx.save();ctx.strokeStyle='#fff5b8';ctx.lineWidth=3;
     for(const radius of [58,68,78]){
      ctx.beginPath();ctx.arc(x,y,radius+(600-honkUntil+t)/32,heading-.45,heading+.45);ctx.stroke()
     }
     ctx.restore()
    }
    return
   }
   pedestrianPainted=true;
   const afloat=manualLakeFooting();
   if(afloat){
    const deep=afloat.kind==='deep';
    ctx.save();ctx.strokeStyle='#e4fff0bb';ctx.lineWidth=2;
    for(const r of [13,21]){const w=(phase*.51+r)%8;ctx.beginPath();ctx.ellipse(x,y,r+w,(r+w)*.35,0,0,Math.PI*2);ctx.stroke()}
    // Deep-water pose shows only the upper body, with the waterline drawn
    // at the feet's world position instead of leaving a walking sprite on top.
    ctx.beginPath();ctx.rect(x-55,y-115,110,119);ctx.clip();
    const shirt=['#2468b6','#b75237','#2d856f','#86548a'][((society?.generation()||1)-1)%4];
    figure(ctx,x,y+(deep?26:12),shirt,Math.sin(phase)*(deep?4:2),false,dir||1,{avatar:data?.avatar});
    ctx.restore();return
   }
   const lift=bridgeRide?bridgePoint(bridgeRide.tile,bridgeRide.f).lift:jumpHeight(t);
   const [dxLift,dyLift]=screenLift(yawAngle,lift);
   ctx.save();ctx.translate(-dxLift,-dyLift);
   const team=society?.unit();
   const shirt=['#2468b6','#b75237','#2d856f','#86548a'][((society?.generation()||1)-1)%4];
   if(sports.active()){ctx.restore();sports.paint(ctx,t,x,y,shirt,data?.avatar);return}
   const gesture=daily.key(),item=armory.held();
   canvas.dataset.heldWeapon=item?.model||'';
   const hobby=activeHobby(data?.me.leisure?.active,{room:place,x,y},now);
   canvas.dataset.hobby=hobbies[hobby]?.name||'';
   const shot=combat.shots.get(alias);
   const aimFace=armory.aimFacing?.(shot,item,cam.a);
   if(aimFace)dir=aimFace;
   const facing=aimFace|| (shot&&shot.age<320?Math.sign(rotate(shot.dx,shot.dy,cam.a)[0])||1:dir||1);
   if(armory.aimAngle)canvas.dataset.aimAngle=String(armory.aimAngle()??'');
   const [u,v,bounce]=paintOffset({x,y},ownHit);
   const seated=!bounce&&!item&&(!!benchPosture.active(benchScope(),x,y,benchOnFoot())||
    !!officialHomeBuild&&officialHomeBuild.room===room&&officialHomeBuild.view.seated(x,y));
   const pose=data?.me?.combatKnockdown?{downed:true}:seated?{seated:true}:bounce?{gesture:'back',flinch:bounce,wave:bounce}:item?{heldSide:facing}:daily.pose(gesture,t);
   figure(ctx,u,v-(!seated&&!item&&gesture==='dance'?Math.abs(Math.sin(t/140))*9:0),
    ['#365781','#59724b','#c94a2e'][team?.branch]||shirt,Math.sin(phase)*(running?4:2.6),!!team,facing,{...pose,avatar:data?.avatar});
   if(assembly?.joined&&nearAssembly(assembly,now,x,y))placard(ctx,u,v,assembly.kind?'示威':'游行');
   ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);
   gear?.paint(ctx,t,u,v,!inDetention());ctx.restore();
   ctx.translate(u,v);stand(ctx);
   helper.paint(ctx,t);
   if(item)armory.weapon(ctx,item,facing,shot);
   else if(carried&&!carried.packed&&!carried.tool)parcel(ctx,carried.firm%12);
   else if(canvas.dataset.cabinLuggage==='carrying'){
    ctx.fillStyle='#c9844a';ctx.beginPath();ctx.roundRect(8,-16,12,10,2);ctx.fill();
    ctx.fillStyle='#e8d3b0';ctx.fillRect(12,-18,4,3);
   }
   else if(!canvas.dataset.item&&!bounce)drawHobby(ctx,hobby,t);
   ctx.restore()
  }
  if(!drawingLandscape&&!scene&&!bridgeRide&&!sports.active()){
   // A pedestrian-sized window can make a sedan look painted onto the
   // facade. Include its front and rear at the current driving angle.
   const length=car?drivenStreetModel()[0]:0;
   const visibility=cab?[[x-174,y],[x+174,y]]:car?
    [-length,length].map(d=>[x+d*Math.cos(bodyYaw),y+d*Math.sin(bodyYaw)]):[];
   const nearbyCombat=[];
   for(const person of [...crowd,...players]){
    if(!person||!Number.isFinite(person.x)||!Number.isFinite(person.y))continue;
    if(Math.hypot(person.x-x,person.y-y)<=280)nearbyCombat.push([person.x,person.y]);
   }
   actors.push({x,y,range:350,long:!!cab,rx:cab?204:8,ry:cab?23:6,draw:drawPlayer,focus:visibility,pedestrians:nearbyCombat})
  }
  const focus=[];
  if(cab)for(const u of [-175,-80,80,175])focus.push([x+u,y]);
  for(const person of [...crowd,...players]){
   if(person&&Number.isFinite(person.x)&&Number.isFinite(person.y)&&Math.hypot(person.x-x,person.y-y)<=280)
    focus.push([person.x,person.y]);
  }
  for(const s of scenes){
   if(s===scene&&s.tram){
    for(const u of [-175,-80,0,80,175])focus.push([s.x+u*s.dir,s.y]);
    if(s.e.stage!=='warning'){
     const unit=pickup(s);
     focus.push([s.policeX,s.y-167*s.dir],[unit.x-28*s.dir,unit.y-34*s.dir],[unit.x,unit.y])
    }
   }
   if(s.route)actors.push({x:s.x,y:s.y,range:560,draw:()=>streetResponse(ctx,s,t,null,null,night&&(world63OwnerPlay||world63ReadOnly))});
   else streetResponse(ctx,s,t,actors,s===scene?focus:null,night&&(world63OwnerPlay||world63ReadOnly))
  }
  if(!scene&&!car&&!cab&&!bridgeRide&&!sports.active()){
   for(const item of actors){
    if(!item.long||!coversPerson(item.x-x,item.y-y,yawAngle,item.rx,item.ry,item.occlusionHeight??62))continue;
    const paint=item.draw;
    item.draw=()=>{if(pedestrianPainted)occluded=true;paint()}
   }
  }
  if(rebuilt&&!indoor())for(const tile of blocks){
   const shaft=tile.airfieldShaft;
   if(shaft){
    const [u,v,w,h]=shaft.rect;
    actors.push({x:u+w/2,y:v+h,range:Math.max(w,h)+120,draw:()=>rebuilt.drawAirShaft(ctx,shaft)});
   }
  }
  if(railLayers.length)beneathTracks(actors,railLayers);
  if(coastService&&!indoor()){
   for(let k=actors.length-1;k>=0;k--)if(coastSea(actors[k].x,actors[k].y))actors.splice(k,1);
   const boat=coastService.at(society?.trafficTime());
   if(boat&&boat.x>cam.left-100&&boat.x<cam.right+100&&boat.y>cam.top-100&&boat.y<cam.bottom+100){
    coastRendered={...boat,paintedAt:t};
    // Existing gated public ferry artwork in this paint only. No route,
    // port, passenger, ticket, registration or voyage identity is copied.
    const civilFerryVisual={x:boat.x,y:boat.y,angle:boat.angle,color:'#368877',painted:false};
    actors.push({x:boat.x,y:boat.y,civilFerryVisual,draw:()=>{
     transitVehicle(ctx,boat.x,boat.y,boat.angle,'渡轮','#368877',t);civilFerryVisual.painted=true
    }});
   }
  }
  // The same outdoor actors painted here supply next movement's tram hulls.
  // No rail-wide wall, own cab obstacle, or collision record/health mutation.
  if(world63OwnerPlay&&!indoor()&&!drawingLandscape)for(const actor of actors){
   const body=actor.tramBody;
   if(body&&Math.abs(body.x-x)<=body.halfLength+200&&Math.abs(body.y-y)<=200)roadBodies.push(body);
  }
  if(world63OwnerPlay&&!indoor()&&!drawingLandscape)pedestrianRoadFramePending=false;
  if(!yawAngle)for(const actor of actors.sort((p,q)=>p.y-q.y))actor.draw();
  if(yawAngle){
   for(const tile of blocks)if(tile.avenue?.bridge)
    actors.push({x:tile.x+242,y:tile.y+390,range:360,draw:()=>footbridge(ctx,tile)});
   const extra=new Set(blocks);
   // Include the bases of tall buildings below the screen in camera space.
   const edge=cam.skyline;
   for(let j=row(Math.max(world.top,edge.top));j<=row(edge.bottom)&&j<deep;j++)
    for(let i=column(Math.max(0,edge.left));i<=column(edge.right)&&i<across;i++){
     const b=world.at(i*width,originY(j));if(b)extra.add(b)
    }
   faces=orbitDraw(ctx,extra,cam,x,y,nightMix,w,h,actors,t)
  }else if(blocks.length){
   const fringe=blocks.filter(tile=>tile.y+560+tile.dy>=(h-oy)/scale-1)
    .flatMap(tile=>{
     const out=[];
     for(let depth=0;depth<skylineReach;depth+=720){
      const b=world.at(tile.x,tile.y+560+tile.dy+depth);
      if(b?.towers)out.push(b)
     }
     return out
    });
   for(const tile of [...new Set([...blocks,...fringe])])for(const lot of tile.towers||[]){
    const u=tile.x+lot.u,v=tile.y+lot.v;
    if(u+205<cam.left||u-157>cam.right||v+14<cam.top||v-towerExtent(lot)>cam.bottom)continue;
    drawElevation(ctx,tile,lot,x,y,night,nav&&street[nav],focus,fadeBuildings)
   }
  }

  for(const drawTag of peerTags)drawTag();
  if(!scene)armory.field.drawAir(ctx,combat.reduced);
  canvas.dataset.streetCases=scenes.length;
  if(npcVisualScene)npcTrafficFrame={...npcVisualScene,bodies:nextNpcBodies,fringeBodies:nextNpcFringeBodies};
  canvas.dataset.occluded=String(occluded);

  if(!indoor()&&nightMix>0){
    ctx.save();ctx.globalAlpha=nightMix;ctx.fillStyle='#1523548c';ctx.fillRect(cam.left,cam.top,cam.right-cam.left,cam.bottom-cam.top);
    ctx.globalCompositeOperation='screen';
    function light(X,Y,radius,amber='#ffdb75cc'){
      const glow=ctx.createRadialGradient(X,Y,4,X,Y,radius);
      glow.addColorStop(0,amber);glow.addColorStop(1,'#ffd36b00');
      ctx.fillStyle=glow;ctx.fillRect(X-radius,Y-radius,radius*2,radius*2)
    }
    const atHeight=(u,v,z,r)=>{const [i,j]=screenLift(yawAngle,z);light(u-i,v-j,r)};
    for(const tile of blocks){
      for(const p of tile.streetLights??[]){
       const u=tile.x+p.x,v=tile.y+p.y;
       const {ground,bulb}=streetLightPoints(p,u,v,yawAngle);
       light(...ground,p.reach,'#ffdb7594');
       light(...bulb,33)
      }
      if(yawAngle){
       if(!tile.key){
        for(const [u,v,z] of [[106,170,40],[214,170,40],[302,142,35],[561,175,36],[717,175,36],[191,491,101],[641,491,103]])
         atHeight(tile.x+u,tile.y+v,z,56)
       }else{
        for(const lot of tile.lots)if(lot.use){
         if(lot.measured){atHeight(...lot.measured.threshold,36,58);continue}
         const u=tile.x+lot.u,v=tile.y+lot.v;
         if(tile.center&&lot===tile.lots[0])atHeight(u,v,226,98);
         if(Math.cos(yawAngle)>0)atHeight(u,v,34,62);
         else{
          const depth=lot.tower?98:Math.min(87,lot.h*.57);
          atHeight(u,v-depth,37,45)
         }
        }
        if(tile.avenue&&!tile.streetLights)for(const u of [28,345,487,810])for(const v of [253,548])atHeight(tile.x+u,tile.y+v,49,61)
       }
       continue
      }
      if(!tile.key){
        for(const [u,v] of [[106,130],[214,130],[302,107],[561,139],[717,139],[191,390],[641,388]])light(tile.x+u,tile.y+v,70);
      }else if(tile.lake){
        for(const [u,v] of Object.values(tile.stops))light(u,v-26,78)
      }else{
        if(!tile.streetLights)light(tile.x+526,tile.y+tile.dy+155,112);
        for(const lot of tile.lots)if(lot.use){
          if(lot.measured){light(...lot.measured.threshold,58);continue}
          const X=tile.x+lot.u,Y=tile.y+lot.v;
          if(lot.tower&&[...blocks].some(z=>z.y>tile.y&&z.towers?.some(l=>Math.abs(z.x+l.u-X)<l.w/2&&(towerExtent(l)-150)>z.y+l.v-Y)))continue;
          light(X,Y-19,lot.tower?48:72);
          if(tile.center&&lot===tile.lots[0])light(X,Y-226,98);
          for(const side of [-1,1])light(X+side*(lot.w/4+12),Y-38,44)
        }
      }
    }

    ctx.restore()
  }
  if(world63OwnerPlay&&!indoor()&&!scene)drawBusSigns(ctx,cam,scale,occluded?77+(bridgeRide?bridgePoint(bridgeRide.tile,bridgeRide.f).lift:jumpHeight(t)):null);
  canvas.dataset.speech=speech(ctx,talking,cam,x,y,w,h,d).join(' / ');
  if(scene){
   if(!yawAngle)for(const tile of blocks)if(tile.avenue?.bridge)footbridge(ctx,tile);
   return
  }
  if(!yawAngle)for(const tile of blocks)if(tile.avenue?.bridge)footbridge(ctx,tile);
  if(!cab&&!indoor()){
   const tile=world.at(x,y),city=tile.place?.area?.city??tile.place?.city??(x<4000&&Math.abs(y)<4000?0:-1);
   // Rain and fog share the accepted motion sample. A missing clock cannot drive them.
   const weatherTime=world63OwnerPlay||world63ReadOnly?(Number.isFinite(ambientTime)?ambientTime:0):t;
   weatherLayer(ctx,weather[city]?.sky,weatherTime,w,h,d)
  }
  if(selectedExteriorCue)drawSelectedMapCue(ctx,...selectedExteriorCue);
  if(bridgeRide||sports.active())drawPlayer();
  if(perspective){
   const policePeople=[
    ...patrols.map((c,index)=>{
     const officer=clearPolicePose(officerAt(c,now));
     const leadId=c.leadId||('police-lead-'+(c.id??c.number??index));
     const visual=policeVisualById.get(leadId)||policeOfficerVisual({officer,id:leadId,index,t,now,player:{x,y},persist:combatStateFor(leadId),shot:combat.shots.get(leadId),caseFile:c,lead:true});
     return policePerspectivePerson(officer,visual);
    }),
    ...livePoliceUnits.filter(unit=>!unit.cruiser).map((unit,index)=>{
     const pose=clearPolicePose(unit);
     const visual=policeVisualById.get(unit.id)||policeOfficerVisual({officer:unit,id:unit.id,index,t,now,player:{x,y},persist:combatStateFor(unit.id)||unit,shot:combat.shots.get(unit.id),caseFile:policeCase,lead:!!unit.lead});
     return policePerspectivePerson(pose,visual);
    })
   ];
   const eyeCrowd=eyeReactions?.size?crowd.map(p=>eyeReactions.get(p)??p):crowd;
   const people=[...eyeCrowd,...players.filter(p=>!p.vehicle),...policePeople];
   for(const [i,[u,v]] of (inStore()?shopStaff:inMetro()?metroRidersAt(roomKey()):[]).entries())
    people.push({x:u,y:v,color:['#3e7561','#88664c','#5d6694'][i%3]});
   const props=[];
   for(const o of data?.lostObjects||[])if(o.room===place)props.push({...propPose(o,'parcel:'+o.number),draw:brush=>parcel(brush,o.firm%12)});
   for(const o of data?.armoryDrops||[])if(o.room===place&&o.expires>now)
    props.push({...propPose(o,'drop:'+o.key),draw:brush=>armory.groundItem(brush,o.item)});
   // Reuse the exact current overhead/traffic rule, including an all-red
   // synchronization wait. The eye view must never run another clock.
   const signalAt=tile=>{
    const node=installation(tile);
    if(!node?.signal)return null;
    return (rules.get(tile)??streetInstruction(node,streetEventsNow,roadTime)).lights;
   };
   const civilTrams=world63OwnerPlay&&!indoor()&&!drawingLandscape?actors.flatMap(actor=>{
    const v=actor.civilTramVisual;return v?.painted&&!v.gradeMasked&&actor.tramBody===v.body?[v]:[]
   }):[];
   const civilFerries=coastPilotEnabled&&coastService&&!indoor()&&!drawingLandscape?actors.flatMap(actor=>{
    const q=actor.civilFerryVisual;return q?.painted?[q]:[]
   }):[];
   const modelPaint=perspective.frame({x,y,room:place,world,people,props,streetModels:perspectiveStreetModels,streetModelsHistorical:perspectiveStreetModelsHistorical,signalAt,civilTrams,civilFerries,civilRoadVehicles:visibleRoadScenes.concat(civilEyeAmbient),civilRoadLowBeam:night&&(world63OwnerPlay||world63ReadOnly),civilRoadExtras:civilEyeExtras,civilRailBridge:railLayers.flatMap(q=>q.eyeBridge||[]),item:armory.held(),aiming:armory.aiming(),shot:combat.shots.get(alias),hit:ownHit,night,nightMix,t});
   if(rebuilt?.population&&Number.isSafeInteger(modelPaint?.sealedStreetCount)){
    rebuilt.population.rendered(modelPaint.sealedStreetCount);canvas.dataset.sealedStreetCount=String(modelPaint.sealedStreetCount);
    canvas.dataset.streetArtworkModelCount=String(modelPaint.streetArtworkModelCount);
   }
  }
  armory.finishFrame(canvas);
  const hurt=playerImpact||data?.me;
  if(hurt&&((hurt.health??100)<100||hurt.combatKnockdown||hurt.combatRecoverAt>0||(ownHit?.damage&&ownHit.age<650)||playerImpact)){
   const flash=$('playerHitFlash');
   if(flash){
    flash.hidden=false;
    flash.dataset.level=(hurt.health??100)<=40||hurt.combatKnockdown?'heavy':'light';
    // Local vehicle hits use performance time. Formal injuries use the
    // verified scene sample, never the age of the last persisted world tick.
    const current=performance.now(),due=hurt.combatRecoverAt??hurt.combatKnockdown?.until;
    const clock=playerImpact?null:combatClock;
    const timed=Number.isSafeInteger(due)&&due>0&&(playerImpact||!hurt.incident&&
     (hurt.combatInjuredAt==null||Number.isSafeInteger(hurt.combatInjuredAt)&&
      hurt.combatInjuredAt>=0&&hurt.combatInjuredAt<=due));
    const readKey=timed&&clock?society.visualReturnScope()+'@'+due:null;
    if(readKey&&readKey!==injuryReadKey){
     injuryReadKey=readKey;injuryReadCount=0;injuryReadAfter=0;
    }
    const remainingMs=playerImpact?due-current:!world63OwnerPlay?(due-data.now)/50:
     timed&&clock&&!clock.paused&&clock.rate>0?(due-clock.world)/clock.rate:NaN;
    const remain=Number.isFinite(remainingMs)?Math.max(0,Math.ceil(remainingMs/1000)):0;
    const injury=playerImpact?hurt.injury:hurt.sceneCondition?.injury;
    const caption=hurt.combatKnockdown?'倒地':injury==='major'?'重伤':injury==='minor'?'轻伤':'';
    const bar=$('world63Condition');
    const duplicate=!playerImpact&&caption&&bar&&!bar.hidden&&bar.textContent.includes(caption);
    const duration=remain>=60?Math.floor(remain/60)+'分'+String(remain%60).padStart(2,'0')+'秒':remain+'秒';
    const detail=remain?duration+'后恢复':timed&&clock?.paused?'恢复暂停':
     readKey&&remainingMs<=0?(injuryReadCount<2?'正在确认恢复':''):'';
    const line=[duplicate?'':caption,detail].filter(Boolean).join(' · ');
    if(readKey&&injuryReadCount<2&&!clock.paused&&remainingMs<=0&&current>=injuryReadAfter&&
       society.developmentOrderReady()&&society.tradeSnapshot()===data){
     injuryReadCount++;injuryReadAfter=current+5000;
     void society.compete()?.catch(()=>{});
    }
    if(flash.textContent!==line)flash.textContent=line;
   }
  }else if($('playerHitFlash'))$('playerHitFlash').hidden=true;
  armory.drawReticle(ctx,cam,x,y,w,h,d);
  // A location cue remains visible when the body is behind a passing vehicle.
  if(!cab&&!car&&!sports.active()&&!manualLakeFooting()){
   const lift=bridgeRide?bridgePoint(bridgeRide.tile,bridgeRide.f).lift:jumpHeight(t);
   ctx.save();ctx.translate(x,y);stand(ctx);ctx.translate(0,-lift);
   if(occluded){
    // Mark the position above the vehicle. Never redraw a second body on its roof.
    ctx.translate(0,-18);ctx.fillStyle='#195c9e';ctx.strokeStyle='#fff8dc';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,-59,11,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff8dc';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText('我',0,-55)
   }
   const profile=data?.avatar;
   ctx.translate(0,32-crown(profile,society?.unit()!=null));
   if(showHeights&&profile&&!occluded&&!assembly?.joined)heightLabel(profile,-58,'#245a92');
   ctx.beginPath();ctx.moveTo(-6,-46);ctx.lineTo(6,-46);ctx.lineTo(0,-39);ctx.closePath();
   ctx.fillStyle='#2366b6';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();ctx.restore()
  }
}
function heightLabel(profile,top,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-24,top-8,48,16,7);ctx.fill();
 ctx.textAlign='center';ctx.fillStyle='#fff8dc';ctx.font='bold 11px system-ui';
 ctx.fillText(profile.height+' cm',0,top+4)
}
const stickEl=$('stick'),quick=$('quick');
quick.onclick=()=>{
 const stage=$('incident').dataset.stage;
 if(!$('incident').hidden){
  if(['warning','driving','lastCall'].includes(stage))$('incidentChoices').querySelector('button')?.click();
  return
 }
 if(!paused())interact(true)
};
function pad(){
 const stage=$('incident').hidden?'':$('incident').dataset.stage;
 const rail=stage==='driving'||stage==='lastCall',warning=stage==='warning';
 const show=!stage||warning||rail;
 if(!show&&stickPointer!==null)release();
 $('everyday').hidden=!!(car||cab||stage);
 stickEl.hidden=!show;$('thumb').hidden=!show||document.body.classList.contains('combat-armed');
 const lever=$('lever');lever.hidden=!(cab||rail||warning);
 if(!lever.hidden){
  const power=rail&&$('incidentChoices').querySelector('[data-power]');
  const hint=warning?'下拉收手':cab?'上推牵引 · 下拉制动':
    !power?'下拉停车':power.disabled?'牵引中 · 下拉停车':'上推牵引 · 下拉停车';
  if(lever.textContent!==hint)lever.textContent=hint
 }
 const byStall=marketHere(),rally=nearbyAssembly();
 streetInspectionAction($('action'),near());
 if(silverRide){quick.disabled=true;if(quick.textContent!=='乘车中')quick.textContent='乘车中';return}
 const label=!stage&&$('action').dataset.roadCheck?'查看情况':rally?'集会':byStall?'摊位':warning?'收手':rail?'停车':car?'下车':bridgeRide?'折返':$('action').dataset.silverPlatform&&!$('action').disabled?'候车':$('action').dataset.roadInspection==='1'&&!$('action').disabled?(nearbyPerson?'互动':'查看车辆'):nearbyPerson?'交谈':'互动';
 if(quick.textContent!==label)quick.textContent=label;
 const exit=!!car&&!stage&&label==='下车'&&!path.length&&!registeredDriveGap&&
  !registeredDepartureAwaitingCurrent()&&$('action').textContent==='停车下车';
 $('vehicle').toggleAttribute('data-car-exit',exit&&$('vehicle').textContent==='下车');
 quick.toggleAttribute('data-car-exit',exit);
 $('action').toggleAttribute('data-car-exit',exit);
 quick.disabled=!passage&&!(rally||byStall||warning||rail||bridgeRide||nearbyPerson||!$('action').disabled&&!path.length)
}
let leverChoice='';
function leverInput(v){
 const stage=$('incident').dataset.stage;
 if($('incident').hidden||!['warning','driving','lastCall'].includes(stage))return false;
 if(v>.64&&leverChoice!=='stop'){leverChoice='stop';quick.click()}
 else if(v<-.64&&stage==='driving'&&!leverChoice){
  const power=$('incidentChoices').querySelector('[data-power]');
  if(power&&!power.disabled){leverChoice='power';power.click()}
 }
 return true
}
function release(){if(stickPointer!==null&&car)streetTransmission.reset();leverChoice='';stickPointer=null;stickPressLayout=null;stick=[0,0];stickEl.firstElementChild.style.transform=''}
let stickPressLayout=null;
function stickLayoutNow(){
 const rect=stickEl.getBoundingClientRect(),geometry=readStickGeometry(stickEl);
 return {x:rect.left+geometry.radius,y:rect.top+geometry.radius,geometry}
}
function stickLayoutDisplaced(from,to){
 return Math.hypot(to.x-from.x,to.y-from.y)>from.geometry.deadzone||
        Math.abs(to.geometry.size-from.geometry.size)>4
}
function releaseDisplacedStick(){
 // Before the HUD initializes there is no held pointer. Small reflows keep
 // the original physical centre, but a stale layout must never manufacture
 // a movement direction. Drop only that gesture, not a route or travel mode.
 if(stickPointer===null||!stickPressLayout||!stickLayoutDisplaced(stickPressLayout,stickLayoutNow()))return;
 const id=stickPointer;release();
 try{if(stickEl.hasPointerCapture?.(id))stickEl.releasePointerCapture(id)}catch{}
 rememberStreetView(true)
}
function clearInput(){resetDriverSamples();brakePointer=null;streetControlBrake=false;cab?.stop();gear?.release();release();down.clear()}
function joystick(e){
  if(stickPointer!==e.pointerId)return;
  stickViewport.sync();
  if(stickPointer!==e.pointerId||!stickPressLayout)return;
  const {x:cx,y:cy,geometry}=stickPressLayout;
  const next=stickFromDelta(e.clientX-cx,e.clientY-cy,geometry);
  stick=[next.x,next.y];
  leverInput(stick[1]);
  const travel=readStickGeometry(stickEl).visualTravel;
  stickEl.firstElementChild.style.transform='translate('+next.x*travel+'px,'+next.y*travel+'px)'
}
stickEl.onpointerdown=e=>{
 if(!mapEntryPainted||stickPointer!==null)return;
 const pressedLayout=stickLayoutNow();stickViewport.sync();
 if(stickLayoutDisplaced(pressedLayout,stickLayoutNow()))return;
 try{
  stickEl.setPointerCapture(e.pointerId);
  // A pointer may have become inactive before the pending capture took
  // effect. Only a real capture can own continuously held movement.
  if(typeof stickEl.hasPointerCapture==='function'&&!stickEl.hasPointerCapture(e.pointerId))return
 }catch{return}
 stickPointer=e.pointerId;stickPressLayout=pressedLayout;joystick(e)
};
stickEl.onpointermove=joystick;
stickEl.onpointerup=stickEl.onpointercancel=stickEl.onlostpointercapture=e=>{if(e.pointerId===stickPointer){release();rememberStreetView(true)}};
// Follow the resident's route, without moving the resident to the player.
let watching=null,nextWalk=0,autoWalk=false,watchedRoom;
function watchResident(p){
 watching=p;watchedRoom=null;autoWalk=true;nextWalk=0;stop();clearInput();
 if(modal.open)modal.close();
}
function stopWatching(){
 watching=null;autoWalk=false;stop();$('walkingWith').hidden=true;
}
$('stopWatching').onclick=stopWatching;
$('resumeWalk').onclick=()=>{
 if(autoWalk)stop();
 autoWalk=!autoWalk;nextWalk=0;
};
async function socialAction(cmd){
 await online.refresh();
 const result=await society.compete(cmd);
 if(result?.me){
  if(result.me.letter&&cmd.op==='promise')watchResident(identity(result.me.letter.to));
  if(cmd.op==='deliver'||cmd.op==='withdraw')stopWatching();
  if(result.me.outing&&cmd.op==='walk')watchResident(identity(result.me.outing.id));
  if(['leave','arrive'].includes(cmd.op))stopWatching();
  tell(result.me.history[0]);
 }
 return result;
}
$('walkingAction').onclick=async()=>{
 const outing=society.tradeSnapshot()?.me.outing;
 const letter=society.tradeSnapshot()?.me.letter;
 if($('walkingAction').dataset.op==='deliver'&&letter){
  const result=await socialAction({type:'outing',op:'deliver',resident:letter.to});
  if(!result?.me)tell(result?.error||'正在同步，请稍等');
  return
 }
 if(!outing)return;
 const response=await socialAction({type:'outing',op:$('walkingAction').dataset.op,resident:outing.id});
 if(!response?.me)tell(response?.error||'正在同步，请稍等');
};
function changes(){
 return {...society?.tradeSnapshot()?.routines,...online?.routines()};
}
function updateWalk(t){
 if(!watching||t<nextWalk)return;
 nextWalk=t+280;
 if(!society?.live()||inDetention()||car||cab){stopWatching();return}
 const now=society.npcWorldTime(),data=society.tradeSnapshot();
 if(!Number.isFinite(now))return;
 const q=locate(world,watching,now,companyList,changes(),false,world63OwnerPlay||world63ReadOnly);
 if(!q){stopWatching();tell('对方现在不方便见面。');return}
 // Fetch the settled receipt or family response once when a watched
 // employee arrives, without waiting for the general 30-second refresh.
 if(watchedRoom!==q.room){
  watchedRoom=q.room;
  if(q.worker&&q.room!=='street'&&!paused())society.refreshResidents();
 }
 const panel=$('walkingWith'),join=data.me.outing;
 panel.hidden=false;
 const same=q.room===roomKey();
 const [tx,ty]=same?[q.x,q.y]:indoor()?pois().exit:q.door;
 const d=Math.hypot(tx-x,ty-y);
 const label=$('walkLabel');
 label.textContent=q.name+' · '+q.activity+' → '+q.destination;
 const action=$('walkingAction');
 action.hidden=join?.id!==q.id||now>=join.until;
 if(!action.hidden){
  const arrived=now>=join.after&&same&&q.room===join.entrance&&d<125&&(q.room!=='street'||Math.hypot(x-join.door[0],y-join.door[1])<65);
  action.dataset.op=arrived?'arrive':'leave';
  action.textContent=arrived?'到了，打招呼':'提前道别';
 }
 if(data.me.letter?.to===q.id){
  label.textContent='给'+q.name+'带话 · '+q.activity+' → '+q.destination;
  action.hidden=!same||d>135;
  action.dataset.op='deliver';action.textContent='转告口信'
 }
 $('resumeWalk').textContent=autoWalk?'停步':'跟上';
 if(paused()||!autoWalk||bridgeRide||path.length)return;
 if(d>3000){stopWatching();tell('距离太远，结束跟随。');return}
 if(same&&d<=47)return;
 if(!same&&d<=18){
  const key=indoor()?'exit':q.room.split(':')[0];
  if(near()===key)interact();
  return;
 }
 const next=route(tx,ty);
 if(next.length){
  path=same&&next.length>3?next.slice(0,-3):next;
  nav='';refresh();
 }else autoWalk=false;
}
function routineOptions(p){
 const data=society.tradeSnapshot(),bond=data.me.streetBonds?.[p.id];
 const menu=$('rides');
 const info=document.createElement('div');
 info.className='strollInfo';
 info.textContent=(bond?bond.memory+' · 交情 '+bond.trust:'初次见面')+'\n'+p.reply+(p.recent?'\n近况 · '+p.recent:'');
 menu.prepend(info);
 menu.append(button('跟着走',()=>watchResident(identity(p.id))));
 const nearby=Math.hypot(p.x-x,p.y-y)<155;
 if(!nearby){info.textContent+='\n走近后可以一起吃饭或聊天。';return}
 const add=(label,op,fields={})=>menu.append(button(label,async e=>{
  const b=e.currentTarget;b.disabled=true;
  const result=await socialAction({type:'outing',op,resident:p.id,...fields});
  if(result?.me){modal.close();return}
  $('body').textContent=result?.error||'正在同步，请稍等';b.disabled=false;
 }));
 add('记下这次见闻','observe');
 const offer=streetInvite(p,data.me,society.sceneTime());
 if(offer){
  info.textContent+='\n'+p.name+'问「'+offer.line+'」';
  add('好，一起'+hobbies[offer.index].action,'respond',{index:offer.index,until:offer.until,reply:'accept'});
  add('今天不约了','respond',{index:offer.index,until:offer.until,reply:'decline'})
 }
 const letter=errandChoice(data.me,p,data.now);
 if(letter){
  if(letter.line)info.textContent+='\n想捎句话 · '+letter.line;
  add(letter.label,letter.op)
 }
 if(!indoor()&&!data.me.outing)add('陪你去'+p.destination,'walk');
 add('停下来聊聊','chat');
 for(const {label,index} of availableTopics(bond))add(label,'topic',{index});
 const interest=favorite(p.seed);
 info.textContent+='\n爱好 · '+hobbies[interest].name+(bond?.souvenir&&bond.memory!==bond.souvenir?' · '+bond.souvenir:'');
 add((p.hobby===interest?'加入':'约对方一起')+hobbies[interest].action,'hobby',{index:interest});
 const shop=data.firms.map((f,vendor)=>({f,vendor})).filter(({f})=>f.city===p.city&&f.sector===6&&f.open&&!f.sealed&&f.stock>0)
  .sort((a,b)=>b.f.stock-a.f.stock||a.vendor-b.vendor)[0];
 if(data.me.servings)add('分给对方一份餐点 · 还剩 '+data.me.servings+' 份','share');
 if(shop)add('请吃面包 · '+shop.f.price+' 元','meal',{vendor:shop.vendor,price:shop.f.price});
 if(bond?.trust<0)add('向对方道歉','sorry');
}

function greet(p){
  if(!interactiveNpc(p))return;
  stop();clearInput();
  const avatar=p.avatar||residentProfile(p.id,society.residentAgeTime(),p.child,p.schoolStage);
  const title=$('title');
  title.textContent=p.name+' · '+p.job;
  const portrait=document.createElement('canvas');
  portrait.className='streetPortrait';portrait.width=144;portrait.height=180;
  const brush=portrait.getContext('2d');
  brush.translate(72,159);brush.scale(3,3);
  figure(brush,0,0,p.color,0,p.hat,0,{...p,gesture:null,avatar});
  const info=document.createElement('small');
  info.textContent=profileLine(avatar).replace(' 岁 · ',' 岁\n');
  title.prepend(portrait);title.append(info);
  let greeting=p.greeting;
  $('body').textContent=greeting;
  $('visit').hidden=true;$('visit').removeAttribute('href');
  const ask=document.createElement('button');
  ask.textContent=p.witness?'你还好吗？':'附近有什么好去处？';
  ask.onclick=()=>{$('body').textContent=p.witness?'谢谢关心。我先缓一缓，等会儿再忙自己的事。':p.reply;ask.hidden=true};
  $('rides').replaceChildren(ask);
  if(world63OwnerPlay&&p.activity&&!p.witness){
   const scope=society?.visualReturnScope();
   const reply=()=>scope&&scope===society?.visualReturnScope()&&society.live()&&!document.hidden&&
    !society.sessionRejected()&&!car&&!cab&&!passage&&!bridgeRide&&!silverRide&&!coastRide&&!cycleRide&&!inDetention()
    ?nearbyRoutineReply(world,p,society.npcWorldTime(),companyList,changes(),{room:roomKey(),x,y}):null;
   if(reply()){
    greeting='你好，有什么事吗？';$('body').textContent=greeting;
    const routeAsk=button('你正要去哪儿？',()=>{
     if(!modal.open||!$('rides').contains(routeAsk))return;
     const line=reply();
     $('body').textContent=line||'对方已不在能交谈的距离。';
     if(!line)routeAsk.remove();
    });
    $('rides').append(routeAsk);
   }
  }
  if(world63OwnerPlay&&p.purpose&&p.origin&&p.destination&&!p.witness){
   const detail=document.createElement('div');
   detail.className='strollInfo';
   detail.textContent=p.phase+' · '+(p.origin===p.destination?p.destination:p.origin+' → '+p.destination);
   $('rides').append(detail)
  }
  if(p.vendor!=null)$('rides').prepend(button('看看摊上的菜',()=>{
   modal.close();society.open(p.city,10,undefined,5,p.vendor)
  }));
  const level=(book.contacts[p.id]?.level||0)+(society?.tradeSnapshot()?.me.armory?.witnesses?.[p.id]?.trust||0);
  if(level)$('body').textContent='又见面了！'+greeting+' · 交情 '+level;
  $('rides').append(button('自由动作',()=>daily.gestures(p)));
  if(p.activity&&society.live()){
   if(society.tradeSnapshot().me.streetBonds?.[p.id]?.trust>0&&!indoor())$('body').textContent='又见面了。要一起去'+p.destination+'吗？';
   routineOptions(p);
  }
  if(!indoor()||p.id.startsWith("civic-"))social(p);
  if(book.flowers>0)$('rides').append(button('送花 ×'+book.flowers,e=>{
    if(!book.flowers)return;book.flowers--;gear?.reconcile();const affinity=remember(p,2);e.currentTarget.disabled=true;
    $('body').textContent='谢谢你的花！ · 交情 '+affinity
  }));
  modal.showModal()
}
// A long press disambiguates overlapping roofs without flattening the skyline.
let parcelPress,pickingDestination=false,mapPickSearch=null,mapPickPress=null;
// A native click is still generated after a short touch or mouse drag. Track
// that pointer independently of the long-press menu and the pinch timer.
// Only ordinary navigation/selection consumes this guard.
let ordinaryMapPress=null,ordinaryMapRelease=null;
canvas.addEventListener('pointerdown',e=>{
 if(e.isPrimary&&e.button===0){
  ordinaryMapPress={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false};
  ordinaryMapRelease=null
 }else if(ordinaryMapPress&&e.pointerType==='touch')ordinaryMapPress.dragged=true
});
const ordinaryMapMoved=e=>ordinaryMapPress?.id===e.pointerId&&
 Math.hypot(e.clientX-ordinaryMapPress.x,e.clientY-ordinaryMapPress.y)>9;
canvas.addEventListener('pointermove',e=>{if(ordinaryMapMoved(e))ordinaryMapPress.dragged=true});
function finishOrdinaryMapPress(e,cancelled=false){
 if(ordinaryMapPress?.id!==e.pointerId)return;
 ordinaryMapRelease={id:e.pointerId,blocked:cancelled||ordinaryMapPress.dragged||ordinaryMapMoved(e)};
 ordinaryMapPress=null
}
canvas.addEventListener('pointerup',e=>finishOrdinaryMapPress(e));
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>finishOrdinaryMapPress(e,true));
function ordinaryMapTapAllowed(e){
 // An accessibility/programmatic click is not a dragged pointer.
 if(e.detail===0)return true;
 const release=ordinaryMapRelease;
 return !release||!release.blocked||e.pointerId>0&&e.pointerId!==release.id
}
function restoreMapPickStatus(pick){
 const status=$('status');
 if(pick&&status.textContent===pick.hint)status.textContent=pick.priorStatus;
}
const mapPickStreetScene=()=>!indoor()&&!rebuilt?.inside()&&!car&&!cab&&!cycleRide&&!passage&&
 !silverRide&&!streetTramRide&&!coastRide&&!bridgeRide&&!trainRide&&!roadTrip;
function retireMapPickOutsideStreet(){
 // Only a committed scene/vehicle state retires the temporary map picker.
 // An ordinary modal or a refused door does not revoke a pending selection.
 if(!pickingDestination||mapPickStreetScene())return;
 restoreMapPickStatus(mapPickSearch);
 pickingDestination=false;mapPickSearch=null;mapPickPress=null;
}
document.addEventListener('pointerdown',e=>{
 if(pickingDestination&&e.target!==canvas)mapPickPress=null
},true);
canvas.addEventListener('pointerdown',e=>{
 if(pickingDestination)mapPickPress=e.isPrimary&&e.button===0?e.pointerId:null;
 if(silverRide||coastRide||streetTramRide)return;
 parcelPress=!pickingDestination&&e.isPrimary&&e.button===0&&!indoor()&&!car&&!cab&&!paused()?
  {x:e.clientX,y:e.clientY,id:e.pointerId,start:e.timeStamp}:null
});
canvas.addEventListener('pointermove',e=>{
 if(parcelPress&&Math.hypot(e.clientX-parcelPress.x,e.clientY-parcelPress.y)>9)parcelPress=null
});
canvas.addEventListener('pointercancel',e=>{parcelPress=null;if(mapPickPress===e.pointerId)mapPickPress=null});
canvas.addEventListener('contextmenu',e=>{if(parcelPress)e.preventDefault()});
canvas.addEventListener('pointerup',e=>{
 const press=parcelPress;
 parcelPress=null;
 if(!press||e.pointerId!==press.id||e.timeStamp-press.start<480||performance.now()<blockTap||
    indoor()||car||cab||paused()||armory.aiming()||bridgeRide)return;
 const rect=canvas.getBoundingClientRect();
 const stack=hitFace(faces,(e.clientX-rect.left-cam.sx)/cam.scale,
  (e.clientY-rect.top-cam.sy)/cam.scale,true).filter(id=>street[id]);
 if(stack.length<2)return;
 blockTap=performance.now()+450;
 clearInput();
 $('title').textContent='要去哪一栋？';
 $('body').textContent='按从近到远的顺序排列。选好后步行到门口。';
 $('visit').hidden=true;$('visit').removeAttribute('href');
 $('rides').replaceChildren(...stack.map(id=>button(locNames[id]||street[id][2],()=>{
  modal.close();if(autoTrip&&!cancelAutoTrip())return;plan(id)
 })));
 modal.showModal()
});
canvas.onclick=e=>{
  retireMapPickOutsideStreet();
  const ordinaryTap=ordinaryMapTapAllowed(e);
  if(!ordinaryTap&&rebuilt?.inside())return;
  if(rebuilt?.canvasClick(e))return;
  if(paused()||cab||passage?.windowSide?.()||performance.now()<blockTap||pointers.size>1||
     flatTrainCabin()&&cam.a!==angle())return;
  if(car){
   // The pointer gesture already placed the sight or fired. The
   // synthetic click after pointerup must not steer to the trigger finger.
   if(!perspective&&drivingCannonId()&&armory.tapMode?.())return;
   if(ordinaryTap&&drivingCannonId()&&armory.canUse()&&!perspective){
    const rect=canvas.getBoundingClientRect();
    armory.choose(cam.point(e.clientX-rect.left,e.clientY-rect.top));
   }else tell('请先下车，再与街坊互动。');
   return
  }
  const rect=canvas.getBoundingClientRect(),i=e.clientX-rect.left,j=e.clientY-rect.top,[a,b]=cam.point(i,j);
  if(!pickingDestination&&armory.tapMode?.()){
   if(ordinaryTap&&(indoor()||perspective||rebuilt?.inside())){
    armory.choose([a,b]);dir=a>=x?1:-1
   }
   return
  }
  if(rebuilt&&!indoor()&&!pickingDestination){
   if(ordinaryTap&&!perspective&&!document.hidden&&!society?.sessionRejected()){
    const match=streetCards.filter(c=>c.world===world&&c.scope&&c.scope===society?.visualReturnScope()&&
     performance.now()-c.at>=0&&performance.now()-c.at<250&&Math.abs(i-c.screenX)<12*c.scale&&j<=c.screenY+4*c.scale&&j>=c.screenY-46*c.scale);
    if(match.length===1){
     const {p}=match[0];
     tell('关联居民 '+p.residentKey.slice(0,10).toUpperCase()+' · 模型路线 '+p.origin+' → '+p.destination);
     return
    }
   }
   const id=rebuilt.hit(a,b);
   if(id){if(!ordinaryTap)return;return near()===id&&!path.length?interact():plan(id)}
  }
  if(pickingDestination){
   // Closing Finder can expose the map while an old touch is still held.
   // A map choice must start on this canvas after the picker was armed.
   const pressed=mapPickPress;mapPickPress=null;
   if(!ordinaryTap||pressed===null||(e.pointerId>0&&e.pointerId!==pressed))return;
   if(!canPlanAtFeet())return;
   const tile=world.at(a,b);
   if(!tile){tell('这个点不在可导航地图上，请换一个地点。');return}
   const groundOnly=pickingDestination==='ground';
   const hit=groundOnly?null:hitFace(faces,(i-cam.sx)/cam.scale,(j-cam.sy)/cam.scale);
   const anchor=hit&&street[hit];
   const resolve=()=>mapPickDestination(a,b,hit,groundOnly,anchor);
   const selected=resolve();
   if(!selected){
    const warning=tile.network?.tunnel?unreachableDestinationCaption(anchor?.[2],'restricted'):groundOnly?'这个地面点不能步行到达。请另点街道、广场或岸边；不会自动移到附近。':hit?'没有核对到这栋建筑的安全入口，请改选附近可通行的街道。':'这里没有可用入口或通行道路。请改选建筑、路面，或用「只选地面」指定可走的空地。';
    if(mapPickSearch)mapPickSearch.hint=warning;
    tell(warning);return
   }
   pickingDestination=false;
   openDestinationFinder({selected:{...selected,id:groundOnly?'map-ground':hit||'map-marker'},resolve,mapPick:true});return
  }
  if(armory.holdingCombat?.()||armory.mapTapIntent?.()==='aim'){armory.choose([a,b]);if(a>=x)dir=1;else dir=-1;return}
  if(armory.aiming()){armory.choose([a,b]);if(armory.canUse())return}
  if(!ordinaryTap)return;
  let person,closest=Infinity;
  for(const p of crowd.filter(interactiveNpc)){
   const [u,v]=rotate(a-p.x,b-p.y,cam.a);
   const vertical=v*cam.pitch;
   if(Math.abs(u)>=14||vertical< -36||vertical>2)continue;
   const distance=u*u+(vertical+16)**2;
   if(distance<=closest){person=p;closest=distance}
  }
  if(person)return greet(person);
  const face=hitFace(faces,(i-cam.sx)/cam.scale,(j-cam.sy)/cam.scale);
  if(face&&street[face])return face===near()&&!path.length?interact():plan(face);
  if(!inside(a,b,[0,indoor()?0:world.top,indoor()?840:world.w-1,indoor()?560:world.h-world.top-1]))return;

  const k=Object.keys(indoor()?pois():world.at(a,b).stops).find(k=>inside(a,b,pois()[k][4])||Math.hypot(a-pois()[k][0],b-pois()[k][1])<24);
  if(inStore()&&inside(a,b,[621,240,45,70])){if(near()==='desk'&&!path.length)interact();else plan('desk');return}
  if(k&&k===near()&&!path.length)interact();else plan(k,a,b)
};
addEventListener('keydown',e=>{
  if(streetDetail?.open||motionModalActive())return;
  if(e.target===document.activeElement&&e.target.tagName==='SELECT'&&e.code.startsWith('Arrow'))return;
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='INPUT')return;
  if(rebuilt?.active()){
   if(['KeyQ','KeyC'].includes(e.code)){e.preventDefault();rebuilt.turn(e.code==='KeyQ'?-.18:.18);return}
   if(e.code==='Escape')rebuilt.cancel();
   if(['KeyF','KeyV','Space'].includes(e.code)){e.preventDefault();return}
  }
  if(perspective&&['KeyQ','KeyC'].includes(e.code)){
   e.preventDefault();if(!e.repeat)perspective.turn(e.code==='KeyQ'?-.36:.36);return;
  }
  if(canOrbit()&&['KeyQ','KeyC','KeyX'].includes(e.code)){
   e.preventDefault();if(!e.repeat)turn(e.code==='KeyX'?0:yaw+(e.code==='KeyQ'?-1:1));return
  }
  if(!e.repeat&&['Space','ArrowDown','KeyS','ArrowUp','KeyW'].includes(e.code)&&
    leverInput(['ArrowUp','KeyW'].includes(e.code)?-1:1)){e.preventDefault();return}
  if(pickingDestination&&e.code==='Escape'){
   if(document.querySelector('dialog:modal'))return; // Let the active native dialog close before handling map selection.
   e.preventDefault();pickingDestination=false;openDestinationFinder();return
  }
  if(paused())return;
  if(['Equal','NumpadAdd','Minus','NumpadSubtract','Digit0','Numpad0'].includes(e.code)){
   e.preventDefault();adjustZoom(e.code.endsWith('0')?1:zoom+(['Minus','NumpadSubtract'].includes(e.code)?-.12:.12));return
  }
  if(e.code==='KeyF'&&!e.repeat&&!car&&!cab){e.preventDefault();daily.gestures();return}
  if(cab){
   if(['Space','ArrowRight','ArrowLeft','ArrowDown','ArrowUp','KeyA','KeyS','KeyW','KeyD','KeyE','Escape'].includes(e.code)){
    e.preventDefault();if(!e.repeat)cab.key(e.code);down.add(e.code)
   }
   return
  }
  if(car&&!e.repeat){
   if(e.code==='KeyR')toggleReverse();
   if(e.code==='KeyL')cycleLamp();
   if(e.code==='KeyH')honk();
   if(e.code==='KeyF'&&!$('operate').hidden)operate(!operating);
   if(e.code==='KeyJ')toggleRamp();
   if(e.code==='KeyP')parkAssist()
  }
  if(!indoor()&&!e.repeat&&e.code==='KeyV'){
   if(world63OwnerPlay)useOfficialMapVehicleAction();else setCar(!car)
  }
  if(e.code==='Space'&&!indoor()&&((car&&world63OwnerPlay)||e.target.tagName!=='BUTTON')){
    e.preventDefault();if(car)down.add(e.code);else if(!e.repeat)jump()
  }
  if(['ShiftLeft','ShiftRight'].includes(e.code))down.add(e.code);
  if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact(true)}
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
   if(!e.repeat&&!down.has(e.code))directionAt=performance.now();
   e.preventDefault();down.add(e.code)
  }
  if(e.code==='Escape'){if(passage?.windowSide?.())passage.window(0);else{transitGuide?.cancel();stop()}}
});
addEventListener('keyup',e=>{
 if(down.delete(e.code)&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))rememberStreetView(true);
 if(stickPointer===null&&['Space','ArrowDown','KeyS','ArrowUp','KeyW'].includes(e.code))leverChoice=''
});
addEventListener('blur',clearInput);document.addEventListener('visibilitychange',clearInput);
if(world63OwnerPlay){
 const stopCycleInput=()=>{if(cycleRide)cycleRide.speed=0};
 addEventListener('blur',stopCycleInput);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCycleInput()});
}
let lastTrainFrame=0;
// Visual-only national resume with either official clock state. No presence
// payload, game transaction, interior entrance or transport state is restored.
const visualReturn=world63OwnerPlay&&!rebuilt?visualReturnMemory({storage:()=>localStorage,
 walkable:(a,b)=>!!world?.at(a,b)&&walkable(a,b,0)}):null;
let visualChanged=false,visualScope=null,lastSafeStreet=null,previousStreetMovement=false;
function stableStreetView(data){
 return !indoor()&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!silverRide&&!coastRide&&
  !data?.me?.incident&&!data?.me?.tram&&!data?.me?.metro2Journey&&!inCustody(data?.me?.armory?.case);
}
// Public district venues are generated lazily. A cold map has no venue
// entry until the official address block is materialized. Validate the
// last outdoor step against the door, including on subsequent reloads.
// A cold render cache can lack a known public venue. Resolve the saved
// street foot from the original city map; never synthesize a door or pose.
// undefined means "use the existing owner". null rejects a recognized venue.
function streetEntry(map, resolved, position=resolved.door.slice(0,2)) {
  const {tile,facing} = resolved;
  const clear = p => p.every(Number.isFinite) && map.at(...p)?.key === tile.key &&
    !blocker('street',...p,map,true) && pedestrianRoadPlace(tile,...p) !== 'road';
  const direction = {S:[0,1],N:[0,-1],W:[-1,0],E:[1,0]}[facing];
  if (!Array.isArray(direction) || !clear(position)) return null;
  const [dx,dy] = direction;
  // A connected pedestrian run, not a single unblocked pixel. Keep the
  // original door ID, collision footprint, and interaction radius.
  for (const [a,b] of [[dx,dy],[dy,-dx],[-dy,dx]]) {
    let reach = 0;
    while (reach < 24 && clear([position[0]+(reach+1)*a,position[1]+(reach+1)*b])) reach++;
    if (reach >= 18) return {room:'street',position,facing,approach:[position[0]+a*reach,position[1]+b*reach]};
  }
  return null;
}
function workplaceDoorApproach(map,id) {
  const ref = byDoor.get(id);
  if (!national || !ref || typeof map?.at !== 'function') return null;
  const tile = map.at(ref.i*width,originY(ref.j));
  const hits = tile?.lots?.filter(l => l.plotId === id), stop = tile?.stops?.[id];
  // When both lots are complete, the game can rebuild the whole frontage.
  // developmentEntrance is the pre-construction board, not the new door.
  if (hits?.length !== 1 || tile.key !== ref.key || !Array.isArray(stop)) return null;
  const lot = hits[0];
  if (lot.city !== ref.city || (tile.place?.area?.city ?? tile.place?.city ?? tile.urbanCity) !== ref.city ||
      lot.name !== stop[2] || lot.site || lot.closed || lot.rebuilt || lot.levels !== 2 ||
      !builds.slice(1).some(b => b.use === lot.use && b.name === lot.name)) return null;
  const door = stop.slice(0,2), {facing} = lot;
  const direction = {S:[0,1],N:[0,-1],W:[-1,0],E:[1,0]}[facing];
  if (!Array.isArray(direction)) return null;
  const [dx,dy] = direction;
  const face = [tile.x+lot.u+dx*lot.w/2,tile.y+lot.v+(dy-1)*lot.footprint/2];
  if (face[0]+30*dx !== door[0] || face[1]+30*dy !== door[1]) return null;
  // Look toward the foundation if the map stop itself is on a roadway.
  // Frontages without an in-range sidewalk stay closed.
  const entry = streetEntry(map,{tile,door,facing}) ??
    streetEntry(map,{tile,door,facing},[face[0]+dx*12,face[1]+dy*12]);
  if (!entry) return null;
  const {position:point,approach} = entry;
  const gap = p => Math.hypot(p[0]-point[0],p[1]-point[1]);
  const distance = gap(door);
  if (distance >= 29 || Object.entries(tile.stops).some(([key,p])=>key!==id && gap(p)<=distance)) return null;
  return {id,city:ref.city,door,point,distance,approach,facing};
}
function resumeWorkplace(saved,{map,national,owner,schools,post,width,originY,blocker,walkable,
  byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach}) {
  if(!owner || !national || saved?.scene!=='indoor' || typeof saved.locationId!=='string') return;
  const {locationId:id,floor,streetX,streetY,x,y}=saved;
  const fire=/^post-(0|[1-9]\d?)-2$/.exec(id);
  const school=!fire && /^road-\d+$/.test(id) && schools.find(s=>s.id===id);
  const parcel=!fire && !school && byDoor?.get(id);
  if (!fire&&!school&&!parcel) return;
  const record=parcel && development?.[id];
  // Apartments belong to the housing resolver. A surveyed board alone
  // cannot restore a workplace or grant entry before actual completion.
  if (parcel && record?.phase==='open' && record.kind===0) return;
  if (parcel && (record?.phase!=='open' || ![1,2,3].includes(record.kind) ||
      !builds?.[record.kind] || typeof pedestrianRoadPlace!=='function')) return null;
  if (!Number.isSafeInteger(floor) || floor<1 || floor>(fire||parcel?2:3) ||
      ![x,y,streetX,streetY].every(Number.isFinite) || streetX<0 || streetY<0 ||
      (fire && +fire[1]>=63)) return null;
  const ref=school || parcel || post(+fire[1],2);
  if (!ref || ref.id!==id) return null;
  const tile=map.at(ref.i*width,originY(ref.j));
  const lots=tile?.lots?.filter(lot=>lot.plotId===id);
  const door=tile?.stops?.[id];
  if (lots?.length!==1 || !Array.isArray(door) || !door.slice(0,2).every(Number.isFinite) ||
      !(Math.hypot(streetX-door[0],streetY-door[1])<29)) return null;
  const lot=lots[0],room=id+':'+floor;
  if (map.venues?.get(id)!==lot || lot.closed || lot.tower || lot.terminal || lot.site || lot.rebuilt ||
      lot.city!==ref.city || (tile.place?.area?.city??tile.place?.city??tile.urbanCity)!==ref.city ||
      lot.name!==door[2] || !Number.isSafeInteger(lot.levels??(fire?2:1)) || floor>(lot.levels??(fire?2:1)) ||
      (fire && (lot.branch!==2 || lot.use!=='civic')) ||
      (school && (lot.schoolIndex!==ref.index || lot.name!==ref.name || lot.use!=='education'))) return null;
  if (parcel) {
    const plan=builds[record.kind];
    const access=workplaceDoorApproach?.(map,id);
    if (!access || access.city!==parcel.city || tile.key!==parcel.key || lot.id!==tile.key*4+parcel.slot ||
        lot.levels!==2 || lot.name!==plan.name || lot.use!==plan.use || lot.sector!=null ||
        lot.branch!=null || lot.firm!=null || lot.schoolIndex!=null ||
        pedestrianRoadPlace(tile,...access.point)==='road') return null;
    // Some older stops straddle a lane. The stored foot must be connected
    // to the verified pavement. No new street location is written here.
    const [u,v]=access.point;
    const steps=Math.ceil(Math.hypot(u-streetX,v-streetY));
    if(steps>58)return null;
    for(let i=1;i<=steps;i++){
      const a=streetX+(u-streetX)*i/steps,b=streetY+(v-streetY)*i/steps;
      if(map.at(a,b)!==tile||!walkable(a,b,0))return null;
    }
  }
  const sameBlock=map.at(streetX,streetY);
  if (sameBlock?.key!==tile.key || !walkable(streetX,streetY,0) ||
      blocker(room,x,y,map,true)) return null;
  // The same nearest-door rule as the street interaction owner. A saved
  // radius must not select a farther entrance or a different unit.
  let closest=null,best=29;
  for (const [key,p] of Object.entries(tile.stops)) {
    const d=Math.hypot(streetX-p[0],streetY-p[1]);
    if(d<best){best=d;closest=key}
  }
  return closest===id ? lot : null;
}

// Ordinary shops on generated blocks are absent from a cold venue cache.
// undefined leaves the existing resolver in charge, null rejects this shop.
// Resolve by the stable plot ID. A name or a local pose is never authority.
function resumeOrdinaryRetail(saved,known){
 const id=saved?.locationId,match=typeof id==='string'&&/^road-(0|[1-9]\d*)$/.exec(id);
 if(!world63OwnerPlay||!national||!match||known&&known.use!=='retail')return;
 const n=Number(match[1]),key=Math.floor(n/4),cell=blockCoords(key);
 const data=society?.tradeSnapshot(),me=data?.me;
 // Some first-life read views predate CIDs. Only an absent field on the
 // same authenticated life may restore public camera geometry. This branch
 // cannot issue actions, write identity, modify a stored pose or board.
 const actor=me&&typeof me==='object'&&!Array.isArray(me);
 const generation=me?.generation??data?.life?.generation;
 const legacy=actor&&generation===1&&!('cid' in me)&&(!('generation' in me)||me.generation===1);
 if(!Number.isSafeInteger(n)||!cell||typeof visualScope!=='string'||!/^[a-f0-9]{64}$/.test(visualScope)||
    !actor||me.deceased||me.lifeStatus==='deceased'||document.hidden||
    !Number.isSafeInteger(generation)||generation<1||
    data.life?.generation!=null&&data.life.generation!==generation||
    !legacy&&(typeof me.cid!=='string'||!me.cid.trim())||
    society?.live()!==true||society.sessionRejected()||society.visualReturnScope()!==visualScope||
    data.visualReturnScope!==visualScope||!stableStreetView(data)||me.railJourney||
    saved.version!==2||saved.mode!=='national-63'||saved.scene!=='indoor')
  return known?null:undefined;
 // Keep the apartment, school, development and employer resolvers separate.
 const tile=world.at(cell.i*width+420,originY(cell.j)+280);
 const lot=world.venues.get(id);
 if(lot?.use!=='retail')return known?null:undefined;
 const door=tile?.stops?.[id],{streetX:u,streetY:v,x,y,floor}=saved;
 if(tile?.key!==key||known&&known!==lot||tile.terminal||tile.lake||tile.network?.tunnel||
    tile.lots?.filter(q=>q.plotId===id).length!==1||!tile.lots.includes(lot)||
    lot.id!==n||lot.plotId!==id||lot.site||lot.closed||lot.rebuilt||lot.tower||lot.terminal||
    lot.ruralSettlement||lot.residentialRegistrationPending||lot.officeCode||lot.firm!=null||
    lot.sector!=null||lot.branch!=null||lot.schoolIndex!=null||byDoor.has(id)||
    !Number.isSafeInteger(lot.levels)||!Number.isSafeInteger(floor)||floor<1||
    floor>(wardShop(tile,lot)?2:Math.min(lot.levels,2))||![u,v,x,y].every(Number.isFinite)||
    !Array.isArray(door)||!lot.name||door[2]!==lot.name||door[3]!=='进入'+lot.name||
    street[id]!==door||blocker(id+':'+floor,x,y,world,true))return null;
 const foot=wardShopFoot(tile,lot);
 if(foot===null)return null;
 const [a,b]=foot??door,dist=Math.hypot(door[0]-u,door[1]-v);
 if(!(dist<29)||!streetEntry(world,{tile,door,facing:lot.facing},[a,b])||
    Object.entries(tile.stops).some(([k,p])=>k!==id&&Math.hypot(p[0]-u,p[1]-v)<=dist))return null;
 // Both the remembered step and the normal exit must be on the same
 // connected pedestrian approach. Never shift them to a nearby door.
 const steps=Math.max(1,Math.ceil(Math.hypot(a-u,b-v)));
 for(let j=0;j<=steps;j++){
  const px=u+(a-u)*j/steps,py=v+(b-v)*j/steps;
  if(world.at(px,py)!==tile||!walkable(px,py,0)||pedestrianRoadPlace(tile,px,py)==='road')return null;
 }
 return lot;
}

// In generated wards the fourth shop has a one-storey exterior. Its
// actual enterFloor lobby has stairs to the same staff room as other shops.
// Keep this exception tied to the current block recipe, not to a shop name.
function wardShop(tile,lot){
 const ref=lot?.address,id=lot?.plotId,door=tile?.stops?.[id];
 return world63OwnerPlay&&national&&!!ref?.area&&ref.area===tile?.place?.area&&
  ref.slot===3&&tile.lots?.[ref.slot]===lot&&lot.id===tile.key*4+ref.slot&&
  tile.x===ref.i*width&&tile.y===originY(ref.j)&&id==='road-'+lot.id&&
  !tile.lake&&!tile.terminal&&!tile.network?.tunnel&&world.venues.get(id)===lot&&
  lot.use==='retail'&&lot.levels===1&&lot.h===94&&!lot.site&&!lot.closed&&!lot.rebuilt&&
  !lot.tower&&!lot.terminal&&!lot.ruralSettlement&&!lot.residentialRegistrationPending&&
  !lot.officeCode&&lot.firm==null&&lot.sector==null&&lot.branch==null&&lot.schoolIndex==null&&
  !byDoor.has(id)&&Array.isArray(door)&&street[id]===door&&!!lot.name&&
  door[2]===lot.name&&door[3]==='进入'+lot.name;
}
// Some ward markers lie in a traffic lane. Use the ordinary pedestrian
// grid inside that same interaction disk. Never restore a saved lane step.
function wardShopFoot(tile,lot){
 if(!wardShop(tile,lot))return;
 const id=lot.plotId,door=tile.stops[id],[a,b]=door;
 if(pedestrianRoadPlace(tile,a,b)!=='road')return;
 if(world.at(a,b)!==tile||!walkable(a,b,0))return null;
 const clear=(u,v)=>world.at(u,v)===tile&&walkable(u,v,0);
 const point=rentalDoorAccess(tile,id,clear,(u,v)=>pedestrianRoadPlace(tile,u,v))?.point;
 if(!point||!streetEntry(world,{tile,door,facing:lot.facing},point))return null;
 const [u,v]=point,distance=Math.hypot(u-a,v-b);
 if(!(distance<29)||Object.entries(tile.stops).some(([k,p])=>
  k!==id&&Math.hypot(p[0]-u,p[1]-v)<=distance))return null;
 const steps=Math.max(1,Math.ceil(distance));
 for(let j=1;j<steps;j++)if(!clear(a+(u-a)*j/steps,b+(v-b)*j/steps))return null;
 return point;
}
function wardShopDestination(name,u,v){
 if(!world63OwnerPlay||!national)return;
 const tile=world.at(u,v);
 const lot=tile?.lots?.[3],door=tile?.stops?.[lot?.plotId];
 if(!door||door[0]!==u||door[1]!==v||door[2]!==name)return;
 return wardShopFoot(tile,lot);
}
function districtReturnLot(saved){
 const m=/^district-(0|[1-9]\d?)-(0|[1-9]|1[01])$/.exec(saved.locationId);
 if(!m||!national||!world63OwnerPlay||+m[1]>=63||!Number.isSafeInteger(saved.floor)||
    saved.floor<1||!coordStreet(saved.streetX,saved.streetY))return null;
 const {id,i,j}=address(+m[1],+m[2]);
 const tile=world.at(i*width,originY(j)),door=tile?.stops?.[id];
 const lot=tile?.lots?.find(q=>q.plotId===id);
 if(!door||!lot||lot!==world.venues.get(id)||lot.site||lot.closed||lot.use==='residential'||
    lot.city!==+m[1]||lot.sector!==+m[2]||saved.floor>(lot.h>=140?3:2)||
    !(Math.hypot(saved.streetX-door[0],saved.streetY-door[1])<29)||
    !walkable(saved.streetX,saved.streetY,0))return null;
 return lot
}
// The local saved pose may restore only a public corridor at its real doorway.
// Role ownership and private home access remain independently server-gated.
function residentialRestoreRole(){
 const data=society?.tradeSnapshot(),scope=society?.visualReturnScope();
 return !!data?.me&&typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&
  visualScope===scope&&data.visualReturnScope===scope&&society.live()===true&&
  society.sessionRejected()===false&&!data.me.deceased&&data.me.lifeStatus!=='deceased'&&!data.me.ride&&!data.me.railJourney&&stableStreetView(data)
}
function verifiedResidentialReturn(saved){
 if(!residentialRestoreRole())return null;
 const lot=restoreResidentialLot(world,saved);
 const u=saved?.streetX,v=saved?.streetY;
 if(!lot||!Number.isFinite(saved.x)||!Number.isFinite(saved.y)||!Number.isFinite(u)||!Number.isFinite(v)||!walkable(u,v,0))return null;
 const tile=world.at(u,v),door=tile?.stops?.[lot.plotId];
 if(!tile?.lots?.includes(lot)||!Array.isArray(door)||tile.lots.filter(q=>q.plotId===lot.plotId).length!==1||
    pedestrianRoadPlace(tile,u,v)!==null)return null;
 const gap=Math.hypot(door[0]-u,door[1]-v);
 if(!(gap<29)||tile.lots.some(q=>{
  const other=tile.stops[q.plotId];
  return q!==lot&&Array.isArray(other)&&Math.hypot(other[0]-u,other[1]-v)<gap
 }))return null;
 return lot
}
// Old local indoor checkpoints may have lost their outdoor foot. A lawful
// current residence is authority for this exact safe exterior only, never a
// replacement inside position or permission to enter another unit.
function verifiedResidenceDoorFallback(saved){
 if(!residentialRestoreRole())return null;
 const data=society.tradeSnapshot(),right=verifiedHousing(data);
 if(!Number.isSafeInteger(right?.unit)||!wards[right.unit]||
    !data.me.homeTitle&&homeLeaseTiming(data)?.active!==true)return null;
 const home=apartment(right.unit),level=right.floor??1;
 if(saved.locationId!==home.id||saved.floor!==level||!matchesHomeAddress(home,right,level))return null;
 const lot=restoreResidentialLot(world,saved),tile=world.at(home.i*width+420,originY(home.j)+280),door=tile?.stops?.[home.id];
 if(!lot||lot.plotId!==home.id||!tile?.lots?.includes(lot)||tile.lots.filter(q=>q.plotId===home.id).length!==1||!Array.isArray(door))return null;
 const u=saved.streetX,v=saved.streetY,missing=u==null&&v==null;
 // A remote or half-present historical position is not permission to return
 // home. Existing valid street coordinates are handled before this fallback.
 if(!missing&&(!Number.isFinite(u)||!Number.isFinite(v)||world.at(u,v)!==tile||!(Math.hypot(u-door[0],v-door[1])<29)))return null;
 return rentalDoorAccess(tile,home.id,(a,b)=>world.at(a,b)===tile&&walkable(a,b,0),
  (a,b)=>pedestrianRoadPlace(world.at(a,b),a,b),missing?null:[u,v])?.point??null
}
function applySavedPose(saved){
 if(!saved)return false;
 if(saved.scene==='indoor'&&saved.locationId){
  // The only new visual return namespace, not an authoritative position.
  // Do not enter through the ordinary generic residential restore branch.
  if(typeof saved.locationId==='string'&&saved.locationId.startsWith('rural-visit/')){
   if(!ruralVisitAllowed())return false;
   let visit=null;
   try{visit=restoreRuralVisit(world,saved,(u,v)=>walkable(u,v,0))}catch{}
   if(visit&&showRuralVisit(visit)){
    lastSafeStreet={x:visit.streetFoot[0],y:visit.streetFoot[1]};
    visualChanged=true;return true
   }
   // A stale floor/receipt or missing visit view may return only to the same
   // currently walkable real entrance. A foreign/blocked door is rejected.
   let entry=null;try{entry=ruralVisitReturnFoot(world,saved,(u,v)=>walkable(u,v,0))}catch{}
   if(!entry)return false;
   clearInput();path=[];nav='';[x,y]=entry;locationId='street';floor=1;
   roomArt=null;ruralInterior=null;lastSafeStreet={x,y};
   delete canvas.dataset.floor;delete canvas.dataset.ruralBeds;delete canvas.dataset.ruralRooms;delete canvas.dataset.ruralHome;
   lastPaint='';visualChanged=true;destinations();refresh();return true
  }
  // Station halls are generated on demand, outside the ordinary venue map.
  const station=/^metro-(0|[1-9]\d*)$/.exec(saved.locationId);
  if(station&&saved.floor===1){
   const key=Number(station[1]),cell=blockCoords(key);
   const tile=key===0?world.at(coreX,coreY):cell&&world.at(cell.i*width,originY(cell.j));
   const entrance=tile?.stops?.[saved.locationId];
   if(tile?.key===key&&entrance&&(tile.terminal||tile.subway||tile.avenue?.station)&&
      walkable(entrance[0],entrance[1],0)){
    subway(tile);
    lastSafeStreet={x:entrance[0],y:entrance[1]};
    if(walkable(saved.x,saved.y,1)){x=saved.x;y=saved.y}
    lastPaint='';visualChanged=true;destinations();refresh();return true
   }
  }
  const workplaceLot=workplaceContinuity.restore(saved,{map:world,national,owner:world63OwnerPlay,
    schools,post:workplacePost,width,originY,blocker,walkable,byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach});
  const district=saved.locationId.startsWith('district-')||workplaceLot!==undefined;
  const known=!station&&(workplaceLot!==undefined?workplaceLot:district?districtReturnLot(saved):world.venues.get(saved.locationId));
  const retail=!station&&workplaceLot===undefined?resumeOrdinaryRetail(saved,known):undefined;
  const residential=workplaceLot===undefined&&!station&&/^road-/.test(saved.locationId)&&(!known||known.use==='residential');
  const lot=retail!==undefined?retail:residential
   ?world63OwnerPlay&&national?verifiedResidentialReturn(saved):restoreResidentialLot(world,saved):known;
  if(lot&&!lot.site&&!lot.closed){
   if(district||retail||world63OwnerPlay&&national&&residential)lastSafeStreet={x:saved.streetX,y:saved.streetY};
   enterFloor(lot,saved.floor||1);
   if(walkable(saved.x,saved.y)){x=saved.x;y=saved.y}
   else if(lot.use==='residential'&&officialHomeRead?.ordinary===room&&officialHomeRead.lot===lot)
    officialHomeRead.returnPose=saved;
   lastPaint='';visualChanged=true;destinations();refresh();
   return true;
  }
  // Cabin and room coordinates have no meaning in the national street grid.
  // A rejected residential pose can use only its own verified outdoor step;
  // never jump to a different building or trust a stale role.
  if(world63OwnerPlay&&national&&residential){
   if(!residentialRestoreRole())return false;
   const u=saved.streetX,v=saved.streetY;
   const outdoor=coordStreet(u,v)&&world.at(u,v)&&walkable(u,v,0)&&pedestrianRoadPlace(world.at(u,v),u,v)===null;
   if(!outdoor){
    const foot=verifiedResidenceDoorFallback(saved);
    if(!foot){tell('原室内位置未能核实，请在地图上重新前往。');return false}
    clearInput();path=[];nav='';[x,y]=foot;locationId='street';floor=1;roomArt=null;
    officialHomeBuild=rentalEntryFoot=null;lastSafeStreet={x,y};delete canvas.dataset.floor;
    lastPaint='';visualChanged=true;destinations();refresh();
    tell('原室内落脚点未能核实，已回到现行住所同一安全门外。');return true
   }
  }
  if(!coordStreet(saved.streetX,saved.streetY)||!world.at(saved.streetX,saved.streetY)||
     !walkable(saved.streetX,saved.streetY,0))return false;
  x=saved.streetX;y=saved.streetY;
 }else{
  x=saved.x;y=saved.y;
  if(saved.scene==='drive'&&Number.isFinite(saved.heading))heading=bodyYaw=saved.heading;
 }
 lastPaint='';visualChanged=true;destinations();refresh();
 return true;
}
const coordStreet=(a,b)=>Number.isFinite(a)&&Number.isFinite(b);
let reviewedDriveBoot=null,reviewedDriveResumeWaiting=false;
const mountedReviewedDrive=q=>!!(q&&car&&drivingRegistered===q.title.key&&atOrdinaryDrive(q,{x,y,angle:bodyYaw}));
function reviewedVehiclePresenceAllowed(){
 if(!rebuilt)return true;
 if(unsignedCabinBoot){const current=society?.tradeSnapshot()?.me,scope=society?.visualReturnScope();
  if(society?.sessionRejected()||scope&&scope!==unsignedCabinBoot.scope||current&&(current.cid!==unsignedCabinBoot.cid||current.generation!==unsignedCabinBoot.generation))retireLocalCabinView();
 }
 if(unsignedCabinBoot&&!unsignedCabinBoot.dismissed)return false;
 if(registeredExternalRelease||registeredDriveGap&&registeredDriveGap.stage!=='anchor')return false;
 if(!reviewedMapIdentityReady())return false;
 if(!registeredDriveGap&&mapEntryPainted&&reviewedRegisteredDriveGap())return false;
 if(mapEntryPainted)return true;
 if(!rebuilt.managed&&society?.tradeSnapshot()?.me?.highwayJourney&&!roadTrip)return false;
 if(reviewedDriveBoot)return !!(mountedReviewedDrive(reviewedDriveBoot.expected)&&['anchor','ready'].includes(reviewedDriveBoot.stage)&&
  sameOrdinaryDrive(reviewedDriveBoot.expected,verifiedOrdinaryDrive(society?.tradeSnapshot(),reviewedDriveBoot.scope,i=>society.canDrive(i))));
 return rebuilt.session.scene()!=='street'||!ordinaryDrivePending(society?.tradeSnapshot());
}
// Pending historical cabins are local, not a substitute for today's on-server signed drive.
const unsignedCabin=unsignedCabinJournal(()=>localStorage,crypto.randomUUID());
let unsignedCabinBoot=null,unsignedCabinBound=null,lastCabinSave=0;
function unsignedBinding(scope){return rebuilt&&unsignedCabinIdentity(society?.tradeSnapshot(),scope,i=>society.canDrive(i),rebuilt.session.pin,rebuilt.session.saved())}
function rememberUnsignedCabin(force=false){
 if(!rebuilt||!world63OwnerPlay||!car||!mapEntryPainted||!drivingRegistered||registeredParkingReady===drivingRegistered||society?.sessionRejected()||
    (!force&&performance.now()-lastCabinSave<180)||document.hidden&&!force)return;
 const current=society?.tradeSnapshot()?.me,observed=society?.visualReturnScope(),scope=observed??unsignedCabinBound?.scope,bound=unsignedBinding(scope);
 // When a temporary network break withholds fresh views, use only the
 // already verified local identity+vehicle, never bind another actor.
 const b=bound??(scope&&scope===unsignedCabinBound?.scope&&rebuilt.session.scope===scope&&
  (!current||current.cid===unsignedCabinBound.cid&&current.generation===unsignedCabinBound.generation&&current.caravan?.plate===unsignedCabinBound.title.plate&&!current.caravan.vehicleParking)?unsignedCabinBound:null);
 if(!b||b.title.key!==drivingRegistered)return;
 const pose={x,y,angle:bodyYaw};if(unsignedCabin.owns(b))unsignedCabin.save(b,pose);
 else if(bound&&!document.hidden){
  const j=unsignedCabinBoot;
  if(!j)unsignedCabin.acquire(bound,pose);
  else if(j.dismissed&&j.scope===bound.scope&&j.cid===bound.cid&&j.generation===bound.generation&&j.titleKey===bound.title.key){
   // This is a new observed native drive after the player explicitly chose to continue,
   // not the recovered private marker. Do not reclaim a newer tab's checkpoint.
   const current=unsignedCabin.read(bound);
   if(j.stamp===bound.stamp&&current?.writer===j.writer&&current?.seq===j.seq)unsignedCabin.acquire(bound,pose,current);
   else if(j.stamp!==bound.stamp&&!current)unsignedCabin.acquire(bound,pose);
  }
 }
 unsignedCabinBound=b;lastCabinSave=performance.now();
}
function localCabinPane(b,held){
 const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','找回上次驾驶位置');
 dialog.style.cssText='width:min(90vw,430px);padding:16px;border:1px solid #748996;border-radius:12px;color:#edf3f1;background:#19282e';
 const h=document.createElement('h2'),point=document.createElement('p'),status=document.createElement('p'),preview=document.createElement('canvas');
 h.textContent='上次驾驶的位置';point.textContent='本机最后看到：'+Number(held.pose.x.toFixed(2))+'，'+Number(held.pose.y.toFixed(2));
 status.textContent='旧行程没有服务器出发回执。你的本机位置已保留，未向其他玩家广播，也不会变成停车或交易凭据。';
 preview.width=540;preview.height=230;preview.style.cssText='display:block;width:100%;height:auto;background:#293a40;touch-action:none';
 const c=preview.getContext('2d');let dx=0,dy=0,scale=1,drag=null;
 function draw(){if(!c)return;const {x:cx,y:cy,angle}=held.pose;c.fillStyle='#24383e';c.fillRect(0,0,540,230);c.strokeStyle='#4d626a';
  for(let i=-1;i<12;i++){const u=(i*54+dx)%594,v=(i*54+dy)%324;c.beginPath();c.moveTo(u,0);c.lineTo(u,230);c.stroke();c.beginPath();c.moveTo(0,v);c.lineTo(540,v);c.stroke()}
  c.save();c.translate(270+dx,115+dy);c.scale(scale,scale);c.rotate(angle);c.fillStyle='#9cdbc6';c.fillRect(-16,-7,32,14);c.fillStyle='#263e45';c.fillRect(3,-5,5,10);c.restore();
  c.font='16px sans-serif';c.fillStyle='#dfeae8';c.fillText('私有位置标记 · 非全市实时位置',12,23);try{if(Math.abs(cx)<1e9&&Math.abs(cy)<1e9){const tile=world?.at?.(cx,cy);if(tile?.area)c.fillText(String(tile.area).slice(0,40),12,213)}}catch{}
 }
 preview.onpointerdown=e=>{drag=[e.clientX,e.clientY];preview.setPointerCapture(e.pointerId)};
 preview.onpointermove=e=>{if(!drag)return;dx=Math.max(-235,Math.min(235,dx+(e.clientX-drag[0])*540/Math.max(1,preview.clientWidth)));dy=Math.max(-85,Math.min(85,dy+(e.clientY-drag[1])*230/Math.max(1,preview.clientHeight)));drag=[e.clientX,e.clientY];draw()};preview.onpointerup=preview.onpointercancel=()=>{drag=null};
 const action=(label,run)=>{const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.style.margin='4px';btn.onclick=e=>{e.preventDefault();e.stopPropagation();void run()};return btn};
 const center=action('居中',()=>{dx=dy=0;scale=1;draw()}),zoom=action('放大/缩小',()=>{scale=scale===1?1.5:1;draw()});
 const check=action('核对本人车辆',async()=>{check.disabled=true;try{
  const fresh=await society.refreshResidents(),q=verifiedOrdinaryDrive(fresh,b.scope,i=>society.canDrive(i));
  if(society.sessionRejected()||fresh?.visualReturnScope!==b.scope||fresh?.me?.cid!==b.cid||fresh?.me?.generation!==b.generation){status.textContent='当前身份尚未核实；本机记录没有变更。';return}
  if(!q||q.title.key!==b.title.key){status.textContent='还没有这辆车的权威行驶记录，本机位置仍保留。你也可以继续操作已确认的角色。';return}
  if(!atOrdinaryDrive(q,{x:Math.round(held.pose.x),y:Math.round(held.pose.y),angle:held.pose.angle})){status.textContent='服务端另有同车位置；本机记录未覆盖。如要回到服务器已确认的位置，请点下方按钮。';return}
  end('已核实原驾车位置，正在按原行程恢复。');
 }catch{status.textContent='暂时无法核对；本机位置未丢失，可稍后重试。'}finally{check.disabled=false}});
 function end(msg){if(unsignedCabinBoot?.dialog!==dialog)return;unsignedCabinBoot.dismissed=true;dialog.close();dialog.remove();tell(msg);queueMainFrame()}
 const continueGame=action('继续操作已确认的角色（保留本机记录）',()=>end('已按你的选择继续原角色；本机上次驾驶位置仍保留。'));
 dialog.oncancel=e=>e.preventDefault();for(const type of ['keydown','keyup','pointerdown','pointerup','click'])dialog.addEventListener(type,e=>e.stopPropagation());
 dialog.append(h,point,preview,center,zoom,status,check,continueGame);document.body.append(dialog);dialog.showModal();draw();return dialog;
}
function retireLocalCabinView(){unsignedCabinBoot?.dialog?.remove();unsignedCabinBoot=null;unsignedCabinBound=null}
function pendingCabinBoot(scope){
 const job=unsignedCabinBoot,now=society?.tradeSnapshot(),me=now?.me;
 if(job&&(society.sessionRejected()||scope&&job.scope!==scope||me&&(job.cid!==me.cid||job.generation!==me.generation))){retireLocalCabinView();return false}
 if(job?.dismissed)return false;
 if(job){
  const q=verifiedOrdinaryDrive(now,scope,i=>society.canDrive(i));
  if(q&&q.title.key===job.titleKey&&atOrdinaryDrive(q,{x:Math.round(job.pose.x),y:Math.round(job.pose.y),angle:job.pose.angle})){
    job.dismissed=true;job.dialog?.remove();return false
  }
  reviewedDriveResumeWaiting=true;return true;
 }
 if(!reviewedMapIdentityReady()||society.sessionRejected()||ordinaryDrivePending(now))return false;
 const b=unsignedBinding(scope),held=b&&unsignedCabin.read(b);if(!b||!held)return false;
 if(!document.hidden){unsignedCabinBoot={scope,cid:b.cid,generation:b.generation,titleKey:b.title.key,stamp:b.stamp,writer:held.writer,seq:held.seq,pose:held.pose};unsignedCabinBoot.dialog=localCabinPane(b,held)}
 reviewedDriveResumeWaiting=true;return true;
}
function reviewedNativeDriveBoot(scope){
 if(unsignedCabinBoot&&!unsignedCabinBoot.dismissed&&pendingCabinBoot(scope))return false;
 if(mapEntryPainted)return true;
 if(!reviewedDriveBoot&&society?.tradeSnapshot()?.me?.highwayJourney&&!roadTrip&&!car){
  const restored=restoreHighwayJourney(true);
  if(restored==='waiting'){reviewedDriveResumeWaiting=true;return false}
  if(restored==='restored')return true
 }
 const current=()=>verifiedOrdinaryDrive(society?.tradeSnapshot(),scope,i=>society.canDrive(i));
 const live=()=>!document.hidden&&society?.live()===true&&!society.sessionRejected()&&
  society.visualReturnScope()===scope&&rebuilt.session.scope===scope&&rebuilt.session.scene()==='street'&&
  !rebuilt.session.locked()&&!indoor()&&!inDetention()&&!cab&&!cycleRide&&!passage&&!silverRide&&!streetTramRide&&
  !coastRide&&!bridgeRide&&!trainRide&&!roadTrip&&rebuilt.session.map.pin().manifestDigest===rebuilt.session.pin.manifestDigest;
 const blocked=job=>{
  if(reviewedDriveBoot!==job)return;
  job.stage='blocked';registeredParkingReady=null;
  holdRebuildFrame('原登记车在驾位置暂未核实。请重新连接，原位置与车辆记录均保留。');
 };
 if(reviewedDriveBoot){
  if(reviewedDriveBoot.stage==='ready'&&live()&&sameOrdinaryDrive(reviewedDriveBoot.expected,current())&&
     mountedReviewedDrive(reviewedDriveBoot.expected))return true;
  if(reviewedDriveBoot.stage==='ready')blocked(reviewedDriveBoot);
  reviewedDriveResumeWaiting=true;return false
 }
 if(rebuilt.session.scene()==='street'&&!ordinaryDrivePending(society?.tradeSnapshot())&&pendingCabinBoot(scope))return false;
 if(rebuilt.session.scene()!=='street'||!ordinaryDrivePending(society?.tradeSnapshot()))return true;
 if(document.hidden){reviewedDriveResumeWaiting=true;return false}
 const expected=current(),job=reviewedDriveBoot={scope,stage:'load',expected};
 reviewedDriveResumeWaiting=true;
 if(!expected||!live()){blocked(job);return false}
 holdRebuildFrame('正在核实原登记车辆的实际在驾位置…');
 const mount=q=>{
  if(car||!live()||reviewedDriveBoot!==job)return false;
  const {x:u,y:v,angle}=q.pose;
  // This is only the original owner's current vehicle view. The reviewed
  // session's street checkpoint remains the original departure anchor.
  x=u;y=v;heading=bodyYaw=angle;drivingRegistered=q.title.key;
  registeredParked={...q.title,scope,spot:{x:u,y:v,heading:angle}};
  garage.selected=q.title.model;garage.paint=paintFor(garage,q.title.model);
  car=true;throttle=wheelTurn=0;reverse=false;air=-1000;trail=[];
  registeredPickupPermit=null;registeredParkAwaiting=null;registeredParkingReady=null;
  streetTransmission.reset();streetControlBrake=false;resetRamp();drivingLook.reset();roadContactEpisodes.reset();resetDriverSamples();driveCameraContactUntil=0;
  clearInput();stop();setWaypoint(null);lastPaint='';groundView='';delete canvas.dataset.tunnel;
  canvas.dataset.car='true';canvas.dataset.model=drivenStreetStyle();$('dashboard').hidden=false;drivingDashboard?.driving(true);
  $('vehicle').textContent='下车';$('run').textContent='计时赛';$('jump').textContent='刹车';
  $('reverse').textContent='倒挡';$('reverse').setAttribute('aria-pressed','false');$('speedometer').textContent='D　0 km/h';syncVehiclePlate();
  return true;
 };
 void recoverOrdinaryDrive(expected,{current,live,geometry:async q=>{
  const {x:u,y:v,angle}=q.pose,dim=models[cars[q.title.model]?.[4]];
  return !!dim&&await rebuilt.session.world.ensure(u,v)&&rebuilt.session.world.ready(u,v)&&
   clearDriveHull(world,dim,u,v,angle);
 },mount,anchor:async()=>{if(!mountedReviewedDrive(expected))return false;job.stage='anchor';return online.refresh()},read:async()=>{
  job.stage='verify';let fresh=await society.refreshResidents();
  if(!fresh&&live()){await new Promise(r=>setTimeout(r,250));if(live())fresh=await society.refreshResidents()}
  return verifiedOrdinaryDrive(fresh,scope,i=>society.canDrive(i));
 }}).then(ok=>{
  if(!ok||!mountedReviewedDrive(expected)||reviewedDriveBoot!==job){blocked(job);return}
  // Discard input accumulated against the loading curtain. The first
  // interactive frame starts stationary at the verified vehicle pose.
  throttle=wheelTurn=0;clearInput();stop();
  registeredParkingReady=expected.title.key;online.clearRegisteredVehicleTransportGap?.();job.stage='ready';
  tell('已恢复原登记车辆的最后确认在驾位置，车辆已停稳；可继续驾驶。');
 }).catch(()=>blocked(job));
 return false
}
function resumeStreetView(){
 ruralResumeWaiting=false;reviewedDriveResumeWaiting=false;
 if(!world)return true;
 const scope=society?.visualReturnScope()??null;
 // Reviewed maps do not construct legacy visualReturn storage. Recover
 // only the original owner's active registered vehicle presentation here.
 // The ground checkpoint and other reviewed scene owners remain authoritative.
 if(rebuilt)return scope===rebuilt.session.scope&&reviewedNativeDriveBoot(scope);
 if(!visualReturn)return true;
 if(scope!==visualScope){visualScope=scope;lastSafeStreet=null;ruralViewKey='';ruralRestoreCandidate=null;ruralTerrain?.setScope(scope)}
 // Preflight only validated-scope stored coordinates. The original observe
 // still performs real walkability and normal identity checks after loading.
 if(ruralTerrain&&!mapEntryPainted&&!visualReturn.locked()){const p=visualReturn.geometryCandidate(scope);if(p){const u=p.scene==='indoor'?p.streetX:p.x,v=p.scene==='indoor'?p.streetY:p.y;if(Number.isFinite(u)&&Number.isFinite(v)&&!ruralRegionReady(u,v)){ruralResumeWaiting=true;return false}}}
 let candidate=visualReturn.observe(scope);
 const saved=visualReturn.pose();
 if(visualReturn.locked())return false;
 if(ruralTerrain&&!mapEntryPainted&&scope){if(candidate&&!saved)ruralRestoreCandidate={scope,pose:candidate};if(!candidate&&!saved&&ruralRestoreCandidate?.scope===scope)candidate=ruralRestoreCandidate.pose}
 if(ruralTerrain&&!mapEntryPainted){const pose=saved||candidate;if(pose){const u=pose.scene==='indoor'?pose.streetX:pose.x,v=pose.scene==='indoor'?pose.streetY:pose.y;if(Number.isFinite(u)&&Number.isFinite(v)&&!ruralRegionReady(u,v)){ruralResumeWaiting=true;return false}}}
 if(!mapEntryPainted&&!readBoardedRide(sessionStorage,scope)&&stableStreetView(society.tradeSnapshot())){
  const packet=society.tradeSnapshot(),me=packet?.me;
  const arrival=confirmedPendingRailArrival(()=>sessionStorage,scope,me,transportLines);
  const station=arrival&&routeStop(arrival.to);
  if(station&&ruralTerrain&&!ruralRegionReady(station.i*width+width/2,originY(station.j)+height/2)){ruralResumeWaiting=true;return false}
  const tile=station&&world.at(station.i*width,originY(station.j));
  const id=tile&&'metro-'+tile.key;
  // The original in-flight server receipt and actual destination hall must
  // agree. A local marker alone never boards or settles a rail journey.
  if(id&&tile?.terminal?.name===arrival.to&&tile.stops?.[id]&&
     applySavedPose({scene:'indoor',locationId:id,floor:1,x:420,y:470})){
   if(savedRailArrivalPose(id))clearPendingRailArrival(()=>sessionStorage);
   return true;
  }
 }
 if(!mapEntryPainted&&stableStreetView(society.tradeSnapshot())){
  const me=society.tradeSnapshot()?.me,birth=me?.birthHome;
  const origin=originPose(coreX,coreY);
  const placeholder=saved?.scene==='street'&&saved.x===origin.x&&saved.y===origin.y;
  const marker='xile.world63.birth-applied.v1:'+scope;
  let applied=false;
  try{applied=!!birth&&localStorage.getItem(marker)===birth.home}catch{}
  // A first visit to the allocation form can save the unassigned map
  // origin. It is never allowed to supersede an actual trip or a move.
  if(birth&&!me.railJourney&&Number.isSafeInteger(birth.x)&&Number.isSafeInteger(birth.y)&&
     !readBoardedRide(sessionStorage,scope)){
   if(!saved&&!candidate||placeholder&&!applied){
    if(ruralTerrain&&!ruralRegionReady(birth.x,birth.y)){ruralResumeWaiting=true;return false}
    const lot=world.at(birth.x,birth.y)?.lots?.find(q=>q.plotId===birth.door);
    if(lot&&[...residentialUnits(lot)].some(q=>q.home===birth.home&&q.floor===birth.floor&&q.room===birth.room)&&
       walkable(birth.x,birth.y,0)&&!occupiedLanding(roadBodies,birth.x,birth.y)){
     const pose={scene:'street',x:birth.x,y:birth.y};
     applySavedPose(pose);
     if(visualReturn.rememberPose(pose,true))try{localStorage.setItem(marker,birth.home)}catch{}
     tell(lot.name+' · 出生住宅 '+birth.room+'室');
     return true
    }
   }else if(saved&&!placeholder&&!applied){
    try{localStorage.setItem(marker,birth.home)}catch{}
   }
  }
 }
 if(!mapEntryPainted&&(saved||candidate)&&!readBoardedRide(sessionStorage,scope)){
  const origin=originPose(coreX,coreY);
  const pose=preferLocalPose(saved||candidate,null,origin);
  applySavedPose(saved||pose);
 }
 return true;
}
// Capture the latest physics position, not the preceding frame. Force the
// final checkpoint at movement end so a reload need not deliver pagehide.
function currentPose(){
 if(indoor()&&ruralInterior&&ruralInterior.room===room){
  if(ruralInterior.visit)return ruralVisitPose(ruralInterior.visit,floor,[x,y],ruralInterior.entry);
  return {scene:'street',x:ruralInterior.entry[0],y:ruralInterior.entry[1]}
 }
 if(indoor()){
  const entry=world63OwnerPlay&&rentalEntryFoot?.id===here()&&rentalEntryFoot.scope===visualScope?rentalEntryFoot.point:null;
  return {scene:'indoor',x,y,locationId:here(),floor,streetX:entry?.[0]??lastSafeStreet?.x,streetY:entry?.[1]??lastSafeStreet?.y}
 }
 if(car)return {scene:'drive',x,y,heading};
 if(autoTrip?.manual)return {scene:'street',x,y};
 if(autoTrip||waypoint?.transit)return {scene:'auto',x,y};
 return {scene:'street',x,y};
}
function savedRailArrivalPose(id){
 const pose=currentPose();
 if(pose.scene!=='indoor'||pose.locationId!==id||pose.floor!==1||!walkable(x,y,1))return false;
 visualReturn.rememberPose(pose,true);
 const saved=visualReturn.pose();
 return saved?.scene===pose.scene&&saved.locationId===id&&saved.floor===1&&saved.x===x&&saved.y===y;
}
function rememberStreetView(force=false){
 if(rebuilt){rememberUnsignedCabin(force);return}
 if(motionModalActive())return;
 if(!visualReturn||!world||!mapEntryPainted||!visualScope||society?.visualReturnScope()!==visualScope)return;
 const data=society.tradeSnapshot();
 if(inCustody(data?.me?.armory?.case)||data?.me?.incident)return;
 if(!indoor()&&(!coastService||!coastSea(x,y))&&walkable(x,y,0))lastSafeStreet={x,y};
 const origin=originPose(coreX,coreY);
 if(x!==origin.x||y!==origin.y||indoor()||car)visualChanged=true;
 if(!visualChanged&&!force)return;
 const pose=currentPose();
 if(pose.scene==='street'&&!walkable(pose.x,pose.y,0)&&lastSafeStreet){
  visualReturn.rememberPose({scene:'street',...lastSafeStreet},force);
  return;
 }
 visualReturn.rememberPose(pose,force);
}
function metroWalkReady(pose,data){
 const life=data?.me?.generation??data?.life?.generation;
 if(!world63OwnerPlay||!Number.isSafeInteger(life)||life<=0||data?.life?.generation!=null&&life!==data.life.generation||
    data?.visualReturnScope!==visualScope||data.me?.deceased||data.me?.lifeStatus==='deceased'||data.me?.ride||
    !mapEntryPainted||!visualScope||visualScope!==society?.visualReturnScope()||
    society.live()!==true||society.sessionRejected()||!data?.me||data.me.incident||data.me.railJourney||
    data.me.metro2Journey||data.me.tram||inCustody(data.me.armory?.case)||
    pose?.x!==x||pose.y!==y||busWait||streetTramRide||bridgeApproach||
    passage||coastRide||silverRide||trainRide||bridgeRide||car||cycleRide||cab||roadTrip)return false;
 if(pose.scene==='auto')return canPlanAtFeet()&&walkable(x,y,0);
 return pose.scene==='indoor'&&inMetro()&&here()===pose.locationId&&floor===1&&walkable(x,y,1)
}
function hallWalkAllowed(pose){
 return mapEntryPainted&&visualScope&&visualScope===society?.visualReturnScope()&&
  !society.sessionRejected()&&!inCustody(society.tradeSnapshot()?.me?.armory?.case)&&
  !autoTrip&&!busWait&&!passage&&!silverRide&&!coastRide&&!trainRide&&!bridgeRide&&!car&&!cycleRide&&!cab&&
  pose?.scene==='indoor'&&inMetro()&&metro?.mode==='高铁'&&floor===1&&here()===pose.locationId&&
  x===pose.x&&y===pose.y&&walkable(x,y,1);
}
if(rebuilt){addEventListener('pagehide',()=>rememberUnsignedCabin(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberUnsignedCabin(true)})}
if(visualReturn){
 const flushPose=()=>rememberStreetView(true);
 const checkpointTravel=()=>{
  if(!mapEntryPainted)return;
  flushPose();
  const pose=visualReturn.pose();
  visualReturn.saveHallWalk?.(()=>sessionStorage,visualScope,pose,society?.tradeSnapshot(),
   path.length&&hallWalkAllowed(pose)?nav:null);
  if(pose?.scene==='indoor'){
   const onGate=mapEntryPainted&&pose.x===x&&pose.y===y&&visualScope===society?.visualReturnScope()&&
    autoTrip?.state==='metro-platform'&&!path.length&&arrivedAtTransitPlatform(routeStop(autoTrip.from),'地铁');
   savePlatformWait(()=>sessionStorage,visualScope,pose,society?.tradeSnapshot()?.me,onGate?autoTrip:null);
  }
  const approaching=(autoTrip?.state==='metro-approach'||autoTrip?.state==='metro-platform'&&path.length)&&
   metroWalkReady(pose,society?.tradeSnapshot());
  saveMetroApproach(()=>sessionStorage,visualScope,pose,approaching?autoTrip:null,metro?.name,running);
  const active=mapEntryPainted&&pose?.x===x&&pose.y===y&&visualScope===society?.visualReturnScope()&&
   !bridgeApproach&&!busWait&&canPlanAtFeet()&&personalWalkActive&&!streetTramRide;
  saveWalkIntent(()=>sessionStorage,visualScope,pose,active?waypoint:null,autoTrip,active&&running);
  const waiting=mapEntryPainted&&pose?.x===x&&pose.y===y&&visualScope===society?.visualReturnScope()&&
   !silverRide&&(busWait||['verify-wait','verify-approach','approach'].includes(autoTrip?.state))&&canPlanAtFeet();
  saveBusQueue(()=>sessionStorage,visualScope,pose,waiting?autoTrip:null,waiting?busWait:null,waiting&&running,(a,b)=>sameRun(scopedCityBusBook([a,b]),a,b));
 };
 addEventListener('pagehide',checkpointTravel);
 addEventListener('beforeunload',checkpointTravel);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpointTravel()});
}
const mainFrames=navigationFrameSlot({request:cb=>requestAnimationFrame(cb),cancel:id=>cancelAnimationFrame(id),
 advance:t=>frame(t),reset:()=>{last=performance.now()}});
function queueMainFrame(){mainFrames.queue()}
function resumeMainFrame(){mainFrames.resume()}
if(world63OwnerPlay){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeMainFrame()});
 addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden)resumeMainFrame()});
}
function offerMisplacedRailExit(pose,scope){
 const receipt=()=>{
  const data=society?.tradeSnapshot();
  if(!scope||scope!==society?.visualReturnScope()||society.sessionRejected()||
     !pose||x!==pose.x||y!==pose.y||!stableStreetView(data)||!canPlanAtFeet()||
     autoTrip||waypoint||path.length||busWait)return null;
  return misplacedRailArrival(pose,data?.me,data?.now,transportLines,[metro2Gate,ordinaryRailGate]);
 };
 const arrival=receipt();
 if(!arrival)return;
 const key='xile.world63.corrected-rail-exit.v1:'+scope;
 try{if(localStorage.getItem(key)===arrival.id)return}catch{return}
 const repair=button('修复站厅错位 · 返回'+arrival.to+'入口',()=>{
  repair.remove();
  if(document.hidden||receipt()?.id!==arrival.id)return;
  const point=transitPlatformPoint(routeStop(arrival.to),arrival.mode);
  if(!point||!walkable(point.x,point.y,0))return;
  try{
   if(localStorage.getItem(key)===arrival.id)return;
   localStorage.setItem(key,arrival.id);
  }catch{return}
  stop();clearInput();x=point.x;y=point.y;lastPaint='';
  destinations();refresh();rememberStreetView(true);
  tell('已根据最近的到站记录回到'+arrival.to+'入口。');
 });
 $('orderHud').append(repair);
 const watch=setInterval(()=>{
  if(!repair.isConnected||x!==pose.x||y!==pose.y||scope!==society?.visualReturnScope()){
   clearInterval(watch);repair.remove()
  }
 },250);
}
function revealStreetView(){
 if(ruralTerrain&&document.body.hasAttribute('data-rural-map-loading'))return;
 if(mapEntryPainted)return;
 // Do not reveal the fallback home camera while the saved route compiles.
 // Keep running frame updates and leave recovery controls usable on timeout.
 if(silverRide?.awaitingPoseUntil&&silverRide.awaitingPoseUntil>performance.now()){
  const note=$('world63LoadingText');
  if(note&&note.textContent!=='正在恢复公交位置和班次。')note.textContent='正在恢复公交位置和班次。';
  return
 }
 mapEntryPainted=true;ruralRestoreCandidate=null;
 $('world63Loading')?.setAttribute('hidden','');
 canvas.parentElement.removeAttribute('aria-busy');
 document.body.removeAttribute('data-world63-map-loading');
 if(!rebuilt)restoreHighwayJourney();
 if(visualReturn&&!roadTrip){
  const pose=visualReturn.pose(),target=takeWalkIntent(()=>sessionStorage,visualScope,pose);
  if(pose?.scene==='street'&&pose.x<width&&pose.y<720)offerMisplacedRailExit(pose,visualScope);
  const data=society?.tradeSnapshot();
  const hallGoal=visualReturn.takeHallWalk?.(()=>sessionStorage,visualScope,pose,data);
  if(hallGoal&&!path.length&&!nav&&hallWalkAllowed(pose)&&
     terminalWayfinding(metro,room).some(q=>q.id===hallGoal&&walkable(...q.point,1)))plan(hallGoal);
  if(pose?.scene==='indoor'){
   const wait=takePlatformWait(()=>sessionStorage,visualScope,pose,data?.me);
   if(wait&&!autoTrip&&!busWait&&!passage&&!coastRide&&pose.x===x&&pose.y===y&&visualScope===society.visualReturnScope()&&
      !society.sessionRejected()&&!inCustody(data.me.armory?.case)&&metro?.name===wait.from&&
      arrivedAtTransitPlatform(routeStop(wait.from),'地铁')){
    autoTrip=wait;
    tell('已恢复站台候车，正在核对开往'+wait.to+'的列车。');
   }
  }
  const queued=takeBusQueue(()=>sessionStorage,visualScope,pose,(a,b)=>sameRun(scopedCityBusBook([a,b]),a,b));
  if(queued&&!target&&pose.x===x&&pose.y===y&&stableStreetView(data)&&data?.me&&!data.me.railJourney&&
     !autoTrip&&!waypoint&&!busWait&&canPlanAtFeet()&&walkable(x,y,0)){
   autoTrip=queued;
   if(queued.runAfterWait===true)setFootRunning(true);
   busHud.hidden=false;busCancel.hidden=false;busBoard.hidden=true;busLastWalk.hidden=true;
   busCaption.textContent='正在核对候车点「'+queued.leg.from+'」和实车班次。';
  }
  const approach=takeMetroApproach(()=>sessionStorage,visualScope,pose,metro?.name);
  if(approach&&!readBoardedRide(sessionStorage,visualScope)&&!queued&&!target&&!hallGoal&&!autoTrip&&!waypoint&&!path.length&&!nav&&metroWalkReady(pose,data)){
   const outside=approach.state==='metro-approach';
   const gate=outside?metroStreetGate(approach.from):metro2Gate;
   // Replan only the walk, from the independently restored position.
   // The normal station flow still verifies the train, doors and ticket.
   if(gate&&society.live()&&!society.boardingIssue()&&
      (outside?startAutoWalk({...gate,name:approach.from},true):metroIndoorWalk({...gate,id:'service'}))){
    autoTrip=approach;
    if(approach.runToGate&&personalWalkActive)setFootRunning(true);
    delete approach.runToGate;
    tell('已恢复步行，正前往'+approach.from+'站'+(outside?'入口。':'站台。'));
   }else tell('暂时无法恢复进站步行，请重新规划路线。');
  }
  if(target&&pose.x===x&&pose.y===y&&stableStreetView(data)&&data?.me&&!data.me.railJourney&&
     !autoTrip&&!waypoint&&!busWait&&canPlanAtFeet()&&walkable(x,y,0)){
   const resume=()=>{if(!world.at(target.x,target.y)||!walkable(target.x,target.y,0))return;guideWalkingDestination(target.name,target.x,target.y);if(target.running&&personalWalkActive&&waypoint?.transit)setFootRunning(true)};
   if(!deferRuralRoute(target.name,target.x,target.y,resume))resume();
  }
 }
}
let reviewedScopeWait=null,reviewedScopeDenied=false,reviewedScopeEpoch=null;
function reviewedMapIdentityReady(){
 return !rebuilt||!reviewedScopeDenied&&reviewedScopeStatus(rebuilt.session.scope,society?.visualReturnScope(),
  society?.mapScopeReadState?.(),society?.sessionRejected())==='ready';
}
// Only the ordinary movement journal can keep an already verified room or
// street visible while its receipt is pending. Never release a scene change.
function pendingWalkVisible(session){
 return session.canRecoverMovement()&&session.localMovementAllowed()&&
  !session.nativeArrivalNotice()&&reviewedMapIdentityReady();
}
// Temporary identity/clock gaps may use a previously painted view only.
// Initial admission comes from the regular frame after identity and clock.
// A local street frame can paint before the movement receipt. Keep
// equipment controls current without advancing pursuit or custody.
function syncFootEquipment(){
 if(mapEntryPainted&&reviewedMapIdentityReady()&&!document.hidden&&!car&&!indoor())armory.update(true)
}
// The local synchronization loop can consume the last step without
// running update(). Reconcile only the walk UI, leaving route ownership,
// the measured position and any transfer to the ordinary frame.
function reconcileWalkControls(){
 if(path.length||canvas.dataset.route!=='walking'||!reviewedGroundWalk()||
    canvas.dataset.passenger||inDetention()||society?.sessionRejected())return;
 nav='';
 refresh();
 if(transferArrivalNotice?.route===path){
  tell(transferArrivalNotice.message);
  transferArrivalNotice=null;
 }else if(!waypoint?.transit){
  tell(near()?'到了。'+$('action').textContent+'。':'已结束步行。');
 }
}
function pendingLocalFootFrame(t,scene=null){
 const session=rebuilt?.session;
 if(!session||!reviewedGroundWalk()||session.localMovementAllowed?.()!==true||
    session.nativeArrivalNotice?.()&&!session.nativeArrivalCanWalk?.()||
    document.hidden||!session.ready(x,y))return false;
 const elapsed=Math.max(0,Math.min(.08,(t-last)/1000)),slices=Math.max(1,Math.ceil(elapsed/.04));
 if(elapsed>0&&!motionModalActive()&&!footRoutePaused()&&!pedestrianRoadFramePending&&!registeredFootMode){
  const [inputX,inputY]=streetMovementInput(stick,down),pitch=angle()&&!flatTrainCabin()?cam.pitch:1;
  const strength=Math.hypot(inputX,inputY)/(Math.hypot(inputX,inputY/pitch)||1);
  const [a,b]=perspective?rotate(inputX,inputY,perspective.heading()+Math.PI/2):rotate(inputX*strength,inputY*strength/pitch,-angle());
  for(let i=0;i<slices;i++){
   const dt=elapsed/slices,waterBefore=manualLakeFooting(),wants=running||down.has('ShiftLeft')||down.has('ShiftRight');
   const gait=footGait({wantsRun:wants&&!waterBefore,moving:!!(a||b||path.length),outside:true,formal:world63OwnerPlay,stride,seconds:dt,alreadyRan:frameSprintSeconds});
   const damage=armory.field.terrain(x,y,roomKey()).speed;
   const pace=gait.pace*lakePace(waterBefore,waterBefore?.kind==='deep'&&currentLakeCondition()?.swimTrained===true)*damage;
   const px=x,py=y;
   if(a||b){if(path.length)stop();const d=dt*pace/Math.max(1,Math.hypot(a,b));steer(a*d,b*d,true);}
   else if(path.length&&!waterBefore){
    let budget=dt*gait.pathPace*damage;
    while(budget>0&&path.length){const [u,v]=path[0],d=Math.hypot(u-x,v-y);if(d<.01){path.shift();continue}
     const step=Math.min(budget,d,4),bx=x,by=y;steerPlannedFoot((u-x)*step/d,(v-y)*step/d);
     if(x===bx&&y===by)break;budget-=step;
    }
   }
   if(x!==px||y!==py){wasMoving=true;footPaceThisFrame=pace;if(gait.sprint&&!manualLakeFooting()){sprintedThisFrame=true;frameSprintSeconds+=dt;}}
  }
 }
 canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
 reconcileWalkControls();
 syncFootEquipment();
 // This admitted street walk returns before the normal compass tick.
 // A depot pickup only paints directions. Never advance other destinations
 // or board automatically while the position is being saved.
 if((scene==='ordinary-sync-view'||scene==='native-arrival-view')&&mapEntryPainted&&
    waypoint?.pickup&&waypoint.depotKey&&reviewedMapIdentityReady()&&!inDetention()&&
    !registeredDriveGap&&!registeredDepartureAwaitingCurrent()&&!registeredPickupPending&&
    !footRoutePaused())compass();
 draw(t);lastPaint='ordinary-local-sync';lastTick=Math.floor(t/(perspective?50:1000/32));pad();
 if(!mapEntryPainted&&(
    scene==='ordinary-sync-view'&&pendingWalkVisible(session)||
    scene==='native-arrival-view'&&!session.fault()&&session.nativeArrivalCanWalk()&&reviewedMapIdentityReady()))
  revealStreetView();
 lastAutoNavAdvance=null;last=t;queueMainFrame();return true;
}
function reviewedScopeFrame(t){
 if(!rebuilt||!mapEntryPainted)return false;
 const state=reviewedScopeStatus(rebuilt.session.scope,society?.visualReturnScope(),
  society?.mapScopeReadState?.(),society?.sessionRejected());
 const epoch=society?.mapScopeReadEpoch?.();
 const interrupted=reviewedScopeEpoch!==null&&epoch!=null&&epoch!==reviewedScopeEpoch;
 if(epoch!=null)reviewedScopeEpoch=epoch;
 if(reviewedScopeDenied||state==='denied'){
  if(!reviewedScopeDenied){
   reviewedScopeDenied=true;reviewedScopeWait=null;
   holdRebuildFrame('角色已变化或身份未获确认。请重新连接以核实当前位置。');
  }else{clearInput();path=[];nav=''}
  lastAutoNavAdvance=null;last=t;queueMainFrame();return true;
 }
 if(state==='wait'){
  if(!reviewedScopeWait){
   const localFoot=reviewedGroundWalk()&&rebuilt.session.localMovementAllowed?.()===true;
   const scenePending=!!reviewedSceneReader(rebuilt.session);
   const owns=!localFoot&&!scenePending&&!document.body.hasAttribute('data-world63-map-loading');
   reviewedScopeWait={owns,localFoot,scenePending,aria:canvas.parentElement.getAttribute('aria-busy')};
   if(owns){
    document.body.setAttribute('data-world63-map-loading','');
    canvas.parentElement.setAttribute('aria-busy','true');
    $('world63Loading')?.removeAttribute('hidden');
    const note=$('world63LoadingText');
    if(note){note.dataset.waiting='scope-temporary';note.textContent='正在连接共享状态，原角色位置已保留。'}
   }
  }
  if(reviewedScopeWait.localFoot&&pendingLocalFootFrame(t))return true;
  if(!reviewedScopeWait.scenePending)clearInput();
  throttle=0;yawRate=0;
  lastAutoNavAdvance=null;last=t;queueMainFrame();return true;
 }
 // A successful read after a temporary gap never clears a still-held
 // ordinary walking direction. Do not consume the elapsed outage budget.
 if(interrupted){if(!reviewedGroundWalk()&&!reviewedSceneReader(rebuilt.session))clearInput();throttle=0;yawRate=0;lastAutoNavAdvance=null;last=t}
 if(reviewedScopeWait){
  const past=reviewedScopeWait;reviewedScopeWait=null;
  if(!past.localFoot&&!past.scenePending)clearInput();last=t;
  const note=$('world63LoadingText');
  if(past.owns&&note?.dataset.waiting==='scope-temporary'&&
     (!rebuilt.session.fault()||pendingWalkVisible(rebuilt.session)||reviewedSceneReader(rebuilt.session))){
   delete note.dataset.waiting;
   $('world63Loading')?.setAttribute('hidden','');
   if(past.aria===null)canvas.parentElement.removeAttribute('aria-busy');
   else canvas.parentElement.setAttribute('aria-busy',past.aria);
   document.body.removeAttribute('data-world63-map-loading');
  }
 }
 return false;
}
function pauseReviewedFrontage(){
 const session=rebuilt.session;
 if(!reviewedFrontageHold){
  reviewedFrontageHold={scope:session.scope,point:[x,y],pending:false};
  clearInput();if(autoTrip)cancelAutoTrip();transitGuide?.cancel();setWaypoint(null);path=[];nav='';
  lastAutoNavAdvance=null;
  tell('当前街区建筑发生变化，原脚点已保留。仅可沿已核实的邻近方向主动脱离；无法通行请等待地图核验。');
 }
}
function reviewedFrontageFrame(t){
 const hold=reviewedFrontageHold,session=rebuilt?.session;
 if(!hold||!session)return false;
 if(session.scene()!=='street'){reviewedFrontageHold=null;return false}
 if(session.fault())return false; // the existing authoritative recovery UI owns this fault
 const current=()=>reviewedFrontageHold===hold&&reviewedMapIdentityReady()&&hold.scope===session.scope&&
  !document.hidden&&!indoor()&&!rebuilt.inside()&&!car&&!cab&&!cycleRide&&!passage&&!silverRide&&!streetTramRide&&!coastRide&&!bridgeRide&&!trainRide&&!roadTrip;
 const exact=()=>session.saved()?.scene==='street'&&session.saved().point[0]===x&&session.saved().point[1]===y&&
  session.street()[0]===x&&session.street()[1]===y;
 const release=()=>{reviewedFrontageHold=null;clearInput();last=t;lastAutoNavAdvance=null;
  tell('原位置已核对，请重新规划步行路线。');};
 // An original committed result may return while the page is hidden or
 // the life read temporarily unavailable. Reconcile its exact receipt on the
 // next visible frame, never send the same move again.
 if(current()&&!hold.pending&&hold.escape){
  const receipt=hold.escape,p=confirmedFrontageEscape(session,receipt);
  if(p&&((x===receipt.from[0]&&y===receipt.from[1])||(x===p[0]&&y===p[1]))){
   [x,y]=p;hold.escape=null;lastPaint='';pedestrianRoadFramePending=true;destinations();refresh();
  }else if(!session.locked()&&!session.fault()&&session.saved().seq===receipt.seq&&
     session.saved().point[0]===receipt.from[0]&&session.saved().point[1]===receipt.from[1]){
   hold.escape=null;tell('邻近出口未获得正式位置确认，原脚点已保留。');
  }
 }
 const mapReady=current()&&session.ready(x,y),ground=rebuilt.world.ground();
 if(mapReady&&!hold.pending&&!session.locked()&&exact()&&walkable(x,y,0)&&ground.clear([x,y],[x,y])){
  release();return false;
 }
 // Settle only previously queued ordinary movement; never generate an
 // automatic route, board a vehicle, or jump after the frontage refresh.
 if(!hold.pending)session.advance(t);
 path=[];nav='';lastAutoNavAdvance=null;last=t;
 const input=streetMovementInput(stick,down);
 if(mapReady&&!hold.pending&&!hold.escape&&!session.locked()&&exact()&&!paused()&&input.some(Boolean)){
  const pitch=angle()&&!flatTrainCabin()?cam.pitch:1;
  const strength=Math.hypot(...input)/(Math.hypot(input[0],input[1]/pitch)||1);
  const direction=perspective?rotate(input[0],input[1],perspective.heading()+Math.PI/2):
   rotate(input[0]*strength,input[1]*strength/pitch,-angle());
  const point=[x,y],next=frontageEscapePoint({point,input:direction,obstacle:(u,v)=>blocker('street',u,v,world,true),
   groundClear:(from,to)=>ground.clear(from,to),trafficClear:(from,to)=>!pedestrianVehicleBlocked(roadBodies,...from,...to)});
  if(next){
   hold.pending=true;hold.escape={seq:session.saved().seq,from:point,next};
   void confirmFrontageEscape(session,point,next,()=>current()&&x===point[0]&&y===point[1])
    .finally(()=>{hold.pending=false;if(reviewedFrontageHold===hold)clearInput()})
  }
 }
 if(!document.hidden&&(lastPaint===''||Math.floor(t/(1000/32))!==lastTick)){
  draw(t);lastPaint='frontage-hold';lastTick=Math.floor(t/(1000/32));
 }
 pad();queueMainFrame();return true;
}
const reviewedLawHud=createReviewedLawHud();
function paintReviewedLawHud(allow=true){
 if(allow&&inCustody(society?.tradeSnapshot()?.me?.armory?.case)){
  armory.update();return;
 }
 reviewedLawHud({snapshot:society?.tradeSnapshot(),scope:society?.visualReturnScope(),expected:rebuilt?.session.scope,
  accepted:allow&&society?.mapScopeReadState?.()==='confirmed'&&!society?.sessionRejected()&&!society?.visualReturnPending(),
  wanted:$('wantedHud'),status:$('orderStatus')});
}
function travelling(){return !!(car||cab||cycleRide||passage||silverRide||streetTramRide||coastRide||bridgeRide||trainRide||roadTrip);}
function frame(t){
 streetDetail?.checkScope();
 retireMapPickOutsideStreet();
 if(reviewedScopeFrame(t)){paintReviewedLawHud(false);return;}
 if(reviewedRegisteredReleaseFrame(t))return;
 if(registeredDriveGap?.stage==='reading'||registeredDriveGap?.stage==='anchor'){
  syncOfficialVehicleAction();last=t;queueMainFrame();return
 }
 if(reviewedFrontageFrame(t))return;
 prepareFormalEncounter();
 if(motionModalActive()){
  // The modal paints its own authoritative sample. The normal map frame,
  // local movement, navigation, view saving and impact simulation do not run.
  last=t;queueMainFrame();return
 }
 world63Phone?.();
 if(officialHomeBuild&&!sameOfficialHome(officialHomeBuild.binding))clearOfficialHomeBuild();
 if(officialHomeRead)void resumeOfficialHomeRead();
 // The authenticated position must be resolved before the same frame paints
 // and reveals the canvas. A clock sample alone is not a usable admission.
 const state=streetReentryStatus({painted:mapEntryPainted,clockReady:society?.sceneClockReady?.(),
  pending:society?.visualReturnPending(),scope:society?.visualReturnScope(),locked:visualReturn?.locked()});
 ruralResumeWaiting=false;
 const changed=state==='identity-changed'||state==='ready'&&!resumeStreetView();
 if(qa5StartupDiagnostic)qa5StartupFrame(state,changed,mapEntryPainted,ruralResumeWaiting||reviewedDriveResumeWaiting,society,visualReturn?.locked());
 if(ruralResumeWaiting||reviewedDriveResumeWaiting){last=t;queueMainFrame();return}
 if(state==='ready'&&!changed&&!rebuilt)restorePersistedBusRide();
 if(state!=='ready'||changed){
  if(rebuilt)paintReviewedLawHud(false);
  if(!changed&&mapEntryPainted&&reviewedMapIdentityReady()&&pendingLocalFootFrame(t))return;
  const note=$('world63LoadingText');
  if(changed&&!document.body.hasAttribute('data-world63-map-loading')){
   clearInput();path=[];nav='';
   document.body.setAttribute('data-world63-map-loading','');
   canvas.parentElement.setAttribute('aria-busy','true');
   $('world63Loading')?.removeAttribute('hidden');
  }
  if(note&&(changed||society&&!society.visualReturnPending()||t-mapEntryStarted>7500)){
   const phase=changed?'identity-change':'retry';
   const read=society?.mapScopeReadState?.();
   const message=changed?'当前账号或角色已变更。请重新连接，避免进入上一角色的位置。':
    society?.sessionRejected?.()?'登录状态已失效，请重新登录。':
    read==='rejected'?'当前角色或授权未通过核对，无法进入上次的位置。':
    society?.visualReturnPending?.()?'仍在等待角色和世界时间，收到确认后会自动进入。':
    read==='transient'?'暂时未收到完整的角色信息，正在自动重试。':
    '还没核对正式世界时间和角色，未读取上次的位置。';
   if(note.dataset.waiting!==phase)note.dataset.waiting=phase;
   if(note.textContent!==message)note.textContent=message;
  }
  benchPosture.stand();delete canvas.dataset.benchSeated;
  if(libraryReaderPage!==null)closeLibraryReader();
  last=t;
  queueMainFrame();return
 }
 if(rebuilt){
  if(society?.visualReturnScope()!==rebuilt.session.scope||society?.sessionRejected()){
   paintReviewedLawHud(false);
   holdRebuildFrame('角色已变化。请重新连接以核实该角色的地图位置。');
   last=t;queueMainFrame();return;
  }
  if(inCustody(society?.tradeSnapshot()?.me?.armory?.case)||inDetention())updateDetention();
  const nativeTrip=travelling();
  const scene=rebuilt.frame({time:t,worldMs:society?.npcWorldTime(),width:size.w,height:size.h,ratio:size.d,scale:zoom,
   input:streetMovementInput(stick,down),paused:paused()||document.hidden,
   run:running||down.has('ShiftLeft')||down.has('ShiftRight'),
   outdoor:!indoor()&&!!(car||cycleRide||cab||silverRide||streetTramRide),nativeTrip,onFoot:!indoor()&&!nativeTrip});
  if(scene==='ordinary-sync-view'||scene==='native-arrival-view'||scene==='native-arrival-paint'||scene==='native-arrival-hold'){
   // Keep the same physical local view and movement. No automatic
   // boarding, business or arrival is dispatched while position is pending.
   paintReviewedLawHud();
   if((scene==='native-arrival-view'||scene==='ordinary-sync-view')&&pendingLocalFootFrame(t,scene))return;
   if(scene==='ordinary-sync-view'||scene==='native-arrival-view')syncFootEquipment();
   if(!document.hidden&&scene!=='native-arrival-hold'){draw(t);lastPaint='ordinary-local-sync';lastTick=Math.floor(t/(perspective?50:1000/32))}
   // No observed landing yet. Show only the verified checkpoint we just
   // drew. Do not advance a walk, consume an intent or confirm an arrival.
   if(scene==='native-arrival-paint'&&!mapEntryPainted&&!document.hidden&&
      reviewedGroundWalk()&&reviewedMapIdentityReady()&&!rebuilt.session.fault()){
    const pending=rebuilt.session.nativeArrivalNotice?.(),[sx,sy]=rebuilt.session.street();
    if(pending?.ownerMarker&&pending.point===null&&sx===x&&sy===y&&
       pending.base[0]===sx&&pending.base[1]===sy)revealStreetView();
   }
   last=t;pad();queueMainFrame();return;
  }
  if(scene){
   paintReviewedLawHud();
   const session=rebuilt.session;
   if(rebuilt.inside()&&(!session.fault()||
      !mapEntryPainted&&!document.hidden&&canvas.dataset.mapScene==='floor'&&
      session.scene()==='floor'&&session.floor()&&pendingWalkVisible(session)))revealStreetView();
   last=t;queueMainFrame();return;
  }
 }
 if(ruralTerrain&&!indoor()&&!ruralRegionReady(x,y,{view:true})){last=t;queueMainFrame();return}
 reconcileWalkControls();
 const manual=streetMovementInput(stick,down).some(Boolean);
 if(manual&&ruralTerrain){ruralTerrain.cancelRoute();ruralPendingRoute++}
 if(world63OwnerPlay)syncOfficialVehicleAction();
 if(sunnyShowcaseLit&&!sunnyLight.current(sunnyContext(80),t))setSunnyShowcaseLit(false);
 if(libraryReaderPage!==null&&(manual||libraryReader.current(libraryReaderContext())===null))closeLibraryReader();
 if(world63OwnerPlay){
  const scope=benchScope();
  const seated=benchPosture.active(scope,x,y,!!scope&&benchOnFoot(),
   manual||path.length>0||!!autoTrip||!!waypoint?.transit||!!busWait||!!jumpHeight(t)||!!armory.held());
  if(seated&&canvas.dataset.benchSeated!==seated)canvas.dataset.benchSeated=seated;
  else if(!seated&&canvas.dataset.benchSeated)delete canvas.dataset.benchSeated;
  gear?.syncOwnerEquipment();
  if(autoTrip&&manual&&!silverRide)cancelAutoTrip();
  let serviceChanged=false;
  // Only one local service validation budget may run on each frame.
  const qingheBefore=qingheBus.state(world,x,y),regionalBefore=regionalBus.state(world,x,y),
   campusBefore=campusFederalValidation.state(world,x,y),civicRef=civicValidation.compiled(world),
   xuelinBefore=xuelinValidation.state(world,civicRef,x,y,civicValidation.settled(world)),finderXuelin=activeXuelinFinderStop();
  const offscreenXuelin=finderXuelin&&xuelinFinderState(finderXuelin)==='validating';
  if(silverRightSurvey.relevant(x,y))getSilverRightRoute();
  // Reload may start outside the service area. Rebuild the existing seat
  // first and its connector next, sharing the normal per-frame work slice.
  const connector=autoTrip?.state==='ride'?autoTrip.legs?.[autoTrip.index+1]:
   autoTrip?.state==='resume-connector'?autoTrip.legs?.[autoTrip.index]:
   autoTrip?.state==='verify-approach'||autoTrip?.state==='verify-wait'?autoTrip.leg:null;
  const priority=[silverRide?.key,connector?.line?.route].find(key=>apricotLocal.pendingRoute(world,key))??
   (tripApproval.open&&!silverRide?apricotLocal.pendingOrigin(world,column(x),row(y)):null);
  if(world63OwnerPlay&&previousApricot.pendingRoute(world,silverRide?.key)){
   serviceChanged=previousApricot.pump(world,{x,y,priority:silverRide.key});
  }else if(world63OwnerPlay&&retiredApricot.pendingRoute(world,silverRide?.key)){
   serviceChanged=retiredApricot.pump(world,{x,y,priority:silverRide.key});
  }else if(priority){
   serviceChanged=apricotLocal.pump(world,{x,y,priority});
  }else if(silverRightSurvey.state(world)==='validating'){
   serviceChanged=silverRightSurvey.pump(world);
  }else if(apricotSix.state(world)==='validating'){
   serviceChanged=apricotSix.pump(world);
  }else if(qingheBefore==='validating'){
   qingheBus.pump(world,{x,y});serviceChanged=qingheBus.state(world,x,y)!==qingheBefore;
  }else if(regionalBefore==='validating'){
   regionalBus.pump(world,{x,y});serviceChanged=regionalBus.state(world,x,y)!==regionalBefore;
  }else if(campusBefore==='validating'){
   campusFederalValidation.pump(world,{x,y});serviceChanged=campusFederalValidation.state(world,x,y)!==campusBefore;
  }else if(civicRef&&(xuelinBefore==='validating'||offscreenXuelin)){
   serviceChanged=xuelinValidation.pump(world,civicRef,{x,y,finderStop:finderXuelin});
  }else if($('travel').open&&regionalBus.finderStatus(world)==='validating'){
   serviceChanged=regionalBus.pumpFinder(world);
  }else if($('travel').open&&campusFederalValidation.finderStatus(world)==='validating'){
   serviceChanged=campusFederalValidation.pumpFinder(world);
  }else if(tripApproval.open&&regionalBus.planningPending?.(world)){
   regionalBus.pumpPlanning?.(world)&&refreshTripPlanning?.(true);
  }else if(tripApproval.open&&campusFederalValidation.planningPending(world)){
   campusFederalValidation.pumpPlanning(world)&&refreshTripPlanning?.(true);
  }else serviceChanged=apricotLocal.pump(world,{x,y,finder:$('travel').open});
  if(tripApproval.open){
   if(regionalBus.planningPending?.(world))regionalBus.pumpPlanning?.(world);
   if(campusFederalValidation.planningPending(world))campusFederalValidation.pumpPlanning(world);
   refreshTripPlanning?.();
  }
  if(serviceChanged){openTransit.refreshPhysicalServices?.();refreshTripPlanning?.(true);refreshFinderBusLookup?.(true)}
  else if(finderXuelin||$('travel').open&&(regionalBus.finderStatus(world)||campusFederalValidation.finderStatus(world)))refreshFinderBusLookup?.();
  if(!reviewedGroundAwaiting()){updateSilverApproachWait();updateAutoTrip()}
  maybeValidateCivic();updateSilverBus();updateStreetTramRide();updateMetro2();
 }
 if(!reviewedGroundAwaiting()){updateBridgeApproach(manual);transitGuide?.tick({manual})}
  // Only deliberate movement returns to the aisle. A held object or an old
  // navigation path must not continually force the interior camera.
  if(exterior()&&manual)passage.view(true);
  if(passage?.windowSide?.()&&manual)passage.window(0);
  if(passage?.windowSide?.()&&trainRide?.windowPose){
   pad();last=t;
   if(t-lastTrainFrame>45){
    paintRailCabinWindow(t,trainRide.windowPose,passage.windowSide());lastTrainFrame=t
   }
   queueMainFrame();return
  }
  if(exterior()){
   pad();
   last=t;
   if(t-lastTrainFrame>45){
    // A carriage camera change must never move the rider's online position.
    const px=x,py=y;
    try{drawingLandscape=true;x=trainRide.x;y=trainRide.y;draw(t);revealStreetView();lastTrainFrame=t}
    finally{drawingLandscape=false;x=px;y=py}
   }
   queueMainFrame();return
  }
  updateDetention();updateWalk(t);if(coastService)updateCoastRide();
  const work=society?.tradeSnapshot()?.me.work;
  const post=work?.post,stamp=society?.npcWorldTime();
  const onPost=post?.until>stamp&&!indoor()&&!car&&!cab&&!bridgeRide&&Math.hypot(x-post.x,y-post.y)<=265;
  updateDesk(onPost?post:null,onPost?streetInstruction(post,society?.tradeSnapshot()?.associations?.events).mode:'',stamp);
  const alert=$('shiftAlert');
  alert.hidden=!work?.offSite||!!work.done||!!watching||!!car||!!cab||inDetention();
  if(!alert.hidden){
   const hint='离岗 '+Math.floor((work.away||0)/50000)+' / 30 秒 · 交接';
   if(alert.textContent!==hint)alert.textContent=hint;
  }
  const active=!footRoutePaused()&&(shoreAssist&&canAssistShore()||walkingMarch||cab||bridgeRide||car||cycleRide||t<air+600||down.size||stickPointer!==null||path.length||phase);
  wasMoving=exerting=sprintedThisFrame=false;frameSprintSeconds=footPaceThisFrame=0;
  // Manual motion still refuses to replay a hidden tab. Auto-navigation
  // may catch up by real elapsed time, in the same short collision steps.
  if(active&&!document.hidden){
   const raw=Math.max(0,(t-last)/1000);
   const direct=directNamedFootRoute();
   const elapsed=(direct&&raw>.16&&!backgroundAutoNavSample().ready?0:
    autoNavKeepsMoving()&&!car&&!cycleRide&&!roadTrip&&!manual?autoNavElapsedSeconds(raw*1000,{maxSeconds:direct||reviewedGroundWalk()?NAMED_FOOT_CATCHUP_SECONDS:120}):raw>2.5?0:Math.min(raw,.16))*(t<staggerUntil?.52:1);
   const count=Math.max(1,Math.ceil(elapsed/.04));
   if(elapsed>0)for(let n=0;n<count;n++)update(elapsed/count,t)
  }
  last=t;
  rememberStreetView(previousStreetMovement&&!wasMoving);
  previousStreetMovement=wasMoving;
  stride=society?.exert(sprintedThisFrame,false,directionAt);
  directionAt=null;
  updateSceneCondition(world63OwnerPlay&&(document.hidden||society?.sessionRejected()||!society?.visualReturnScope())
   ?null:society?.tradeSnapshot()?.me?.sceneCondition);
  const footing=manualLakeFooting(),inWater=!!footing;
  showLakeStatus(footing);
  const meter=$('breath');
  // A turn may span several frames without a step. Only retain a visible
  // sprint label during the transport's grace period. Never feed this
  // display state back to movement, stamina projection or position saving.
  const keepCaption=sprintCaption&&stride?.turnGrace===true;
  meter.hidden=inWater||!stride||car||!!cab||paused()||(!exerting&&!keepCaption&&stride.ratio>.995);
  sprintCaption=!meter.hidden&&!stride.stopPending&&!stride.winded&&stride.canRun&&
   (sprintedThisFrame||keepCaption);
  if(!meter.hidden){
   const level=stride.ratio*100;
   const label=(stride.stopPending?'停止同步中':stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';
   if(meter.firstElementChild.textContent!==label)meter.firstElementChild.textContent=label;
   meter.lastElementChild.value=level;
   canvas.dataset.stamina=level;
   canvas.dataset.pace=Math.round(footPaceThisFrame)
  }
  if(!indoor()&&!footRoutePaused()&&!silverRide&&!coastRide&&!streetTramRide){
    if(!trail.length||Math.hypot(x-trail[0].x,y-trail[0].y)>6){trail.unshift({x,y});trail.length=Math.min(32,trail.length)}
    if(!cab&&job)trackJob();
    if(waypoint)compass()
  }
  if($('wallet').dataset.hour!==String(hour())){
    $('wallet').dataset.hour=hour();ledger()
  }
  if(world63OwnerPlay&&!car&&!cab&&!passage&&!silverRide&&!coastRide&&!indoor()){
   const field=fieldCaption(world.at(x,y));
   if(lastFieldCaption!==field){lastFieldCaption=field;refresh()}
  }
  if(race)rally(t);
  const paint=[x,y,phase,dir,locationId,nav,zoom,yaw,hour(),Math.round(lighting()*100),cycleRide?.heading,cycleRide?.speed].join(':');
  helper.update(society?.trade(),society?.sceneTime(),!indoor()&&!car&&!cab&&near(),!paused()&&!cab);
  if(ownerAk47Pulse||!mapEntryPainted||sports.active()||!$('incident').hidden||society?.tradeSnapshot()?.me.armory?.case||active||paint!==lastPaint||(!paused()&&Math.floor(t/(perspective?50:1000/32))!==lastTick)){
   draw(t);lastPaint=paint;lastTick=Math.floor(t/(perspective?50:1000/32));
   revealStreetView();
  }
  armory.update();
  if(leavingClass&&!path.length){
   leavingClass=false;
   if(room?.seat&&indoor()&&near()==='exit')enterFloor(world.venues.get(here()),1)
  }
  daily.update();
  pad();queueMainFrame()
}
function showCourt(file){
 const pending=file.stage==='criminalHold',t=file.testimony,j=file.judgment;
 $('title').textContent=(pending?'刑事案卷':'法院判决')+(file.docket?' · 第 '+file.docket+' 号':'');
 const charges=file.offences.filter(e=>e.classification==='犯罪').map(e=>e.label);
 $('body').textContent=charges.join('、')+'\n扣押 '+file.seized.length+' 件枪支及 '+file.seizedGoods+' 件违禁品';
 $('visit').hidden=true;
 const choices=$('rides');choices.replaceChildren();
 const sheet=document.createElement('section');
 sheet.className='courtSheet';sheet.dataset.stage=file.stage;
 function line(text,detail){
  const row=document.createElement('div'),value=document.createElement('strong');
  value.textContent=detail;row.append(text,value);sheet.append(row);
 }
 if(t){
  line('到案证词',t.players+' 名玩家作证');
  for(const n of t.locals)line(n.name+' · '+n.temper,n.willing?'证实配合':'谢绝作证');
  if(pending)line('证词经核实可减刑','最多 5 秒');
 }
 if(pending)line('本人陈述',file.legalStatement?'已提交':'待提交');
 else{
  for(const [label,value] of j.factors||[])line(label,(value>0?'+':'')+value+' 秒');
  line('原判刑期',j.term+' 秒');
  if(j.reviewSeconds!=null)line('法院复核',j.reviewSeconds?'减刑 '+Number(j.reviewSeconds.toFixed(2))+' 秒':'维持原判');
 }
 choices.append(sheet);
 const allowed=pending?!file.legalStatement:!file.appealed;
 const action=button(pending?'提交陈述':'申请复核',()=>{
  modal.close();armory.post(pending?'statement':'appeal');
 });
 action.disabled=!allowed;choices.append(action);
 if(pending)choices.append(button('刷新证词',async()=>{
  await society.compete();
  const latest=society.tradeSnapshot()?.me.armory?.case;
  if(modal.open&&sheet.isConnected&&confinement(latest))showCourt(latest);
 }));
 if(!modal.open)modal.showModal();
}
let courtSync=0,detainedRole=null;
function updateDetention(){
 const current=society?.tradeSnapshot();
 // An unavailable overview cannot release an occupant or move a new role.
 if(!current?.me||society?.sessionRejected())return;
 const file=current.me.armory?.case;
 const scope=society.visualReturnScope(),cid=current.me.cid,generation=current.me.generation??current.life?.generation;
 const role=scope&&cid&&Number.isSafeInteger(generation)?JSON.stringify([scope,cid,generation]):null;
 if(world63OwnerPlay&&(inCustody(file)||inDetention())&&(!role||!current.me.armory||!society.caseClock()||
    society.mapScopeReadState()!=='confirmed'||detainedRole&&role!==detainedRole))return;
 if(confinement(file)&&!inDetention())detainedRole=role;
 if(inCustody(file)&&$('armory').open)$('armory').close();
 if(online?.legalStage()&&online.legalStage()!==file?.stage&&performance.now()>courtSync){
  courtSync=performance.now()+1800;society?.compete()
 }
 if(confinement(file)&&!inDetention()){
  clearInput();stop();
  if(cycleRide){
   const rack=cycleRack.find(q=>q.id===cycleRide.id);
   if(rack)Object.assign(rack,cycleRide,{speed:0,blocked:false});
   cycleRide=null;syncCycleHud()
  }
  car=false;bridgeRide=null;floor=1;
  locationId=detentionRoom(file.city);
  room={service:[...detention.desk,'值班台','提交陈述',[508,217,96,73]],gate:[...detention.gate,'羁押区铁门','查看动作',[364,407,112,50]]};
  locNames[locationId]='羁押区';locNames.gate='羁押区铁门';locNames.service='值班台';
  guideLines.gate='在动作面板可查看现场选择。';guideLines.service='可提交陈述或申请复核。';
  [x,y]=detention.spawn;
  roomArt=detentionArt(file.station?.name||'羁押区');destinations();refresh();
  tell('已押送至'+(file.station?.name||'')+'羁押区。当前处于羁押状态，暂不可使用武器或装备。');
 }else if(!confinement(file)&&inDetention()){
  try{
   const armory=society?.tradeSnapshot()?.me?.armory;
   const city=Number(String(locationId).slice('detention-'.length))||0;
   const lookup=station=>{
    const tile=world?.at?.(station.i*width,originY(station.j));
    return tile?.stops?.[station.id]||tile?.stops?.[tile?.key?'stop'+tile.key:'bus']||null;
   };
   const checkpoint=rebuilt?.session?.street();
   const point=checkpoint?.length===2&&checkpoint.every(Number.isFinite)?checkpoint:
    detentionReleaseStop(armory?.returnStation,lookup)
    ||detentionReleaseStop(address(city,1),lookup)
    ||nearestStreetFallback([
     street.bus,street.home,street.shop,
     world?.at?.(coreX,coreY)?.stops?.bus,
     [coreX+160,coreY+200]
    ]);
   if(point)[x,y]=point;
   else [x,y]=[coreX+160,coreY+200];
  }catch{
   [x,y]=[coreX+160,coreY+200];
  }
  clearInput();stop();locationId='street';roomArt=null;destinations();refresh();
  detainedRole=null;
  if(modal.open&&$('rides').querySelector('.courtSheet'))modal.close();
  void online?.refresh();
  tell(file?'你已离开羁押区，警方正在追捕。':'已办理离所。');
 }
 if(inDetention()){
  const sheet=modal.open&&$('rides').querySelector('.courtSheet');
  if(sheet&&sheet.dataset.stage!==file.stage)showCourt(file);
  const text=file.stage==='criminalHold'?'提交陈述':'申请复核';
  if(room.service[3]!==text){room.service[3]=text;refresh()}
 }
}
let floor=1;
const shifts={
  civic:['设施维护室','检修灯光','站务员'],education:['自然实验室','整理标本','实验员'],
  office:['城市设计室','校对图纸','建筑师'],healthcare:['医护培训室','整理物资','护士长'],
  residential:['住户休息室','布置茶会','楼长'],retail:['仓库','分拣货物','仓管员']
};
function elevator(lot){
 clearInput();$('title').textContent=lot.name+' · 电梯';
 $('body').textContent='当前 '+floor+' 楼，选择目的楼层。';
 $('rides').replaceChildren();$('visit').hidden=true;
 const byFloor=new Map();
 for(const unit of residentialUnits(lot)){
  const rooms=byFloor.get(unit.floor)??[];
  rooms.push(unit.room);byFloor.set(unit.floor,rooms)
 }
 for(let n=lot.tower.floors;n>=1;n--){
  const rooms=byFloor.get(n);
  const btn=button(n+'F · '+floorLabel(lot,n)+(rooms?' · '+rooms[0]+'–'+rooms.at(-1)+'室':''),()=>{
   modal.close();enterFloor(lot,n)
  });
  btn.disabled=n===floor;$('rides').append(btn)
 }
 modal.showModal()
}
function activeHousing(data){
 const title=data?.me?.homeTitle;
 return title&&title.serial===data.me.homeRevision?{...title,until:'owner-'+title.serial}:data?.me?.lease
}
function officialHomeBinding(){
 if(!world63OwnerPlay||!indoor()||inStore()||inMetro()||inDetention()||
    society?.live()!==true||society.sessionRejected())return null;
 const data=society.tradeSnapshot(),lease=verifiedHousing(data),scope=society.visualReturnScope();
 if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||!Number.isSafeInteger(data?.tick)||
    !Number.isInteger(lease?.unit)||!wards[lease.unit]||floor!==(lease.floor??1)||
    (!data.me.homeTitle&&homeLeaseTiming(data)?.active!==true))return null;
 const address=apartment(lease.unit),key=address.id+':'+floor;
 return here()===address.id&&roomKey()===key&&matchesHomeAddress(address,lease,floor)?{unit:key,city:address.city,scope,until:lease.until}:null
}
function officialRentalExit(){
 if(!world63OwnerPlay||!indoor()||floor!==1||inStore()||inMetro()||inDetention()||
    society?.sessionRejected()!==false)return undefined;
 const id=here(),data=society.tradeSnapshot(),lease=activeHousing(data),scope=society.visualReturnScope();
 // The current right controls private entry/editing, never the safe exit
 // from a verified same-door residential lobby. A sale, lease replacement
 // or expired record removed while inside must not fall back to the road
 // marker. Keep the original matching-record route for old tenants.
 if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||!Number.isSafeInteger(data?.tick)||!data.me||
    roomKey()!==id+':1')return undefined;
 const address=Number.isInteger(lease?.unit)&&wards[lease.unit]&&
    (data.me.homeTitle||Number.isSafeInteger(lease.until))?apartment(lease.unit):null;
 const recorded=!!address&&address.id===id&&address.city===lease.city;
 const lot=world.venues?.get(id);
 const residential=lot?.plotId===id&&lot.use==='residential';
 if(!recorded&&!residential)return undefined;
 const door=street[id];
 if(!door)return null;
 const tile=world.at(door[0],door[1]);
 // With no matching right, the actual current geometry must independently
 // prove this exact residential lobby and exterior marker. It cannot
 // select a different door, spawn at home, or restore a private room.
 if(!recorded&&(lot.site||lot.closed||!tile||tile.lots?.filter(q=>q.plotId===id).length!==1||
    !tile.lots.includes(lot)||tile.stops?.[id]!==door))return null;
 const prior=rentalEntryFoot?.id===id&&rentalEntryFoot.scope===scope?rentalEntryFoot.point:null;
 return rentalDoorAccess(tile,id,(u,v)=>walkable(u,v,0),
  (u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),prior)?.point??null
}
function sameOfficialHome(binding){
 const live=officialHomeBinding();
 return !!live&&binding.unit===live.unit&&binding.city===live.city&&binding.scope===live.scope&&binding.until===live.until
}
function clearOfficialHomeBuild(){
 const gone=officialHomeBuild;officialHomeBuild=null;
 if(!gone)return;
 gone.module.discardHomeDrafts(gone.binding,gone.view.snapshot.layoutScope);
 if(gone.room!==room)return;
 const dialog=$('atelier');if(dialog?.open)dialog.close();
 path=[];nav='';room=gone.ordinary;roomArt=gone.ordinaryArt;
 if(!walkable(x,y,1)){[x,y]=room.exit}
 for(const [id,[,,name,action]] of Object.entries(room)){locNames[id]=name;guideLines[id]=action}
 destinations();refresh();lastPaint=''
}
function applyOfficialHome(data,ctx){
 if(!sameOfficialHome(ctx.binding)||ctx.room!==room)return false;
 const view=ctx.module.homeInterior(data,ctx.ordinary);
 path=[];nav='';room=view.stops;roomArt=view.art;
 const feet=ctx.returnPose&&homeReturnFeet(ctx.returnPose,view,x,y);
 if(feet)[x,y]=feet;
 officialHomeBuild={...ctx,room,view,returnPose:null};
 if(!view.canWalk(x,y))[x,y]=room.exit;
 for(const [id,[,,name,action]] of Object.entries(room)){locNames[id]=name;guideLines[id]=action}
 destinations();refresh();lastPaint='';
 return true
}
function officialHomeReadIdle(){
 return !document.hidden&&!path.length&&!paused()&&!streetMovementInput(stick,down).some(Boolean)
}
async function loadOfficialHomeBuild(lot,n,ordinary,ordinaryArt,restart=null){
 if(n!==floor||lot.use!=='residential')return false;
 const binding=officialHomeBinding();
 if(!binding)return false;
 if(restart?(officialHomeRead!==restart||room!==ordinary||!sameOfficialHome(restart.binding)):
    officialHomeRead?.ordinary===ordinary&&sameOfficialHome(officialHomeRead.binding))
  return !restart&&officialHomeRead.waiting===true;
 const read=restart??{lot,ordinary,ordinaryArt,binding,waiting:false};
 officialHomeRead=read;read.waiting=false;
 const current=()=>officialHomeRead===read&&room===ordinary&&sameOfficialHome(read.binding);
 const ready=()=>{
  if(!current())return false;
  if(path.length||streetMovementInput(stick,down).some(Boolean)||x!==ordinary.exit[0]||y!==ordinary.exit[1])read.returnPose=null;
  if(officialHomeReadIdle())return true;
  // A finished reply is never kept while movement/UI is active. Recheck
  // the original room/lease at a quiet frame and make one fresh GET instead.
  // A resumed read can also be interrupted, e.g. by the backpack.
  // Keep only the current room/right's waiting intent, never its old reply.
  read.waiting=true;
  return false
 };
 try{
  const adapter=await import('./city2d-home-interior.js?v=w63owner2-r149-pr71-art514-cdc0dd1ff0-xl32furniture532-df8b3109beca-xl32daily532-754acf4f206d');
  for(const delay of restart?[0]:[0,600,1400]){
   if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
   if(!ready())return false;
   try{
    const data=await adapter.fetchHomeInterior(read.binding,ordinary);
    return ready()&&applyOfficialHome(data,{module:adapter,binding:read.binding,room:ordinary,ordinary,ordinaryArt,title:lot.name,returnPose:read.returnPose})
   }catch(e){if(![403,409].includes(e.status))return false}
  }
 }catch{}
 finally{if(officialHomeRead===read&&!read.waiting)officialHomeRead=null}
 return false
}
function resumeOfficialHomeRead(){
 const read=officialHomeRead;
 if(!read)return;
 if(room!==read.ordinary||!sameOfficialHome(read.binding)){officialHomeRead=null;return}
 if(!read.waiting||!officialHomeReadIdle())return;
 return loadOfficialHomeBuild(read.lot,floor,read.ordinary,read.ordinaryArt,read)
}
function editOfficialHome(){
 const current=officialHomeBuild;
 if(!current||current.room!==room||near()!=='home-build-edit'||path.length||document.hidden||
    !sameOfficialHome(current.binding))return;
 const active=()=>officialHomeBuild===current&&current.room===room&&sameOfficialHome(current.binding);
 const finish=ready=>{
  if(!active()||document.hidden||near()!=='home-build-edit'||path.length||paused())return;
  if(!ready){tell('装修界面暂未载入，请再试一次。');return}
  clearInput();
  current.module.openHomeEditor(current.view.snapshot,current.binding,current.ordinary,current.title,active,data=>{
   if(active()&&applyOfficialHome(data,current))tell('租住公寓的室内布局已保存')
  })
 };
 void current.module.prepareHomeEditorStyle().then(finish,()=>finish(false));
}
function ruralVisitAllowed(){
 const data=society?.tradeSnapshot();
 return world63OwnerPlay&&national&&data?.me&&data.readOnly===true&&data.preview===false&&!!visualScope&&data.visualReturnScope===visualScope&&
   society.visualReturnScope()===visualScope&&society.live()===true&&!society.sessionRejected()&&!data.me.deceased&&
   data.me.lifeStatus!=='deceased'&&!data.me.ride&&!data.me.railJourney&&!busWait&&!autoTrip&&!roadTrip&&!trainRide&&!streetTramRide&&stableStreetView(data);
}
function safeRuralVisitView(lot,n){
 try{return makeRuralVisitView(lot,n)}catch{return null}
}
function showRuralVisit({home,lot,floor:n,feet,streetFoot},view=safeRuralVisitView(lot,n)){
 if(!view)return false;
 const spawn=feet??view.entry;
 if(!view.canWalk(...spawn))return false;
 clearInput();path=[];nav='';officialHomeBuild=rentalEntryFoot=null;
 floor=n;room=view.stops;roomArt=view.art;locationId=lot.plotId;[x,y]=spawn;
 ruralInterior={room,view,entry:streetFoot,door:lot.plotId,visit:home};
 locNames[lot.plotId]=lot.name;
 for(const [id,[,,name,action]] of Object.entries(room)){locNames[id]=name;guideLines[id]=action}
 canvas.dataset.floor=n;canvas.dataset.ruralHome=home;canvas.dataset.ruralRooms=view.roomCount;
 delete canvas.dataset.ruralBeds;
 destinations();refresh();lastPaint='';rememberStreetView(true);return true
}
function enterFloor(lot,n){
  closeNavDialogs();
  if(world63OwnerPlay&&lot?.residentialRegistrationPending===true&&lot.ruralSettlement){
   if(indoor()||n!==1||near()!==lot.plotId||!walkable(x,y,0)||pedestrianRoadPlace(world.at(x,y),x,y)!==null){tell('请实际走到民居的安全入口。');return}
   const visit=ruralVisitAllowed()?ruralVisitDoor(world,lot.plotId+'#101',[x,y],(u,v)=>walkable(u,v,0)):null;
   if(visit&&showRuralVisit({...visit,floor:1})){tell('独立民居 · 101室 · 可步行查看户内空间');return}
   const view=makeRuralInteriorView(lot);if(!view){tell('民居内部尚未通过步行验证。');return}
   const entry=[x,y];officialHomeBuild=rentalEntryFoot=null;floor=1;room=view.stops;roomArt=view.art;
   ruralInterior={room,view,entry,door:lot.plotId};locationId=lot.plotId;[x,y]=room.exit;
   locNames[lot.plotId]=lot.name;for(const [id,[,,name,action]] of Object.entries(room)){locNames[id]=name;guideLines[id]=action}
   canvas.dataset.floor=1;canvas.dataset.ruralBeds=view.plan.wholeHouseCapacity??view.plan.sleepingCapacity;canvas.dataset.ruralRooms=view.plan.roomCount;
   destinations();refresh();lastPaint='';tell('独立民居 · '+view.plan.sleepingCapacity+'个实际床位 · 尚未完成正式入住登记');rememberStreetView(true);return
  }
  ruralInterior=null;delete canvas.dataset.ruralBeds;delete canvas.dataset.ruralRooms;delete canvas.dataset.ruralHome;
  if(world63OwnerPlay&&!indoor()){
   rentalEntryFoot=null;
   if(lot.use==='residential'&&near()===lot.plotId&&walkable(x,y,0)){
    const tile=world.at(x,y),scope=society?.visualReturnScope();
    const foot=typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&tile?.lots?.includes(lot)
     ?rentalDoorAccess(tile,lot.plotId,(u,v)=>walkable(u,v,0),(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),[x,y])?.point:null;
    if(foot){rentalEntryFoot={id:lot.plotId,point:foot,scope};lastSafeStreet={x:foot[0],y:foot[1]}}
   }
  }
  officialHomeBuild=null;floor=n;
  const library=lot.plotId==='school'||lot.schoolIndex!=null;
  const up=n>1,office=library||lot.sector!=null&&lot.h>=140;
  const area=library?'图书馆':['市政会议室','勤务调度室','监察听证厅','信贷审批室','院务办公室','教务处','经理室','生产计划室','调度室','工程项目部','经营室','新闻编辑室'][lot.sector];
  const corridor=corridorLabel(lot,n);
  const [title,activity]=corridor&&!lot.tower&&n>2?[corridor,'查看本层门牌']:lot.tower?[floorLabel(lot,n),n===lot.tower.floors?'打理花圃':'拜访街坊']:n===3?[area,library?'查看书目':lot.sector<3?'查看案件':'查看经营']:shifts[lot.use];
  const officeInfo=landmarks.find(q=>q.code===lot.officeCode);
  const label=officeInfo?(up?officeInfo.hall:officeInfo.desk):lot.tower?title:n===3?area:up?'值班台':services[lot.use][0];
  room={service:[420,250,label,up?activity:'查看'+label,furniture[4]],
    exit:[420,490,up?'下楼':'出口',up?'回到'+(n-1)+'楼':'走出'+lot.name,store.exit[4]]};
  if(world63OwnerPlay&&sunnyMallFloor(lot,n)){
   room['mall-showcase']=[sunnyShowcase.x,sunnyShowcase.y,'橱窗展柜','查看橱窗展柜',furniture[sunnyShowcase.fixture]];
   locNames['mall-showcase']='橱窗展柜';guideLines['mall-showcase']='走到展柜旁，可点亮实际陈列。'
  }
  if(library&&n===3){
   if(world63OwnerPlay){
    room['library-table']=[libraryTable.x,libraryTable.y,'阅览桌','翻阅桌上选读册',libraryTable.box];
    locNames['library-table']='阅览桌';guideLines['library-table']='到桌前翻阅馆内选读。';
   }
   stacks.forEach(({x,y,label},i)=>{
    const key='shelf'+i;
    room[key]=[x,y,label+'书架','阅读'+label+'书籍',furniture[i]];
    locNames[key]=label+'书架';guideLines[key]='走到书架前阅读今日选篇。'
   })
  }
  if(!up&&lot.sector===10&&lot.plotId==='district-'+lot.city+'-10'){
   marketStands.forEach(({x,y,label},i)=>{
    const key='produce'+i;
    room[key]=[x,y,label+'摊','挑选'+label,i?furniture[i]:[325,164,86,60]];
    locNames[key]=label+'摊';guideLines[key]='走到摊前挑菜或与摊主商量拼单。'
   })
  }
  if(n===2&&lot.schoolIndex!=null){
   room.service[2]='实训台';room.service[3]='查看专业实训'
  }
  if(n===2&&lot.sector===5&&lot.plotId==='district-'+lot.city+'-5'&&society?.live()){
   room.exit=[161,490,'下楼','回到一楼',[99,478,124,49]];
   room.service[2]='讲台';
   room.seat=[...seat,'旁听座位','查看课堂',[149,213,76,61]];
   locNames.seat='旁听座位';guideLines.seat='靠近座位，点互动参加银杏观察课。'
  }
  if(!up&&lot.plotId==='district-'+lot.city+'-'+lot.sector&&society?.live()){
   const [name,item]=counters[lot.sector];
   room.counter=[166,236,name,'查看'+name,furniture[0]];
   locNames.counter=name;guideLines.counter='查看'+item+'，可以领用、归还或整理。'
  }
  if(!up||office&&n===2)room.stairs=[630,450,n===2?'电梯':'楼梯',n===2?'前往'+area:'上楼',[570,472,128,61]];
  if(room.seat&&room.stairs)room.stairs=[665,490,'电梯','前往'+area,[601,478,128,49]];
  locNames.stairs=n===2?area:title;guideLines.stairs=n===2?'搭乘电梯到三楼。':'上楼可以帮忙'+activity+'。';
  locNames.service=label;guideLines.service=n===3?activity+'。':up?'去值班台'+activity+'，赚取联邦币。':'走到'+label+'前查看。';
  if(n===2&&lot.schoolIndex!=null){locNames.service='实训台';guideLines.service='到实训台参加专业实训。'}
  locNames.exit=up?'下楼':'出口';guideLines.exit=up?'回到'+(n-1)+'楼。':'回到'+lot.name+'门前。';
  if(lot.tower){
   room.stairs=[630,450,'电梯','乘电梯',[570,472,128,61]];
   locNames.stairs='电梯';guideLines.stairs='选择 1 到 '+lot.tower.floors+' 楼。';
   guideLines.service=activity+'。';
   if(up){room.exit[3]='返回一楼大厅';guideLines.exit='回到一楼大厅。'}
  }
  if(corridor&&!lot.tower&&n<lot.levels&&!room.stairs){
   room.stairs=[630,450,'楼梯','上楼',[570,472,128,61]];
   locNames.stairs='楼梯';guideLines.stairs='前往'+(n+1)+'楼'
  }
  if(officeInfo){
   room.service[3]='查阅机构与服务';
   guideLines.service=room.service[3];locNames.stairs=officeInfo.hall;
   if(!up)room.stairs[3]='前往'+officeInfo.hall
  }
  roomArt=up?upperRoom(lot,officeInfo?.hall||title,n,office||!!lot.tower):lobby(lot,label);
  locationId=lot.plotId;x=room.seat?161:420;y=490;destinations();
  canvas.dataset.floor=n;tell(corridor||(up?title+' · '+activity:'走近'+label+'互动，右下角可上楼。'));
  void loadOfficialHomeBuild(lot,n,room,roomArt);
  lastPaint=''
}
function changeCredit(n){
  book.credit+=n;saveBook();ledger()
}
function ledger(){
  const legacy=world63OwnerPlay||world63ReadOnly?'':' · '+book.credit+' 联邦币';
  $('wallet').textContent=clockLabel()+legacy+(friend?' · '+friend.name+'同行':'');
}
import {homeLeaseTiming,nightLighting} from './city2d-world-calendar.js?v=w63owner2-r149-pr71';
function lighting(){
 const h=hour();
 return world63OwnerPlay||world63ReadOnly?nightLighting(society?.sceneLightHour()):Number(h!==null&&(h>=19||h<6));
}
function hour(){return world63OwnerPlay||world63ReadOnly?society?.sceneHour()??null:society?.hour()??Math.floor((Date.now()-book.epoch)/60000+9)%24}
function clockLabel(){
  const value=hour();return value===null?'世界时间同步中':value+' 时'
}
function remember(p,n){
  const old=book.contacts[p.id]||{name:p.name,level:0};
  old.level+=n;book.contacts[p.id]=old;saveBook();return old.level
}
const libraryReader=tableReader();
let libraryReaderPage=null;
function libraryReaderContext(){
 const scope=society?.visualReturnScope();
 if(!world63OwnerPlay||!scope||society?.live()!==true||society?.sessionRejected()||!indoor()||inStore()||document.hidden||
    path.length||!libraryFloor(world.venues.get(here()),floor)||near()!=='library-table'||
    Math.hypot(x-libraryTable.x,y-libraryTable.y)>libraryTable.radius||!walkable(x,y))return null;
 return {scope,room:roomKey()};
}
function closeLibraryReader(){
 libraryReader.close();libraryReaderPage=null;delete canvas.dataset.libraryReadingPage;lastPaint='';
 if(modal.open&&modal.dataset.libraryReader==='1')modal.close();
}
function readPublicLibraryTable(){
 if(!libraryReader.open(libraryReaderContext())){tell('请走到阅览桌前再翻阅。');return}
 clearInput();
 const actions=$('rides'),body=$('body');
 $('visit').hidden=true;modal.dataset.libraryReader='1';
 modal.addEventListener('close',()=>{
  delete modal.dataset.libraryReader;closeLibraryReader();
 },{once:true});
 const show=()=>{
  const page=libraryReader.current(libraryReaderContext());
  if(page===null){closeLibraryReader();return}
  const spread=librarySpread(page);
  libraryReaderPage=page;canvas.dataset.libraryReadingPage=String(spread.number);lastPaint='';
  $('title').textContent='阅览桌 · '+spread.section+' · '+spread.number+'/'+spread.total;
  body.textContent=spread.extracts.map(q=>'《'+q.title+'》\n'+q.text).join('\n\n');
  const turn=(label,step)=>button(label,()=>{
   if(libraryReader.turn(libraryReaderContext(),step))show();else if(!libraryReaderContext())closeLibraryReader();
  });
  const back=turn('上一页',-1),next=turn('下一页',1);
  back.disabled=page===0;next.disabled=page===spread.total-1;
  actions.replaceChildren(back,next,button('合上选读册',closeLibraryReader));
 };
 show();modal.showModal();
}
const sunnyLight=showcaseLight();
let sunnyShowcaseLit=false;
function setSunnyShowcaseLit(on){
 sunnyShowcaseLit=on;lastPaint='';
 if(on)canvas.dataset.sunnyShowcase='lit';else delete canvas.dataset.sunnyShowcase;
}
function sunnyContext(radius){
 const scope=society?.visualReturnScope();
 return world63OwnerPlay&&scope&&!society.sessionRejected()&&society.live()&&indoor()&&
  sunnyMallFloor(world.venues.get(here()),floor)&&!document.hidden&&walkable(x,y)&&
  Math.hypot(x-sunnyShowcase.x,y-sunnyShowcase.y)<=radius?{room:roomKey(),scope}:null;
}
function placeSession(stop,match){
 const origin=room,key=roomKey(),scope=society.visualReturnScope();
 return {room:key,society,online,modal,button,tell,clearInput,
  title:$('title'),body:$('body'),actions:$('rides'),visit:$('visit'),
  current:()=>world63OwnerPlay&&scope&&scope===society.visualReturnScope()&&society.live()&&
   !society.sessionRejected()&&!document.hidden&&!paused(false,modal)&&!path.length&&
   room===origin&&roomKey()===key&&near()===stop&&match()}
}
function openSunnyShowcase(){
 const context=sunnyContext(sunnyShowcase.front);
 if(!context||near()!=='mall-showcase'){tell('请走近展柜再查看。');return}
 const on=sunnyLight.current(context,performance.now());
 $('title').textContent='晴日商场 · 橱窗展柜';
 $('body').textContent='这是展示柜，不是收银柜台。可点亮灯光观察现有陈列，不买卖展品。';
 $('visit').hidden=true;
 $('rides').replaceChildren(button(on?'关闭展柜灯':'点亮展柜灯',()=>{
  const current=sunnyContext(sunnyShowcase.front);
  if(!current||current.scope!==context.scope||near()!=='mall-showcase'){
   $('body').textContent='请留在展柜旁再操作。';return
  }
  const next=sunnyLight.toggle(current,performance.now());
  if(next===null)return;
  setSunnyShowcaseLit(next);modal.close();
  tell(next?'展柜灯已点亮。约 15 秒后或走开展柜时会自动熄灭。':'展柜灯已关闭。');
 }));
 const ui=placeSession('mall-showcase',()=>!!sunnyContext(sunnyShowcase.front));
 addVenueActivity(ui,'showcase','晴日商场');
 clearInput();modal.showModal();
}
// Only same-door verified business data may replace a map catalogue display.
function officialRetailSnapshot(society,scope,hidden){
 if(hidden||!scope||!society?.live()||society.sessionRejected()||society.visualReturnScope()!==scope)return null;
 const snapshot=society.tradeSnapshot();
 return snapshot?.me&&snapshot.visualReturnScope===scope?snapshot:null;
}
function officialRetailDesk(lot,floor,owner,development,snapshot,notice){
 if(!owner||floor!==1||lot?.use!=='retail'||lot.site)return null;
 const id=lot.plotId;
 if(lot.id===240&&id==='plot-ginkgo-241'&&lot.name==='东湖花市'&&lot.sector==null&&lot.firm==null&&!lot.closed)
  return {mode:'flowers',id};
 const record=development?.[id];
 if(record?.phase==='open'&&record.kind===1&&!lot.closed){
  const parcel=byDoor.get(id),entries=snapshot?.me&&snapshot.enterprises;
  const original=parcel&&(lot.city==null||lot.city===parcel.city);
  const q=original&&entries&&Object.hasOwn(entries,id)?entries[id]:null;
  let body='本址食品经营柜台入口。';
  if(q?.kind===1&&typeof q.number==='string'&&q.number.endsWith('/market/'+id)){
   const stock=Number.isSafeInteger(q.stock)&&q.stock>=0?'库存 '+q.stock+' 份':'库存待核实';
   const price=Number.isSafeInteger(q.price)&&q.price>=1&&q.price<=200?'报价 '+q.price+' 联邦币/份':'报价待核实';
   const state=q.open===true?'营业':q.open===false?'休息中':'营业状态待核实';
   body+='最近同步：'+state+' · '+stock+' · '+price+(q.open===true&&q.stock===0?' · 已售罄':'')+'。';
  }else{
   body+=original&&entries&&!Object.hasOwn(entries,id)?'最近同步未见本址经营登记。':'本址经营登记、营业、库存与报价尚待核实。';
  }
  return {mode:'licensed-food',id,body:body+'该信息只读，不构成空置、出租或成交证明。'};
 }
 if(!lot.closed&&snapshot?.me&&lot.sector===6&&Array.isArray(snapshot.firms)){
  const q=notice(lot,id,snapshot.firms);
  if(q&&q.id===id&&q.sector===6&&q.city===lot.city&&Number.isSafeInteger(q.index)&&q.index>=0){
   const stock=Number.isSafeInteger(q.stock)&&q.stock>=0?'库存 '+q.stock+' 份':'库存待核实';
   const price=Number.isSafeInteger(q.price)&&q.price>0?'报价 '+q.price+' 联邦币/份':'报价待核实';
   const state=q.open===true?'营业':q.sealed?'查封中':'停业';
   const scope=snapshot.visualReturnScope,cid=snapshot.me.cid,generation=snapshot.me.generation??snapshot.life?.generation;
   const offer=q.open===true&&Number.isSafeInteger(q.stock)&&q.stock>0&&Number.isSafeInteger(q.price)&&q.price>0&&
    /^[a-f0-9]{64}$/.test(scope??'')&&typeof cid==='string'&&!!cid&&Number.isSafeInteger(generation)&&generation>0?
    {schema:'official-firm-food-offer-v1',door:id,city:q.city,firm:q.index,price:q.price,scope,cid,generation}:null;
   return {mode:'firm-food',id,index:q.index,city:q.city,offer,body:'本址正式营养餐供应点 · 最近同步：'+state+' · '+stock+' · '+price+'。请在对应正式企业记录核对，未提交交易。'};
  }
 }
 return {mode:'display',id,body:'当前仅能确认本址地图陈列或导览；尚未核实本址正式经营柜台、商品库存和报价，不能在此购买或出售商品。'};
}
let licensedCounterCleanup=null;
function desk(){
  licensedCounterCleanup?.();
  const lot=world.venues.get(here());
  if(world63OwnerPlay&&sunnyMallFloor(lot,floor)&&room['mall-showcase']&&near()==='service'){
   $('title').textContent='晴日商场 · 一楼导览';
   $('body').textContent='一楼的展柜可参观。右侧有楼梯，出口在身后；本馆没有登记的商户柜台。';
   $('visit').hidden=true;
   $('rides').replaceChildren(button('步行去橱窗展柜',()=>{
    if(!sunnyMallFloor(world.venues.get(here()),floor)||near()!=='service'){
     $('body').textContent='离开导览台后，请回来再查看。';return
    }
    modal.close();plan('mall-showcase');
   }));
   modal.showModal();return
  }
  if(lot.officeCode){
   const office=landmarks.find(q=>q.code===lot.officeCode);
   $('title').textContent=office.name+' · '+(floor===1?office.desk:office.hall);
   $('body').textContent='查询四级机构及下属单位。组织方案待审核，名录不授予公职。';
   $('rides').replaceChildren();directoryPanel($('rides'),office.code);
   const visit=$('visit');visit.hidden=false;visit.href=office.link;
   visit.textContent=({assembly:'前往议会',president:'查看政治 NPC 名册',government:'前往市政厅'})[office.code];
   modal.showModal();return
  }
  if(floor===3&&(lot.plotId==='school'||lot.schoolIndex!=null)){
   $('title').textContent=lot.name+' · 图书馆';
   $('visit').hidden=true;
   $('body').textContent='阅览桌上的选读册可以直接翻看。想参加每日选读答题，请走到书架前；在读学生每天可记一篇笔记。';
   $('rides').replaceChildren(...stacks.map(({label},i)=>button('去'+label+'书架',()=>{
    modal.close();document.querySelector('#places [data-place="shelf'+i+'"]').click()
   })));
   modal.showModal();return
  }
  if(lot.schoolIndex!=null&&society.live()){society.open(lot.city,5,undefined,11);return}
  if(lot.branch!=null&&society.live()){society.open(lot.city,0,undefined,8);return}
  if(lot.tower&&floor>2){
   const host=indoorCrowd(lot,0,npcSceneSample(society?.npcWorldTime())?.hour??hour(),floor)[0];
   $('title').textContent=floorLabel(lot,floor)+' · '+floor+'F';
   $('body').textContent=host.name+' · '+host.greeting;$('visit').hidden=true;
   $('rides').replaceChildren(button('打听楼里的事',()=>{$('body').textContent=host.reply}));
   if(floor===lot.tower.floors){
    const day=society?.day?.()??Math.floor((Date.now()-book.epoch)/1440000);
    const uid=lot.plotId;
    $('rides').append(button('照料屋顶花园',()=>{
     book.garden??={};
     if(book.garden[uid]===day){$('body').textContent='今天已经浇过水，明天再来看看。';return}
     book.garden[uid]=day;book.flowers=(book.flowers||0)+1;remember(host,1);saveBook();
     $('body').textContent='园丁送来一束花。回到街上可以送给朋友。'
    }))
   }
   modal.showModal();return
  }
  if(!lot.tower&&lot.use==='residential'&&floor>2){
   $('title').textContent=lot.name+' · 住宅走廊';
   $('body').textContent=corridorLabel(lot,floor);
   $('rides').replaceChildren();$('visit').hidden=true;modal.showModal();return
  }
  if(floor===3){society.open(lot.city,lot.sector,lot.firm,lot.sector<3?4:2);return}
  dialogAt('service');
  const add=(title,fn)=>$('rides').append(button(title,fn));
  const retailScope=world63OwnerPlay&&floor===1&&lot.use==='retail'&&society?.live()&&!society.sessionRejected()&&!document.hidden?society.visualReturnScope():null;
  const retailSnapshot=()=>officialRetailSnapshot(society,retailScope,document.hidden);
  const retail=officialRetailDesk(lot,floor,world63OwnerPlay,development,retailSnapshot(),shopDoorNotice);
  if(retail&&retail.mode!=='flowers'){
   $('title').textContent=lot.name+' · '+(retail.mode==='licensed-food'?'食品经营柜台入口':retail.mode==='firm-food'?'正式食品供货点':'一楼导览');
   $('body').textContent=retail.body;
   if(retail.mode==='firm-food'){
    const origin=roomKey();
    add('查看本店正式经营记录',()=>{
     const currentLot=world.venues.get(here());
     const current=officialRetailDesk(currentLot,floor,world63OwnerPlay,development,retailSnapshot(),shopDoorNotice);
     if(!modal.open||!indoor()||inStore()||near()!=='service'||path.length||roomKey()!==origin||
        current?.mode!=='firm-food'||current.id!==retail.id||current.index!==retail.index){
      $('body').textContent='本址位置、连接或企业登记已变化，请回到本址服务台重新查看。';return
     }
     modal.close();society.open(current.city,6,current.index,2);
    });
    if(retail.offer&&society?.shopOfferReady?.(retail.offer))
     add('查看本店购买报价',()=>{
      const currentLot=world.venues.get(here()),current=officialRetailDesk(currentLot,floor,world63OwnerPlay,development,retailSnapshot(),shopDoorNotice);
      if(!modal.open||!indoor()||inStore()||near()!=='service'||path.length||roomKey()!==origin||
         current?.mode!=='firm-food'||current.id!==retail.id||current.index!==retail.index||
         !society.shopOfferReady(retail.offer)){
       $('body').textContent='本址位置、身份或报价已变化，请重新查看。';return
      }
      modal.close();society.openShopOffers(retail.offer);
     })
   }
  }
  if(!officialHomeBuild&&officialHomeBinding()){
   add('读取公寓装修',()=>{
    const seed=room,art=roomArt,n=floor;modal.close();
    void loadOfficialHomeBuild(lot,n,seed,art).then(ok=>{
     if(!ok&&room===seed&&officialHomeBinding())tell('正式公寓布局暂未同步，请稍后在值班台重试。')
    })
   })
  }
  const activity=world63OwnerPlay&&cultureAt(lot,floor);
  if(activity&&society.live()){
   const ui=placeSession('service',()=>cultureAt(world.venues.get(here()),floor)===activity);
   addVenueActivity(ui,activity,lot.name)
  }
  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){
   add('营业执照与柜台',()=>{
    const title=$('title'),body=$('body'),actions=$('rides'),id=lot.plotId;
    const originRoom=room,originKey=roomKey(),originKind=development[id]?.kind;
    let active=true,controller=null;
    const atDoor=()=>active&&modal.open&&here()===id&&floor===1;
    const atOriginalCounter=()=>atDoor()&&indoor()&&room===originRoom&&roomKey()===originKey&&near()==='service'&&
     !path.length&&Number.isInteger(originKind)&&originKind>=0&&originKind<=3&&
     development[id]?.phase==='open'&&development[id]?.kind===originKind;
    const viewGuard=world63OwnerPlay?createLicensedShopViewGuard({
     at:atOriginalCounter,
     read:()=>({scope:society.visualReturnScope(),state:society.mapScopeReadState?.()??'unavailable',
      rejected:society.sessionRejected(),hidden:document.hidden,snapshot:society.tradeSnapshot()})
    }):null;
    const current=()=>atDoor()&&(!viewGuard||viewGuard.status()==='ready');
    const live=()=>current()&&society.live()&&development[id]?.phase==='open';
    const failed=error=>({error});
    // The formal counter reads only its opening role, never a raw cached
    // previous/new account. A fresh read is not a second purchase.
    const cached=()=>viewGuard?viewGuard.snapshot():society.tradeSnapshot();
    function hideCounter(state){
     if(!active||!modal.open)return;
     actions.replaceChildren();title.textContent='营业执照与柜台';
     body.textContent=state==='wait'?'正式角色暂待确认，旧账目已隐藏。连接恢复后只读重新查看。':
      '身份、原柜台位置或权限已变化，旧账目已隐藏。请重新走到本址柜台并开启。';
     if(state==='wait')actions.append(button('同步后重新查看（只读）',()=>{
      const status=viewGuard.status();if(status==='ready')show();else hideCounter(status)
     }));
    }
    function recheckCounter(){
     if(!active||!modal.open)return;
     if(controller)controller.recheck();
     else if(viewGuard.status()!=='ready')hideCounter(viewGuard.status());
    }
    function cleanupCounter(){
     if(!active)return;active=false;
     window.removeEventListener('xile-npc-communication-scope',recheckCounter);
     document.removeEventListener('visibilitychange',recheckCounter);
     modal.removeEventListener('close',cleanupCounter);
     if(licensedCounterCleanup===cleanupCounter)licensedCounterCleanup=null;
    }
    if(viewGuard){
     licensedCounterCleanup=cleanupCounter;
     window.addEventListener('xile-npc-communication-scope',recheckCounter);
     document.addEventListener('visibilitychange',recheckCounter);
     modal.addEventListener('close',cleanupCounter,{once:true});
    }
    async function refreshAccounts(){
     if(viewGuard&&!current())return failed('本次身份或位置未确认，未读取账目。');
     try{
      const reply=await society.compete();
      if(viewGuard&&(!viewGuard.accepts(reply)||cached()!==reply))return failed('原角色账目暂未确认。');
      return reply||failed('本次刷新未确认，以下仅为上次同步账目。');
     }catch{return failed('账目刷新暂不可用，以下仅为上次同步账目。')}
    }
    const adapter={tradeSnapshot:cached,enterpriseDeliveryClock:()=>typeof society.enterpriseDeliveryClock==='function'?society.enterpriseDeliveryClock():null,compete:async command=>{
     if(!command)return refreshAccounts();
     const first=actions.firstElementChild;
     if(!first||!live())return failed('请回到本址一楼服务台再办理。');
     // Preserve actual presence synchronization and the existing authority
     // on every mutation. A changed or closed modal must not dispatch.
     let located=false,timer;const snapshot=cached(),me=snapshot?.me;
     const identity={cid:me?.cid,generation:me?.generation??snapshot?.life?.generation};
     const sameRole=()=>{
      const latest=cached();
      return (!viewGuard||current())&&latest?.me?.cid===identity.cid&&
       (latest?.me?.generation??latest?.life?.generation)===identity.generation;
     };
     // Directly read the server's actual recent position receipt, not a
     // cached scene projection. Fall back to the unchanged real heartbeat
     // if the receipt cannot establish this exact live character and spot.
     if(typeof online.confirmCurrentPosition==='function'&&identity.cid&&Number.isSafeInteger(identity.generation))
      located=await online.confirmCurrentPosition(identity)&&sameRole();
     if(!located&&live()&&actions.firstElementChild===first){
      try{located=await Promise.race([online.refresh(),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),8000)})])===true}catch{}finally{clearTimeout(timer)}
      if(!located&&live()&&actions.firstElementChild===first&&typeof online.confirmCurrentPosition==='function'&&identity.cid&&Number.isSafeInteger(identity.generation))
       located=await online.confirmCurrentPosition(identity)&&sameRole();
     }
     if(!sameRole())located=false;
     if(!located||!live()||actions.firstElementChild!==first)
      return failed('服务台位置尚未确认，未提交操作。');
     return society.compete(command);
    }};
    function show(fresh=false){
     if(!active||!modal.open)return;
     if(viewGuard&&viewGuard.status()!=='ready'){hideCounter(viewGuard.status());return}
     if(!current())return;
     const kind=development[id]?.phase==='open'?development[id].kind:null;
     if(!cached()?.me||!Number.isInteger(kind)||kind<0||kind>3){
      title.textContent='营业执照与柜台';body.textContent='正式账目尚未同步或登记状态已变化，请刷新账目。';
      const retry=button('刷新账目',async()=>{
       retry.disabled=true;body.textContent='正在读取正式账目……';
       const data=await refreshAccounts();
       if(!current()||!actions.contains(retry))return;
       if(data?.me&&cached()?.me){show(true);return}
       body.textContent='账目暂未确认，请稍后重试。';retry.disabled=false;
      });
      actions.replaceChildren(retry);return
     }
     controller=shopCounter({id,kind,society:adapter,button,title,body,actions,modal,viewGuard,invalidView:hideCounter});
     if(!fresh&&current())body.prepend(document.createTextNode('以下是最近一次同步的账目；若需最新数据，请点击刷新账目。\n'));
    }
    show()
   })
  }
  if(world63OwnerPlay&&national&&lot.sector===1&&floor===1){
   const read=()=>{
    const link=$('world63PhoneLink'),dialog=$('streetPhoneDialog');
    const ready=typeof world63Phone==='function'&&link?.getAttribute('aria-controls')===dialog?.id&&
      dialog?.contains($('world63PolicePanel'))&&!dialog.open;
    const scope=mapEntryPainted&&society?.live()===true&&!society.sessionRejected()?society.visualReturnScope():null;
    return {owner:world63OwnerPlay,national,indoor:indoor(),floor,near:near(),id:here(),lot:world.venues.get(here()),
     scope:typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)?scope:null,
     open:ready&&modal.open?()=>{
      modal.close();link.click();
      return dialog.open;
     }:null};
   };
   (function policeInquiry({address,read,add,title,body}){
  function desk(){
    const s=read(),q=s?.lot,c=q?.city;
    if(!s?.owner || !s.national || !s.indoor || s.floor!==1 || s.near!=='service' ||
       !Number.isSafeInteger(c)||c<0||c>=63 || q.sector!==1 || q.use!=='civic' ||
       q.site||q.closed||q.rebuilt||q.tower||q.terminal||q.officeCode||q.branch!=null)return null;
    const a=address(c,1);
    return a?.id===s.id && q.plotId===s.id && a.name===q.name ? s : null;
  }
  const first=desk();
  if(!first)return false;
  const {id,scope,lot}=first;
  title.textContent=lot.name+' · 问询处';
  body.textContent='可在这里查看游戏接警记录。需要现场协助时，请在事发街道用随身手机报警。打开接警台不会提交请求。';
  if(!scope || typeof first.open!=='function'){
    body.textContent='接警台暂未连接。请在正式世界连接恢复后，重新到问询处查看。';
    return true;
  }
  add('打开游戏接警台',()=>{
    const now=desk();
    if(!now || now.scope!==scope || now.lot!==lot || now.id!==id ||
       typeof now.open!=='function' || !now.open()){
      body.textContent='位置或连接已变化，请回到问询处重新查看。';
    }
  });
  return true;
})({address,read,add,title:$('title'),body:$('body')});
  }
  if(lot.sector===1&&society.live())add('联合勤务',()=>{modal.close();society.open(lot.city,1,undefined,8)});
  if(lot.sector!=null&&(!retail||lot.sector!==6))add('岗位与企业',()=>{modal.close();society.open(lot.city,lot.sector,lot.firm)});
  if(room.produce0)add(society?.tradeSnapshot()?.farmAccess?'种植与收购 · 逛菜市场':'逛菜市场',()=>{modal.close();society.open(lot.city,10,undefined,5)});
  if(lot.plotId==='school'&&floor===1){
   add('校门公告',()=>{$('body').textContent='银杏中学 · 一楼教室，二楼课外活动室，三楼图书馆。'});
   if(national&&society.live())add('学籍与升学',()=>{modal.close();society.open(0,5,undefined,11)})
  }
  const note=t=>$('body').textContent=t+' · 现有 '+book.credit+' 联邦币';
  if(floor===2){
    const [title,activity,role]=shifts[lot.use];
    $('title').textContent=title+' · '+activity;
    const colleague=indoorCrowd(lot,0,npcSceneSample(society?.npcWorldTime())?.hour??hour(),floor)[0];
    const sequence=Array.from({length:4},()=>Math.floor(Math.random()*4));
    const signs=['◆','●','★','▲'];let progress=0;
    const prompt=()=>{$('body').textContent=role+colleague.name+' 请你按顺序操作。正确完成获得 12 联邦币。\n'+sequence.map((s,i)=>i<progress?'✓':signs[s]).join('　')};
    prompt();
    signs.forEach((sign,i)=>add(sign,()=>{
      if(sequence[progress]!==i){progress=0;prompt();return}
      if(++progress<4){prompt();return}
      $('rides').replaceChildren();changeCredit(12);remember(colleague,1);
      note(activity+'完成，获得 12 联邦币。'+colleague.name+' 会记得你帮过忙。')
    }));
    return
  }
  if(lot.use==='retail'&&(!world63OwnerPlay||retail?.mode==='flowers')){
    add('买花 · 5 联邦币',()=>{
      if(book.credit<5)return note('联邦币不足，可去楼上帮忙');
      book.flowers++;changeCredit(-5);note('买到鲜花，点街坊可以送花')
    });
    add('出售渔获',()=>{
      if(!book.fish)return note('可以在湖心桥钓鱼');
      const value=book.fish*8;book.fish=0;changeCredit(value);note('卖出渔获，获得 '+value+' 联邦币')
    })
  }
  if(lot.use==='residential'){
    if(society?.hour()==null&&book.home?.id===lot.plotId)add('休息到早上',()=>{
      book.epoch=Date.now();saveBook();ledger();note('早上九点，街坊们已经出门了')
    });
    // A local preview home spends travel credits and does not create a
    // formal lease. Never offer that second rental button in the owner map.
    if(!world63OwnerPlay)add('租住 · 20 联邦币',()=>{
      if(book.credit<20)return note('联邦币不足');
      if(book.home?.id===lot.plotId)return note('这里已经是你的住处');
      const [a,b]=street[lot.plotId];
      book.home={id:lot.plotId,x:a,y:b,name:lot.name};changeCredit(-20);note('已租住，可用地点导航回家')
    })
  }
  if(!retail||retail.mode==='flowers')add('上楼帮忙',()=>{modal.close();plan('stairs')})
}

let race=null,waypoint=null;
function setWaypoint(next){
  waypoint=next;
  $('bearing').title='';
  $('bearing').hidden=!next||!!indoor();
  $('bearing').toggleAttribute('data-walking',!!(next?.walking||next?.transit||next?.pickup));
  $('bearing').toggleAttribute('data-pickup',!!next?.pickup);
  if(next&&!indoor())compass()
}
$('bearing').onclick=()=>{
 const focused=document.activeElement===$('bearing');
 if(waypoint?.entry&&car&&Math.hypot(waypoint.x-x,waypoint.y-y)<=64){
  const e=waypoint.entry;
  if(e.vehicle===drivingRegistered&&!reverse&&Math.cos(bodyYaw-e.angle)>=.5){
   beginRoad(e.destination,e.finish,e.expressId);return
  }
 }
 if(waypoint?.transit){
  const previousWalkCopy=waypoint.mode==='步行'?journeyStatus.textContent:'';
  if(!cancelAutoTrip()&&transitGuide?.cancel()&&previousWalkCopy&&!waypoint&&$('status').textContent===previousWalkCopy)
   tell('已取消步行导航，可继续手动操作。');
 }else setWaypoint(null);
 if(focused&&$('bearing').hidden)canvas.focus({preventScroll:true});
};
function compass(){
  const dx=waypoint.x-x,dy=waypoint.y-y;
  const metres=metresFor(Math.hypot(dx,dy));
  // The original arrow names one side, but either accessible door
  // of the same vehicle can already admit the player.
  const officialPickup=world63OwnerPlay&&waypoint.pickup&&waypoint.depotKey;
  const ownDoor=officialPickup&&
   waypoint.depotKey===registeredParked?.key&&!!registeredParked.scope&&registeredParked.scope===society?.visualReturnScope()&&
   (waypoint.depotKey.startsWith('combat:')?combatParkedVehicles.get(waypoint.depotKey.slice(7))?.key===waypoint.depotKey:
    registeredTitle(registeredParked.model)?.key===waypoint.depotKey)&&
   Math.hypot(dx,dy)<180&&readyOfficialVehicleDoor();
  if(waypoint.pickup&&(officialPickup?ownDoor:Math.hypot(dx,dy)<=16)&&vehicleDoor(waypoint.depotKey?registeredParked?.spot:garage.parked,x,y,pickupGuard(waypoint.depotKey?registeredParked?.model:garage.selected))){
    const pickupKind=registeredPickupKind(waypoint.depotKey);
    const arrivedCopy=ownDoor?'已到车门':'已到'+pickupKind+'车门 · 点上车';
    if(waypoint.depotKey){
     const target=$('bearing'),label='已到'+pickupKind+'车门。点上车，或点此取消导航。';
     if(target.title!==label){target.title=label;target.setAttribute('aria-label',label)}
    }
    if(!waypoint.depotKey||$('bearingCopy').textContent!==arrivedCopy)
     tell(ownDoor?'已到'+pickupKind+'车门，点「上车」。':'已到'+waypoint.name+'。点「'+(waypoint.depotKey?'上车':'开车')+'」上车。');
    if(!waypoint.depotKey)setWaypoint(null);
    else $('bearingCopy').textContent=arrivedCopy;
    return
  }
  if(officialPickup&&$('status').textContent==='已到'+registeredPickupKind(waypoint.depotKey)+'车门，点「上车」。')
   tell('按箭头步行到车门，再点「上车」。');
  if(waypoint.entry&&car&&waypoint.entry.vehicle===drivingRegistered&&Math.hypot(dx,dy)<=64){
   const ready=!reverse&&Math.cos(bodyYaw-waypoint.entry.angle)>=.5;
   const label=ready?'点此驶入 '+waypoint.name:'请挂前进挡并对准入口 · 点击取消';
   if($('bearingCopy').textContent!==label)$('bearingCopy').textContent=label;
   $('bearing').setAttribute('aria-label',label);return
  }
  if(Math.hypot(dx,dy)<=22&&!waypoint.transit&&!waypoint.pickup){
    tell('已到 '+waypoint.name+'。');
    if(!book.visited.includes(waypoint.name)){book.visited.push(waypoint.name);saveBook()}
    setWaypoint(null);return
  }
  const view={yaw:angle(),heading:perspective?.heading()};
  const segment=world63OwnerPlay&&waypoint.transit&&waypoint.mode==='步行'
   ?walkingSegmentBearing(x,y,path,view):null;
  const projected=segment??screenBearing(dx,dy,view);
  const distanceLabel=world63OwnerPlay?(metres===0?'当前位置':'直线 '+destinationDistanceLabel(metres)):
   metres>1000?(metres/1000).toFixed(1)+' km':metres<1?'不足 1 m':Math.round(metres)+' m';
  // Keep distance and cancellation visible even when the full depot
  // label contains the city, vehicle type, road and registration.
  const pickup=world63OwnerPlay&&waypoint.pickup&&window.innerWidth<=640;
  const display=(projected?.arrow??'●')+' '+(pickup?'车门 '+distanceLabel.replace(/^直线 /,''):waypoint.name+' · '+distanceLabel);
  const bearing=$('bearing'),copy=$('bearingCopy');
  const direction=projected?(segment?'按当前路线向':'画面')+projected.direction+'方，':'';
  const label=waypoint.name+'，'+direction+distanceLabel+'。点击取消导航。';
  if(copy.textContent!==display)copy.textContent=display;
  if(bearing.getAttribute('aria-label')!==label)bearing.setAttribute('aria-label',label);
  const hint=pickup?label:segment?'箭头跟随当前步行路段，距离为到目的地的直线距离。':'';
  if(bearing.title!==hint)bearing.title=hint;
}
function toggleRace(){
  if(race){race=null;tell('已结束试跑。');$('run').textContent='计时赛';return}
  const sign=x<world.w-3800?1:-1;
  const tile=world.at(x,y);
  const lane=tile.y+tile.dy+280;
  if(Math.abs(y-lane)>40){tell('请先开回横向主路。');return}
  const gates=[];
  for(let i=1;i<=5;i++){
    const u=x+sign*i*620;
    if(world.at(u,lane)?.lake||world.at(u-sign*310,lane)?.lake){
      tell('前方是步行公园，请换一条主路。');return
    }
    gates.push([u,lane+(i%2?18:-18)])
  }
  race={gates,start:performance.now(),index:0,sign};
  $('run').textContent='退赛';canvas.focus({preventScroll:true})
}
function rally(t){
  const [u,v]=race.gates[race.index];
  const elapsed=(t-race.start)/1000;
  if(elapsed>18||(x-u)*race.sign>50){
    race=null;$('run').textContent='计时赛';tell('错过旗门或超时，点击计时赛再试。');return
  }
  if(Math.abs(x-u)<38&&Math.abs(y-v)<32){
    race.index++;
    if(race.index===5){
      const pay=friend?20:15;
      book.race=Math.min(book.race||Infinity,Math.round(elapsed*10)/10);
      changeCredit(pay);tell('冲线！获得 '+pay+' 联邦币，个人最佳 '+book.race+' 秒。');
      race=null;$('run').textContent='计时赛';return
    }
  }
  const next=race.gates[race.index];
  tell('旗门 '+(race.index+1)+'/5 · '+(race.sign>0?'向东':'向西')+(next[1]<y-28?'偏上':next[1]>y+28?'偏下':'直行')+' · 剩余 '+Math.ceil(18-elapsed)+' 秒')
}

var brakePointer=null;
var streetControlBrake=false;
let operating=false,reverse=false,lamp=0,wheelRoll=0,brakeUntil=0,honkUntil=0,hornSound;
const transmissionStorage=(()=>{try{return window.localStorage}catch{return null}})();
const streetTransmission=createStreetTransmission();
let transmissionMode=transmissionPreference(transmissionStorage),roadTransmissionReason='';
const transmissionButton=$('transmissionMode');
function syncTransmissionMode(reason=roadTransmissionReason){
 if(!transmissionButton)return;
 roadTransmissionReason=reason;
 const automatic=transmissionMode==='auto',restricted=!!reason&&world63OwnerPlay;
 transmissionButton.hidden=!world63OwnerPlay;transmissionButton.disabled=restricted;
 transmissionButton.textContent=restricted?reason+'手动':automatic?'自动挡':'键盘手动';
 transmissionButton.setAttribute('aria-pressed',String(automatic&&!restricted));
 const preference=automatic?'自动挡':'手动挡';
 transmissionButton.setAttribute('aria-label',restricted?reason+'暂用手动挡，驶离后恢复'+preference:automatic?'摇杆自动；键盘自动挡，点击仅切换键盘手动挡':'摇杆自动；键盘手动挡，点击恢复键盘自动挡');
 transmissionButton.title=restricted?reason+'保持原有挡位，向上加速、向下制动；驶离后恢复'+preference:automatic?'摇杆上推前进、下拉停稳后倒车，无需切换档位；W/S也自动换向，空格只刹车。':'摇杆仍自动；键盘W加速，S/空格刹车，R或挡位按钮换向。';
}
function setHighwayTransmissionReason(reason){if(reason!==roadTransmissionReason)syncTransmissionMode(reason)}
if(transmissionButton)transmissionButton.onclick=()=>{
 if(!car||!world63OwnerPlay||roadTransmissionReason)return;
 transmissionMode=transmissionMode==='auto'?'manual':'auto';
 saveTransmissionPreference(transmissionStorage,transmissionMode);
 streetTransmission.reset();streetControlBrake=false;syncTransmissionMode();
 tell(transmissionMode==='auto'?'已切换自动挡；停车后按行驶方向自动换向，空格只刹车。':'已切换键盘手动挡；摇杆仍自动前后行驶。')
};
addEventListener('blur',()=>{streetTransmission.reset();streetControlBrake=false});
document.addEventListener('visibilitychange',()=>{streetTransmission.reset();streetControlBrake=false});
syncTransmissionMode();
function operate(enabled){
 if(enabled&&(throttle>1||parking||inTunnel(world.at(x,y),x,y,heading))){tell('到地面靠边停稳后再操作设备。');return}
 operating=enabled;
 $('operate').setAttribute('aria-pressed',String(enabled));$('operate').textContent=enabled?'收起':'作业';
 canvas.dataset.working=String(enabled)
}
$('operate').onclick=()=>operate(!operating);
function toggleReverse(){
 if(!car)return;
 if((roadTrip?.speed??throttle)>1){tell('请先刹停再换挡。');return}
 if(roadTrip){
  roadTrip.speed=0;roadTrip.cruise=false;
  // The existing explicit toll-exit button uses up/forward traction in R.
  // Keep that manual contract until the player deliberately selects D.
  if(reverse)delete roadTrip.manualGateEscape;
  else if(roadTrip.waitingGate||roadTrip.failedGate||roadTrip.etcPending)roadTrip.manualGateEscape=true;
 }
 // Switching a stationary ordinary street car must not reset the last
 // accepted lane tangent before the same swept body guard sees it.
 const keepLanePose=world63OwnerPlay&&!roadTrip&&!String(drivingRegistered??'').startsWith('combat:')&&!isSpecialStreetShape(drivenStreetStyle());
 const priorLaneYaw=laneYaw;
 streetTransmission.reset();streetControlBrake=false;resetRamp();
 if(keepLanePose)laneYaw=priorLaneYaw;
 throttle=0;reverse=!reverse;
 if(roadTrip&&world63OwnerPlay)setHighwayTransmissionReason(highwayManualReason(roadTrip));
 $('reverse').setAttribute('aria-pressed',String(reverse));
 $('reverse').textContent=reverse?'前进挡':'倒挡';
 tell(reverse?(roadTrip?'已挂倒挡。':'已挂倒挡，摇杆下拉倒车，上推停稳后前进。'):'已挂前进挡。')
}
function currentVehicleLights(t,below=false,road=world.at(x,y)){
 const h=hour();
 const roadBrake=roadTrip&&(stick[1]+Number(down.has('ArrowDown')||down.has('KeyS'))-Number(down.has('ArrowUp')||down.has('KeyW'))>.26);
 // On automatic street gears S may demand traction in R, while W or
 // the opposite joystick direction may demand braking. Use the same
 // frame decision that actually fed streetMotion; highway stays legacy.
 return vehicleLights(lamp,{driving:car,reverse,brake:roadBrake||brakePointer!==null||(world63OwnerPlay&&(roadTrip?down.has('KeyS'):streetControlBrake))||down.has('Space')||t<brakeUntil||t<driverSlowUntil,
  dark:below||(h!==null&&(h>=18||h<7))||Boolean(weather[road.place?.area?.city??road.place?.city]?.active)});
}
function cycleLamp(){
 if(!car)return;
 lamp=(lamp+1)%lightModes.length;
 $('headlamp').textContent=lightModes[lamp];
 $('headlamp').setAttribute('aria-label','车灯：'+lightModes[lamp]+'，按下切换');
 tell('车灯：'+lightModes[lamp]);
}
function honk(){
 if(!car||performance.now()<honkUntil)return;
 honkUntil=performance.now()+600;
 if(!window.AudioContext)return;
 hornSound??=new AudioContext();
 const t=hornSound.currentTime;
 for(const freq of [330,415]){
  const node=hornSound.createOscillator(),gain=hornSound.createGain();
  node.type='triangle';node.frequency.value=freq;
  gain.gain.value=.05;gain.gain.exponentialRampToValueAtTime(.001,t+.32);
  node.connect(gain);gain.connect(hornSound.destination);node.start();node.stop(t+.33)
 }
}
$('reverse').onclick=toggleReverse;$('headlamp').onclick=cycleLamp;$('horn').onclick=honk;
let car=false,throttle=0,heading=0,wheelTurn=0,running=false,air=-1000,trail=[],friend=null,job=null;
const book={epoch:Date.now(),credit:0,contacts:{},flowers:0,fish:0,jobs:0,best:0,visited:[]};
try{
  // The 63-city grid cannot reuse raw legacy home/parking coordinates.
  // Shared identity, wallet and inventory are loaded through the same server.
  const saved=(world63ReadOnly||world63ScopedPlay)?null:JSON.parse(localStorage.getItem(national?'openWorldTravel-v1':'ginkgoTravel'));
  if(saved&&Array.isArray(saved.visited))Object.assign(book,saved)
}catch{}
const garage=book.garage??={selected:0,paint:0,distance:0,parked:null};
if(!cars[garage.selected]||!colors[garage.paint])Object.assign(garage,{selected:0,paint:0});
garage.paints??={[cars[garage.selected][4]]:garage.paint};
// Formal pickup uses only the same-account owned/rental title. A fixture
// vehicle must never be issued or displayed on the official map.
let registeredParked=null,drivingRegistered=null;
let waterCommandPending=false,rescueMotionFailure=null,recoveryMotionPending=false;
async function submitRescueMotion(q,op){
 if(recoveryMotionPending||!car||!drivingRegistered||cars[garage.selected]?.[4]!=='v-tow')return false;
 const scope=society?.visualReturnScope(),key=drivingRegistered;if(!scope)return false;
 recoveryMotionPending=true;throttle=0;
 try{
  if(!await online.refresh()||society?.visualReturnScope()!==scope||!car||drivingRegistered!==key)return false;
  const board=society?.tradeSnapshot()?.vehicleRescueBoard,live=board?.find(r=>r.plate===q.plate&&r.purchased===q.purchased);
  if(live?.revision!==q.revision)return false;
  const answer=await society.compete({type:'vehicleWater',op,plate:q.plate,purchased:q.purchased,revision:q.revision,scope});
  if(!answer?.me){rescueMotionFailure=q.revision;tell(answer?.error||'实际拖运位置未确认，请回到上一有效点，或在车队核对');return false}
  rescueMotionFailure=null;return true
 }catch{rescueMotionFailure=q.revision;tell('实际拖运位置未确认，请回到上一有效点，再继续行驶');return false}
 finally{recoveryMotionPending=false}
}
function currentWetVehicle(){const q=society?.tradeSnapshot()?.me?.caravan?.waterIncident;return q&&['wading','stalled','rescue-requested'].includes(q.stage)?q:null}
async function submitVehicleWater(op,to){
 if(waterCommandPending||!car||!drivingRegistered||String(drivingRegistered).startsWith('combat:'))return false;
 const data=society?.tradeSnapshot(),title=data?.me?.caravan,scope=society?.visualReturnScope(),key=drivingRegistered;
 if(!title||!scope||registeredTitle(title.model)?.key!==key)return false;
 const from={x:Math.round(x),y:Math.round(y),angle:bodyYaw};
 waterCommandPending=true;throttle=0;
 try{
  const refreshed=await online.refresh();
  if(!car||drivingRegistered!==key||society?.visualReturnScope()!==scope)return false;
  if(op==='stop'&&!refreshed){tell('涉水状态未刷新，请保留当前车辆后重试。');return false}
  const result=await society.compete({type:'vehicleWater',op,plate:title.plate,purchased:title.purchased,revision:title.waterIncident?.revision??0,from,to,scope});
  if(!result?.me){tell(result?.error||'涉水记录未确认，请刷新核对');return false}
  const returned=result.me.caravan,q=returned?.waterIncident;
  if(!q||drivingRegistered!==key||society?.visualReturnScope()!==scope)return false;
  // The existing server stop action advances exactly one incident revision
  // and acknowledges a stalled vehicle with the same registered title.
  if(op==='stop'&&(returned.plate!==title.plate||returned.purchased!==title.purchased||
    q.stage!=='stalled'||!Number.isSafeInteger(title.waterIncident?.revision)||q.revision!==title.waterIncident.revision+1)){
   tell('涉水停机回执未确认，请保留当前车辆后刷新重试。');return false
  }
  if(op!=='stop'){x=q.pose.x;y=q.pose.y;heading=bodyYaw=q.pose.angle;laneYaw=0;wheelTurn=0;garage.distance+=Math.hypot(x-from.x,y-from.y)}
  if(op==='departRecovered'&&result.me.caravan?.vehicleParking?.status==='driving'&&!specialPermit(garage.selected)){
   registeredParkingReady=key;if(await online.refresh())online.clearRegisteredVehicleTransportGap?.()
  }
  throttle=0;canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);canvas.dataset.vehicleWaterStage=q.stage;
  tell(result.me.history?.[0]||'涉水状态已核对');void online.refresh();return true
 }catch{tell('涉水操作未确认，请先核对车辆状态');return false}
 finally{waterCommandPending=false}
}
const combatParkedVehicles=new Map();
const parkedLocations=registeredParkedLocations();
addEventListener('pagehide',()=>{if(car&&!world63OwnerPlay)garage.parked={x,y,heading};saveBook()});
function saveBook(){
 if(world63ReadOnly||world63ScopedPlay)return;
  try{localStorage.setItem(national?'openWorldTravel-v1':'ginkgoTravel',JSON.stringify(book))}catch{}
}
let parking=null,planned=false,ramp=null,yawRate=0,bodyYaw=0,laneYaw=0;
function resetRamp(){
 planned=false;ramp=null;yawRate=0;laneYaw=0;
 $('rampAssist').setAttribute('aria-pressed','false');
 canvas.dataset.ramp='off'
}
function toggleRamp(){
 if(roadTrip){
  if(freeway(roadTrip)){stopAdvice('lane',Math.round(kmh(roadTrip.speed)));return}
  setCar(false);return
 }
 if(!car||reverse||parking)return;
 if(planned){resetRamp();tell('已接管方向');return}
 planned=true;
 $('rampAssist').setAttribute('aria-pressed','true');
 canvas.dataset.ramp='armed';
 tell('下个立交右转 · 按住前进，出弯自动停稳。再按匝道可接管。')
}
$('rampAssist').onclick=toggleRamp;
function takeRamp(dt){
 const plan=ramp;
 // Small swept steps use the same collision envelope as manual steering.
 for(let left=throttle*dt;left>0;left-=4){
  const length=Math.min(4,left,plan.length-plan.distance);
  const [u,v]=rampPoint(plan,plan.distance+length);
  const final=plan.distance+length>=plan.length-1e-7;
  const angle=final?(plan.vertical?(plan.sx<0?Math.PI:0):plan.sy*Math.PI/2):Math.atan2(v-y,u-x);
  const clear=world63OwnerPlay?sweptDriveGround({x,y,heading:bodyYaw},{x:u,y:v,heading:angle},clearRoad):clearRoad(u,v,angle);
  if(!clear){
   throttle=0;resetRamp();tell('前方空间不足，请接管方向。');return
  }
  const contact=carContactAt(u,v,angle);
  if(contact){stopOnVehicleContact(contact);resetRamp();return}
  const delta=Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading));
  wheelTurn=clamp(delta*48/length,-.46,.46);
  heading=angle;bodyYaw=angle;
  garage.distance+=Math.hypot(u-x,v-y);wheelRoll+=length;
  x=u;y=v;plan.distance+=length;
  if(final){
   throttle=0;resetRamp();clearInput();canvas.dataset.ramp='arrived';
   tell('已并入外侧车道，按新方向继续行驶。');return
  }
 }
}
function stopParking(){
 parking=null;$('parkAssist').textContent='泊车';throttle=0;wheelTurn=0
}
function parkAssist(){
 if(roadTrip){
  if(reverse)toggleReverse();
  roadTrip.cruise=!roadTrip.cruise;
  tell(roadTrip.cruise?'已开启巡航，向后或空格刹车可取消。':'已取消巡航');return
 }
 if(!car)return;
 if(parking){stopParking();return}
 const tile=world.at(x,y),d=Math.cos(heading)>=0?1:-1;
 const [length]=drivenStreetModel();
 if(Math.abs(y-tile.y-tile.dy-280)>72||Math.abs(Math.sin(heading))>.48){
  tell('在横向车道直行时按 P 可自动泊入前方车位。');return
 }
 const bays=[];
 for(const n of [0,1]){
  const b=world.at(tile.x+420+d*n*width,y);if(!b||b.lake)break;
  for(const p of parkingBays(b)){
   if(b.rebuild&&(p.axis!==0||p.width<2*drivenStreetModel()[1]))continue;
   const distance=d*(p.x+b.x-x);
   if(distance>104&&p.dir===d&&p.length>=length*2+6)bays.push({x:p.x+b.x,y:p.y+b.y,d,distance})
  }
 }
 const next=bays.sort((a,b)=>a.distance-b.distance)[0];
 if(!next){tell('前方街区没有合适的车位。');return}
 parking={...next,start:y};
 if(reverse)toggleReverse();
 $('parkAssist').textContent='取消';tell('正在沿路靠边泊车，方向键或刹车可接管。')
}
function rollIntoBay(dt){
 const {d,x:to,y:ty,start,distance}=parking;
 const gap=Math.max(0,d*(to-x)),remaining=Math.min(gap,Math.min(240,Math.max(18,Math.sqrt(gap)*13))*dt);
 const final=gap<=remaining+.001;
 const u=final?to:x+remaining*d;
 const t=Math.max(0,1-(gap-remaining)/188);
 const cy=ty-d*32;
 const approach=Math.min(1,(distance-gap+remaining)/84);
 const v=final?ty:start+(cy-start)*approach+(ty-cy)*t*t*(3-2*t);
 const a=final?(d>0?0:Math.PI):Math.atan2(v-y,u-x);
 const clear=world63OwnerPlay?sweptDriveGround({x,y,heading:bodyYaw},{x:u,y:v,heading:a},
  (px,py,angle)=>clearRoad(px,py,angle,true)):clearRoad(u,v,a,true);
 if(!clear){stopParking();tell('车位入口受阻，请换一个位置。');return}
 const contact=carContactAt(u,v,a);
 if(contact){stopOnVehicleContact(contact);stopParking();return}
 x=u;y=v;bodyYaw=heading=a;wheelTurn=t>.5?-.35:.25;
 throttle=remaining/Math.max(.001,dt);
 garage.distance+=remaining;wheelRoll+=remaining;
 canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
 $('speedometer').textContent='P　'+Math.ceil(metresFor(gap))+' m';
 drivingDashboard?.speed('P · '+Math.ceil(metresFor(gap))+' m');
 if(final){
  stopParking();const registered=!!parkingTitle()||drivingRegistered?.startsWith('combat:');setCar(false);if(!registered&&!car)tell('已靠边停车，车库可导航返回。')
 }
}
$('parkAssist').onclick=parkAssist;
function inTunnel(tile,u,v,angle){
 return !!tile?.network?.tunnel&&Math.abs(u-tile.x-420)<arterialHalf&&Math.abs(v-tile.y-rail.mid)<express.half&&Math.abs(Math.sin(angle))>.7
}
function clearRoad(u,v,a,parkingMove=false,drivingStep=false,prior=bodyYaw){
  if(ruralTerrain&&!ruralHullReady(u,v,a))return false;
  const localTile=world.at(u,v);
  if(!world63OwnerPlay&&!onRoad(localTile,u,v)&&!parkingMove)return false;
  if(!localTile)return false;
  if(localTile.network?.tunnel){
   const side=Math.abs(u-localTile.x-420),gap=Math.abs(v-localTile.y-rail.mid);
   if(side<arterialHalf&&gap<express.half){
    const entry=Math.abs(y-localTile.y-rail.mid)>=express.half||inTunnel(localTile,x,y,heading);
    if(entry!==inTunnel(localTile,u,v,a))return false
   }
   if(inTunnel(localTile,x,y,heading)&&side>=arterialHalf&&gap<express.half)return false
  }
  if(world63OwnerPlay){
   const model=drivenStreetModel();
   if(coastService&&nearCoastFerry(u,v)){
    const c=Math.cos(a),s=Math.sin(a);
    for(const i of [-model[0],0,model[0]])for(const j of [-model[1],0,model[1]])
     if(coastSea(u+i*c-j*s,v+i*s+j*c))return false;
   }
   return clearDriveHull(world,model,u,v,a)||drivingStep&&easingDriveHull(world,model,
    {x,y,heading:prior},{x:u,y:v,heading:a})
  }
  const r=Math.cos(a),s=Math.sin(a);
  const [length,half]=drivenStreetModel();
  if(!waterHullClear(world,[length,half],u,v,a))return false;
  for(const i of [5-length,0,length-5])for(const j of [6-half,half-6])
    {
     const px=u+i*r-j*s,py=v+i*s+j*r;
     if(!walkable(px,py))return false
    }
  return true
}
let roadTrip=null,roadPosting=false;
const stopAdvice=stopPanel($('routeCard'),async op=>{
 if(roadPosting)return;
 stopAdvice();
 if(op==='stay')return;
 if(op==='board'){
  if(world63OwnerPlay){tell('正式车辆请走到实际车门后上车。');return}
  await postStop(op);return
 }
 const trip=roadTrip;
 if(!trip)return;
 if(trip.official){tell('正式城际行程请正常驶出道路，或退至入口停车退出。');return}
 if(op==='lane'){await postStop(op);return}
 reverse=false;brakeUntil=0;
 approach(trip,op);
 tell('向后或按刹车可取消。')
});
async function postStop(op){
 if(roadPosting)return;
 const trip=roadTrip;
 roadPosting=true;
 try{
  await online.refresh();
  const reply=await society.compete({type:'highway',op,...(trip?{
   x:trip.x,y:trip.y,at:trip.at,to:trip.destination,speed:trip.speed
  }:{})});
  if(!reply?.me){
   tell(reply?.error||'位置正在同步，请再试一次。');return
  }
  if(roadTrip!==trip)return;
  setCar(op==='board',0,false,true);
  tell(reply.me.history[0])
 }finally{roadPosting=false}
}
function freeway(q){return q&&q.at<q.length&&q.point(q.at).edge.level===3}

function roadPassFor(key){
 let storage;
 try{storage=window.localStorage}catch{}
 return roadAccount(storage,'xile.road.trial.1:'+JSON.stringify([society?.visualReturnScope()??'guest',key]))
}
function fillRoadGuide(){
 const box=$('roadGuide');
 if(!box)return;
 box.replaceChildren();
 const city=nearestSeat(x,y),road=avenues.find(a=>!a.tram&&a.city===city);
 const titleHolder=world63OwnerPlay&&society?.live()&&!society.sessionRejected()?society.tradeSnapshot()?.me:null;
 const key=drivingRegistered||registeredTitle()?.key;
 const account=key&&roadPassFor(key),data=account?.read();
 function line(copy){
  const p=document.createElement('p');p.style.cssText='margin:6px 0;line-height:1.5';p.textContent=copy;box.append(p)
 }
 if(road){
  line(cityNames[city]+' · '+road.road+' · 市内快速路 80 km/h · 免费');
  for(const [name,n] of [['西口',0],['东口',71]]){
   box.append(button('标记'+road.road+name,()=>{
    $('travel').close();
    setWaypoint({name:road.road+name,x:(road.left+n)*width+420,y:originY(road.j)+rail.mid+44});
    tell('已标记快速路'+name+'，请沿街道驶入。')
   }))
  }
 }
 if(world63OwnerPlay){
  const enabled=society?.tradeSnapshot()?.highwayToll?.enabled;
  line(enabled?'正式城际自驾，每高速路段收 2 联邦币。人工停车缴费，ETC 自动减速至 20 km/h 并等待正式扣费确认。':'正式收费尚未开放，不使用模拟积分扣费。');
  if(roadTrip?.official&&roadTrip.commandHold)box.append(button('只读核对正式道路记录',async()=>{await readHighwayReceipt(roadTrip);fillRoadGuide()}));
  else if(roadTrip?.official)box.append(button(roadTrip.etc?'关闭本次 ETC':'开启本次 ETC',async()=>{await syncHighway(roadTrip,'etc',{etc:!roadTrip.etc});fillRoadGuide()}));
  else line('请驾驶已登记的车辆，从实际道路入口开始城际自驾。');
 }else line('城际自驾沿公路行驶，进入高速每段收 2 点。人工停车缴费，ETC 自动减速至 20 km/h 通行。试运行点数仅存本机，不扣联邦币。');
 if(!world63OwnerPlay&&account){
  line('当前车辆 · '+data.balance+' 点 · '+(data.etc?'ETC 已开启':'人工收费'));
  box.append(button(data.etc?'关闭 ETC':'开启 ETC',()=>{
   if(!account.enable(!data.etc)){line('无法保存，请允许本机存储。');return}
   if(roadTrip&&drivingRegistered===key)roadTrip.etc=!data.etc;
   fillRoadGuide()
  }));
  if(data.balance<100)box.append(button('免费补至 100 点',()=>{if(account.refill())fillRoadGuide()}));
  for(const r of data.log.slice(0,5))line(r.id+' '+cityNames[r.from]+' → '+cityNames[r.to]+' · '+r.method+' −'+r.fee+' 点')
 }else if(!world63OwnerPlay)line('取得车辆后可在此为车辆开启 ETC。');
 if(world63OwnerPlay){
  if(!titleHolder)line('营运车辆 · 登记信息暂不可用');
  else if(titleHolder.caravan)line('营运车辆 · '+titleLabel(titleHolder.caravan));
  else line('营运车辆 · 当前没有购入或租用的营运车');
 }
 const list=document.createElement('details'),title=document.createElement('summary');
 title.textContent='全国高速路段与收费站';list.append(title);
 for(const edge of expressLinks()){
  const row=document.createElement('p');
  row.textContent=edge.id+' · '+cityNames[edge.from]+' ↔ '+cityNames[edge.to]+' · '+edge.km.toFixed(1)+' km';
  if(edge.from===city||edge.to===city){
   const dest=edge.from===city?edge.to:edge.from;
   row.append(button('走 '+edge.id+' 去'+cityNames[dest],()=>{
    $('travel').close();beginRoad(dest,null,edge.id)
   }))
  }
  list.append(row)
 }
 box.append(list)
}
function refreshToll(trip){
 if(trip?.commandHold){
  $('tollPanel')?.remove();
  if(!$('highwayReceiptPanel')){
   const box=document.createElement('aside');box.id='highwayReceiptPanel';box.style.cssText='position:fixed;top:19%;left:50%;transform:translateX(-50%);width:min(310px,84vw);padding:14px;background:#103e40;color:white;z-index:2000;text-align:center';
   const copy=document.createElement('p');copy.textContent='正式城际操作结果尚未核实。车辆暂停在当前地点，不会自动重复提交。';
   const read=button('只读核对正式道路记录',()=>{void readHighwayReceipt(trip)});
   box.append(copy,read);worldViewport.append(box)
  }
  return
 }
 $('highwayReceiptPanel')?.remove();
 const gate=trip?.waitingGate;
 if(trip?.official&&gate){
  if(!$('tollPanel')){
   const box=document.createElement('aside');box.id='tollPanel';box.style.cssText='position:fixed;top:19%;left:50%;transform:translateX(-50%);width:min(310px,84vw);padding:14px;background:#103e40;color:white;z-index:2000;text-align:center';
   const copy=document.createElement('p');copy.textContent=gate.id+' · 正式收费站 · 2 联邦币';
   const pay=button('人工停车缴费并放行',()=>{void settleToll(trip,gate,'人工')});
   const etc=button('启用 ETC 自动缴费',()=>{void syncHighway(trip,'etc',{etc:true})});
   const exit=button('挂倒挡退出收费口',()=>{if(!roadPosting&&trip.speed===0){if(!reverse)toggleReverse();if(reverse){delete trip.waitingGate;box.remove()}}});
   box.append(copy,pay,etc,exit);worldViewport.append(box)
  }
  if(trip.etc&&!trip.etcPending&&!trip.etcFailed){trip.etcPending=true;void settleToll(trip,gate,'ETC').finally(()=>{trip.etcPending=false})}
  return
 }
 if(!gate){$('tollPanel')?.remove();return}
 if($('tollPanel'))return;
 const box=document.createElement('aside');
 box.id='tollPanel';box.style.cssText='position:fixed;top:19%;left:50%;transform:translateX(-50%);width:min(310px,84vw);padding:14px;background:#103e40;color:white;border:1px solid #98d2ba;border-radius:14px;z-index:2000;pointer-events:auto;text-align:center';
 const copy=document.createElement('p');
 copy.textContent=gate.id+' · '+cityNames[gate.from]+'收费站 · 2 点 · 余额 '+trip.account.read().balance+' 点';
 const pay=button('人工缴费并放行',()=>{
  if(trip!==roadTrip||gate!==trip.waitingGate)return;
  if(passGate(trip,gate,'人工')){
   delete trip.waitingGate;box.remove();tell('已缴 2 点，请起步。')
  }else copy.textContent='请补足试运行点数或允许本机存储，也可以挂倒挡退出。'
 });
 const refill=button('免费补至 100 点',()=>{
  copy.textContent=trip.account.refill()?'余额 100 点，请点人工缴费。':'无法保存，请允许本机存储。'
 });
 const exit=button('挂倒挡退出收费口',()=>{
  if(roadTrip!==trip||trip.waitingGate!==gate||trip.speed!==0||gate.paid)return;
  if(!reverse)toggleReverse();
  if(reverse){delete trip.waitingGate;box.remove();tell('已挂倒挡，向上加速退离收费口。本段未扣费。')}
 });
 box.append(copy,pay,refill,exit);
 for(const b of [pay,refill,exit])b.style.cssText='padding:9px;margin:3px;background:#eefbf4;color:#124840;border:0;border-radius:7px';
 worldViewport.append(box)
}
async function settleToll(trip,gate,method){
 if(trip!==roadTrip||trip.waitingGate!==gate||roadPosting||trip.commandHold)return false;
 // Two stopped observations separated by server time establish the actual
 // stationary gate pose, without accepting a client-reported speed.
 if(!await syncHighway(trip))return false;
 await new Promise(resolve=>setTimeout(resolve,500));
 if(trip!==roadTrip||trip.waitingGate!==gate)return false;
 if(!await syncHighway(trip))return false;
 const ok=await syncHighway(trip,'toll',{gate:gate.id,method});
 if(!ok&&method==='ETC')trip.etcFailed=true;
 if(ok)tell('已正式缴纳 2 联邦币，请起步。');
 return ok
}
let nextRegisteredRoad=null,highwayStartPending=null;
function highwayStartHeld(){return !!(highwayStartPending&&car&&drivingRegistered===highwayStartPending.key)}
function currentHighwayStart(hold){
 return hold&&highwayStartPending===hold&&car&&!roadTrip&&drivingRegistered===hold.key&&
  hold.scope===society?.visualReturnScope()&&!society.sessionRejected()&&!document.hidden&&
  x===hold.x&&y===hold.y&&bodyYaw===hold.angle
}
function highwayStartIdentity(snapshot,hold,read=false){
 const me=snapshot?.me,generation=me?.generation??snapshot?.life?.generation;
 return !!(me&&me.cid===hold.cid&&generation===hold.generation&&
  (read?snapshot.visualReturnScope===hold.scope:snapshot.visualReturnScope==null||snapshot.visualReturnScope===hold.scope))
}
function highwayStartClaim(route,finish,destination,expressId,key){
 const snapshot=society?.tradeSnapshot(),me=snapshot?.me,scope=society?.visualReturnScope(),generation=me?.generation??snapshot?.life?.generation;
 if(!scope||snapshot?.visualReturnScope!==scope||typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(generation)||generation<1||
   me.highwayJourney||document.hidden||![x,y,bodyYaw,route?.at,route?.side].every(Number.isFinite)||key!==drivingRegistered||
   !reviewedMapIdentityReady()||society.sessionRejected())return null;
 const request=crypto.randomUUID();
 if(society.highwayBeginRequestId?.({type:'highwayJourney',op:'begin',request})!==request)return null;
 return {scope,cid:me.cid,generation,key,request,x,y,angle:bodyYaw,route,finish,destination,expressId:expressId??null,notSent:true}
}
function highwayStartReceipt(snapshot,hold,read=false){
 const j=snapshot?.me?.highwayJourney;
 if(!currentHighwayStart(hold)||!highwayStartIdentity(snapshot,hold,read)||!j||j.id!==hold.request||j.scope!==hold.scope||j.vehicle!==hold.key||
   j.x!==Math.round(hold.x)||j.y!==Math.round(hold.y)||j.to!==hold.destination||(j.expressId??null)!==hold.expressId||
   !Number.isFinite(j.entryAt)||Math.abs(j.entryAt-hold.route.at)>=1||j.at!==j.entryAt||j.side!==hold.route.side||
   !Number.isSafeInteger(j.last)||j.last<0||!Array.isArray(j.paid)||j.paid.length||j.speed!==0||j.etc!==false)return null;
 const p=hold.route.point(j.at,j.side);
 return p&&[p.x,p.y,p.heading].every(Number.isFinite)&&Math.hypot(p.x-hold.x,p.y-hold.y)<=65?j:null
}
function highwayStartPanel(hold){
 if(!currentHighwayStart(hold)||$('highwayStartReceiptPanel'))return;
 const box=document.createElement('aside');box.id='highwayStartReceiptPanel';box.style.cssText='position:fixed;top:19%;left:50%;transform:translateX(-50%);width:min(310px,84vw);padding:14px;background:#103e40;color:white;z-index:2000;text-align:center';
 const copy=document.createElement('p');copy.textContent='正式驶入道路的结果尚未核实，车辆暂停原入口，不会自动重复申请。';
 box.append(copy,button('只读核对驶入结果',()=>{void readHighwayStart(hold)}));worldViewport.append(box)
}
function releaseHighwayStart(hold){
 if(!currentHighwayStart(hold))return false;
 highwayStartPending=null;roadPosting=false;$('highwayStartReceiptPanel')?.remove();return true
}
function completeHighwayStart(hold,journey,recovered=false){
 if(!releaseHighwayStart(hold))return false;
 const route=hold.route;
 route.official=true;route.journey=journey.id;route.etc=journey.etc;route.issue=()=>false;
 route.at=journey.at;route.entryAt=journey.entryAt;route.side=journey.side;route.lastCheckpoint=performance.now();
 activateHighway(route,hold.finish);
 if(recovered){
  const p=route.point(route.at,route.side);[x,y]=[p.x,p.y];heading=bodyYaw=p.heading;
  tell('已核对原申请，车辆位于正式道路入口。');
  // Re-anchor the existing road's clock at the same verified entrance before
  // any changed driving sample, never repeat the original begin.
  void syncHighway(route)
 }
 return true
}
async function readHighwayStart(hold=highwayStartPending){
 if(roadPosting||!currentHighwayStart(hold))return false;
 roadPosting=true;
 try{
  const fresh=await society.refreshResidents();
  if(!currentHighwayStart(hold)||!highwayStartIdentity(fresh,hold,true))return false;
  const journey=highwayStartReceipt(fresh,hold,true);
  if(journey)return completeHighwayStart(hold,journey,true);
  if((hold.refused||hold.notSent)&&!fresh.me.highwayJourney){
   const message=hold.notSent?'原驶入申请未提交，车辆仍在原合法入口。':hold.error||'正式驶入申请未获准，车辆仍在原合法入口。';
   if(releaseHighwayStart(hold)){tell(message);return true}
  }
  tell('原驶入申请结果还未核实。车辆暂停，未重复提交。');return false
 }catch{if(currentHighwayStart(hold))tell('正式记录暂不可读，车辆暂停，未重复提交。');return false}
 finally{if(highwayStartPending===hold)roadPosting=false}
}
async function beginRoad(destination,finish=null,expressId=null){
 if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再进入城际道路。');return}
 if(cycleRide){tell('两轮试骑仅在本地街道。请先停稳下车。');return}
 if(!national||indoor()||bridgeRide||cab||roadTrip||roadPosting||highwayStartPending)return;
 const route=motorway(x,y,destination,{surveyOnly:world63OwnerPlay,expressId});
 if(!route){nextRegisteredRoad=null;tell(nearestSeat(x,y)===destination?'已在本市，可使用街道导航。':'没有可核对的跨城公路线路；尚未开始自驾。');return}
 if(!car){
  if(world63OwnerPlay){
   if(!registeredTitle()){nextRegisteredRoad=null;tell('尚无可驾驶的正式车辆。请先在车行购买或租借。');return}
   nextRegisteredRoad={destination,finish,expressId};
   if(!markRegisteredPickup())nextRegisteredRoad=null;
   return; // Choosing a destination never presses the vehicle-door action.
  }
  setCar(true);
 }
 if(!car)return;
 if(world63OwnerPlay){
  const mouth=verifiedRoadMouth(route,{x,y,heading:bodyYaw},(from,to)=>{
   const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/4));
   for(let i=0;i<=steps;i++){
    const u=from.x+(to.x-from.x)*i/steps,v=from.y+(to.y-from.y)*i/steps;
    if(driveSurface(world.at(u,v),u,v)!=='paved'||!clearRoad(u,v,to.heading))return false
   }
   return true
  },{canEnter:p=>driveSurface(world.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(world,drivenStreetModel(),p.x,p.y,p.heading)});
  if(mouth.state!=='ready'){
   nextRegisteredRoad=null;
   if((mouth.state==='before-entry'||mouth.state==='blocked-entry')&&driveSurface(world.at(mouth.target.x,mouth.target.y),mouth.target.x,mouth.target.y)==='paved'){
    setWaypoint({name:route.steps[0].id+' → '+cityNames[destination],x:mouth.target.x,y:mouth.target.y,
     entry:{destination,finish,expressId,vehicle:drivingRegistered,angle:mouth.target.heading}});
    tell('已标记入口。驶近并对准后点指路条进入，若受阻请调整位置。');return
   }
   tell(mouth.state==='blocked-entry'?'当前位置与公路间没有通过核对的车辆通道。请对齐道路或绕开障碍，未驶入公路。':'已找到跨城路线，但这里没有核实可用的入口；未驶入公路。');
   return
  }
  route.at=mouth.at; // already reached this exact segment on local paved roads
 }
 nextRegisteredRoad=null;
 if(world63OwnerPlay){
  const info=society?.tradeSnapshot()?.highwayToll,key=registeredTitle()?.key;
  if(!info?.enabled){tell('正式城际收费系统尚未开放，不使用模拟积分通行。');return}
  if(!key||key!==drivingRegistered){tell('请驾驶自己已登记的有效机动车辆。');return}
  if(typeof society?.highwayBeginRequestId!=='function'){tell('正式道路连接版本尚未同步。请刷新页面，未提交驶入申请。');return}
  const hold=highwayStartClaim(route,finish,destination,expressId,key);
  if(!hold){tell('当前原角色、行程和车辆未核实；未申请驶入正式道路。');return}
  highwayStartPending=hold;roadPosting=true;clearInput();throttle=0;
  let sent=false;
  try{
   const present=await online.refresh();
   if(!currentHighwayStart(hold))return;
   if(present!==true){if(releaseHighwayStart(hold))tell('实际入口位置暂未同步，未提交驶入申请。');return}
   sent=true;hold.notSent=false;
   const reply=await society.compete({type:'highwayJourney',op:'begin',request:hold.request,vehicle:key,to:destination,expressId,at:route.at,etc:false});
   if(!currentHighwayStart(hold))return;
   const journey=highwayStartReceipt(reply,hold);
   if(journey){completeHighwayStart(hold,journey);return}
   hold.refused=reply?.commandOutcome==='rejected'&&reply.error!=='已有城际行程，请先恢复';hold.error=reply?.error;
  }catch{
   if(currentHighwayStart(hold)&&!sent){if(releaseHighwayStart(hold))tell('实际入口尚未同步，未提交驶入申请。');return}
  }finally{if(highwayStartPending===hold)roadPosting=false}
  if(currentHighwayStart(hold)){highwayStartPanel(hold);void readHighwayStart(hold)}
  return
 }else {
  route.account=roadPassFor(drivingRegistered||'garage-'+garage.selected);
  route.etc=route.account.read().etc;route.issue=route.account.issue;
 }
 activateHighway(route,finish);
}
// A missing highway command reply is not permission to advance, retry
// a toll or discard the route. Only the original positive owner state can
// reconcile a checkpoint/payment; terminal destruction has no landing
// receipt in this owner and must remain explicitly unresolved.
function highwayCommandClaim(trip,op,extra){
 const snapshot=society?.tradeSnapshot(),me=snapshot?.me,scope=society?.visualReturnScope(),j=me?.highwayJourney;
 const generation=me?.generation??snapshot?.life?.generation;
 if(!scope||typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(generation)||!j||j.scope!==scope||
   j.id!==trip.journey||j.vehicle!==drivingRegistered||!Number.isFinite(j.last)||!Array.isArray(j.paid))return null;
 return {scope,cid:me.cid,generation,vehicle:j.vehicle,id:j.id,x:j.x,y:j.y,to:j.to,expressId:j.expressId??null,
  at:trip.at,side:trip.side,last:j.last,paid:[...j.paid],etc:j.etc,op,extra:{...extra}};
}
function highwayReceiptJourney(snapshot,claim){
 const me=snapshot?.me,j=me?.highwayJourney;
 if(!claim||snapshot?.visualReturnScope!==claim.scope||me?.cid!==claim.cid||(me?.generation??snapshot?.life?.generation)!==claim.generation||
  !j||j.scope!==claim.scope||j.vehicle!==claim.vehicle||j.id!==claim.id||
  j.x!==claim.x||j.y!==claim.y||j.to!==claim.to||(j.expressId??null)!==claim.expressId||
  !Array.isArray(j.paid)||!Number.isFinite(j.last))return null;
 return j
}
function applyHighwayReceipt(trip,journey,extra={}){
 trip.lastCheckpoint=performance.now();trip.etc=journey.etc;
 for(const g of trip.gates)if(journey.paid.includes(g.id))g.paid=true;
 if(trip.waitingGate?.paid){const gate=trip.waitingGate;trip.receipt={gate,method:extra.method||'已缴费'};delete trip.waitingGate;delete trip.failedGate;
  if(extra.method==='ETC'&&trip.resumeCruise)trip.cruise=true;
  delete trip.resumeCruise;refreshToll(null)}
}
function holdHighwayReceipt(trip,claim,error){
 if(trip!==roadTrip)return;
 trip.commandHold={claim};trip.speed=0;trip.cruise=false;throttle=0;
 refreshToll(trip);tell(error||'正式道路操作结果未核实。已暂停车辆，请只读核对原行程。');
}
async function readHighwayReceipt(trip){
 if(roadPosting||trip!==roadTrip||!trip?.commandHold)return false;
 const hold=trip.commandHold,claim=hold.claim;
 if(!claim||claim.scope!==society?.visualReturnScope()||claim.vehicle!==drivingRegistered||society.sessionRejected()){
  tell('当前角色或车辆的原行程尚未核实。未重复提交，请重新连接。');return false
 }
 roadPosting=true;
 try{
  const fresh=await society.refreshResidents();
  if(trip!==roadTrip||trip.commandHold!==hold||claim.scope!==society.visualReturnScope()||claim.vehicle!==drivingRegistered||society.sessionRejected())return false;
  const j=highwayReceiptJourney(fresh,claim);
  if(claim.op==='finish'||claim.op==='abort'){
   tell(j?'原正式行程仍存在，但结束结果尚未核实，车辆继续暂停。':'没有可核实的原结束回执和落地位置，车辆继续暂停，未重复提交。');return false
  }
  const samePoint=j&&j.at===claim.at&&j.side===claim.side;
  const confirmed=samePoint&&(
   claim.op==='checkpoint'&&j.last>claim.last&&claim.paid.every(id=>j.paid.includes(id))||
   claim.op==='toll'&&j.last>claim.last&&!claim.paid.includes(claim.extra.gate)&&j.paid.includes(claim.extra.gate)&&claim.paid.every(id=>j.paid.includes(id))||
   claim.op==='etc'&&typeof claim.extra.etc==='boolean'&&claim.etc!==claim.extra.etc&&j.etc===claim.extra.etc);
  if(!confirmed){tell('原正式道路记录尚未确认此次操作，车辆继续暂停，未重复提交。');return false}
  delete trip.commandHold;
  if(claim.op==='toll')delete trip.etcFailed;
  applyHighwayReceipt(trip,j,claim.extra);trip.speed=0;trip.cruise=false;refreshToll(trip);
  tell('已核对原正式道路记录，可以继续驾驶。');return true
 }catch{tell('正式道路记录暂不可读，车辆继续暂停，未重复提交。');return false}
 finally{roadPosting=false}
}
async function syncHighway(trip,op='checkpoint',extra={}){
 if(roadPosting||trip!==roadTrip||!trip.official||trip.commandHold)return false;
 const claim=highwayCommandClaim(trip,op,extra);
 roadPosting=true;
 try{
  await online.refresh();
  const response=await society.compete({type:'highwayJourney',op,vehicle:drivingRegistered,journey:trip.journey,at:trip.at,side:trip.side,...extra});
  if(!response?.me){
   if(response?.commandOutcome==='rejected'&&['toll','etc','finish','abort'].includes(op)){
    if(op==='finish'||op==='abort')trip.terminalRefusal={at:trip.at,op};
    trip.speed=0;trip.cruise=false;throttle=0;tell(response.error||'正式道路操作未获准。');return false
   }
   holdHighwayReceipt(trip,claim,response?.error);return false
  }
  if(trip!==roadTrip)return false;
  if(claim&&(claim.scope!==society.visualReturnScope()||claim.vehicle!==drivingRegistered||society.sessionRejected())){
   holdHighwayReceipt(trip,claim);return false
  }
  const journey=response.me.highwayJourney;
  if(op==='finish'||op==='abort'){
   if(journey){holdHighwayReceipt(trip,claim);return false}
   roadPosting=false;leaveRoad();tell(op==='finish'?'驶入'+cityNames[trip.destination]+'，请沿街道停车。':'已退出城际道路，车辆仍由你驾驶。');return true
  }
  if(!journey||journey.id!==trip.journey){holdHighwayReceipt(trip,claim);return false}
  applyHighwayReceipt(trip,journey,extra);return true
 }catch{holdHighwayReceipt(trip,claim);return false}
 finally{roadPosting=false}
}
function activateHighway(route,finish=null){
 const destination=route.destination;
 setWaypoint(null);roadTrip=route;route.finish=finish;
 streetTransmission.reset();if(world63OwnerPlay)setHighwayTransmissionReason(highwayManualReason(route));
 worldViewport.classList.add('onHighway');
 canvas.dataset.highway=cityNames[destination];
 $('run').textContent='巡航';$('rampAssist').textContent='就近驶出';$('parkAssist').textContent='巡航';
 $('places').replaceChildren();$('routeMode').textContent='城际自驾';$('step').textContent=cityNames[destination];
 $('routeIntro').textContent='向前加速，左右变道，向后或空格制动。按 P 巡航，按 J 选择下车方式。';
 tell(roadLabel(route));closePerspective()
}
// The reviewed map can load an existing formal highway owner's vehicle
// before the first visible frame. This is a view of the saved road journey,
// not a registered parking or walking-position grant.
function reviewedActiveHighway(snapshot,scope,title){
 const me=snapshot?.me,h=me?.highwayJourney,caravan=me?.caravan,water=caravan?.waterIncident;
 if(!h||snapshot?.highwayToll?.enabled!==true||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
  snapshot.visualReturnScope!==scope||h.scope!==scope||typeof me.cid!=='string'||!me.cid||
  !Number.isSafeInteger(me.generation)||me.generation<1||
  snapshot.life?.generation!=null&&snapshot.life.generation!==me.generation||
  !title?.plate||title.key!==h.vehicle||me.ride||me.railJourney||me.metro2Journey||me.tram||me.busRide||me.coastRide||
  me.flight?.until>snapshot.now||me.incident||me.deceased||me.lifeStatus==='deceased'||
  water&&(water.stage!=='cleared'||water.recoveryDeparturePending)||
  typeof h.id!=='string'||!h.id||!Number.isFinite(h.x)||!Number.isFinite(h.y)||!Number.isInteger(h.to)||
  h.expressId!=null&&typeof h.expressId!=='string'||!Number.isSafeInteger(h.last)||h.last<0||typeof h.etc!=='boolean'||
  !Number.isFinite(h.side)||h.side<44||h.side>300||!Array.isArray(h.paid))return null;
 const route=motorway(h.x,h.y,h.to,{surveyOnly:true,expressId:h.expressId||undefined});
 if(!route||!Number.isFinite(h.at)||h.at<0||h.at>route.length||
  !Number.isFinite(h.entryAt)||h.entryAt<0||h.entryAt>route.length||
  h.paid.length>route.gates.length||h.paid.some((id,i)=>id!==route.gates[i].id)||
  route.gates.some(g=>!h.paid.includes(g.id)&&h.at>g.at+.001))return null;
 const pos=route.point(h.at,h.side);
 return pos&&[pos.x,pos.y,pos.heading].every(Number.isFinite)?{route,pos}:null;
}
function restoreHighwayJourney(firstReviewed=false){
 const snapshot=society?.tradeSnapshot(),highway=snapshot?.me?.highwayJourney,title=registeredTitle();
 if((!mapEntryPainted&&!firstReviewed)||!world63OwnerPlay||!snapshot?.highwayToll?.enabled||roadTrip||car||indoor()||
  !highway||title?.key!==highway.vehicle||highway.scope!==society.visualReturnScope())return false;
 let route,pos;
 if(rebuilt){
  const scope=society.visualReturnScope();
  if(rebuilt.managed||!reviewedMapIdentityReady()||rebuilt.session.scope!==scope||rebuilt.session.scene()!=='street'||
   rebuilt.inside()||inDetention()||cab||cycleRide||passage||silverRide||streetTramRide||coastRide||bridgeRide||trainRide||
   rebuilt.session.map.pin().manifestDigest!==rebuilt.session.pin.manifestDigest)return false;
  const verified=reviewedActiveHighway(snapshot,scope,title);
  if(!verified)return false;
  ({route,pos}=verified);
  // Do not reveal the saved pedestrian view or send a presence from it
  // while the actual current highway district is still being verified.
  if(document.hidden||rebuilt.session.locked()||firstReviewed&&!rebuilt.session.ready(pos.x,pos.y)){
   if(firstReviewed){holdRebuildFrame('正在核对原正式城际行程的实际位置…');return 'waiting'}
   return false
  }
 }else{
  if(firstReviewed)return false;
  route=motorway(highway.x,highway.y,highway.to,{surveyOnly:true,expressId:highway.expressId||undefined});
  if(!route||!Number.isFinite(highway.at)||highway.at<0||highway.at>route.length)return false;
  pos=route.point(highway.at,highway.side)
 }
 route.at=highway.at;route.entryAt=highway.entryAt;route.side=highway.side;route.official=true;route.journey=highway.id;route.etc=highway.etc;route.issue=()=>false;
 for(const gate of route.gates)gate.paid=highway.paid.includes(gate.id);
 if(rebuilt)clearInput();x=pos.x;y=pos.y;bodyYaw=heading=pos.heading;
 drivingRegistered=title.key;garage.selected=title.model;garage.paint=paintFor(garage,title.model);car=true;
 $('dashboard').hidden=false;drivingDashboard?.driving(true);canvas.dataset.car='true';
 activateHighway(route);void syncHighway(route);tell('已恢复服务器保存的城际行程，到达收费口须重新确认缴费。');
 return 'restored'
}
function leaveRoad(){
 const finish=roadTrip?.finish;
 refreshToll(null);stopAdvice();roadTrip=null;
 streetTransmission.reset();if(world63OwnerPlay)setHighwayTransmissionReason('');
 worldViewport.classList.remove('onHighway');
 delete canvas.dataset.highway;delete canvas.dataset.routeMetres;
 $('rampAssist').textContent='匝道';$('parkAssist').textContent='泊车';
 // Resolve a safe street stop in the actual block reached. A street door
 // may sit off the alignment, but never relocate to a different city.
 const tile=world.at(x,y),stop=tile.stops[tile.key?'stop'+tile.key:'bus'];
 if(stop&&!world63OwnerPlay)[x,y]=stop;
 if(finish){
  const exact=finish();
  if(exact)setWaypoint({name:exact.name,x:exact.point[0],y:exact.point[1]});
 }
 heading=0
}
function pickupGuard(index=garage.selected){
 return {halfWidth:models[cars[index]?.[4]]?.[1],walkable:(u,v)=>walkable(u,v,0),clear:(u,v,a)=>index===garage.selected?clearRoad(u,v,a):
  !!(world.at(u,v)&&!world.at(u,v).lake&&!world.at(u,v).network?.tunnel&&clearDriveHull(world,models[cars[index]?.[4]],u,v,a))};
}
function registeredTitle(model){
 const data=society?.tradeSnapshot(),title=activeDepotTitle(data,index=>society.canDrive(index),model),wet=currentWetVehicle(),car=data?.me?.caravan;
 // An expired stranded rental remains locatable for rescue, but never driveable.
 if(title||!wet||!car||model!==undefined&&car.model!==model)return title;
 return {city:car.city,model:car.model,plate:car.plate,key:JSON.stringify([car.city,car.model,car.purchased,car.plate,car.rentedUntil??null])};
}
function clearCombatBayCorridor(record){
 const spot=record?.spot;if(!spot||!world||record.fromObservation)return;
 const origin=world.at(spot.x,spot.y);if(!origin||origin.rebuild)return;
 const tiles=[origin];
 for(const [dx,dy] of [[840,0],[-840,0],[0,720],[0,-720]]){
  const near=world.at(spot.x+dx,spot.y+dy);if(near&&!tiles.includes(near))tiles.push(near);
 }
 for(const tile of tiles){
 if(!tile?.trees||tile.rebuild)continue;
 const halfWidth=models[cars[record.model]?.[4]]?.[1]||20;
 const doors=[-1,1].map(side=>({
  x:spot.x-side*(halfWidth+18)*Math.sin(spot.heading||0),
  y:spot.y+side*(halfWidth+18)*Math.cos(spot.heading||0)
 }));
 const blocked=([u,v])=>{
  const tx=tile.x+u,ty=tile.y+v;
  if(Math.hypot(tx-spot.x,ty-spot.y)<120)return true;
  return doors.some(door=>Math.hypot(tx-door.x,ty-door.y)<80);
 };
 const before=tile.trees.length;
 tile.trees=tile.trees.filter(tree=>!blocked(tree));
 tile.boxes=(tile.boxes||[]).filter(([a,b,w,h])=>{
  if(w===22&&h===16)return tile.trees.some(([u,v])=>u-11===a&&v-12===b);
  const cx=tile.x+a+w/2,cy=tile.y+b+h/2;
  return Math.hypot(cx-spot.x,cy-spot.y)>=70;
 });
 cache.delete(tile.key);grounds.delete(tile.key);lastPaint='';
 }
}
function currentEquipmentRecord(record){
 if(!record?.key?.startsWith('combat:')||record.map!==world||!society||society.sessionRejected())return false;
 const id=record.key.slice(7),scope=society.visualReturnScope();
 return !!scope&&record.scope===scope&&(!rebuilt||rebuilt.session?.scope===scope)&&
  record===combatParkedVehicles.get(id)&&ownedCombatVehicles(society.tradeSnapshot()?.me?.armory).includes(id);
}
function combatParkedRecord(){
 if(currentEquipmentRecord(registeredParked)&&vehicleDoor(registeredParked.spot,x,y,pickupGuard(registeredParked.model)))
  return registeredParked;
 for(const record of combatParkedVehicles.values()){
  if(record.key===drivingRegistered||!currentEquipmentRecord(record))continue;
  if(vehicleDoor(record.spot,x,y,pickupGuard(record.model)))return record;
 }
 return currentEquipmentRecord(registeredParked)?registeredParked:null;
}
function combatReservedBays(exceptId){
 const reserved=[];
 for(const [id,record] of combatParkedVehicles){
  if(id===exceptId||record.key===drivingRegistered)continue;
  const style=cars[record.model]?.[4],model=models[style];
  if(!model)continue;
  reserved.push({key:record.key,x:record.spot.x,y:record.spot.y,heading:record.spot.heading,halfLength:model[0],halfWidth:model[1]});
 }
 if(registeredParked&&!String(registeredParked.key||'').startsWith('combat:')&&!drivingRegistered){
  const model=models[cars[registeredParked.model]?.[4]];
  if(model)reserved.push({key:registeredParked.key,x:registeredParked.spot.x,y:registeredParked.spot.y,heading:registeredParked.spot.heading,halfLength:model[0],halfWidth:model[1]});
 }
 return reserved;
}
function curbDoor(spot,guard){
 return pickupDoorPoint(spot,x,y,{...guard,landing:(u,v)=>{
  const tile=world.at(u,v);
  return !!tile&&!pedestrianRoadPlace(tile,u,v)&&(!guard.landing||guard.landing(u,v));
 }});
}
function equipmentDoor(spot,guard,key){
 const blocked=[...roadBodies.filter(q=>q.depotKey!==key),...roadWalkers];
 const safe={...guard,walkable:(u,v)=>guard.walkable(u,v)&&!occupiedLanding(blocked,u,v)};
 return (world.at(spot.x,spot.y)?.rebuild&&curbDoor(spot,safe))||pickupDoorPoint(spot,x,y,safe);
}
// A measured frontage can run north/south. The historical allocator
// assumes horizontal bays; use its selected bay, never turn a saved pose.
function measuredEquipmentSpot(p,index,reserved,pendingFoot){
 if(!p?.key?.startsWith('street:'))return p;
 const tile=world.at(p.x,p.y);
 if(!tile?.rebuild)return p;
 const bays=parkingBays(tile);
 const key=b=>'street:'+tile.x+':'+tile.y+':'+b.x+':'+b.y;
 const first=bays.find(b=>key(b)===p.key);
 if(!first)return null;
 const size=models[cars[index][4]],guard={...pickupGuard(index),clear:(u,v,a)=>clearDriveHull(world,size,u,v,a)};
 const originX=tile.x+first.x,originY=tile.y+first.y;
 function* candidates(){
  const byDistance=(a,b)=>a.dist-b.dist;
  const list=t=>parkingBays(t).map(b=>{
   const x=t.x+b.x,y=t.y+b.y;
   return {b,x,y,dist:Math.hypot(x-originX,y-originY)};
  });
  yield* list(tile).sort(byDistance);
  const seen=new Set([tile]),around=[];
  for(const dx of [-840,0,840])for(const dy of [-720,0,720]){
   const t=world.at(originX+dx,originY+dy);
   if(!t?.rebuild||t.lake||t.network?.tunnel||seen.has(t))continue;
   seen.add(t);around.push(...list(t));
  }
  yield* around.sort(byDistance);
 }
 const fixed=reserved.map(q=>({...q,c:Math.cos(q.heading),s:Math.sin(q.heading)}));
 const blocked=[...fixed,...roadBodies,...roadWalkers].filter(q=>q&&q.level!=='underpass');
 // A restored pedestrian may still be standing inside the *new* parallel
 // footprint of an old perpendicular allocation. Leave that person in place.
 for(const {b,x:u,y:v} of candidates()){
  if(!Number.isFinite(b.angle)||!(b.length>=2*size[0]+8&&b.width>=2*size[1]))continue;
  const spot={x:u,y:v,heading:b.angle};
  const hull={...spot,halfLength:size[0],halfWidth:size[1],c:Math.cos(b.angle),s:Math.sin(b.angle)};
  if(!guard.clear(spot.x,spot.y,b.angle)||occupiesThroughLane(world,spot,size)||
     combatBayConflict(hull,reserved)||blocked.some(q=>stationaryRoadOverlap(hull,q))||occupiedLanding([hull],x,y)||
     pendingFoot&&occupiedLanding([hull],pendingFoot[0],pendingFoot[1]))continue;
  const door=curbDoor(spot,{...guard,
   walkable:(u,v)=>guard.walkable(u,v)&&!occupiedLanding(blocked,u,v),
   landing:(u,v)=>!occupiedLanding([hull],u,v)});
  if(door)return spot;
 }
 return null;
}
function assignCombatVehicleBay(modelId,{announce=false}={}){
 const spec=catalogItem(modelId),index=combatVehicleFleetIndex(modelId);
 if(!spec||index<0||!world)return null;
 const currentScope=society?.visualReturnScope?.();
 if(world63OwnerPlay&&(!currentScope||society.sessionRejected()||rebuilt&&rebuilt.session?.scope!==currentScope||
    !ownedCombatVehicles(society.tradeSnapshot()?.me?.armory).includes(modelId)))return null;
 const existing=combatParkedVehicles.get(modelId);
 if(existing&&world63OwnerPlay&&!currentEquipmentRecord(existing))return null;
 if(existing){if(drivingRegistered!==existing.key)clearCombatBayCorridor(existing);return existing}
 const scope=society?.visualReturnScope?.()||'';
 // Only restore the existing owner's local rendering on this map and
 // life, with a valid side door. Re-run the ordinary bay/hull checks below.
 const pending=scope&&scope===rebuilt?.session.scope?rebuilt.session.nativeArrivalNotice?.():null;
 const parked=pending?.equipment,door=pending?.point;
 const observed=parked?.id===modelId&&door&&!society.sessionRejected()&&
  ownedCombatVehicles(society.tradeSnapshot()?.me?.armory).includes(modelId)&&
  vehicleDoor(parked,door[0],door[1],pickupGuard(index))?
  {x:parked.x,y:parked.y,heading:parked.heading}:null;
 const persisted=scope?parkedLocations.get(scope,combatParkingKey(modelId))??observed:existing?.spot;
 const reserved=combatReservedBays(modelId);
 const chosen=chooseCombatVehicleBay(world,{id:modelId,model:index,city:nearestSeat(x,y)},{
  reserved,persisted,origin:{x,y}
 });
 const spot=chosen.ok&&(world63OwnerPlay?measuredEquipmentSpot(chosen.pickup,index,reserved,pending?.latest??door):chosen.pickup);
 if(!spot){
  if(announce)tell(spec.name+' 暂时没有可用停靠点。');
  return null;
 }
 const record={
  key:combatParkingKey(modelId),model:index,scope,map:world,city:nearestSeat(x,y),
  fromObservation:!!observed&&spot.x===observed.x&&spot.y===observed.y,
  spot:{x:spot.x,y:spot.y,heading:spot.heading},
  label:combatParkLabel(world,spot)
 };
  combatParkedVehicles.set(modelId,record);
 clearCombatBayCorridor(record);
 if(scope)parkedLocations.put(scope,record.key,record.spot);
 if(announce)tell(spec.name+' 已停在'+record.label+'。走到停靠点取车。');
 return record;
}
function syncOwnedCombatVehicles(){
 const owned=new Set(ownedCombatVehicles(society?.tradeSnapshot()?.me?.armory));
 for(const [id,record] of combatParkedVehicles){
  if(owned.has(id)&&(!world63OwnerPlay||currentEquipmentRecord(record)))continue;
  if(registeredParked===record)registeredParked=null;
  if(waypoint?.depotKey===record.key)setWaypoint(null);
  if(record.scope===society.visualReturnScope())parkedLocations.drop(record.scope,record.key);
  combatParkedVehicles.delete(id);
 }
 for(const id of owned){
  const record=assignCombatVehicleBay(id);
  if(record)clearCombatBayCorridor(record);
 }
 refreshEquipmentDoors();
}
function refreshEquipmentDoors(){
 if(world63OwnerPlay) canvas.dataset.combatBay=JSON.stringify([...combatParkedVehicles.entries()].map(([id,record])=>{
  const door=equipmentDoor(record.spot,pickupGuard(record.model),record.key);
  const tile=world.at(record.spot.x,record.spot.y);
  return {id,x:Math.round(record.spot.x),y:Math.round(record.spot.y),label:record.label,key:record.key,
   doorX:door?Math.round(door.x):null,doorY:door?Math.round(door.y):null,
  };
 }));
}
function combatVehicleBayInfo(modelId){
 const cached=combatParkedVehicles.get(modelId);const record=currentEquipmentRecord(cached)?cached:assignCombatVehicleBay(modelId);
 if(!record)return {label:'暂无可用车位',driving:false};
 return {label:record.label,driving:drivingRegistered===record.key,spot:record.spot};
}
function guideToCombatVehicle(modelId){
 if(indoor()||car||cab){tell('请先停稳下车，到街上再去停靠点取车。');return}
 const record=assignCombatVehicleBay(modelId,{announce:false});
 if(!record){tell('这辆车暂时没有可用停靠点。');return}
 registeredParked=record;
 document.getElementById('armory')?.close();
 return guideParkedCar(record.spot,record.model,record.key);
}
function drivingCannonId(){
 if(!car)return null;
 const style=cars[garage.selected]?.[4];
 const vehicles=society?.tradeSnapshot()?.me?.armory?.gear?.vehicles||{};
 for(const [id,record] of Object.entries(vehicles)){
  if(record?.garageStyle===style&&catalogItem(id)?.cannon&&
     (!world63OwnerPlay||drivingRegistered===combatParkingKey(id)&&currentEquipmentRecord(combatParkedVehicles.get(id))))return id;
 }
 return null;
}
function registeredPickupKind(depotKey){
 if(!depotKey)return '';
 if(String(depotKey).startsWith('combat:')){
  const id=String(depotKey).slice(7);
  return isArmoredVehicle(id)?'装甲载具':'个人载具';
 }
 return '营运车辆';
}
function localRegisteredPlate(key){
 if(!world63OwnerPlay||!key||!registeredParked)return null;
 return ownerVehiclePlate(registeredParked,society?.visualReturnScope(),registeredTitle(registeredParked.model),key)
}
function syncVehiclePlate(){
 const output=$('vehiclePlate');
 if(!output)return;
 const plate=car?localRegisteredPlate(drivingRegistered):null;
 output.hidden=!plate;
 if(output.textContent!==(plate??''))output.textContent=plate??''
}
let registeredParkingPending=false,registeredParkingReady=null,registeredPickupPending=false,registeredPickupPermit=null,registeredPickupFallback=false;
let registeredDepartureAwaiting=null;
let registeredPickupAwaiting=null;
let registeredFootMode=false,registeredFootPending=false,registeredFootLast=0;
let registeredParkAwaiting=null,registeredExternalRelease=null,registeredDriveGap=null;
function reviewedRegisteredDriveGap(){
 if(registeredDriveGap)return true;
 if(!rebuilt||rebuilt.managed||!car||!parkingTitle()||registeredParkingReady!==drivingRegistered||
    !reviewedMapIdentityReady()||!mapEntryPainted||waterCommandPending||highwayStartHeld()||registeredParkAwaitingCurrent())return false;
 const scope=rebuilt.session.scope,person=society.tradeSnapshot()?.me,park=person?.caravan?.vehicleParking,key=drivingRegistered;
 // Do not intercept an already committed parking arrival, special water
 // recovery or another transport's independently guarded handoff.
 if(park?.status!=='driving'||online.registeredVehicleTransportInterrupted?.()===false)return false;
 const claim=typeof person?.cid==='string'&&person.cid&&Number.isSafeInteger(person.generation)&&person.generation>0&&
  park?.status==='driving'&&Number.isSafeInteger(park.revision)&&park.revision>0&&registeredTitle()?.key===key?
  {scope,key,cid:person.cid,generation:person.generation,revision:park.revision}:null;
 registeredDriveGap={scope,key,claim,stage:'held',offer:null};
 throttle=wheelTurn=yawRate=0;stopParking();resetRamp();clearInput();stop();
 tell('原登记车位置同步中断，已暂停驾驶并保留当前画面。点击「核对车辆位置」，不会自动拉回旧地点。');
 return true;
}
async function reviewRegisteredDriveGap(){
 const hold=registeredDriveGap;
 if(!hold||hold.stage==='reading'||hold.stage==='anchor')return false;
 if(typeof online.registeredVehicleTransportInterrupted!=='function'||typeof online.clearRegisteredVehicleTransportGap!=='function'){
  tell('车辆位置同步模块需要更新，请刷新后核对原正式车辆位置。');return false
 }
 const session=rebuilt?.session,claim=hold.claim,mayDrive=i=>society.canDrive(i);
 const current=()=>registeredDriveGap===hold&&!!claim&&!document.hidden&&car&&drivingRegistered===claim.key&&
  session===rebuilt?.session&&session?.scope===claim.scope&&session.scene()==='street'&&!session.locked()&&
  society.visualReturnScope()===claim.scope&&!society.sessionRejected()&&reviewedMapIdentityReady()&&
  parkingTitle()&&registeredParkingReady===claim.key&&!registeredExternalRelease;
 const matches=q=>!!q&&q.scope===claim?.scope&&q.title.key===claim?.key&&q.cid===claim.cid&&
  q.generation===claim.generation&&q.revision===claim.revision;
 const previousOffer=hold.offer;
 if(!current()){tell('无法核实原同一登记车辆，请重新连接读取正式存档；未修改位置。');return false}
 hold.stage='reading';throttle=wheelTurn=0;clearInput();
 try{
  const q=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);
  if(!matches(q)||!current()){hold.offer=null;tell('原同一车辆位置暂未核实，已保留当前画面，请再次核对或重新连接。');return false}
  const {x:u,y:v,angle}=q.pose,dim=models[cars[q.title.model]?.[4]];
  // Exactly the existing presence's integer coordinates and two-decimal yaw.
  const localAngle=Math.round((bodyYaw%(2*Math.PI))*100)/100;
  const sameLocal=u===Math.round(x)&&v===Math.round(y)&&Math.abs(Math.atan2(Math.sin(angle-localAngle),Math.cos(angle-localAngle)))<1e-9;
  if(!sameLocal&&(!previousOffer||!sameOrdinaryDrive(previousOffer,q))){
   const metres=Math.round(Math.hypot(u-x,v-y)/24);
   hold.offer=q;tell('原车最后核实的位置与当前画面相差'+(metres?'约 '+metres+' 米':'不到 1 米')+'。再点一次「恢复核实位置」才会回到该位置，不会重新行驶这段路。');return false
  }
  if(!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||
     !dim||!await session.world.ensure(u,v)||!current()||!session.world.ready(u,v)||
     !clearDriveHull(world,dim,u,v,angle)||
     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))){
   hold.offer=null;tell('原车车体位置尚未完成地图核对，未修改当前位置。');return false
  }
  // Loading a signed district may take time. Re-read the original owner
  // after that work, before changing the view or offering any presence.
  // A genuinely newer same-title location requires a fresh confirmation.
  const latest=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);
  if(!current()||!sameOrdinaryDrive(q,latest)||!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))){
   hold.offer=matches(latest)&&current()?latest:null;
   tell('原车位置在核对期间发生变化或暂不可读。未移动，请重新核对并确认。');return false
  }
  // An explicit confirmation of a changed last owner position is required.
  // Do not turn the travel gap into a path or a pedestrian checkpoint.
  x=u;y=v;heading=bodyYaw=angle;throttle=wheelTurn=yawRate=0;reverse=false;
  resetRamp();stopParking();streetTransmission.reset();drivingLook.reset();roadContactEpisodes.reset();resetDriverSamples();fixedFixtureCue.reset();
  driveCameraContactUntil=0;clearInput();lastPaint='';groundView='';canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
  hold.offer=null;hold.stage='anchor';
  if(!await online.refresh()||!current()){tell('原车同位同步尚未确认，仍保持暂停。');return false}
  const checked=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);
  if(!current()||!sameOrdinaryDrive(q,checked)||!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||
     !atOrdinaryDrive(q,{x,y,angle:bodyYaw})||!online.clearRegisteredVehicleTransportGap()){tell('原车位置仍待核实，车辆保持暂停。');return false}
  registeredDriveGap=null;clearInput();throttle=0;
  tell('已核实原车辆位置并重新连接。可继续正常驾驶。');return true
 }catch{
  if(current())tell('原车位置核对暂未完成，已保持暂停驾驶。');
  return false;
 }finally{
  if(registeredDriveGap===hold){hold.stage=hold.offer?'offered':'held';throttle=0;clearInput()}
 }
}
function localRegisteredReleaseBlocked(title){
 if(!rebuilt||rebuilt.managed||!world63OwnerPlay)return false;
 const key=JSON.stringify([title.city,title.model,title.purchased,title.plate,title.rentedUntil??null]);
 if(registeredExternalRelease||!mapEntryPainted||!reviewedMapIdentityReady())return true;
 return !!(car&&drivingRegistered===key||
  registeredParked?.key===key&&(registeredPickupPending||registeredParkingPending||registeredParkAwaiting));
}
function holdReviewedRegisteredRelease(key){
 if(registeredExternalRelease)return;
 registeredExternalRelease={key,scope:rebuilt.session.scope};
 throttle=wheelTurn=0;stop();clearInput();setWaypoint(null);
 holdRebuildFrame('原登记车辆已不再可驾驶，尚无合法下车位置回执。已暂停，未改动脚点。');
}
function reviewedRegisteredReleaseFrame(t){
 const hold=registeredExternalRelease;
 if(!hold)return false;
 const q=verifiedOrdinaryDrive(society?.tradeSnapshot(),hold.scope,i=>society.canDrive(i));
 if(reviewedMapIdentityReady()&&car&&q?.title.key===hold.key&&drivingRegistered===hold.key&&
    atOrdinaryDrive(q,{x,y,angle:bodyYaw})){
  // An exact same-life, same-title, same-pose original owner read can
  // release an interrupted view. Nothing else invents a new ground point.
  registeredParked={...q.title,scope:hold.scope,spot:{x,y,heading:bodyYaw}};
  registeredParkingReady=hold.key;registeredExternalRelease=null;
  $('registeredExternalReleaseRetry')?.remove();
  if($('world63LoadingText')?.dataset.waiting==='position-fault'){
   delete $('world63LoadingText').dataset.waiting;$('world63Loading')?.setAttribute('hidden','');
   document.body.removeAttribute('data-world63-map-loading');canvas.parentElement.removeAttribute('aria-busy');
  }
  clearInput();throttle=0;last=t;syncVehiclePlate();return false
 }
 if(!document.body.hasAttribute('data-world63-map-loading'))
  holdRebuildFrame('原登记车辆已不再可驾驶，尚无合法下车位置回执。已暂停，未改动脚点。');
 const note=$('world63LoadingText');
 if(note&&!$('registeredExternalReleaseRetry')){
  const control=button('重新连接，读取正式存档位置',()=>location.reload());
  control.id='registeredExternalReleaseRetry';note.after(control);
 }
 clearInput();throttle=0;last=t;queueMainFrame();return true
}
function registeredParkAwaitingCurrent(){
 return !!(car&&registeredParkAwaiting&&registeredParkAwaiting.key===drivingRegistered&&registeredParkAwaiting.scope===society?.visualReturnScope());
}
function parkingArrivalOffered(){
 const me=society?.tradeSnapshot()?.me,title=me?.caravan,arrival=me?.railHistory?.[0],parking=title?.vehicleParking;
 return !!(title&&!specialPermit(title.model)&&arrival?.id&&arrival.to===metro?.name&&arrival.generation===me.generation&&title.city===metro.city&&(!parking||parking.status==='parked'&&!parking.footHead))
}
function parkingFootAtCurrent(){
 const h=society?.tradeSnapshot()?.me?.caravan?.vehicleParking?.footHead;
 return !!(h&&Array.isArray(h.position)&&Number.isSafeInteger(h.seq)&&Math.hypot(x-h.position[0],y-h.position[1])<=2)
}
async function startRegisteredArrivalFoot(){
 const title=society?.tradeSnapshot()?.me?.caravan,scope=society?.visualReturnScope(),station=here();
 if(registeredFootPending||!title||!scope||!parkingArrivalOffered())return;
 if(near()!=='exit'||Math.hypot(x-room.exit[0],y-room.exit[1])>24){tell('先真实步行到站厅出站口，再使用正式提车步行。');return}
 registeredFootPending=true;clearInput();
 try{
  if(!await online.refresh()||here()!==station||scope!==society.visualReturnScope()||near()!=='exit')return;
  const result=await society.compete({type:'vehicleParking',op:'startArrivalFoot',plate:title.plate,purchased:title.purchased,scope});
  const h=result?.me?.caravan?.vehicleParking?.footHead;
  if(!h||here()!==station||scope!==society.visualReturnScope()||near()!=='exit'){tell(result?.error||'尚无可核实的正式到站收据；仍可正常出站。');return}
  const exit=street[station];if(!exit||Math.hypot(exit[0]-h.position[0],exit[1]-h.position[1])>2){tell('站外实际位置不一致；请正常出站，暂不启用正式提车步行。');return}
  interact();if(!indoor()&&parkingFootAtCurrent()){registeredFootMode=true;registeredFootLast=0;destinations();tell('已从真实站厅出站。沿人行道用方向键前往正式车位。')}
 }finally{registeredFootPending=false}
}
async function stepRegisteredFoot(direction){
 const before=society?.tradeSnapshot()?.me?.caravan,title=before,head=before?.vehicleParking?.footHead,scope=society?.visualReturnScope();
 if(registeredFootPending||!scope||!head||!parkingFootAtCurrent()||indoor()||car)return;
 registeredFootPending=true;
 const opDirection=Date.now()-registeredFootLast>1000?'hold':direction;
 try{
  const result=await society.compete({type:'vehicleParking',op:'footStep',plate:title.plate,purchased:title.purchased,scope,direction:opDirection,expectedSeq:head.seq});
  const next=result?.me?.caravan?.vehicleParking?.footHead;
  if(next&&next.seq===head.seq+1&&scope===society.visualReturnScope()&&!indoor()&&!car&&Math.hypot(x-head.position[0],y-head.position[1])<=2){
   const oldX=x,oldY=y;[x,y]=next.position;registeredFootLast=Date.now();wasMoving=x!==oldX||y!==oldY;refresh();void online.refresh()
  }else{registeredFootLast=0;tell(result?.error||'正式步行位置暂无法核验，请停一下重试。')}
 }finally{registeredFootPending=false}
}

function parkingTitle(){return world63OwnerPlay&&car&&drivingRegistered&&!specialPermit(garage.selected)&&!String(drivingRegistered).startsWith('combat:')&&!roadTrip&&!nextRegisteredRoad&&!currentWetVehicle()&&!society?.tradeSnapshot()?.me?.caravan?.waterIncident?.recoveryDeparturePending?society?.tradeSnapshot()?.me?.caravan:null}
async function prepareRegisteredPickup(depot,direction,revoked,confirmed){
 if(registeredPickupPending)return;
 const scope=society?.visualReturnScope(),person=society?.tradeSnapshot()?.me,title=person?.caravan,key=depot.key,point={x:Math.round(x),y:Math.round(y)};
 if(!scope||!title||registeredTitle(depot.model)?.key!==key)return;
 const session=rebuilt?.session,reviewed=session?.scope===scope;
 registeredPickupPending=true;registeredPickupPermit=null;
 let permitted=false,legacyFallback=!reviewed,issued=false,foot=null,footSeq=null,footHold=null,mountAllowed=false,expired=false,deadline=null;
 const localCurrent=()=>scope===society.visualReturnScope()&&registeredTitle(depot.model)?.key===key&&!car&&Math.hypot(x-point.x,y-point.y)<=2&&
  (!reviewed||rebuilt?.session===session&&reviewedMapIdentityReady()&&!document.hidden&&canPlanAtFeet()&&session.scene()==='street'&&
  society.tradeSnapshot()?.me?.cid===person?.cid&&society.tradeSnapshot()?.me?.generation===person?.generation);
 const current=()=>!expired&&localCurrent()&&(!reviewed||!footHold||footHold.current());
 const holdPickup=()=>{
  if(reviewed&&(scope!==society.visualReturnScope()||rebuilt?.session!==session))return;
  if(foot)registeredPickupAwaiting={scope,key,cid:person?.cid,generation:person?.generation,foot:[...foot],footSeq};
  tell('原提车许可尚未确认，步行位置已保留。再次点击上车将先核对原许可，不会自动重新提交。');
 };
 try{
  if(reviewed){
   clearInput();stop();
   footHold=await session.holdStreetFoot?.();
   if(!footHold||!current()){
    tell('真实到门位置尚未确认，请停稳后重新上车。');return;
   }
   const saved=session.saved();
   if(saved?.scene!=='street'||!Number.isSafeInteger(saved.seq)||!Array.isArray(saved.point)||saved.point.length!==2||!saved.point.every(Number.isFinite)||
      Math.hypot(x-saved.point[0],y-saved.point[1])>2){
    tell('本人原步行位置暂未核实，请先核对当前位置。');return;
   }
   if(saved.seq!==footHold.seq||saved.point.some((v,i)=>v!==footHold.point[i]))return;
   foot=[...saved.point];footSeq=saved.seq;
   deadline=setTimeout(()=>{
    expired=true;footHold.release();
    if(scope===society.visualReturnScope()&&rebuilt?.session===session){
     if(issued)holdPickup();
     else tell('原提车位置核对超时，尚未提交提车；已恢复合法步行。');
    }
   },15000);
  }
  {
   const held=registeredPickupAwaiting;
   if(reviewed&&held){
    // An ambiguous prior prepare may already have committed. A subsequent
    // explicit button press reads that owned permit before any new action.
    if(held.scope===scope&&held.key===key){
     if(held.footSeq!==footSeq||!held.foot.every((v,i)=>v===foot[i])){
      tell('原提车许可对应较早的正式步行位置，已保留当前位置；请重新连接后再核对上车。');return;
     }
     let fresh=null;
     try{fresh=await society.refreshResidents()}catch{}
     const owner=fresh?.me,observed=owner?.caravan;
     if(!current()||fresh?.visualReturnScope!==scope||typeof held.cid!=='string'||!held.cid||
        owner?.cid!==held.cid||owner?.generation!==held.generation||!Number.isSafeInteger(held.generation)||held.generation<1||
        observed?.plate!==title.plate||observed.purchased!==title.purchased||
        observed.model!==title.model||observed.city!==title.city){holdPickup();return}
     const pickup=observed.vehicleParking?.pickup;
     const claim=registeredDepartureClaim(fresh,scope,key,pickup?.id,i=>society.canDrive(i));
     if(!claim){
      if(!pickup){registeredPickupAwaiting=null;tell('原提车许可未获正式确认，已保留步行位置。请再次明确选择上车。')}
      else holdPickup();
      return;
     }
     registeredPickupAwaiting=null;
     registeredPickupPermit={id:pickup.id,key,scope,claim:{...claim,ground:{point:[...foot],seq:footSeq}}};permitted=true;
    }else registeredPickupAwaiting=null;
   }
  }
  // Until the old ambiguous permit has been re-read, no presence anchor
  // or new business command is sent. After a verified permit, use the
  // original normal same-position door presence flow before boarding.
  if(!await online.refresh()||!current()){
   if(reviewed){if(permitted){registeredPickupPermit=null;holdPickup()}
    else tell('暂未核实本人到达登记车门的位置，已保留步行位置。');return}
  }else if(!permitted){
    issued=true;
    const result=await society.compete({type:'vehicleParking',op:'preparePickup',plate:title.plate,purchased:title.purchased,scope});
    const pickup=result?.me?.caravan?.vehicleParking?.pickup;
    if(pickup?.id&&current()){
     let claim=null;
     if(reviewed){
      // Original command result deliberately lacks scope and private proof;
      // require the actual authenticated read of this exact permit.
      try{
       const fresh=await society.refreshResidents();
       claim=registeredDepartureClaim(fresh,scope,key,pickup.id,i=>society.canDrive(i));
      }catch{}
      if(!claim){holdPickup();return}
     }
     if(current()){
      registeredPickupPermit={id:pickup.id,key,scope,claim:reviewed?{...claim,ground:{point:[...foot],seq:footSeq}}:null};registeredPickupAwaiting=null;permitted=true
     }else if(reviewed){holdPickup();return}
    }else if(reviewed){
     // Preserve only the original explicit allowance for ordinary legacy
     // driving; a transport failure or other owner refusal is not that grant.
     legacyFallback=typeof result?.error==='string'&&result.error.includes('仍可沿用原普通驾驶')&&
      !result.error.includes('操作结果未确认')&&!society.sessionRejected();
     if(!legacyFallback){holdPickup();return}
      // The ordinary fallback still begins beside the original signed
      // foot. Refresh the existing owner presence only if preparing the
      // car took long enough to age its prior door observation.
      if(current()&&!online.confirmedFooting?.())await online.refresh();
    }
  }
 }catch{
  if(reviewed){if(issued)holdPickup();else tell('登记车辆到门尚未核验，已保留步行位置。');return}
 }finally{
  mountAllowed=current();clearTimeout(deadline);footHold?.release();registeredPickupPending=false;
  if(!mountAllowed){registeredPickupPermit=null;if(reviewed&&issued)holdPickup()}
 }
 if(!mountAllowed||!localCurrent()||!permitted&&!legacyFallback)return;
 registeredPickupFallback=!permitted;
 try{setCar(true,direction,revoked,confirmed);if(car&&!permitted)tell('已进入本人普通车辆。实际下车脚点单独同步；不新增正式停车权或车位。')}
 finally{registeredPickupFallback=false;if(!car)registeredPickupPermit=null}
}
function registeredDepartureAwaitingCurrent(){return !!(car&&registeredDepartureAwaiting&&registeredDepartureAwaiting.key===drivingRegistered)}
async function readRegisteredDeparture(hold){
 const {scope,key,claim}=hold;
 const current=()=>registeredDepartureAwaiting===hold&&scope===society?.visualReturnScope()&&key===drivingRegistered&&car&&
  !society.sessionRejected()&&reviewedMapIdentityReady();
 const localPose=()=>({x,y,angle:bodyYaw}),mayDrive=i=>society.canDrive(i);
 if(!claim||!current())return false;
 try{
  const fresh=await society.refreshResidents();
  if(hold.refused===true){
   // The original command did not grant departure. Clear only the local
   // mounted view after both original owners still agree on the exact old
   // parked title/revision and unchanged pre-mount walking point.
   const session=rebuilt?.session,ground=claim.ground,point=ground?.point,saved=session?.saved();
   const q=current()&&verifiedUnstartedRegisteredDeparture(fresh,claim,localPose(),mayDrive);
   if(!q||session?.scope!==scope||session.locked()||session.scene()!=='street'||
      !Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||
      saved?.scene!=='street'||saved.seq!==ground.seq||!point.every((v,i)=>v===saved.point[i]&&v===session.street()[i])||
      !session.ready(...point)||!walkable(...point,0)||!rebuilt.world.ground().clear(point,point)||
      pedestrianVehicleBlocked(roadBodies,...point,...point)||
      !verifiedUnstartedRegisteredDeparture(society.tradeSnapshot(),claim,localPose(),mayDrive))return false;
   registeredDepartureAwaiting=null;
   setCar(false,0,false,true,{x:point[0],y:point[1]});
   if(car){registeredDepartureAwaiting=hold;return false}
   if(x!==point[0]||y!==point[1])return false;
   tell('原车辆没有正式出发，已恢复本人原核实步行位置，请重新确认上车。');return true;
  }
  const q=current()&&verifiedRegisteredDeparture(fresh,claim,localPose(),mayDrive);
  if(q&&await online.refresh()&&current()&&
     sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),scope,mayDrive))&&atOrdinaryDrive(q,localPose())){
   registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();registeredDepartureAwaiting=null;
   tell('已重新核对原正式车辆出发位置，可以正常驾驶并保存停车。');return true;
  }
 }catch{}
 return false;
}
async function retryRegisteredDepartureRead(){
 if(!registeredDepartureAwaitingCurrent()||registeredParkingPending)return;
 registeredParkingPending=true;throttle=0;clearInput();
 try{
  if(!await readRegisteredDeparture(registeredDepartureAwaiting)&&registeredDepartureAwaitingCurrent())
   tell('原车辆出发尚未确认，已保留车辆和原步行位置。请重新核对或重新连接，不重复提交出发。');
 }finally{registeredParkingPending=false}
}
async function beginRegisteredParkingMotion(){
 const title=parkingTitle(),scope=society?.visualReturnScope(),key=drivingRegistered,permit=registeredPickupPermit;
 if(!title||!scope||registeredParkingPending||!permit||permit.key!==key||permit.scope!==scope)return;registeredPickupPermit=null;registeredParkingPending=true;registeredParkingReady=null;
 let issued=false,refused=false;
 try{
  if(rebuilt?.session.scope===scope&&!permit.claim){
   registeredDepartureAwaiting={scope,key,claim:null,refused:true};
   tell('原正式提车位置尚未核实，未提交出发。请重新连接核对原步行位置。');return;
  }
  if(!await online.refresh()||scope!==society?.visualReturnScope()||!car||key!==drivingRegistered)throw Error('position');
  issued=true;
  const result=await society.compete({type:'vehicleParking',op:'depart',plate:title.plate,purchased:title.purchased,scope,pickupId:permit.id});
  const accepted=result?.me?.caravan?.vehicleParking?.status==='driving';
  refused=!accepted&&knownRegisteredDepartureRefusal(result?.error);
  if(!accepted||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error(result?.error||'position');
  if(!await online.refresh()||scope!==society.visualReturnScope()||key!==drivingRegistered||!car)throw Error('position');
  registeredParkingReady=key;online.clearRegisteredVehicleTransportGap?.();
 }catch(e){
  if(rebuilt?.session.scope===scope&&car&&key===drivingRegistered){
   // An actual reviewed permit is never permission for provisional driving
   // after its original departure command was refused or remains unknown.
   registeredDepartureAwaiting={scope,key,claim:permit.claim,refused:refused||!issued};
   if(!await readRegisteredDeparture(registeredDepartureAwaiting)&&registeredDepartureAwaitingCurrent())
    tell('原车辆出发尚未核实，已暂停驾驶。点击「核对出发」只读核对，不会重新提交。');
   return;
  }
  if(car&&key===drivingRegistered){if(/该车位.*其他.*车辆/.test(e.message)){setCar(false,0,false,true);tell(e.message)}else tell('车辆可继续本次行驶；正式停车出发位置尚未核验，临时离车不能保证跨刷新。')}
 }
 finally{registeredParkingPending=false}
}
async function saveRegisteredParking(){
 const title=parkingTitle(),scope=society?.visualReturnScope(),key=drivingRegistered;
 if(!title||!scope||registeredParkingReady!==key||registeredParkingPending)return;
 if(throttle>8){tell('请先实际刹车停稳，再办理正式停车。');return}
 registeredParkingPending=true;throttle=0;clearInput();
 stop();setWaypoint(null);if(autoTrip)cancelAutoTrip();
 const current=()=>scope===society?.visualReturnScope()&&key===drivingRegistered&&car;
 const reviewed=rebuilt?.session.scope===scope;
 try{
  let saved=null;
  const awaiting=registeredParkAwaiting?.key===key&&registeredParkAwaiting.scope===scope;
  if(reviewed&&awaiting){
   const fresh=await society.refreshResidents();
   if(!current()||fresh?.visualReturnScope!==scope)throw Error('先核对原停车回执，暂不能下车');
   const t=fresh?.me?.caravan;
   if(t?.plate!==title.plate||t?.purchased!==title.purchased)throw Error('车辆权属已经变化');
   if(['parked','stopped'].includes(t.vehicleParking?.status))saved=t.vehicleParking;
   else throw Error('原停车结果尚未确认，请刷新记录核对，不重复提交。');
  }
  if(!saved){
   if(!await online.refresh()||!current())throw Error('正在核对车辆实际位置，请稍后重试');
   await new Promise(r=>setTimeout(r,300));
   if(!await online.refresh()||!current())throw Error('停车位置尚未停稳核验');
   if(reviewed)registeredParkAwaiting={key,scope};
   const result=await society.compete({type:'vehicleParking',op:'park',plate:title.plate,purchased:title.purchased,scope});
   saved=result?.me?.caravan?.vehicleParking;
   if(!['parked','stopped'].includes(saved?.status)||!saved.pose||!current()){
    // A confirmed normal rejection may use the original action again after
    // correcting the bay; an ambiguous reply must never repeat the park.
    if(reviewed&&result?.error&&!result.error.includes('操作结果未确认')&&
       /车位|未停稳|核验/.test(result.error))registeredParkAwaiting=null;
    throw Error(result?.error||'实际停车位尚未核验，请驶入标线车位或正式提车场');
   }
  }
  if(!saved?.pose||Math.hypot(x-saved.pose.x,y-saved.pose.y)>2)throw Error('停车回执与当前车身位置不一致');
  const nativeDoor=saved.footHead?.position;
  let exit=Array.isArray(nativeDoor)&&nativeDoor.length===2&&nativeDoor.every(Number.isSafeInteger)?{x:nativeDoor[0],y:nativeDoor[1]}:null;
  if(reviewed){
   const p=nativeDoor;
   if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('原所有者尚未确认合法下车侧门');
   if(!await rebuilt.session.confirmRegisteredPark(p)||!current())throw Error('地图下车位置尚未确认，车辆已停车，请重新核对');
   exit={x:p[0],y:p[1]};
  }
  x=saved.pose.x;y=saved.pose.y;heading=bodyYaw=saved.pose.angle;
  setCar(false,0,false,true,exit);
  if(car)throw Error('车辆已停车，但下车尚未确认');
  registeredParkingReady=null;registeredParkAwaiting=null;
  tell(saved.status==='stopped'?'已在实际侧门下车，车辆临停在原处。此处不是正式车位。':'已保存实际停车位置，刷新后仍从原车位提车。');
 }catch(e){if(car&&key===drivingRegistered)tell(e.message||'停车确认失败，请驶入合法车位后重试。')}
 finally{registeredParkingPending=false}
}
function projectRegisteredParking(record){
 const scope=society?.visualReturnScope();
 if(!record||!world||drivingRegistered||!scope)return null;
 const wet=currentWetVehicle();
 const repaired=society?.tradeSnapshot()?.me?.caravan?.waterIncident;
 const stored=wet??(repaired?.recoveryDeparturePending===true?repaired:null);
 if(stored?.pose){registeredParked={...record,scope,spot:{x:stored.pose.x,y:stored.pose.y,heading:stored.pose.angle},water:stored.stage};return registeredParked}
 const verified=society?.tradeSnapshot()?.me,formal=verified?.caravan?.vehicleParking;
 if(formal){const p=['parked','stopped'].includes(formal.status)?formal.pose:formal.status==='driving'?verified.verifiedVehicleResume:null;
  if(!p||![p.x,p.y,p.angle].every(Number.isFinite))return null;
  registeredParked={...record,scope,spot:{x:p.x,y:p.y,heading:p.angle}};return registeredParked;
 }
 if(registeredParked?.key!==record.key||registeredParked.scope!==scope){
  const parked=parkedLocations.get(scope,record.key);
  const result=parked?{ok:true,pickup:parked}:chooseRegisteredDepotBay(world,record);
  if(!result.ok)return null;
  registeredParked={...record,scope,spot:result.pickup};
 }
 return registeredParked
}
function markRegisteredPickup(model){
 if(indoor()||car||cab||bridgeRide||passage||cycleRide){tell('请先停稳下车，到街上再查看提车点。');return}
 const record=registeredTitle(model);
 if(!record){tell('没有可提取的营运车辆，或保险、租期、运营资格已失效。');return}
 const parked=projectRegisteredParking(record);
 const wet=currentWetVehicle();
 if(wet){const dry=wet.shoreRecoveredAt!=null;guideWalkingDestination(dry?'涉水车辆已停在实际干岸':'车辆涉水 · 返回入水点干岸',dry?wet.pose.x:wet.entry.x,dry?wet.pose.y:wet.entry.y);tell(wet.depotRecoveredAt!=null?'车辆已实际拖运回库，尚待维修。':dry?'车辆已拖出水面，尚待拖运回库及维修。':'车辆仍在水里，走到入水干岸后在车队申请实际救援。');return}
 if(!parked){tell('该车型暂无可用的正式提车位。');return}
 return guideParkedCar(parked.spot,record.model,record.key)
}

function guideParkedCar(p,index=garage.selected,depotKey){
 if(!p){tell('附近没有你可驾驶的车辆。');return}
 if(indoor()){tell('请先到街上，再导航去取车。');return}
 const model=cars[index][4];
 const guard={...pickupGuard(index),halfWidth:models[model][1]};
 const point=depotKey?.startsWith?.('combat:')?equipmentDoor(p,guard,depotKey):pickupDoorPoint(p,x,y,guard);
 if(!point){tell('这个停车点没有通过检查的步行车门；还不能上车或开始自驾。');return false}
 const tile=world.at(p.x,p.y);
 const location=tile?.key?(tile.area||('第 '+(column(p.x)+1)+' 列街区')):'银杏路';
 const plate=localRegisteredPlate(depotKey);
 const kind=registeredPickupKind(depotKey);
 const name=(depotKey?(cityNames[registeredParked.city]||'')+' · '+kind+' · ':'')+location+' · '+(point.side<0?'左':'右')+'侧车门'+(plate?' · '+plate:'');
 setWaypoint({...point,name,pickup:true,depotKey});
 if(depotKey&&registeredParked?.key===depotKey&&registeredParked.scope===society?.visualReturnScope()&&
    vehicleDoor(p,x,y,pickupGuard(index))&&readyOfficialVehicleDoor())return true;
 const vehicleLabel=depotKey?'上车':'开车';
 tell(waypoint?name+'。按箭头步行到车门，再点「'+vehicleLabel+'」。':'已在'+name+'旁。点「'+vehicleLabel+'」上车。');return true
}
// Only for a currently seated actor with a private scoped owner capability.
// Never substitutes the old on-foot checkpoint or a browser parking hint.
let seatedRecoveryProbe=null,seatedPrepareUnknown=null;
async function recoverSeatedDriverExit(){
 const title=parkingTitle(),scope=society?.visualReturnScope(),key=drivingRegistered,session=rebuilt?.session,me=society?.tradeSnapshot()?.me;
 if(!title||!scope||!me?.ordinarySeatRecovery||!key||seatedRecoveryProbe||registeredParkingPending)return;
 if(Math.abs(throttle)>8){tell('请先实际刹车停稳，再核对当前车门。');return}
 const initial={x:Math.round(x),y:Math.round(y),angle:Math.round((bodyYaw%(2*Math.PI))*100)/100},claim={scope,key,cid:me.cid,generation:me.generation};
 const sameScope=()=>car&&!document.hidden&&drivingRegistered===key&&society.visualReturnScope()===scope&&session===rebuilt?.session&&
  society.tradeSnapshot()?.me?.cid===claim.cid&&society.tradeSnapshot()?.me?.generation===claim.generation&&parkingTitle()?.plate===title.plate&&parkingTitle()?.purchased===title.purchased;
 const still=()=>sameScope()&&Math.round(x)===initial.x&&Math.round(y)===initial.y&&Math.round((bodyYaw%(2*Math.PI))*100)/100===initial.angle;
 const source=q=>q&&q.cid===claim.cid&&q.generation===claim.generation&&q.title.key===key&&atOrdinaryDrive(q,initial);
 const canDrive=i=>society.canDrive(i);
 let resume=false;seatedRecoveryProbe=claim;
 try{
  if(!await online.refresh()||!still())return;
  let fresh=await society.refreshResidents();
  if(!still()||fresh?.visualReturnScope!==scope||fresh?.me?.ordinarySeatRecovery!==true)return;
  let own=verifiedOrdinaryDrive(fresh,scope,canDrive);
  if(own){
   if(!source(own)){tell('本人车辆最后核实的位置和当前画面不同。已保留当前车内位置，不会将你拉回。');return}
   registeredParkingReady=key;resume=true;
  }else{
   if(!session||session.scope!==scope||session.scene()!=='street'||session.locked()){tell('这次旧行程没有可核实的出发点，已留在当前车内，没有回到旧脚点。');return}
   const ground=session.saved();
   if(!Array.isArray(ground?.point)||!Number.isSafeInteger(ground.seq))return;
   let permit=fresh.me?.caravan?.vehicleParking?.pickup;
   if(seatedPrepareUnknown&&seatedPrepareUnknown.scope===scope&&seatedPrepareUnknown.key===key&&!permit){
    tell('上一笔续接尚未取得可核实的回执，已保留当前车内位置，不重复提交。');return
   }
   if(!permit){
    if(!['parked','stopped',undefined].includes(fresh.me?.caravan?.vehicleParking?.status))return;
    seatedPrepareUnknown={scope,key};
    const q=await society.compete({type:'vehicleParking',op:'preparePickup',scope,plate:title.plate,purchased:title.purchased,resumeSeated:true});
    if(!still())return;
    if(!q?.me?.caravan?.vehicleParking?.pickup?.id){
     if(typeof q?.error==='string'&&!q.error.includes('操作结果未确认'))seatedPrepareUnknown=null;
     tell('没有原车可核实的在途记录。你可以继续驾驶；经过本人原来的提车位并停稳时可以续接，无需下车重上。');return
    }
    fresh=await society.refreshResidents();permit=fresh?.me?.caravan?.vehicleParking?.pickup;
   }
   const bound=registeredDepartureClaim(fresh,scope,key,permit?.id,canDrive);
   if(!bound||!still()||!atOrdinaryDrive(bound,initial)||session.saved()?.seq!==ground.seq)return;
   seatedPrepareUnknown=null;
   registeredPickupPermit={id:permit.id,scope,key,claim:{...bound,ground:{point:[...ground.point],seq:ground.seq}}};
   await beginRegisteredParkingMotion();
   resume=still()&&registeredParkingReady===key;
  }
 }catch{if(sameScope())tell('核对暂未完成，保留当前车内位置，不会自动重新出发。')}
 finally{if(seatedRecoveryProbe===claim)seatedRecoveryProbe=null}
 if(resume&&still())await saveRegisteredParking();
}
// Exiting a still equipment vehicle must not move the pedestrian to
// a synthetic midpoint on a different door. Keep the real boarding foot
// only while this character, street and physical vehicle are unchanged.
let stillPickup=null;
// Only a real trip with this same owned equipment vehicle may start
// a fresh pending foot segment. No new title, grant or parking receipt.
function equipmentArrival(){
 const q=stillPickup;
 if(!q||!world63OwnerPlay||!q.session||q.session!==rebuilt?.session||q.world!==world||
    !q.scope||q.scope!==q.session.scope||q.scope!==society.visualReturnScope()||society.sessionRejected()||
    drivingRegistered!==q.key||garage.selected!==q.model||!(garage.distance>q.distance)||
    roadTrip||ramp||inDetention()||inTunnel(world.at(x,y),x,y,heading))return null;
 const id=q.key.slice(7),record=combatParkedVehicles.get(id);
 if(!record||record.key!==q.key||record.scope!==q.scope||record.model!==q.model||
    !ownedCombatVehicles(society.tradeSnapshot()?.me?.armory).includes(id))return null;
 return {id,x,y,heading}
}
function stillDoorExit(){
 const q=stillPickup;
 if(!q||!world63OwnerPlay||q.world!==world||!q.scope||society.sessionRejected()||
    q.scope!==society.visualReturnScope()||q.session!==rebuilt?.session||
    (q.session&&q.scope!==q.session.scope)||drivingRegistered!==q.key||
    garage.selected!==q.model||garage.distance!==q.distance||
    Math.hypot(x-q.cx,y-q.cy)>.01||Math.abs(Math.atan2(Math.sin(heading-q.angle),Math.cos(heading-q.angle)))>1e-6||
    roadTrip||hijackedCar&&!hijackedCar.parked||inDetention()||inTunnel(world.at(x,y),x,y,heading))return null;
 const record=combatParkedVehicles.get(q.key.slice(7));
 if(record?.key!==q.key||record.model!==q.model||record.scope&&record.scope!==q.scope||
    !ownedCombatVehicles(society.tradeSnapshot()?.me?.armory).includes(q.key.slice(7)))return null;
 // Reuse only the actual foot that passed the door test on this mount.
 // The journal can lag behind live walking; never read it as a landing.
 const {x:u,y:v}=q;
 const pose={x,y,heading},hull=driverBody(),guard=pickupGuard(q.model);
 const clear=(a,b)=>guard.walkable(a,b)&&!occupiedLanding(roadBodies,a,b)&&!occupiedLanding(roadWalkers,a,b);
 const doors={...guard,walkable:clear};
 if(hull&&!occupiedLanding([hull],u,v)&&vehicleDoor(pose,u,v,doors))
  return {x:u,y:v};
 // Do not turn an obstructed first door into an unchecked midpoint.
 const other=hull&&pickupDoorPoint(pose,q.x,q.y,doors);
 return other&&!occupiedLanding([hull],other.x,other.y)?other:false;
}
function setCar(on,direction=0,revoked=false,confirmed=false,verifiedExit=null,nativeSampled=false){
 if(registeredExternalRelease)return;
 if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再使用车辆操作。');return}
 if(!on&&!revoked&&highwayStartHeld()){void readHighwayStart();return}
 if(!on&&!revoked&&registeredDepartureAwaitingCurrent()){void retryRegisteredDepartureRead();return}
 if(!on&&car&&confirmed&&!revoked&&!verifiedExit&&registeredParkAwaitingCurrent()){tell('车辆已停车，请核对原下车侧门。');return}
 const wet=currentWetVehicle();
 const nativeMount=on&&!car&&registeredPickupFallback&&!!rebuilt?.beginNativeAlight;
 const ownNativeAlight=!on&&car&&!revoked&&!!parkingTitle()&&!!rebuilt?.beginNativeAlight;
 const legacyParkingUnverified=!on&&car&&!revoked&&!confirmed&&!!parkingTitle()&&registeredParkingReady!==drivingRegistered;
 if(legacyParkingUnverified&&society.tradeSnapshot()?.me?.ordinarySeatRecovery===true){void recoverSeatedDriverExit();return}
 if(!on&&car&&!revoked&&!confirmed&&parkingTitle()){
  if(registeredParkingPending)return;
  if(registeredParkingReady===drivingRegistered){void saveRegisteredParking();return}
 }
 if(ownNativeAlight&&legacyParkingUnverified&&!nativeSampled){
  // Capture the actual final native car pose using its original receipt
  // channel. The current car canvas stays visible; a slow network never
  // opens an entry page or invents a formal parking receipt.
  const scope=society.visualReturnScope(),key=drivingRegistered,role=society.tradeSnapshot()?.me;
  registeredParkingPending=true;throttle=0;clearInput();
  void Promise.race([online.refresh(),new Promise(r=>setTimeout(r,350))]).finally(()=>{
   registeredParkingPending=false;
   const current=society.tradeSnapshot()?.me;
   if(car&&drivingRegistered===key&&society.visualReturnScope()===scope&&
      current?.cid===role?.cid&&current?.generation===role?.generation&&!society.sessionRejected())
     setCar(false,direction,revoked,confirmed,verifiedExit,true);
  });
  return;
 }
 const normalExit=!on&&car&&confirmed&&world63OwnerPlay&&['parked','stopped'].includes(society?.tradeSnapshot()?.me?.caravan?.vehicleParking?.status)&&drivingRegistered&&!String(drivingRegistered).startsWith('combat:')?
  (verifiedExit??pickupDoorPoint({x,y,heading:bodyYaw},x,y,pickupGuard())):null;
 if(on&&world63OwnerPlay&&wet){tell('登记车辆涉水熄火，不能继续驾驶；请到干岸申请救援。');return}
 if(!on&&car&&wet?.stage==='wading'&&!revoked&&!confirmed&&!waterCommandPending){
  const key=drivingRegistered,scope=society?.visualReturnScope();
  if(!scope||!key)return;
  void submitVehicleWater('stop').then(ok=>{
   if(ok&&car&&drivingRegistered===key&&society?.visualReturnScope()===scope)setCar(false,0,false,true);
  },()=>{if(car&&drivingRegistered===key&&society?.visualReturnScope()===scope)tell('涉水停机操作未确认，请重试。')});
  return
 }
 if(waterCommandPending&&!on&&!revoked&&!confirmed)return;
 let wetExit=null;
 if(!on&&car&&world63OwnerPlay&&wet){
  wetExit=vehicleWaterExitPoint({x,y,heading:bodyYaw},drivenStreetModel(),(u,v)=>{
   const hit=blocker('street',u,v,world,true,true);
   return !hit||hit==='water'
  },wet.entry);
  if(!wetExit){tell('两侧车门被固定障碍堵住，无法安全下车。');return}
 }
 if((silverRide||coastRide||world63OwnerPlay&&document.hidden)&&on)return;
  if(cycleRide){tell('请停稳下车，再使用汽车。');return}
  if(!revoked&&!confirmed){
   if(roadPosting)return;
   if(freeway(roadTrip)){
    stopAdvice('lane',Math.round(kmh(roadTrip.speed)));return
   }
   const spot=on&&!world63OwnerPlay&&national&&society?.tradeSnapshot()?.me.roadStop;
   if(spot&&Math.hypot(spot.x-x,spot.y-y)<1800){stopAdvice('board');return}
  }
  if(indoor()||(!revoked&&paused())||bridgeRide)return;
  const boardingFoot=world63OwnerPlay&&on&&!car&&!revoked&&!inDetention()&&!society.sessionRejected()
   ?{x,y,session:rebuilt?.session,scope:society.visualReturnScope(),world}:null;
  let depotKey=world63OwnerPlay&&on?waypoint?.depotKey:null;
  let depot=depotKey?registeredParked:null;
  if(on&&!depotKey){
   const combat=combatParkedRecord();
   if(combat&&vehicleDoor(combat.spot,x,y,pickupGuard(combat.model))){
    // Direct and guided boarding must validate the same actor, door and
    // free body before changing the pedestrian's pose or selected car.
    depot=combat;depotKey=combat.key;
   }else if(hijackedCar&&!hijackedCar.parked){
    const seat=hijackSeatPose(hijackedCar);
    if(seat){x=seat.x;y=seat.y;heading=seat.heading}
   }else if(world63OwnerPlay){
    const ownedCombat=combatParkedRecord()||[...combatParkedVehicles.values()][0];
    if(ownedCombat){guideToCombatVehicle(String(ownedCombat.key).slice(7));return}
    markRegisteredPickup();return
   }
  }
  if(depotKey&&(cab||passage)){tell('请先离开其他交通工具。');return}
  if(depotKey&&(!depot||depot.key!==depotKey||depot.scope!==society?.visualReturnScope()||(depot.key.startsWith?.('combat:')?!currentEquipmentRecord(depot):registeredTitle(depot.model)?.key!==depotKey))){
   registeredParked=null;setWaypoint(null);tell(registeredPickupKind(depotKey)+'状态已变更，请重新查看提车点。');return
  }
  if(on&&!society.canDrive(depot?.model??garage.selected)){
   tell('无此特种车驾驶资格，请到出行菜单更换普通车辆。');return
  }
  if(!on&&roadTrip?.official&&!revoked){tell('请先驶出正式城际道路，再停车下车。');return}
  if(!on&&roadTrip)leaveRoad();
  stopParking();
  if(on&&world63OwnerPlay&&depot){
   const {model:index,spot:p}=depot;
   const door=vehicleDoor(p,x,y,pickupGuard(index));
   if(!door){guideParkedCar(p,index,depot?.key);return}
   if(!specialPermit(index)&&!String(depot.key).startsWith('combat:')&&!nextRegisteredRoad&&!currentWetVehicle()&&!society?.tradeSnapshot()?.me?.caravan?.waterIncident?.recoveryDeparturePending&&!registeredPickupFallback&&!registeredPickupPermit){void prepareRegisteredPickup(depot,direction,revoked,confirmed);return}
   if(depot){
    const body=localRoadBody({...p,style:cars[index][4],angle:p.heading});
    if(!body||roadBodies.some(other=>other.depotKey!==depot.key&&stationaryRoadOverlap(body,other))){
      tell('车位暂被挡住，请等其他车辆离开后再上车。');return
    }
    registeredParked=depot;
    drivingRegistered=depot.key;
    garage.selected=index;garage.paint=paintFor(garage,index);
   }
   ({x,y,heading}=door);
   if(waypoint?.pickup)setWaypoint(null);
  }else if(on&&!world63OwnerPlay&&!drivingRegistered){
    const tile=world.at(x,y);
    if(tile.lake){tell('公园内请步行，到附近街道再开车。');return}
    const lane=throughLane(tile,x-tile.x,1);
    const candidates=[[x,tile.y+lane,0]];
    const p=garage.parked;
    if(p&&Math.hypot(x-p.x,y-p.y)<70){
     const side=p.y-tile.y-tile.dy-280;
     candidates.unshift([p.x,Math.abs(side)>72?tile.y+tile.dy+280+Math.sign(side)*36:p.y,p.heading])
    }
    for(let radius=10;radius<=70;radius+=10)for(const d of [-1,1]){
      candidates.push([x+d*radius,tile.y+lane,0])
    }
    if(direction===-2){
      candidates.length=0;
      candidates.push([x,tile.y+throughLane(tile,x-tile.x,-1),Math.PI])
    }else if(direction){
      const vertical=direction;
      candidates.length=0;
      if(tile.network?.closed===vertical){tell('前方是步行区，到下一个路口转弯。');return}
      candidates.push([tile.x+420+(tile.avenue?0:tile.place?.bend||0)-(tile.network?.spine?36*vertical:0),tile.y+(tile.network?.tunnel?rail.mid-vertical*(express.half+48):tile.avenue?rail.mid:tile.dy+280),vertical*Math.PI/2])
    }
    const spot=candidates.find(([u,v,a])=>world.at(u,v)===tile&&clearRoad(u,v,a));
    if(!spot){tell('这里太窄，请到街面开车。');return}
    [x,y,heading]=spot
  }
  const stillExit=!on&&car&&!revoked&&!verifiedExit&&!confirmed&&!wet?stillDoorExit():null;
  if(stillExit===false){tell('车门旁有障碍，请稍候或移到空旷位置再下车。');return}
  const arrival=!on&&car&&!revoked&&!confirmed&&!verifiedExit&&!wet&&!stillExit?equipmentArrival():null;
  const temporaryStop=arrival&&occupiesThroughLane(world,arrival,drivenStreetModel());
  let movedExit=null;
  if(arrival){
   const hull=driverBody(x,y,heading),guard=pickupGuard(garage.selected);
   const clear=(a,b)=>guard.walkable(a,b)&&!occupiedLanding(roadBodies,a,b)&&
     !occupiedLanding(roadWalkers,a,b);
   const landing=(a,b)=>!occupiedLanding([hull],a,b);
   movedExit=hull&&pickupDoorPoint(arrival,stillPickup.x,stillPickup.y,{...guard,walkable:clear,landing});
   if(!movedExit){tell('车门旁有障碍，请稍候或移到空旷位置再下车。');return}
  }
  stillPickup=boardingFoot&&drivingRegistered?.startsWith?.('combat:')?
   {...boardingFoot,key:drivingRegistered,model:garage.selected,distance:garage.distance,cx:x,cy:y,angle:heading}:null;
  if(!on&&car&&inTunnel(world.at(x,y),x,y,heading)){
    const tile=world.at(x,y);
    // Drop off at the nearest portal instead of on water or in moving traffic.
    if(tile.lake&&Math.abs(Math.cos(heading))>.7)x=tile.x+(x-tile.x<420?-92:932);
    else y=tile.y+(tile.lake?(y-tile.y<360?-92:812):(pavement(tile.avenue?.tram,y-tile.y<rail.mid?-1:1)))
  }
  if(hijackedCar&&!hijackedCar.parked&&!drivingRegistered&&!on){
   hijackedCar={...hijackedCar,x,y,heading,parked:true};
  }
  if(drivingRegistered){
   if(!on){
    const spot={x,y,heading};
    if(registeredParked?.key===drivingRegistered){
     registeredParked.spot=spot;
     if(registeredParked.scope)parkedLocations.put(registeredParked.scope,drivingRegistered,spot);
    }
    if(String(drivingRegistered).startsWith('combat:')){
     const modelId=drivingRegistered.slice(7);
     const record=combatParkedVehicles.get(modelId)||registeredParked;
     if(record){
      record.spot=spot;
      record.label=combatParkLabel(world,spot);
      combatParkedVehicles.set(modelId,record);
     }
    }
    drivingRegistered=null;garage.selected=0;garage.paint=paintFor(garage,0)
   }
  }else if(!world63OwnerPlay)garage.parked=on?null:{x,y,heading};
  if(!on){
    if(wetExit){x=wetExit.x;y=wetExit.y}
    else if(normalExit){x=normalExit.x;y=normalExit.y}
    else if(stillExit){x=stillExit.x;y=stillExit.y}
    else if(movedExit){x=movedExit.x;y=movedExit.y}
    else for(const side of [1,-1]){
      const u=x-side*36*Math.sin(heading),v=y+side*36*Math.cos(heading);
      if(walkable(u,v)){x=u;y=v;break}
    }
  }
  saveBook();destinations();
  streetTransmission.reset();streetControlBrake=false;resetRamp();bodyYaw=heading;reverse=false;wheelTurn=0;$('dashboard').hidden=!on;drivingDashboard?.driving(on);
  $('reverse').textContent='倒挡';$('reverse').setAttribute('aria-pressed','false');
  $('speedometer').textContent='D　0 km/h';
  const style=cars[garage.selected][4];
  $('operate').hidden=!workingKits.includes(catalog[style]?.kit);
  operate(false);canvas.dataset.model=on?drivenStreetStyle():style;
  drivingLook.reset();driveCameraContactUntil=0;if(car!==on){roadContactEpisodes.reset();resetDriverSamples();fixedFixtureCue.reset()}car=on;delete canvas.dataset.tunnel;throttle=0;air=-1000;trail=[];clearInput();stop();
  $('vehicle').textContent=car?'下车':world63OwnerPlay?'车辆':'开车';race=null;$('run').textContent=car?'计时赛':running?'慢走':'跑步';$('jump').textContent=car?'刹车':'跳跃';
  canvas.dataset.car=String(car);syncVehiclePlate();tell(car?cars[garage.selected][0]+(world63OwnerPlay?(transmissionMode==='auto'?' · 自动挡：W 前进，S 停车后倒车，空格刹车；也可用方向键或摇杆。':' · 摇杆自动前后行驶；键盘手动：W 加速，A/D 转向，S 或空格刹车，R 换挡。'):' · 摇杆上推前进、下拉停稳后倒车。'):(legacyParkingUnverified?'已临时离车；正式停车位置尚未核验，不能保证跨刷新。':'已停车，可在车库定位。'));canvas.focus({preventScroll:true});lastPaint='';
  if(movedExit&&!car){
   const held=rebuilt.beginNativeAlight([x,y],arrival)&&rebuilt.session.nativeArrivalStored?.();
   refreshEquipmentDoors();
   tell(temporaryStop?(held?'下车位置已暂存。车辆占道，重进将另选车位。':'位置未保存。车辆占道，重进将另选车位。'):
    held?'已下车，位置暂存本机，等待同步。':'已下车，位置尚未保存。');
  }
  if(ownNativeAlight&&!car){
   rebuilt.beginNativeAlight([x,y]);
   if(unsignedCabinBound&&rebuilt.session.nativeArrivalStored?.()){
    unsignedCabin.retire();unsignedCabinBoot=unsignedCabinBound=null;
   }
  }
  if(!on&&unsignedCabinBound&&confirmed&&!legacyParkingUnverified){unsignedCabin.retire();unsignedCabinBoot=unsignedCabinBound=null}
  if(!on){registeredParkingReady=null;registeredPickupPermit=null;registeredParkAwaiting=null;registeredDepartureAwaiting=null;void online?.refresh?.()}
  else if(nativeMount&&parkingTitle()){
   // The initial car observation must sample the actual existing door
   // location before the user's first driving input. No new permit.
   registeredParkingPending=true;throttle=0;clearInput();
   void Promise.race([online.refresh(),new Promise(r=>setTimeout(r,350))]).finally(()=>{registeredParkingPending=false});
  }else if(parkingTitle())void beginRegisteredParkingMotion();
}
function jumpHeight(t){
  const u=(t-air)/560;
  return u>0&&u<1?148*u*(1-u):0
}
function jump(){
 if(manualLakeFooting())return;
  if(cycleRide){cycleRide.speed=0;brakeUntil=performance.now()+420;return}
  if(car&&world63OwnerPlay){applyStreetBrake(240);return}
  if(roadTrip){roadTrip.speed=0;roadTrip.cruise=false}
  if(car){stopParking();throttle=0;brakeUntil=performance.now()+450;return}
  if(performance.now()-air>570)air=performance.now();
  canvas.focus({preventScroll:true})
}
function applyStreetBrake(ms){
 if(parking)stopParking();
 if(roadTrip)roadTrip.cruise=false;
 brakeUntil=Math.max(brakeUntil,performance.now()+ms)
}
if(world63OwnerPlay){
 const pedal=$('jump');
 pedal.style.touchAction='none';
 pedal.addEventListener('pointerdown',e=>{
  if(!car||e.button!==0||brakePointer!==null)return;
  e.preventDefault();brakePointer=e.pointerId;
  pedal.setPointerCapture(e.pointerId);applyStreetBrake(130)
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  pedal.addEventListener(type,e=>{if(brakePointer===e.pointerId)brakePointer=null})
 }
}
$('jump').onclick=e=>{if(!world63OwnerPlay||!car||e.detail===0)jump()};
if(world63OwnerPlay)$('run').title='切换跑步／慢走，导航时也有效；按住 Shift 临时跑步';
function setFootRunning(value){
 running=value;$('run').textContent=running?'慢走':'跑步';
 $('run').setAttribute('aria-pressed',running);
}
$('run').onclick=()=>{
  if(silverRide||coastRide||streetTramRide)return;
  if(roadTrip){parkAssist();return}
  if(car){toggleRace();return}
  setFootRunning(!running);canvas.focus({preventScroll:true})
};
// Navigation to a car belongs to Find a Place. The map button is only
// the existing in-world interaction at a real door or while driving.
function readyOfficialVehicleDoor(){
 if(indoor()||cab||bridgeRide||passage||cycleRide||silverRide||coastRide)return false;
 const combat=combatParkedRecord();
 if(combat?.spot&&vehicleDoor(combat.spot,x,y,pickupGuard(combat.model)))return true;
 const parked=registeredParked;
 if(!parked?.spot||Math.hypot(parked.spot.x-x,parked.spot.y-y)>180)return false;
 if(waypoint?.depotKey&&waypoint.depotKey!==parked.key)return false;
 return parked.scope===society?.visualReturnScope()&&(combatParkedRecord()||registeredTitle(parked.model)?.key===parked.key)&&
   !!vehicleDoor(parked.spot,x,y,pickupGuard(parked.model))
}
function syncOfficialVehicleAction(){
 const control=$('vehicle'),label=registeredDriveGap?(registeredDriveGap.stage==='offered'?'恢复核实位置':registeredDriveGap.stage==='held'?'核对车辆位置':'核对中…'):registeredDepartureAwaitingCurrent()?'核对出发':car?'下车':'上车';
 control.hidden=!car&&!readyOfficialVehicleDoor();
 if(label!=='下车')control.removeAttribute('data-car-exit');
 if(control.textContent!==label)control.textContent=label;
}
function useOfficialMapVehicleAction(){
 if(registeredPickupPending)return;
 if(registeredDriveGap){void reviewRegisteredDriveGap();return}
 if(car){setCar(false);return}
 if(!readyOfficialVehicleDoor())return openDestinationFinder();
 setCar(true);
 if(car&&nextRegisteredRoad)beginRoad(nextRegisteredRoad.destination,nextRegisteredRoad.finish,nextRegisteredRoad.expressId)
}
$('vehicle').onclick=()=>world63OwnerPlay?useOfficialMapVehicleAction():setCar(!car);
function cycleSurface(u,v){return coastService&&coastSea(u,v)?null:driveSurface(world.at(u,v),u,v)}
function clearCycle(from,to){
 const a=twoWheelProps(from),b=twoWheelProps(to);
 if(!a||!b||!waterHullClear(world,[b.halfLength,b.halfWidth],b.x,b.y,Math.atan2(b.s,b.c)))return false;
 for(const i of [-(b.halfLength-2),0,b.halfLength-2])for(const j of [-b.halfWidth,0,b.halfWidth]){
  const u=b.x+i*b.c-j*b.s,v=b.y+i*b.s+j*b.c;
  if(!world.at(u,v)||!cycleSurface(u,v)||!walkable(u,v,0))return false;
 }
 const others=roadBodies.filter(o=>o.id!==from.id);
 return !roadVehicleContact(others.concat(roadWalkers),a,b)
}
function cycleParkingPassage(v,u,w){
 const bodies=roadBodies.filter(o=>o.id!==v.id);
 return !pedestrianVehicleBlocked(bodies,v.x,v.y,u,w);
}
function syncCycleHud(){
 if(!world63FixturePlay)return;
 $('cycleButton').textContent=cycleRide?'两轮车下车':'两轮车';
 $('cycleSpeed').hidden=!cycleRide;
 $('jump').textContent=cycleRide?'刹车':'跳跃';
 $('run').hidden=!!cycleRide;
 $('everyday').disabled=!!cycleRide;
 $('quick').disabled=false;
 $('vehicle').disabled=!!cycleRide;
 $('trip').disabled=!!cycleRide;
 if($('mobility'))$('mobility').disabled=!!cycleRide;
 if(!cycleRide){delete canvas.dataset.ridingCycle;delete canvas.dataset.cycleSpeed;delete canvas.dataset.cycleBlocked;}
 else{canvas.dataset.ridingCycle=cycleRide.id;canvas.dataset.cycleSpeed='0';$('cycleSpeed').textContent=twoWheelTypes[cycleRide.id].label+' · 0 km/h';}
 lastPaint='';canvas.focus({preventScroll:true});
}
function mountCycle(vehicle){
 if(silverRide||coastRide||streetTramRide)return;
 if(!world63FixturePlay||paused()||indoor()||car||cab||passage||bridgeRide||inDetention()||cycleRide)return;
 const options={walkable:(u,v)=>walkable(u,v,0),passage:(u,v)=>cycleParkingPassage(vehicle,u,v),clear:clearCycle};
 if(!cycleCanMount(vehicle,{x,y},options)){
  const at=cycleAccessPoint(vehicle,{x,y},options);
  if(at){
   setWaypoint({x:at[0],y:at[1],name:twoWheelTypes[vehicle.id].label+'停放处'});
   if(Math.hypot(at[0]-x,at[1]-y)<620){
    const clearWay=(u,w)=>walkable(u,w,0)&&!roadBodies.some(h=>{
     if(h.level==='underpass')return false;
     const dx=u-h.x,dy=w-h.y;
     return Math.abs(dx*h.c+dy*h.s)<=h.halfLength+8&&Math.abs(dy*h.c-dx*h.s)<=h.halfWidth+8;
    });
    const next=route(...at,{maxNodes:2900,passable:clearWay});
    if(next.length){path=next;nav='';refresh()}
   }
   tell(path.length?'正在步行到车辆旁。到达后再点「两轮车」上车。':'请先走到车旁，再点「两轮车」上车。')
  }
  else tell('停放处旁暂时无法到达。');
  return
 }
 stop();clearInput();closePerspective();stopWatching();transitGuide?.cancel();setWaypoint(null);
 cycleRide={...vehicle,speed:0,blocked:false};x=cycleRide.x;y=cycleRide.y;
 syncCycleHud();tell('已上'+twoWheelTypes[vehicle.id].label+'。方向键或摇杆试骑，停车后可下车。');
}
function cyclesStep(a,b,dt){
 const past=cycleRide;
 cycleRide=advanceCycle(past,{x:a,y:b,brake:down.has('Space')||performance.now()<brakeUntil},dt,
  {surface:cycleSurface,clear:clearCycle});
 ({x,y}=cycleRide);
 if(cycleRide.blocked&&!past.blocked)tell('前方有障碍，已停下。');
 canvas.dataset.cycleBlocked=String(cycleRide.blocked);
 return cycleRide
}
function dismountCycle(){
 if(!cycleRide||paused())return;
 const v=cycleRide,dest=cycleCanDismount(v,{walkable:(u,w)=>walkable(u,w,0),passage:(u,w)=>cycleParkingPassage(v,u,w)});
 if(!dest){tell(v.speed>14?'先按刹车，停车后再下车。':'没有安全的下车位置，请换个位置停车。');return}
 Object.assign(cycleRack.find(q=>q.id===v.id),v,{speed:0,blocked:false});
 cycleRide=null;[x,y]=dest;stop();clearInput();destinations();refresh();syncCycleHud();
 canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
 tell('已在当前地点停好车。')
}
if(world63FixturePlay){
 const controls=$('tools'),entry=button('两轮车',()=>{
  if(cycleRide){dismountCycle();return}
  if(indoor()||paused()||car||cab||passage||bridgeRide||inDetention()){tell('请先回到街上。');return}
  clearInput();stop();$('cycleMenu').showModal()
 });
 entry.id='cycleButton';controls.append(entry);
 const speed=document.createElement('output');speed.id='cycleSpeed';speed.hidden=true;
 $('orderHud').append(speed);
 const bed=document.createElement('dialog');bed.id='cycleMenu';bed.setAttribute('aria-label','银杏路两轮车停放处');
 const title=document.createElement('h2');title.textContent='银杏路两轮车停放处';
 const note=document.createElement('p');note.textContent='仅本页试骑。先走到实车旁边，不占用钱包或正式车库。';
 bed.append(title,note,...cycleRack.map(vehicle=>button(twoWheelTypes[vehicle.id].label,()=>{bed.close();mountCycle(vehicle)})),
  button('关闭',()=>bed.close()));
 (world63OwnerPlay&&worldFrame||document.body).append(bed)
}

function button(label,action){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b
}
function transportTime(){return society?.tradeSnapshot()?society.sceneTime()/50:performance.now()}
function boardPassenger(leg){
 if(car)setCar(false,0,true);
 stop();clearInput();closePerspective();
 const {line}=leg;
 const tramDeparture=world63OwnerPlay&&line.mode==='有轨电车'?[x,y]:null;
 const hasWindow=isG102CabinLeg(leg);
 let windowSide=0,windowBack,cabinYaw=0;
 // Cabin coordinates stay local even while the exterior camera travels.
 // Separate services and directions use distinct presence rooms.
 locationId=transitCabinLocation(line.mode,line.name,leg.from,leg.to);floor=1;x=420;y=402;
 room={service:[420,402,'车厢过道','自由行动',[379,300,80,10]]};
 locNames[locationId]=line.name+' · '+leg.to;
 locNames.service=line.mode==='航空'?'机上服务':'车厢过道';room.service[2]=locNames.service;guideLines.service='移动或打开动作菜单，途中也能使用随身物品。';
 const leave=()=>{
  clearInput();path=[];nav='';passage=null;
  delete canvas.dataset.cabin;delete canvas.dataset.passenger;delete canvas.dataset.flightGround;delete canvas.dataset.g102Window;delete canvas.dataset.cabinYaw;
  windowSide=0;windowBack?.remove();
  worldViewport.classList.remove('riding','onTrain');
  locationId='street';lastPaint='';
  if(tramDeparture)[x,y]=tramDeparture
 };
 passage=leave;leave.leg=leg;
 canvas.dataset.passenger=line.mode;
 worldViewport.classList.add('riding');
 if(hasWindow&&world63OwnerPlay){
  leave.cabinYaw=()=>cabinYaw;
  leave.turnCabin=step=>{
   if(passage!==leave||!trainRide||!canvas.dataset.cabin||windowSide||paused())return false;
   cabinYaw=nextG102CabinYaw(cabinYaw,step);lastPaint='';
   return true
  };
 }
 if(hasWindow){
  windowBack=button('离开车窗',()=>leave.window(0));
  windowBack.hidden=true;windowBack.className='g102WindowBack';
  worldViewport.append(windowBack);
  leave.windowSide=()=>windowSide;
  leave.window=side=>{
   if(side){
    const at=g102NearbyWindow(leg,x,y);
    if(passage!==leave||!trainRide||!canvas.dataset.cabin||at?.side!==side||!walkable(x,y,true))return false;
    stop();clearInput();closePerspective();windowSide=side;
    canvas.dataset.g102Window=side<0?'left':'right';
    canvas.focus({preventScroll:true})
   }else{
    windowSide=0;delete canvas.dataset.g102Window;delete canvas.dataset.chainage;
    delete canvas.dataset.railGrade;delete canvas.dataset.railView;delete canvas.dataset.heading
   }
   windowBack.hidden=!windowSide;lastTrainFrame=-Infinity;lastPaint='';
   return true
  };
 }
 leave.view=inside=>{
  if(leave.windowSide?.())leave.window(0);
  if(!inside&&canvas.dataset.cabin&&['高铁','普通铁路'].includes(line.mode))clearInput();
  if(inside)canvas.dataset.cabin=line.mode;
  else{delete canvas.dataset.cabin;delete canvas.dataset.cabinYaw}
  worldViewport.classList.toggle('onTrain',!inside);
  if(inside){
   delete canvas.dataset.railView;delete canvas.dataset.railGrade;
   if(['高铁','普通铁路'].includes(line.mode)){
    delete canvas.dataset.chainage;
    canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
   }
  }
  leave.onview?.(inside);
  lastPaint='';resize()
 };
 leave.view(!['高铁','普通铁路'].includes(line.mode));
 destinations();refresh();pad();
 tell(line.name+' · 开往'+leg.to);
 return leave
}
// A station name or the nearest city is not evidence of physical arrival.
function apricotSixPlatform(name){
 const route=getApricotRoute(),i=route?.stations.findIndex(q=>q.name===name);
 if(i!==0&&i!==1)return null;
 const bus=apricotBusAt(i?9000+route.legs[0].travel+.01:1,route);
 const p=streetBusStandingPoint(bus);
 if(!p||!walkable(p.x,p.y,0))return null;
 return {...p,id:'apricot-six:'+name,tile:world.at(p.x,p.y),checkpoint:null};
}
function transitPlatformPoint(station,mode){
 if(!station||!Number.isInteger(station.i)||!Number.isInteger(station.j))return null;
 const kind=transitPlatformKind(mode);
 if(!kind)return null;
 if(kind==='bus'&&world63OwnerPlay){
  if(station.crosstown){
   const p=cross.point(station);
   return walkable(p.x,p.y,0)?{...p,id:'bus:'+station.name,tile:world.at(p.x,p.y),checkpoint:null}:null
  }
  if(silverBusStops.includes(station.name))return silverRightPlatform(station.name);
  const apricotLeaf=apricotLocal.finderPlatform(world,station.name);
  if(apricotLeaf)return walkable(apricotLeaf.x,apricotLeaf.y,0)?{...apricotLeaf,id:'apricot-short:'+station.name,tile:world.at(apricotLeaf.x,apricotLeaf.y),checkpoint:null}:null;
  if(station.name===apricotBus.stops[0].name&&civicValidation.compiled(world)){
   const table=civicValidation.compiled(world);
   const at=table.hold+9000+table.route.legs[0].travel+1;
   const p=streetBusStandingPoint(civicValidation.at(world,at));
   if(p&&walkable(p.x,p.y,0))return {...p,id:'apricot-transfer',tile:world.at(p.x,p.y),checkpoint:null}
  }
  if(silverRide?.key===apricotBus.key&&apricotBus.stops.some(q=>q.name===station.name)){
   const p=apricotSixPlatform(station.name);
   if(p)return p;
   if(getApricotRoute())return null; // no fallback into a certified bus body
  }
  const regional=regionalBus.platform(world,station.name);
  if(regional!==undefined){
   return regional&&walkable(regional.x,regional.y,0)?{...regional,tile:world.at(regional.x,regional.y),checkpoint:null}:null;
  }
  const campus=campusFederalValidation.platform(world,station.name);
  if(campus!==undefined){
   return campus&&walkable(campus.x,campus.y,0)?{...campus,tile:world.at(campus.x,campus.y),checkpoint:null}:null;
  }
 }
 const tile=world.at(station.i*width,originY(station.j));
 if(!tile||column(tile.x)!==station.i||row(tile.y)!==station.j)return null;
 if(kind==='tram'){
  const anchor=tramPlatformAnchor(station,tile);
  return anchor&&walkable(anchor.x,anchor.y,0)?{...anchor,tile,checkpoint:null}:null
 }
 const inside=['metro','rail','ordinaryRail','air'].includes(kind);
 if(kind==='bus'&&station.busCurb){
  const curb=resolveSurveyedBusCurb(world,station,tile);
  return curb&&{...curb,tile,checkpoint:null}
 }
 const id=inside?'metro-'+tile.key:kind==='tram'?'tram-'+tile.key:tile.key?'stop'+tile.key:'bus';
 if(['rail','ordinaryRail'].includes(kind)&&(tile.terminal?.mode!=='高铁'||tile.terminal.name!==station.name||kind==='ordinaryRail'&&!hasOrdinaryRail(station.name))||
    kind==='air'&&(tile.terminal?.mode!=='航空'||tile.terminal.name!==station.name))return null;
 const point=tile.key?tile.stops[id]:street[id];
 if(!point)return null;
 const checkpoint=inside?(kind==='ordinaryRail'?'ordinaryRail':kind==='metro'&&tile.terminal?'transfer':'service'):null;
 return {x:point[0],y:point[1],id,tile,checkpoint};
}
function arrivedAtTransitPlatform(station,mode='公交'){
 if(cycleRide||silverRide)return false;
 if(!station||car||cab||passage||bridgeRide||inDetention())return false;
 const platform=transitPlatformPoint(station,mode);
 if(!platform)return false;
 const {id,checkpoint,x:u,y:v}=platform;
 if(checkpoint)return inMetro()&&here()===id&&near()===checkpoint;
 return !indoor()&&column(x)===column(u)&&row(y)===row(v)&&Math.hypot(x-u,y-v)<29;
}
const journeyHud=document.createElement('aside');
journeyHud.id='walkingJourney';journeyHud.hidden=true;
const journeyStatus=document.createElement('span');
journeyStatus.setAttribute('aria-live','polite');
const retryJourney=button('重新找路',()=>{footEscapeQueue.reset();transitGuide?.retry()});
retryJourney.id='retryJourney';retryJourney.hidden=true;
journeyHud.append(journeyStatus,retryJourney);
if(world63OwnerPlay){
 // Status already goes through the shared live region. Keep the retry with
 // that same surface, never in the retired recommendation card above the map.
 journeyStatus.hidden=true;
 $('status').after(journeyHud);
 if(rebuilt&&compactPanels)installStreetCityMenu();
}else $('routeCard').append(journeyHud);
// Route only through existing walkable geometry. When equal alternatives
// exist, prefer leaving the roadway; intersections remain crossable.
const footEscapeQueue=createProgressFootQueue();
const footEscapeContext=target=>({owner:waypoint,scene:world,from:[x,y],target});
function startFootSegment(target){
 if(pedestrianRoadFramePending)return null;
 if(watching)stopWatching();
 const from=[x,y],exactBusPoint=target.exactBusPoint??target.exactFootPoint??target.station?.point?.exactBusPoint??target.station?.point?.exactFootPoint;
 // Match the swept walking hull. A wide safety expansion here can seal
 // real, walkable gaps between a bus, bicycle racks and a wall.
 const occupied=(i,j)=>roadBodies.some(b=>{
  if(b.level==='underpass')return false;
  const dx=i-b.x,dy=j-b.y;
  return Math.abs(dx*b.c+dy*b.s)<=b.halfLength+7&&Math.abs(dy*b.c-dx*b.s)<=b.halfWidth+7
 });
 const passable=(i,j)=>walkable(i,j)&&!occupied(i,j);
 const groundPassable=(a,b,u,v)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
  for(let i=1;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
  return true
 };
 const edgePassable=(a,b,u,v)=>!pedestrianVehicleBlocked(roadBodies,a,b,u,v)&&groundPassable(a,b,u,v);
 // A bus can sweep over someone standing on a narrow verge. Leave its
 // expanded envelope by the first swept opening, then retry the same trip
 // from the real feet. Never loosen either collision map or the door radius.
 const atVehicle=(i,j)=>occupiedLanding(roadBodies,i,j);
 if(atVehicle(...from)){
  const lead=outwardFootSegment(from,{walkable,occupied:atVehicle,edgePassable});
  if(!lead)return null;
  nav='';path=lead;refresh();return path;
 }
 const roadPlace=(i,j)=>pedestrianRoadPlace(world.at(i,j),i,j);
 const walkCost=(i,j)=>pedestrianWalkingPenalty(world.at(i,j),i,j);
 const avoidLane=(point,keepOnSide=false)=>roadsideWalkingPath(from,point,{roadPlace,edgePassable,keepOnSide});
 // A continuous short finish avoids snapping to a cell outside the real
 // arrival radius. Use the same collision predicate, never a teleport.
 const remaining=Math.hypot(target.x-x,target.y-y);
 // A station frontage can exhaust every synchronous slice at the same
 // fixed obstruction. Only the current verified metro entrance may use
 // the resumable pavement search. This never changes the final gate.
 const point=target.station?.point??target;
 const gate=world63OwnerPlay&&exactBusPoint&&remaining>24&&remaining<=1350&&
  typeof point.id==='string'&&point.id.startsWith('metro-')&&!point.walkingProof&&!target.walkingProof&&
  autoTrip?.state==='metro-approach'&&autoTrip.metro&&autoTrip.from===target.name&&
  autoTrip.scope&&autoTrip.scope===society?.visualReturnScope()&&!society.sessionRejected()&&metroStreetGate(autoTrip.from);
 const metroApproach=gate&&gate.id===point.id&&gate.x===target.x&&gate.y===target.y;
 const escapeEligible=world63OwnerPlay&&(target.mode??waypoint?.mode)==='步行'&&(!exactBusPoint&&remaining>320||metroApproach);
 const escapeContext=footEscapeContext(target);
 const queuedEscape=escapeEligible?footEscapeQueue.take(escapeContext):null;
 if(queuedEscape?.pending)return null;
 // A completed result is single-use. A new pedestrian can invalidate it
 // before the first step. Keep this result for the current tick so only
 // the guide's normal delayed retry can start another bounded search.
 if(metroApproach&&queuedEscape)footEscapeQueue.reset();
 if(queuedEscape?.path?.length){
  const p=queuedEscape.path;
  if(p.every((q,i)=>edgePassable(...(i?p[i-1]:from),...q)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),...(i?p[i-1]:from),...q))){
   nav='';path=p;refresh();return path
  }
 }
 if(remaining>.01&&remaining<24&&edgePassable(x,y,target.x,target.y)){
  nav='';path=[[target.x,target.y]];refresh();return path
 }
 // Start and retry use the same surveyed path owner. A blocked zebra
 // waits for clearance instead of skipping to another unmarked crossing.
 const surveyed=world63OwnerPlay&&silverRightSurvey.relevant(target.x,target.y)
  ?silverRightWalkFor(target,{world,from,scope:society?.visualReturnScope(),berth:silverRightPlatform(silverRightBus.stops[0].name)})
  :null;
 // Surveyed widened rural shoulder: first leave the carriageway and
 // stop before its unmarked cross street. Blocked shoulder means normal
 // waiting, not a generic route back into traffic or a fake arrival.
 if(world63OwnerPlay&&!exactBusPoint&&!surveyed&&!target.walkingProof&&
    !target.station?.point?.walkingProof&&(target.mode??waypoint?.mode)==='步行'){
  const shoulder=surveyedRuralShoulderPath(world.at(x,y),from,target,{layout:streetLayout,localFootwaySpan,roadPlace,groundPassable,
   edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),a,b,u,v)});
  if(shoulder){
   if(shoulder.waiting)return null;
   nav='';curbEgressPath=path=shoulder.path;refresh();return path;
  }
 }
 // An interrupted long route can leave feet on a real zebra. Finish
 // the swept short exit onto its connected pavement, keeping the verified
 // walking proof/target for the next normal continuation.
 if(world63OwnerPlay&&!exactBusPoint&&!surveyed&&remaining>320&&
    (target.mode??waypoint?.mode)==='步行'&&['zebra','road'].includes(roadPlace(...from))){
  const exit=surveyedZebraExit(world.at(x,y),from,{groundPassable,nearbyRoad:true,
   edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});
  if(exit){
   if(exit.waiting)return null;
   nav='';curbEgressPath=path=exit.approach?[exit.approach,exit.point]:[exit.point];refresh();return path;
  }
 }
 // An actual short marked crossing takes precedence over the generic
 // grid and its direct fallback. Keep authored bus/bridge approaches.
 if(world63OwnerPlay&&!exactBusPoint&&!surveyed&&(target.mode??waypoint?.mode)==='步行'){
  const marked=localMarkedCrossing(from,[target.x,target.y],{roadPlace,groundPassable,edgePassable});
  if(marked){
   if(marked.waiting)return null;
   nav='';path=marked.path;refresh();return path;
  }
 }
 if(!walkable(x,y)){
  for(const radius of [6,12,18,28]){
   let snapped=null;
   for(const [dx,dy] of [[radius,0],[-radius,0],[0,radius],[0,-radius],[radius,radius],[-radius,-radius]]){
    if(walkable(x+dx,y+dy)&&edgePassable(x,y,x+dx,y+dy)){snapped=[x+dx,y+dy];break}
   }
   if(snapped){nav='';path=[snapped];refresh();return path}
  }
 }
 const proof=surveyed??target.walkingProof??target.station?.point?.walkingProof;
 // Match only an actual mapped destination door, never a synthetic
 // station/marker; the collision engine validates the entire detour.
 if(!exactBusPoint&&!surveyed&&remaining<900){
  const door=Object.values(world.at(target.x,target.y)?.stops??{}).find(q=>
   Array.isArray(q)&&q[0]===target.x&&q[1]===target.y&&Array.isArray(q[4]));
  if(door&&world63OwnerPlay&&!proof&&remaining<=420&&
     (target.mode??waypoint?.mode)==='步行'&&waypoint?.station?.point?.personalWalk===true){
   const walkers=roadWalkers.concat(outerCrossings);
   const local=localFootObstacleDetour(from,[target.x,target.y],{roadPlace,groundPassable,
    edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(walkers,a,b,u,v)});
   if(local){if(local.waiting)return null;nav='';curbEgressPath=path=local.path;refresh();return path}
  }
  const detour=door&&buildingDoorDetour(from,[target.x,target.y],door[4],{roadPlace,edgePassable});
  if(detour){nav='';path=detour;refresh();return path}
 }
 if(proof){
  const next=nextProvenWalkingChunk(proof,from,{edgePassable,passable,preserveWaypoints:!!surveyed,
   preferPath:points=>preferPedestrianPath(from,points,{roadPlace,edgePassable,
    plan:point=>route(...point,{cell:12,maxNodes:1300,passable,edgePassable,
      costAt:(i,j)=>60*walkCost(i,j),deadline:performance.now()+UI_PATH_SLICE_MS})}),
   detour:point=>avoidLane(point)??route(...point,{cell:10,maxNodes:1300,passable,edgePassable,costAt:(i,j)=>50*walkCost(i,j)})});
  if(next){nav='';path=next;refresh();return next}
  // A retry can strand the walker at a vehicle-blocked bend. Within
  // local range use the same swept curb planner as a resumed approach.
  // Keep authored crossings and all other itineraries on their proof.
  const curb=target.station?.point;
  // A long, verified bus approach can be interrupted on the actual zebra.
  // Only retreat to the existing connected pavement when the original
  // forward proof is blocked by a real vehicle and no next chunk exists.
  // The exact boarding target and its proof cursor remain unchanged.
  if(world63OwnerPlay&&!surveyed&&exactBusPoint&&curb?.exactBusPoint===true&&curb.walkingProof===proof&&remaining>1350&&
     autoTrip?.state==='approach'&&autoTrip.leg?.from===target.name&&curb.x===target.x&&curb.y===target.y&&
     autoTrip.scope&&autoTrip.scope===society?.visualReturnScope()&&!society.sessionRejected()&&roadPlace(...from)==='zebra'&&
     proof.points?.at(-1)?.[0]===target.x&&proof.points.at(-1)[1]===target.y){
   const forward=proof.points[proof.rejoinGoal??proof.cursor??0];
   if(forward&&forward.every(Number.isFinite)&&groundPassable(x,y,...forward)&&pedestrianVehicleBlocked(roadBodies,x,y,...forward)){
    const clear=(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),a,b,u,v);
    const exit=surveyedZebraExit(world.at(x,y),from,{groundPassable,edgePassable:clear});
    if(exit&&!exit.waiting&&exit.point&&roadPlace(...exit.point)==null&&
       (exit.point[0]-x)*(forward[0]-x)+(exit.point[1]-y)*(forward[1]-y)<0){
     const retreat=exit.approach?[exit.approach,exit.point]:[exit.point];
     if(retreat.every((p,i)=>clear(...(i?retreat[i-1]:from),...p))){
      nav='';curbEgressPath=path=retreat;refresh();return path
     }
    }
   }
  }
  if(surveyed||!curb?.exactBusPoint||remaining>1350||autoTrip?.state!=='approach'||
     autoTrip.leg?.from!==target.name||curb.x!==target.x||curb.y!==target.y||
     !autoTrip.scope||autoTrip.scope!==society?.visualReturnScope()||society.sessionRejected())return null;
 }
 let walkDeadline=performance.now()+UI_PATH_SLICE_MS;
 const planner=(cell,maxNodes)=>(u,v)=>{
  if(!walkable(u,v))return null;
  const final=u===target.x&&v===target.y,exact=exactBusPoint&&final;
  const verge=avoidLane([u,v],!final);
  if(verge)return verge;
  const points=route(u,v,{maxNodes,cell,passable,edgePassable,deadline:walkDeadline,costAt:(i,j)=>5*cell*walkCost(i,j)});
  if(!points.length||(!exact&&cell<=10))return points;
  // Grid path endpoints can be several units short of the selected curb.
  // Keep the final metres on foot; do not widen the actual bus door check.
  const end=points.at(-1);
  return edgePassable(end[0],end[1],u,v)?[...points,[u,v]]:null
 };
 const wideRetry=world63OwnerPlay&&(target.mode??waypoint?.mode)==='步行'&&!exactBusPoint&&remaining>320;
 if(wideRetry){
  const crossing=markedDetour(from,target,{roadPlace,clear:(a,b,u,v)=>
   edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});
  if(crossing){nav='';curbEgressPath=path=crossing;refresh();return path}
 }
 let next=null,timedOut=false;
 for(let slice=0;slice<4&&!next;slice++){
  walkDeadline=performance.now()+UI_PATH_SLICE_MS;
  const plannerBudget=(cell,maxNodes)=>(u,v)=>{
   if(performance.now()>walkDeadline){timedOut=true;return null}
   return planner(cell,maxNodes)(u,v);
  };
  // A second identical 10-unit search exhausts the same node budget at
  // long building fronts. Try wider grids within the existing four slices.
  // Every edge is still swept at two-unit intervals, including the last
  // link to the real door. Keep exact transit and short approaches intact.
  const cell=wideRetry?[10,20,30,10][slice]:10;
  // A long search can consume every slice before a near detour is tried.
  // Reserve the final repeated grid for a short, swept leg in that case.
  let maxSpan=1350;
  if(wideRetry&&slice===3&&timedOut){
   // When a fixed obstacle blocks the very first stride, stop the
   // near search before the next lane. Its queue can exhaust this slice
   // even though there is a clear path around the obstacle at our feet.
   const stride=10/remaining;
   maxSpan=walkable(x+(target.x-x)*stride,y+(target.y-y)*stride)?260:96;
  }
  const ordinary=nextFootSegment({from,target,maxSpan,plan:plannerBudget(cell,900)});
  // Use finer coordinates only to get through the immediate bottleneck,
  // never to expand an entire distant leg. Motion still uses normal steer().
  next=ordinary??(performance.now()>walkDeadline?null:nextFootSegment({from,target,maxSpan:260,plan:plannerBudget(2,700)}));
  if(!next&&performance.now()<=walkDeadline)timedOut=false;
  if(!next&&!timedOut&&(!wideRetry||slice>=2))break;
 }
 if(next){
  // Prefer a safe existing waypoint near the end of an intermediate long
  // leg rather than parking the next planning cycle in an ordinary lane.
  // No path is invented: only trim an already swept suffix, up to 192u,
  // and preserve meaningful progress. Keep exact approaches unchanged.
  if(wideRetry&&next.length>1&&roadPlace(...next.at(-1))==='road'){
   let tail=0;
   for(let i=next.length-2;i>=0;i--){
    tail+=Math.hypot(next[i][0]-next[i+1][0],next[i][1]-next[i+1][1]);
    if(tail>192)break;
    if(roadPlace(...next[i])==null&&remaining-Math.hypot(target.x-next[i][0],target.y-next[i][1])>=16){
     next=next.slice(0,i+1);break
    }
   }
  }
  // Once off the old polyline, never lead the walker back to that bend.
  if(proof)delete target.station.point.walkingProof;
  nav='';path=next;refresh();return next
 }
 if(proof)return null;
 // A long walk whose bounded search exhausted can still have a genuine
 // connected frontage. Use that swept pavement continuation before the
 // unsurveyed 28-unit bearing step, which can drift into a vehicle lane.
 if(wideRetry){
  const side=frontageWalk(from,target,{roadPlace,clear:(a,b,u,v)=>
   edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});
  if(side){nav='';path=side;refresh();return path}
 }
 if(escapeEligible&&(!metroApproach||remaining>320||!edgePassable(x,y,target.x,target.y))){
  // Static wall/frontage traps need not have a directly aligned candidate.
  // Persist a local, swept search across movement ticks instead of
  // burning each 14ms deadline on the same straight-line candidates.
  if(!queuedEscape&&footEscapeQueue.request(escapeContext,{passable:walkable,metroApproach,
    edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),a,b,u,v),
    roadPlace,walkCost}))return null
 }
 if(remaining>1){
  const step=Math.min(28,remaining),nx=x+(target.x-x)/remaining*step,ny=y+(target.y-y)/remaining*step;
  if(edgePassable(x,y,nx,ny)){nav='';path=[[nx,ny]];refresh();return path}
 }
 if(!world63OwnerPlay||exactBusPoint)return null;
 // Both radial bands can land entirely inside buildings even when the
 // player can reach the footway directly. Exit this road, then replan the
 // original destination on foot from that verified, exact curb.
 const exit=surveyedCurbExit(world.at(x,y),from,target,(a,b,u,v)=>
  edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v));
 if(!exit)return null;
 nav='';curbEgressPath=path=[exit];refresh();return path
}
function updateBridgeApproach(manual){
 const queued=bridgeApproach;
 if(!queued)return;
 if(manual||queued.marker&&queued.marker!==waypoint){bridgeApproach=null;return}
 const route=queued.route;
 if(world.at(x,y)!==route.tile||paused()||document.hidden||!canPlanAtFeet())return;
 if(!footbridgeEntryReady(route,{x,y},walkable,(a,b,u,v)=>pedestrianVehicleBlocked(roadBodies,a,b,u,v)))return;
 bridgeApproach=null;transitGuide.cancel();stop();clearInput();
 const {name,x:u,y:v}=queued.destination;
 setWaypoint({name,x:u,y:v,walking:true});
 bridgeRide={tile:route.tile,f:route.begin,dir:route.dir,marker:waypoint,automatic:true,
  continuation:{name,x:u,y:v,end:1-route.begin}};
 $('action').textContent='原路返回';tell('正在步行过天桥，下桥后继续前往 '+name+'。')
}
function guideWalkingDestination(name,u,v,{allowBridge=true}={}){
 if(manualLakeFooting()){tell('请先手动返回岸上，再继续导航。');return}
 if(indoor()){tell('请先走到街上，再开始全程步行。');return}
 stop();clearInput();bridgeApproach=null;
 if(deferRuralRoute(name,u,v,()=>guideWalkingDestination(name,u,v,{allowBridge})))return;
 const tile=world.at(x,y),destination={name,x:u,y:v};
 const crossing=allowBridge&&canPlanAtFeet()&&tile===world.at(u,v)?footbridgeRoute(tile,{x,y},destination,{
  walkable,connection:(from,to)=>walkingConnectionDistance(from,to,{width:world.w,walkable})
 }):null;
 if(crossing){
  transitGuide.cancel();
  bridgeApproach={route:crossing,destination,marker:null};
  updateBridgeApproach(false);if(!bridgeApproach)return;
  const point={x:crossing.entry.x,y:crossing.entry.y,exactFootPoint:true};
  transitGuide.start({name:name+' · 经天桥',point},'步行',point,{retryObstructions:true});
  bridgeApproach.marker=waypoint;return;
 }
 const shopFoot=wardShopDestination(name,u,v);
 const target=shopFoot?{x:shopFoot[0],y:shopFoot[1],shopLanding:true}:{x:u,y:v};
 if(!transitGuide?.start({name,point:{...target,personalWalk:true}},'步行',target,{retryObstructions:true}))
  tell('未能从当前地点开始步行，请重新选择入口。')
}
// Direct measured building-to-door walking owns its path array without a
// separate transit marker. Continue it in the background under the same
// identity and scene checks, but never classify a vehicle or onboard leg.
const NAMED_FOOT_CATCHUP_SECONDS=2;
function reviewedGroundWalk(){
 return !!rebuilt&&world63OwnerPlay&&!rebuilt.inside()&&rebuilt.session.scene()==='street'&&
  !indoor()&&!car&&!cab&&!cycleRide&&!passage&&!silverRide&&!streetTramRide&&!coastRide&&!bridgeRide&&!trainRide&&!roadTrip;
}
function reviewedGroundAwaiting(){return reviewedGroundWalk()&&(rebuilt.session.movementBackpressure()||rebuilt.session.canRecoverMovement?.()||!!rebuilt.session.nativeArrivalNotice?.())}
const directNamedFootRoute=()=>world63OwnerPlay&&rebuilt&&!autoTrip&&!waypoint&&
 !!nav&&path.length>0&&canPlanAtFeet()&&!streetTramRide?path:null;
const autoNavKeepsMoving=()=>!!autoTrip||waypoint?.transit===true||!!silverRide||!!directNamedFootRoute();
// Both the route controller and movement tick must agree. Boarding and
// actual equipment pages keep their independent modal guards.
const pocketFootAllowed=()=>world63OwnerPlay&&pocketFootRoute($,waypoint)&&!streetTramRide&&canPlanAtFeet();
const walkingSheetOpen=()=>walkingOverlaySuspends($,document.hidden,autoNavKeepsMoving(),pocketFootAllowed());
const footRoutePaused=()=>paused(pocketFootAllowed());
let personalWalkActive=false,blockedFootApproach=false;
function withinUsableDoor(point){
 if(indoor()||!canPlanAtFeet()||Math.hypot(x-point.x,y-point.y)>=29||$('action').disabled)return false;
 const id=near(),door=id&&local()[id];
 return !!door&&door[0]===point.x&&door[1]===point.y&&walkable(x,y,0)&&
  !pedestrianVehicleBlocked(roadBodies,x,y,point.x,point.y)
}
const transitGuide=world63OwnerPlay?journeyGuide({
 // A temporary photo/context/equipment sheet pauses walking without
 // cancelling the still-owned route or performing an arrival action.
 suspended:()=>pedestrianRoadFramePending||walkingSheetOpen(),arrivalHeld:mode=>mode!=='步行'&&pocketModalOpen($),
 atPlatform:(station,mode)=>{
  if(mode!=='步行')return arrivedAtTransitPlatform(station,mode);
  if(indoor())return false;
  // A narrow sidewalk needs an exact finish. Keep the ordinary walking
  // planner for the whole approach, including lights, crossings and retries.
  const point=station.point,exact=point.exactBusPoint||point.exactFootPoint||point.shopLanding;
  const distance=Math.hypot(x-point.x,y-point.y);
  // An idle pedestrian can already use this exact station entrance. Finish
  // the marker only, without stepping into a bumper or initiating a ride.
  if(point.personalWalk&&!exact&&distance<29&&!path.length&&canPlanAtFeet()&&!$('action').disabled){
   const id=near(),gate=id?.startsWith('metro-')&&local()[id];
   if(gate&&gate[0]===point.x&&gate[1]===point.y)return true;
  }
  if(!exact&&point.personalWalk&&withinUsableDoor(point))return true;
  return distance<(exact ? .15 : 16)&&!pedestrianVehicleBlocked(roadBodies,x,y,point.x,point.y)
 },
 canWalk:()=>(!document.hidden||autoNavKeepsMoving())&&!!world&&!footRoutePaused()&&!indoor()&&!manualLakeFooting()&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!silverRide&&!roadTrip&&!inDetention(),
 canDepart:()=>society?.live()===true,
 currentPosition:()=>[x,y],
 retryWhen:point=>pedestrianVehicleBlocked(roadBodies,x,y,point.x,point.y),
 blockedRetryDelay:6000,blockedRetryLimit:Infinity,
 planningPending:point=>footEscapeQueue.pending(footEscapeContext(point)),
 advancePlanning:point=>footEscapeQueue.advance(footEscapeContext(point)),
 startWalk:point=>{stop();clearInput();return startFootSegment(point)},
 continueWalk:startFootSegment,
 segmentEnded:next=>path===next&&next?.length===0,
 walkActive:next=>path===next&&next.length>0,
 stopWalk:next=>{if(path===next)stop()},
 setMarker:setWaypoint,
 clearMarker:marker=>{if(waypoint===marker){setWaypoint(null);refresh()}},
 publish:update=>{
  blockedFootApproach=update?.mode==='步行'&&update.state==='blocked';
  personalWalkActive=update?.mode==='步行'&&['walking','waiting','blocked'].includes(update.state);
  journeyHud.hidden=!update;
  if(!update){retryJourney.hidden=true;return}
  const {station,state,mode}=update;
  retryJourney.hidden=mode!=='步行'||!['blocked','waiting'].includes(state);
  const caption={waiting:'前方有障碍，正在绕行或等待空出。',walking:'步行导航中，跑步／慢走可切换，也可手动接管。',directions:mode==='步行'?'保留目的地方向，可接管继续步行。':'已标记方向，仍需到真实站点。',entrance:'已到站口，请进站前往对应站台。',blocked:mode==='步行'?'暂时没有可走的路。可以等候、点「重新找路」，或自行绕行。':'下一段没有可走的路线，请沿指引绕行。',arrived:mode==='步行'?'已到目的地。':'已到上车点，请打开交通查看班次。'}[state];
  journeyStatus.textContent=station+' · '+caption;
  tell(journeyStatus.textContent)
 }
}):null;
let silverRide=null,busWait=null,silverPlatforms=null;
function restorePersistedBusRide(){
 if(silverRide||!world)return;
 const scope=society?.visualReturnScope();
 const saved=readBoardedRide(sessionStorage,scope);
 const ride=restoreBoardedRide(saved,scope);
 if(!ride||!Number.isFinite(society?.trafficTime()))return;
 ride.awaitingPoseUntil=performance.now()+10000;
 ride.waitingClock=true;
 tell('正在核对原公交班次和下车站。');
 silverRide=ride;busHud.hidden=false;
 canvas.dataset.passenger='公交';delete canvas.dataset.busVehicle;delete canvas.dataset.busPhase;canvas.dataset.busRoute=ride.key;
 if(saved.autoTrip?.destination&&Array.isArray(saved.autoTrip.legs)){
  autoTrip={state:'ride',destination:saved.autoTrip.destination,scope,partial:saved.autoTrip.partial,
   longEgress:saved.autoTrip.longEgress,index:saved.autoTrip.index??0,legs:saved.autoTrip.legs,
   leg:saved.autoTrip.legs[saved.autoTrip.index??0]};
 }
 updateSilverBus();
}
const silverCurbWait=silverRightApproachWait();
const busVisualContinuity=createBusVisualContinuity();
const renderedBuses=new Map(),qingheBus=interlinedCityBus({specs:linkDistrict({runs:qingheSpecs}).runs}),apricotLocal=world63OwnerPlay?apricotNetwork():apricotShortBus(),
 previousApricot=previousService(),retiredApricot=apricotShortBus(),apricotSix=apricotSixSurvey(),
 silverRightSurvey=silverRightBusSurvey();
const civicValidation=world63OwnerPlay?transferRegistry():civicFeederRegistry(civicFeederPhasePolicy);
const campusFederalValidation=regionalCityBuses({specs:[campusFederalBus],cityName:city=>cityNames[city]});
const xuelinValidation=xuelinCivicBusRegistry();
let civicIdle=false,xuelinFinderQuery=null;
const activeXuelinFinderStop=()=>$('travel').open?xuelinFinderQuery:null;
const xuelinFinderState=name=>xuelinValidation.finderState(world,civicValidation.compiled(world),name,
 civicValidation.settled(world)||apricotSix.state(world)==='unavailable');
// The feeder is certified in idle slices after its short-line dependency.
// An uncompiled route at a feeder stop is not yet a negative result.
function civicStopPending(){
 return !!(world63OwnerPlay&&world&&civicFeederPhasePolicy&&
  civicFeeder.stops.some(s=>s.i===column(x)&&s.j===row(y))&&
  !civicValidation.settled(world)&&apricotSix.state(world)!=='unavailable');
}
function maybeValidateCivic(){
 if(!civicFeederPhasePolicy||!world||civicIdle||civicValidation.settled(world))return;
 const {west,east,north,south}=civicFeeder.bounds;
 if((x<west-840||x>east+840||y<north-840||y>south+840)&&xuelinValidation.state(world,null,x,y)==='out-of-area'&&
    !activeXuelinFinderStop()&&silverRide?.key!==civicFeeder.key)return;
 const surveyedWorld=world,short=world63OwnerPlay?null:getApricotRoute();
 // The short survey has its own frame budget; don't enqueue an idle callback
 // every frame while it is unverified or has been rejected.
 if(!world63OwnerPlay&&!short)return;
 civicIdle=true;
 const run=()=>{
  civicIdle=false;
  if(world===surveyedWorld)civicValidation.pump(world,short,2);
 };
 if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:130});
 else setTimeout(run,20);
}
const regionalInitial=regionalFirstRelease(
 [federalAvenueBus,...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs],transportStops);
const existingRegional=regionalSeparatedRelease(regionalInitial,transportStops);
const districtPairs=world63OwnerPlay&&national?districtBusNetwork(transportLines,transportStops,width,originY):[];
const releasedDistricts=regionalSeparatedRelease({
 primary:existingRegional.primary,pending:districtPairs
},transportStops);
const spokes=world63OwnerPlay&&national?districtSpokes(transportLines,transportStops,width,originY):[];
const spaced=interlineDistricts(releasedDistricts,spokes);
const parallel=interlineDistricts({primary:spaced.primary,pending:[]},spaced.pending,true);
const regradedSpokes=world63OwnerPlay&&national?districtSpokes(transportLines,transportStops,width,originY,true):[];
const {primary:districtOpening,pending:regionalPending}=interlineDistricts(parallel,regradedSpokes,true);
const regionalOpening=districtOpening.map(linkDistrict);
const regionalRoutes=regionalOpening.flatMap(s=>s.runs??[s]);
function cityBusBook(groups){
 const list=[],byKey=new Map(),numbers=new Map(),count=new Map(),hubs=new Set();
 for(const group of groups){
  const runs=group.runs??[group],city=runs[0].stops[0].city??0;
  const number=(count.get(city)??0)+1,hub=runs[0].stops[0].name;
  count.set(city,number);
  const stops=[{city,name:hub}],legs=[];
  for(const run of runs){
   const [a,b]=run.stops;
   legs.push({key:run.key,from:a.name,to:b.name});
   if(!run.corridor)legs.push({key:run.key,from:b.name,to:a.name});
   stops.push({city,name:b.name});
   if(runs.length>1&&!run.corridor)stops.push({city,name:hub});
  }
  if(runs[0].corridor){
   for(const leg of legs.slice().reverse())legs.push({key:runs.find(r=>r.key===leg.key)?.reverseKey??leg.key,from:leg.to,to:leg.from})
  }
  const entry={city,number,name:number+' 路',hub,stops,legs,query:runs[0].name};
  list.push(entry);numbers.set(city+'|'+number,entry);
  if(runs.length>1)hubs.add(hub);
  for(const leg of legs)byKey.set(leg.key,entry);
 }
 return {list,byKey,numbers,hubs}
}
function continueCityBus(ride,phase,book,pose,verifyGround=null){
 const end=ride.line?.throughTo;
 if(!end||!ride.line.throughVehicle)return;
 const legs=book.byKey.get(ride.key)?.legs;
 if(!legs?.some(l=>l.to===end))return;
 for(let n=0;n<legs.length&&ride.to!==end&&phase>=ride.arrivalPhase;n++){
  const i=legs.findIndex(l=>l.key===ride.key&&l.from===ride.from&&l.to===ride.to);
  if(i<0)return;
  const next=legs[(i+1)%legs.length],bus=pose(next.key,ride.arrivalPhase+1,{vehicleId:ride.line.throughVehicle});
  if(!bus?.stopped||bus.vehicleId!==ride.line.throughVehicle||bus.groundRevision!==ride.serviceRevision||
     bus.route!==next.key||bus.atStop!==ride.to||next.from!==ride.to||bus.nextStop!==next.to||
     !(bus.arrivalPhase>ride.arrivalPhase))return;
  const nextRide={...ride,...next,arrivalPhase:bus.arrivalPhase,line:{...ride.line,route:next.key,path:[next.from,next.to]}};
  if(world63OwnerPlay&&apricotLocal.owns(next.key)){
   if(!Number.isSafeInteger(bus.cycle)||!bus.vehicleId)return false;
   nextRide.vehicleId=bus.vehicleId;nextRide.cycle=bus.cycle;
  }
  if(ride.routeGroundProof){
   const checked=verifyGround?.(nextRide);
   if(!checked?.routeGroundProof)return false;
   nextRide.serviceRevision=checked.serviceRevision;nextRide.routeGroundProof=checked.routeGroundProof;delete nextRide.routeGroundNeedsProof;
  }
  Object.assign(ride,nextRide);
 }
}
if(world63OwnerPlay)for(const line of apricotLines)for(const stop of line.stops){
 if(stop.outerBay){
  if(transportStops.has(stop.name))throw Error('duplicate urban stop '+stop.name);
  transportStops.set(stop.name,stop)
 }
}
const oldBusBook=cityBusBook([federalAvenueBus,campusFederalBus,xuelinBus,silverRightBus,
 ...(world63OwnerPlay?[apricotLines[5],civicFeeder,...apricotLines.filter(l=>l.number!==6)]:[apricotBus,civicFeeder,...apricotShortSpecs]),linkDistrict({runs:qingheSpecs}),...regionalOpening.filter(s=>s.key!==federalAvenueBus.key)]);

const cross=world63OwnerPlay&&national?lazyCrosstown(oldBusBook,transportStops):null;
function cityBusEntry(key){return cross?cross.entry(key):oldBusBook.byKey.get(key)}
function cityBusNumberEntry(city,number){return cross?cross.number(city,number):oldBusBook.numbers.get(city+'|'+number)}
function cityBusHub(name){return cross?cross.hub(name):oldBusBook.hubs.has(name)}
function routeStop(name){return transportStops.has(name)?transportStops.get(name):cross?.station(name)}
function scopedCityBusBook(legs){
 const byKey=new Map(),seen=new Set();
 for(const item of legs){
  const key=typeof item==='string'?item:item?.line?.route;
  const entry=cityBusEntry(key);
  if(entry&&!seen.has(entry)){seen.add(entry);for(const leg of entry.legs)byKey.set(leg.key,entry)}
 }
 return {byKey}
}
function throughCityTrip(services,...args){return throughTrip(scopedCityBusBook(services),services,...args)}
function cityBusDirectory(){
 if(cross)return {cities:cross.cities,forCity:cross.forCity};
 const groups=new Map();
 for(const source of oldBusBook.list){
  const city=source.stops[0].city;
  if(!groups.has(city))groups.set(city,[]);
  groups.get(city).push(source)
 }
 return {cities:[...groups.keys()],forCity:city=>groups.get(city)??[]}
}
let finderLine=null;
function availableBusServices(){
 return cross?[...apricotLocal.services(world),...cross.services(x,y,finderLine)]:
  [...silverService.services(),...regionalBus.finderServices(world),...campusFederalValidation.finderServices(world)]
}
// Underground station study areas anchored to existing verified transfer platforms.
const busTerminals=new Set(["远洋船埠", "灯船工坊", "港西工坊", "白沙工坊", "海门渔市", "海门滨江", "松溪田园", "鹿鸣田园", "溪谷田园", "丰泽山居", "丰泽学苑", "白溪溪谷", "锦田水街", "锦田圩田", "稻香粮市", "鹤湾原野", "白麦田居", "鹭溪农庄", "白麦农庄", "鹭溪新镇", "滨晓滨园", "石堤湾区", "清浪湾区", "贝洲湾区", "观澜金街", "贝洲会展", "晴港云城", "蓝汀码头", "青屿湾航区", "东堤秋田", "青屿市柳汀旧坊", "青屿市鹭礁旧坊", "白礁市白沙旧坊", "白礁市紫港学苑", "白礁市白沙花园", "白礁市北花园", "白礁市新花园", "青岚市竹坞商街", "竹川市松垣商街", "竹川市林轩新区", "栖霞市苍竹旧坊", "栖霞市云窝花园", "栖霞市溪岚花园", "岚桥市溪门旧坊", "岚桥市溪门学苑", "岚桥市南垣学苑", "岚桥市岳桥新区", "岚桥市中花园", "晚晴市燕坡学苑", "云岭市鹤桥商街", "云岭市云梁花园", "云岭市松阶花园", "照峰市谷口新区", "照峰市云关新区", "照峰市石壁花园", "鹤关市雁关商街", "鹤关市嶂口商街", "石阶市山口学苑", "石阶市晨峰新区", "石阶市青谷新区", "石阶市新新区", "岑谷市木梯旧坊", "岑谷市新旧坊", "岑谷市中学苑", "镜湖市荷岸旧坊", "澄汀市曲岸学苑", "澄汀市浮桥商街", "澄汀市新商街", "荷城市新学苑", "荷城市长汀新区", "苇岸市中旧坊", "苇岸市棠湾学苑", "苇岸市新学苑", "苇岸市映柳新区", "苇岸市镜南新区", "苇岸市新新区", "青津市望麦学苑", "青津市望麦新区", "青津市新新区", "枫渡市暖洲学苑", "枫渡市新学苑", "枫渡市仓湾新区", "枫渡市青田花园", "禾阳市橘林学苑", "禾阳市中学苑", "禾阳市橘林商街", "禾阳市橘林花园", "禾阳市岚渠花园", "禾阳市新花园", "橘洲市中学苑", "橘洲市中商街", "橘洲市北新区", "北辰市雪杉学苑", "北辰市霜野新区", "北辰市辰门花园", "雪松市桦林旧坊", "雪松市白桦学苑", "雪松市新学苑", "雪松市新商街", "雪松市极昼花园", "灯原市远松商街", "灯原市暖崖商街", "灯原市雁田新区", "寒渡市新旧坊", "松野市菌谷商街", "林海市望木新区", "林海市新新区", "松塘市北栈旧坊", "青木市林关旧坊", "青木市新学苑", "青木市林关商街", "青木市新新区", "青木市林关花园", "林栈市野圃学苑", "林栈市木门学苑", "林栈市铁杉商街", "林栈市雪径新区", "林栈市中新区", "枫原市枫畔旧坊", "枫原市枫畔学苑", "枫原市枫畔花园", "秋原市晨梁学苑", "秋原市炉桥商街", "秋原市炉桥新区", "丹梁市红岸旧坊", "丹梁市纺桥学苑", "丹梁市新学苑", "丹梁市中商街", "丹梁市枫台花园", "禾梁市三梁旧坊", "禾梁市高原门学苑", "禾梁市云田新区", "禾梁市中新区", "禾梁市高原门花园", "禾梁市三梁花园", "远岬市白帆东新区", "雁湾市听岬学苑", "雁湾市晓崖花园", "白帆市灰崖花园", "星崖市新旧坊", "星崖市新花园", "晨港市东晓学苑", "晓港市港苑学苑", "晓港市汐桥学苑", "晓港市晨汐商街", "晓港市新商街", "晓港市港苑新区", "晓港市港苑花园", "渚城市海晨旧坊", "渚城市北汐旧坊", "渚城市临渚旧坊", "渚城市海晨学苑", "渚城市中学苑", "渚城市新学苑", "渚城市海晨新区", "渚城市中新区", "渚城市明港花园", "渚城市新花园", "港桥市迎潮新区", "港桥市迎潮花园", "港桥市新花园", "平汐市新旧坊", "平汐市连汐花园", "西陇市西门学苑", "西陇市沙丘新区", "西陇市丹坡新区", "玉沙市石庭旧坊", "玉沙市白垣学苑", "玉沙市白垣商街", "玉沙市鸣沙新区", "玉沙市白垣新区", "玉沙市石庭花园", "蓝汀工场", "晚晴市新新区", "北辰市雪杉花园", "临潮市新学苑", "港桥市新新区", "枫渡市新花园", "岚桥市溪门商街", "岚桥市南垣商街", "照峰市杉坡花园", "岑谷市新新区", "长堤市松埠旧坊", "灯原市新商街", "灯原市暖崖花园", "灯原市寒浦花园", "稻香田居", "晴港湾区", "晚晴市东晴学苑", "霁川市霁堤商街", "青木市林关学苑", "枫原市丹枫旧坊", "秋原市风田旧坊", "海门铁路", "望岭楼台", "运河作坊", "栖霞市雾台花园", "照峰市杉坡新区", "苇岸市中学苑", "雪松市桦林新区", "灯原市暖崖新区", "林海市清松商街", "港桥市中商街", "石原市古驿新区", "白礁市中花园", "鹤关市新学苑", "禾阳市梧棠花园", "长堤市枫溪旧坊", "清河学园", "潮生铁路", "溪谷湖畔", "鹿鸣山居", "茶岭山居", "溪谷山居", "鹿鸣温泉", "溪谷温泉", "竹泉温泉", "桂洲老城", "桂洲溪谷", "长堤市中学苑", "灯原市远松旧坊", "灯原市灯城旧坊", "西陇市青垣旧坊", "西陇市青垣商街", "杏花旧坊", "朱雀旧坊", "文庙旧坊", "玉泉旧坊", "南书旧坊", "东畴水街", "运河水街", "双湾作坊", "东畴作坊", "锦田作坊", "云帆花市", "望潮花市", "滨晓花市", "鹭浦戏院", "渔浦戏院", "青屿湾海港", "双潮海港", "南礁海港", "蓝汀海港", "鸥湾海港", "望帆盐场", "远滩盐场", "望帆榕荫", "盐浦榕荫", "远滩榕荫", "青屿市中旧坊", "青屿市回潮学苑", "青屿市八帆学苑", "青屿市柳汀学苑", "青屿市中学苑", "青岚市竹坞学苑", "青岚市霞畔学苑", "青岚市晴坡学苑", "青岚市晴坡商街", "竹川市林轩旧坊", "竹川市石涧旧坊", "竹川市木犀旧坊", "竹川市松垣学苑", "竹川市碧桥学苑", "晚晴市棠径旧坊", "晚晴市东晴旧坊", "晚晴市中旧坊", "晚晴市新旧坊", "晚晴市清涧学苑", "云岭市雪脊旧坊", "云岭市云梁旧坊", "云岭市青隘旧坊", "云岭市松阶旧坊", "云岭市高岚学苑", "鹤关市照峰台旧坊", "鹤关市烟谷旧坊", "鹤关市清岑学苑", "鹤关市雁关学苑", "鹤关市烟谷学苑", "镜湖市莲汀旧坊", "镜湖市莲汀学苑", "镜湖市荷岸学苑", "镜湖市白洲学苑", "澄汀市苇岬旧坊", "澄汀市新旧坊", "澄汀市浮桥学苑", "澄汀市湖西学苑", "澄汀市苇岬学苑", "荷城市韵泽旧坊", "荷城市青荷旧坊", "荷城市白荷旧坊", "荷城市新旧坊", "荷城市长汀学苑", "镜浦市石湾旧坊", "镜浦市枕湖旧坊", "镜浦市芷浦旧坊", "镜浦市中旧坊", "镜浦市新旧坊", "霁川市霁堤学苑", "霁川市青渡商街", "霁川市禾畔商街", "霁川市青渡新区", "青津市川堤旧坊", "青津市橘浦旧坊", "青津市高埠旧坊", "青津市新旧坊", "青津市川堤学苑", "长堤市溪口旧坊", "长堤市中旧坊", "长堤市锦堤学苑", "长堤市枫溪学苑", "长堤市溪口学苑", "橘洲市暖埠学苑", "橘洲市晚汀学苑", "橘洲市橘坡商街", "橘洲市暖埠商街", "橘洲市新商街", "寒渡市初霜旧坊", "寒渡市夜桥旧坊", "寒渡市天寒旧坊", "寒渡市松泉学苑", "松野市林栈北旧坊", "松野市菌谷旧坊", "松野市雪园旧坊", "松野市松烟学苑", "松野市杉影学苑", "林海市望木旧坊", "林海市青榆旧坊", "林海市杉岸学苑", "林海市清松学苑", "林海市林坪学苑", "松塘市林腹学苑", "松塘市栈桥学苑", "松塘市新学苑", "松塘市野溪商街", "松塘市栈桥商街", "盏河市青盏旧坊", "盏河市麦梁旧坊", "盏河市丹渠旧坊", "盏河市新旧坊", "盏河市枫塘学苑", "远岬市星礁学苑", "远岬市青澳学苑", "远岬市白帆东学苑", "远岬市星礁商街", "雁湾市横澳旧坊", "雁湾市白浪旧坊", "雁湾市听岬旧坊", "雁湾市新旧坊", "雁湾市乌礁学苑", "白帆市石帆旧坊", "白帆市灰崖旧坊", "白帆市石帆学苑", "白帆市雁浦学苑", "白帆市沙角学苑", "石澳市南岬旧坊", "石澳市中旧坊", "石澳市双澳学苑", "石澳市长浪学苑", "石澳市中学苑", "星崖市圆礁旧坊", "星崖市月湾旧坊", "星崖市中旧坊", "星崖市飞帆学苑", "星崖市北滩学苑", "晨港市东晓旧坊", "晨港市潮桥旧坊", "晨港市白晨旧坊", "晨港市白晨学苑", "临潮市沿潮旧坊", "临潮市桥港旧坊", "临潮市潮市旧坊", "临潮市青岸旧坊", "临潮市沿潮学苑", "平汐市轻舟旧坊", "平汐市北旧坊", "平汐市连汐学苑", "平汐市潮落学苑", "平汐市轻舟学苑", "陇城市云沙旧坊", "陇城市陇坡旧坊", "陇城市玉泉旧坊", "陇城市新旧坊", "陇城市石院学苑", "丹丘市长陇旧坊", "丹丘市中旧坊", "丹丘市陇川学苑", "丹丘市泉关学苑", "丹丘市西垣学苑", "石原市古驿学苑", "石原市中学苑", "石原市新学苑", "石原市枕沙商街", "石原市古驿商街"]);
const metroReserves=new Set(['清河北苑','灯船船埠','鹿鸣湖畔','丰泽老城','荷城市韵泽旧坊','寒渡市夜桥旧坊']);
function busNumber(line){
 return cityBusEntry(line.route)?.name??line.label??line.name
}
function numberedService(leg){
 const entry=cityBusEntry(leg.line.route);
 if(!entry)return leg;
 const name=entry.name;
 return {...leg,line:{...leg.line,name,label:name}}
}
function numberedQuery(term){
 const m=/^(.*?)([1-9][0-9]*)路?$/u.exec(term);
 if(!m)return null;
 const city=m[1]?cityNames.indexOf(m[1]):nearestSeat(x,y);
 return cityBusNumberEntry(city,m[2])
}

regionalPending.push(...existingRegional.pending);
const regionalBus=regionalCityBuses({specs:regionalOpening,cityName:city=>cityNames[city]});
if(world63OwnerPlay)registerRegionalStops(transportStops,[...regionalRoutes,campusFederalBus,xuelinBus]);
function silverApproachContext(control){
 return {world,scope:society?.visualReturnScope(),control,x,y,now:performance.now(),
  valid:!!(world63OwnerPlay&&modal.open&&control?.isConnected&&$('rides').contains(control)&&
   near()==='bus'&&society?.live()&&society.roadClockPaused()===false&&!document.hidden&&!paused(false,modal)&&!path.length&&!indoor()&&!car&&!cab&&!cycleRide&&
   !passage&&!bridgeRide&&!silverRide&&!coastRide&&!busWait&&!autoTrip&&!inDetention())}
}
function silverApproachNotice(text,control,label='步行到4 路新站位'){
 if(modal.open&&control?.isConnected&&$('rides').contains(control)){
  $('body').textContent=text;control.textContent=label
 }
}
function requestSilverApproach(control){
 if(silverCurbWait.current()?.control===control){
  silverCurbWait.cancel();silverApproachNotice('已取消等待，人物留在原地。',control);return
 }
 if(!silverCurbWait.arm(silverApproachContext(control))){
  silverApproachNotice('正式世界或旧站位置尚未确认，人物留在原地。',control);return
 }
 getSilverRightRoute();
 silverApproachNotice('正在核验北街南侧站位。核验通过后自动开始步行，尚未上车。',control,'取消等候站位核验');
 updateSilverApproachWait()
}
function updateSilverApproachWait(){
 const control=silverCurbWait.current()?.control;
 if(!control)return;
 const context=silverApproachContext(control),state=silverRightSurvey.state(world);
 const berth=context.valid&&state==='operating'?silverRightPlatform('银杏路'):null;
 const outcome=silverCurbWait.tick({...context,state,berth});
 if(!outcome)return;
 if(outcome.kind==='walk'){
  modal.close();return startAutoWalk({...outcome.berth,name:'4 路 · 北街南侧'},true)
 }
 const message={invalid:'当前场景或角色已变更，已取消自动步行。',unavailable:'北街南侧暂没有可用站位。未开始步行，请使用其他出行选项。',
  timeout:'暂未完成北街南侧站位核验。人物留在原地，可重试。'}[outcome.kind];
 silverApproachNotice(message,control)
}
function getApricotRoute(){return apricotSix.request(world)}
function getSilverRightRoute(){return silverRightSurvey.request(world)}
function silverRightPlatform(name){
 const route=getSilverRightRoute(),i=route?.stations.findIndex(q=>q.name===name);
 if(i!==0&&i!==1)return null;
 const bus=silverRightRunAt(i?9000+route.legs[0].travel+.01:1,route);
 const p=streetBusStandingPoint(bus);
 if(!p||!walkable(p.x,p.y,0))return null;
 return {...p,id:'silver-right:'+name,tile:world.at(p.x,p.y),checkpoint:null}
}
const silverLine={...transportLines.find(l=>l.name==='银杏 1 路'),name:'银杏 1 路',label:'银杏路公交',mode:'公交',route:'silver-bus:01',path:[...silverBusStops]};
const civicLine={name:civicFeeder.name,label:civicFeeder.name,mode:'公交',route:civicFeeder.key,path:civicFeeder.stops.map(p=>p.name)};
const apricotLine={...transportLines.find(l=>l.name===apricotBus.name),name:apricotBus.name,label:apricotBus.name,mode:'公交',route:apricotBus.key,path:apricotBus.stops.map(q=>q.name)};
const busHud=document.createElement('aside');
busHud.id='silverBusHud';busHud.hidden=true;
const busCaption=document.createElement('span');busCaption.setAttribute('aria-live','polite');
const busBoard=button('上车',()=>enterSilverBus());
const busCancel=button('取消出行',()=>{if(!cancelAutoTrip()){busWait=null;busHud.hidden=true}});
const busLastWalk=button('查找剩余步行路线',()=>{
 if(autoTrip?.state!=='paused-at-stop')return;
 autoTrip.state='resume-connector';busLastWalk.hidden=true;
 busCaption.textContent='正在重新核对本站实际步行路线。';
});busLastWalk.hidden=true;
busHud.append(busCaption,busBoard,busLastWalk,busCancel);
worldViewport.append(busHud);
const federalBoardPrompt=button('本站选线',openManualBusMenu);
let nextStationCheck=0;
federalBoardPrompt.id='federalBusPrompt';federalBoardPrompt.hidden=true;
if(world63OwnerPlay){
 const transitDock=document.createElement('aside'),main=worldViewport.closest('main');
 if(main){
  transitDock.id='world63TransitDock';transitDock.setAttribute('aria-label','当前公交');
  main.before(transitDock);
 }
 const compactTransit=matchMedia('(max-width:680px), (pointer:coarse) and (orientation:landscape) and (max-height:500px)');
 const placeTransitHud=()=>{
  const mobile=!!main&&compactTransit.matches&&document.fullscreenElement!==worldViewport;
  const focus=document.activeElement;
  const busParent=mobile?transitDock:worldViewport,promptParent=mobile?transitDock:$('orderHud');
  const restore=(busHud.parentElement!==busParent&&busHud.contains(focus))||
   (federalBoardPrompt.parentElement!==promptParent&&focus===federalBoardPrompt);
  if(busHud.parentElement!==busParent)busParent.append(busHud);
  if(federalBoardPrompt.parentElement!==promptParent)promptParent.append(federalBoardPrompt);
  if(restore)focus.focus({preventScroll:true});
 };
 placeTransitHud();
 compactTransit.addEventListener('change',placeTransitHud);
 document.addEventListener('fullscreenchange',placeTransitHud);
}
function federalServices(){
 if(cross&&!silverRide)return [];
 return [...regionalBus.services(world).filter(q=>q.line.route===federalAvenueBus.key),...campusFederalValidation.services(world),...xuelinValidation.services(world)]
}
function operatingSurveyedCurbs(){
 return federalServices().map(q=>routeStop(q.from)).filter(q=>q?.busCurb)
}
function stationWaitText(leg,t){
 if(!Number.isFinite(t)||society?.boardingIssue())return '';
 const next=(leg.route===silverRightBus.key&&world63OwnerPlay?silverRightNextArrival(t,getSilverRightRoute(),leg.from):null)??
  (leg.route===apricotBus.key?apricotBusNextArrival(t,getApricotRoute(),leg.from):null)??
  (leg.route===civicFeeder.key?civicValidation.nextArrival(world,t,leg.from):null)??
  cross?.next(t,leg.route,leg.from)??apricotLocal.nextArrival(world,t,leg.route,leg.from)??qingheBus.nextArrival(world,t,leg.route,leg.from)??regionalBus.nextArrival(world,t,leg.route,leg.from)??campusFederalValidation.nextArrival(world,t,leg.route,leg.from)??xuelinValidation.nextArrival(world,t,leg.route,leg.from);
 const remaining=next!=null&&next>t?Math.ceil((next-t)/1000):0;
 return remaining?' · 预计等候 '+(remaining>=60?Math.floor(remaining/60)+' 分 '+remaining%60+' 秒':remaining+' 秒')+'（现实时间）':next===t?' · 已到站':'';
}
function busSignText(bus,lineNames){
 const name=lineNames.get(bus.route)||bus.name;
 return name?name.replace(/\s+/g,''):'非载客';
}
function busCompanion(bus,mobility){
 if(!bus)return '';
 const id=bus.vehicleId??bus.route;
 if(mobility?.onboard?.some(p=>p.vehicle===id&&p.stop===bus.nextStop))return ' · 有乘客同行';
 const action=mobility?.people?.find(p=>p.vehicle===id&&['上车','下车'].includes(p.travel));
 return action?' · 乘客正在'+action.travel:'';
}
function clearBusLabel(y,x,w,h,occupied){
 for(;;){
  const hit=occupied.find(b=>Math.abs(x-b.x)<w+b.w+4&&Math.abs(y-b.y)<h+b.h+4);
  if(!hit)return y;
  y=hit.y-hit.h-h-5;
 }
}
let signCache=null;
function drawBusSigns(c,view,zoom,markerLift=null){
 const now=performance.now(),revision=world.busGroundRevision?.();
 // The renderer only paints signs inside this visible envelope. Keep a
 // 400-unit look-ahead so normal walking will not force a rebuild each frame;
 // a pan, rotation or zoom which escapes the envelope invalidates it.
 const visible={left:view.left-100,right:view.right+100,top:view.top-100,bottom:view.bottom+220};
 const within=(box,p)=>p.x>=box.left&&p.x<=box.right&&p.y>=box.top&&p.y<=box.bottom;
 const covers=box=>box&&visible.left>=box.left&&visible.right<=box.right&&visible.top>=box.top&&visible.bottom<=box.bottom;
 if(!signCache||signCache.world!==world||signCache.rev!==revision||now>=signCache.until||
    Math.hypot(x-signCache.x,y-signCache.y)>400||!covers(signCache.coverage)){
  const coverage={left:visible.left-400,right:visible.right+400,top:visible.top-400,bottom:visible.bottom+400};
  const stops=new Map(),lines=new Map(),seen=new Set();
  for(const {from,line} of silverService.services()){
   lines.set(line.route,busNumber(line));
   if(seen.has(from))continue;
   seen.add(from);
   const station=routeStop(from);
   if(station&&(Math.abs(station.i-column(x))>12||Math.abs(station.j-row(y))>12))continue;
   // A national crosstown platform uses this exact surveyed point in
   // transitPlatformPoint. Off-screen points cannot emit a sign; avoid
   // loading their tiles and checking walkability on every 500 ms refresh.
   // All other platform types retain their original resolution.
   if(station?.crosstown&&cross){
    const point=cross.point(station);
    if(Number.isFinite(point?.x)&&Number.isFinite(point?.y)&&!within(coverage,point))continue;
   }
   const p=transitPlatformPoint(station,'公交');
   if(p)stops.set(from,{x:p.x,y:p.y});
  }
  signCache={world,rev:revision,x,y,until:now+500,coverage,stops,lines};
 }
 const {stops,lines}=signCache;
 const occupied=[],angle=c.orbit||0,cs=Math.cos(angle),sn=Math.sin(angle);
 const projected=p=>({x:p.x*cs-p.y*sn,y:(p.x*sn+p.y*cs)*(angle&&!c.flatOrbit?groundPitch:1)});
 if(markerLift!==null){
  const marker=projected({x,y});
  occupied.push({x:marker.x,y:marker.y-markerLift,w:13,h:13});
 }
 for(const bus of renderedBuses.values()){
  const door=streetBusStandingPoint(bus);
  if(door){
   const p=projected(door);
   occupied.push({x:p.x,y:p.y-44,w:25,h:10});
  }
 }
 const plate=(p,label,station)=>{
  if(p.x<view.left-100||p.x>view.right+100||p.y<view.top-100||p.y>view.bottom+220)return;
  c.save();c.translate(p.x,p.y);stand(c);
  const pos=projected(p),cx=pos.x+(station?40:0);
  const size=clamp(1/zoom,.8,1.65);
  c.font='bold 14px system-ui';c.textAlign='center';c.textBaseline='middle';
  const width=Math.min(218,Math.ceil(c.measureText(label).width)+20);
  const w=width*size/2,h=12*size;
  const cy=clearBusLabel(pos.y-(station?122:96),cx,w,h,occupied);
  occupied.push({x:cx,y:cy,w,h});
  c.translate(cx-pos.x,cy-pos.y);c.scale(size,size);
  c.fillStyle=station?'#f9edc7':'#102d32';c.strokeStyle=station?'#18594f':'#ffce65';c.lineWidth=1.5;
  if(station){
   let end=cy+60;
   for(const b of occupied){
    if(b.y>cy&&Math.abs(cx-b.x)<b.w+2)end=Math.min(end,b.y-b.h-3);
   }
   if(end>cy+h){c.beginPath();c.moveTo(0,11);c.lineTo(0,(end-cy)/size);c.stroke()}
  }
  c.beginPath();c.roundRect(-width/2,-12,width,24,station?4:7);c.fill();c.stroke();
  c.fillStyle=station?'#134a41':'#ffdf7c';c.fillText(label,0,1,width-12);
  c.restore();
 };
 for(const bus of renderedBuses.values())plate(bus,cityBusEntry(bus.route)?.name.replace(' ','')??busSignText(bus,lines),false);
 for(const [name,p] of stops)plate(p,name+(busTerminals.has(name)?' · 公交场站':metroReserves.has(name)?' · 地铁预留':cityBusHub(name)?' · 首末站':''),true);
}
function manualBusChoices(){
 if(!world63OwnerPlay||!world||busWait||silverRide||coastRide||autoTrip||path.length||
    indoor()||car||cab||cycleRide||passage||bridgeRide||!society?.live()||paused())return [];
 const stopsHere=new Map(),choices=new Map();
 for(const leg of silverService.manual?.()??silverService.services()){
  if(!stopsHere.has(leg.from))stopsHere.set(leg.from,arrivedAtTransitPlatform(routeStop(leg.from),'公交'));
  if(stopsHere.get(leg.from)&&leg.from!==leg.to&&leg.line.route)
   choices.set(JSON.stringify([leg.from,leg.line.route,leg.throughTo??leg.to]),leg);
 }
 return [...choices.values()]
}
function openManualBusMenu(){
 const legs=manualBusChoices();
 if(!legs.length)return tell('请站在运营中的公交站牌旁。');
 clearInput();
 const shared=legs.every(q=>q.from===legs[0].from);
 $('title').textContent=shared?legs[0].from:'附近公交站牌';
 $('body').textContent='选一条线路候车。实车停稳开门后，点「上车」。到所选站点会自动下车。';
 $('visit').hidden=true;$('visit').removeAttribute('href');
 const rows=legs.map(leg=>{
  const info=cross?.journey(leg.line.route,leg.throughTo??leg.to)??apricotLocal.journey?.(world,leg.line.route,leg.from,leg.throughTo??leg.to);
  const distance=info?' · '+(info.metres/1000).toFixed(2)+' 公里 · '+info.count+' 站 · 约 '+Math.ceil(info.seconds/60)+' 分钟':'';
  const label=leg.line.name+' · '+(shared?'':leg.from+' → ')+(leg.throughTo?'经 '+leg.to+' · 同车到 '+leg.throughTo:'开往 '+leg.to)+distance;
  const row=button(label,()=>{
   modal.close();
   const current=manualBusChoices().find(q=>q.from===leg.from&&q.to===leg.to&&q.line.route===leg.line.route&&q.throughTo===leg.throughTo);
   if(!current||!silverService.wait(current))tell('本站或班次已变化，请重新选线。');
  });
  row.style.gridColumn='1 / -1';
  return {row,label,route:leg.line.route,from:leg.from}
 });
 const refreshTimes=()=>{
  const now=society.trafficTime();
  for(const item of rows){
   const text=item.label+stationWaitText(item,now);
   if(item.row.textContent!==text)item.row.textContent=text;
  }
 };
 refreshTimes();
 const timer=setInterval(refreshTimes,1000);
 modal.addEventListener('close',()=>clearInterval(timer),{once:true});
 $('rides').replaceChildren(...rows.map(item=>item.row),button('暂不乘车',()=>modal.close()));
 modal.showModal()
}
function updateStationPrompt(){
 if(busWait||silverRide||autoTrip||path.length){federalBoardPrompt.hidden=true;nextStationCheck=0;return}
 const now=performance.now();
 if(now<nextStationCheck)return;
 nextStationCheck=now+300;
 const choices=manualBusChoices();
 federalBoardPrompt.hidden=!choices.length;
 if(choices.length){
  const name=choices[0].from+' · 本站选线（'+new Set(choices.map(l=>l.line.name)).size+'）';
  if(federalBoardPrompt.textContent!==name)federalBoardPrompt.textContent=name;
 }
}
function silverPlatformInteraction(k){
 if(cross)return null;
 if(!world63OwnerPlay||!world||!silverRightSurvey.relevant(x,y)||path.length||indoor()||car||cab||cycleRide||
    passage||bridgeRide||silverRide||coastRide||inDetention()||paused())return null;
 const tile=world.at(x,y);
 if(k&&k!=='stop'+tile?.key)return null; // preserve other existing doorstep actions
 const names=silverRightStationAt(world,getSilverRightRoute(),x,y);
 return names&&{...names,line:silverLine}
}
function silverPoints(){
 if(silverPlatforms)return silverPlatforms;
 const platforms=silverBusStops.map(n=>transitPlatformPoint(routeStop(n),'公交'));
 if(platforms.some(p=>!p))return null;
 return silverPlatforms=platforms.map(p=>({x:p.x,y:p.tile.y+280+(p.tile.dy||0)+(p.y<p.tile.y+280+(p.tile.dy||0)?-24:24),doorY:p.y}));
}
function silverTraffic(key,phase=society?.trafficTime(),selection=null){
 if(cross?.owns(key))return cross.at(world,phase,key);
 if(key===apricotBus.key)return !world63OwnerPlay||silverRide?.key===key?apricotBusAt(phase,getApricotRoute()):null;
 if(world63OwnerPlay&&previousApricot.owns(key))return silverRide&&previousApricot.owns(silverRide.key)?previousApricot.at(world,phase,key):null;
 if(world63OwnerPlay&&retiredApricot.owns(key))return silverRide?.key===key?retiredApricot.at(world,phase,key):null;
 if(key===civicFeeder.key)return civicValidation.at(world,phase);
 if(key===campusFederalBus.key)return campusFederalValidation.at(world,phase,key);
 if(key===xuelinBus.key)return xuelinValidation.at(world,phase,key);
 if(apricotLocal.owns(key)){
  if(!world63OwnerPlay)return apricotLocal.at(world,phase,key);
  const rendered=busWait?.route===key?renderedBuses.get(key):null;
  const wanted=selection??(silverRide?.key===key?{ride:silverRide}:rendered?.stopped&&rendered.atStop===busWait?.from&&rendered.nextStop===busWait?.to?{rendered}:null);
  return apricotLocal.at(world,phase,key,wanted);
 }
 if(key&&key!==silverLine.route)return qingheBus.at(world,phase,key)??regionalBus.at(world,phase,key);
 return world63OwnerPlay?silverRightRunAt(phase,getSilverRightRoute(),key):silverBusAt(phase,silverPoints(),key);
}
function canEnterSilver(bus,queue=busWait){
 const rendered=renderedBuses.get(bus?.route);
 return !document.hidden&&!silverRide&&!!queue&&!!bus&&society?.live()===true&&!society.boardingIssue()&&
  !paused()&&!car&&!cab&&!cycleRide&&!passage&&!indoor()&&!inDetention()&&
  bus?.route===queue.route&&bus.atStop===queue.from&&bus.nextStop===queue.to&&
  arrivedAtTransitPlatform(routeStop(queue.from),'公交')&&
  visibleStreetBusBoarding(bus,rendered,x,y,{walkable,bodies:roadBodies});
}
// The reviewed map has a real link journey owner. A legacy bus/tram tap
// is only an intent: never create silverRide or streetTramRide in parallel.
// Existing local trips already in flight keep their old recovery path.
let reviewedSurfaceOpening=null;
function startReviewedSurfaceTransport(intent){
 if(!rebuilt)return false;
 if(document.hidden)return false;
 if(reviewedSurfaceOpening)return true;
 if(silverRide||streetTramRide||car||cab||cycleRide||coastRide||trainRide||passage||bridgeRide||roadTrip||indoor()||
    rebuilt.session.scene()!=='street'||rebuilt.session.locked()||rebuilt.active()){
  tell('请先结束或核对当前正式行程，再选择公共交通。');return true
 }
 const scope=society?.visualReturnScope();
 if(!scope||scope!==rebuilt.session.scope||society.sessionRejected()){tell('当前角色行程尚未核对，请稍后再试。');return true}
 const trip=autoTrip,leg=trip?.leg;
 const continueTrip=!!(trip&&!trip.manual&&intent.mode==='bus'&&leg?.line?.route===intent.service&&
   leg.from===intent.from&&leg.to===intent.to&&trip.scope===scope);
 const ticket={...intent};reviewedSurfaceOpening=ticket;
 // Callers such as updateAutoTrip still finish their synchronous wait
 // state update. Disconnect only the old route's local automation after it.
 Promise.resolve().then(async()=>{
  try{
   if(reviewedSurfaceOpening!==ticket||scope!==society?.visualReturnScope()||document.hidden||
      silverRide||streetTramRide||car||cab||cycleRide||coastRide||trainRide||passage||bridgeRide||roadTrip||indoor())return;
   if(autoTrip===trip){autoTrip=null;delete canvas.dataset.autoTrip;}
   busWait=null;busHud.hidden=true;busLastWalk.hidden=true;
   closeNavDialogs();stop();clearInput();transitGuide?.cancel();closePerspective();
   const opened=await rebuilt.publicTransport(ticket,arrival=>{
    if(!continueTrip||autoTrip||scope!==society?.visualReturnScope()||rebuilt.session.scope!==scope||
       arrival.mode!=='bus'||arrival.service!==intent.service||arrival.from!==leg.from||arrival.to!==leg.to||
       !Array.isArray(arrival.point)||Math.hypot(x-arrival.point[0],y-arrival.point[1])>.01||
       trip.legs?.[trip.index]?.to!==arrival.to||trip.legs[trip.index].from!==arrival.from||trip.legs[trip.index].line?.route!==arrival.service)return;
    // Only the formal owner acknowledged this exact destination. Continue
    // the original remaining route from its real, committed new foot.
    autoTrip={...trip,index:trip.index+1,state:'resume-connector',
      actualAlight:{name:arrival.to,x:arrival.point[0],y:arrival.point[1]}};
   },continueTrip?trip.destination:null);
   if(!opened)tell('原站点或正式班次暂未核对，人物留在当前已确认位置。请重新选择线路。');
  }catch{tell('正式公交或电车暂未同步，人物留在当前已确认位置。')}
  finally{if(reviewedSurfaceOpening===ticket)reviewedSurfaceOpening=null}
 });
 return true;
}
function enterSilverBus(){
 if(rebuilt){
  if(!busWait||silverRide)return false;
  const automatic=!!(autoTrip&&!autoTrip.manual);
  return startReviewedSurfaceTransport({mode:'bus',service:busWait.route,from:busWait.from,
    to:automatic?busWait.to:busWait.line?.throughTo??busWait.to,
    ...(!automatic&&busWait.line?.throughTo&&busWait.line.throughTo!==busWait.to?{via:busWait.to}:{})});
 }
 const phase=society?.trafficTime(),bus=silverTraffic(busWait?.route,phase);
 const scope=society?.visualReturnScope();
 if(!canEnterSilver(bus)||busSeatScope(scope,scope,society?.sessionRejected())!=='same')return false;
 rememberStreetView(true);
 const apricotStamp=bus.route===apricotBus.key?stampApricotBoarding({
  phase,route:getApricotRoute(),from:busWait.from,to:busWait.to,
  observed:renderedBuses.get(bus.route)
 }):null;
 if(bus.route===apricotBus.key&&!apricotStamp)return false;
 silverRide={runAfterRide:running===true,key:bus.route,to:busWait.to,from:busWait.from,line:busWait.line.throughTo?{...busWait.line,throughVehicle:bus.vehicleId}:busWait.line,
  arrivalPhase:bus.arrivalPhase??apricotStamp?.arrivalPhase,serviceRevision:bus.groundRevision,apricotStamp,
  ...(cross?.owns(bus.route)||world63OwnerPlay&&(apricotLocal.owns(bus.route)||bus.route===civicFeeder.key)?{vehicleId:bus.vehicleId,cycle:bus.cycle,boardedPhase:phase}:{}),
  ...(world63OwnerPlay&&bus.route===silverRightBus.key?{silverStop:true,silverGeometry:getSilverRightRoute(),boardedPhase:phase}:{}),
  scope,lastPhase:phase,wallAt:Date.now()};
 if(autoTrip?.state==='wait')autoTrip.state='ride';busWait=null;transitGuide?.cancel();
 canvas.dataset.passenger='公交';canvas.dataset.busVehicle=bus.vehicleId??bus.route;canvas.dataset.busRoute=bus.route;
  persistBoardedRide(sessionStorage,scope,silverRide,autoTrip);
 closeNavDialogs();
 stop();clearInput();setWaypoint(null);closePerspective();
 tell('已上 '+silverRide.line.label+'，正随实车前往 '+(silverRide.line.throughTo??silverRide.to)+'。');return true;
}
// Android can suspend this document longer than a stop's dwell window.
 // Re-read the signed world clock before resuming this locally accepted seat.
 function refreshBoardedBusClock(){
  const ride=silverRide;
  if(!ride||ride.scopeChanged||ride.refreshing||performance.now()<(ride.nextClockRead??0))return;
  const epoch=ride.resumeEpoch;
  ride.refreshing=true;
  society?.refreshResidents().then(sample=>{
   if(ride!==silverRide||document.hidden||epoch!==ride.resumeEpoch)return;
   const identity=busSeatScope(ride.scope,sample?.visualReturnScope,society?.sessionRejected());
   if(identity==='changed')ride.scopeChanged=true;
   if(identity!=='same'||sample.visualReturnScope!==society?.visualReturnScope())return;
   const phase=confirmedBusResumePhase({before:ride.lastPhase,wallBefore:ride.wallAt,
    sample:sample?.trafficClock,wallAfter:Date.now()});
   if(sample?.me&&sample.paused===false&&sample.trafficClock?.paused===false&&phase!==null&&(!ride.apricotStamp||phase>=ride.apricotStamp.boardedPhase)){
    ride.waitingClock=false;
    // A valid time sample alone does not verify a road or a vehicle.
    // Chromium can drop a queued RAF during a Page freeze. Complete the
    // same existing ride from this verified sample before scheduling paint.
    updateSilverBus(phase);
    if(silverRide===ride&&!ride.waitingClock&&!ride.groundBlocked)
     tell('已恢复 '+busNumber(ride.line)+'，前往 '+(ride.line.throughTo??ride.to)+'。');
    resumeMainFrame()
   }
  }).finally(()=>{
   ride.refreshing=false;ride.nextClockRead=performance.now()+1500;
   // Android can lose the paint callback while networking recovers.
   // Retry independently of rendering; no new proof means no seat motion.
   armBusClockRetry(ride,{current:()=>silverRide,hidden:()=>document.hidden,retry:refreshBoardedBusClock,
    schedule:setTimeout,cancel:clearTimeout});
  })
 }
 // A restored document may have missed visibilitychange entirely. Every
 // browser suspension boundary invalidates only the pending clock read,
 // not the accepted seat, itinerary or original arrival checkpoint.
 function invalidateBoardedBusRead(){
  if(!silverRide)return false;
  clearTimeout(silverRide.clockRetry);silverRide.clockRetry=null;
  silverRide.resumeEpoch=(silverRide.resumeEpoch??0)+1;
  silverRide.waitingClock=true;
  return true
 }
 document.addEventListener('visibilitychange',()=>{
  if(!silverRide)return;
  persistBoardedRide(sessionStorage,silverRide.scope,silverRide,autoTrip);
  invalidateBoardedBusRead();
  if(document.hidden)return;
  silverRide.nextClockRead=0;resumeMainFrame();refreshBoardedBusClock();updateSilverBus();
 });
 document.addEventListener('freeze',invalidateBoardedBusRead);
 addEventListener('pageshow',e=>{
  if(e.persisted&&invalidateBoardedBusRead()){
   silverRide.nextClockRead=0;resumeMainFrame();refreshBoardedBusClock();updateSilverBus()
  }
 });
 addEventListener('pagehide',()=>{
  if(!silverRide)return;
  persistBoardedRide(sessionStorage,silverRide.scope,silverRide,autoTrip);
  invalidateBoardedBusRead()
 });
function updateSilverBus(confirmedPhase=null){
 if(world63OwnerPlay)updateStationPrompt();
 if(!silverRide&&!busWait)return;
 const label=s=>{if(busCaption.textContent!==s)busCaption.textContent=s};
 if(silverRide){
  let phase=confirmedPhase??society?.trafficTime();
  let bus=silverTraffic(silverRide.key,phase);
  busCancel.hidden=true;busBoard.hidden=true;
  const identity=busSeatScope(silverRide.scope,society?.visualReturnScope(),society?.sessionRejected());
  if(silverRide.scopeChanged||identity==='changed'){
   silverRide.scopeChanged=silverRide.waitingClock=true;
   label('当前角色或世界已变更，暂不恢复旧乘车状态。');return
  }
  // Never consume a discontinuity in repeated two-second increments.
  // A suspended page may miss visibilitychange or receive an old reply.
  const gap=Date.now()-silverRide.wallAt;
  if(confirmedPhase===null&&(identity==='pending'||document.hidden||gap<0||gap>2500||
     !Number.isFinite(phase)||phase>silverRide.lastPhase+gap+2000||society?.roadClockPaused()!==false)){
   silverRide.waitingClock=true
  }
  if(silverRide.waitingClock){
   label(silverRide.groundBlocked?'原公交班次地面暂无法核验，正核对正式时钟。':'正在核对正式时钟与下车站。');
   if(!document.hidden)refreshBoardedBusClock();
   return
  }
  const held=rideClockPhase({lastPhase:silverRide.lastPhase,trafficPhase:society?.trafficTime(),
   confirmedPhase,wallBefore:silverRide.wallAt,wallAfter:Date.now()});
  if(!Number.isFinite(held)){silverRide.waitingClock=true;return}
  phase=held;
  const civicRide=world63OwnerPlay&&silverRide.key===civicFeeder.key;
  const civicRun=civicRide?civicFeederRideProof(silverRide,civicValidation.compiled(world),phase):null;
  if(civicRide&&!civicRun){
   silverRide.groundBlocked=true;
   label('原市政厅接驳班次或实际到站点暂无法核验，保留乘车状态。');return
  }
  if(civicRun){silverRide.groundBlocked=false;silverRide.cycle=civicRun.cycle}
  const stamp=society?.npcWorldTime?.(),events=society?.tradeSnapshot?.()?.associations?.events;
  const crosstownRideClosures=cross?.owns(silverRide.key)?(Number.isFinite(stamp)&&Array.isArray(events)?
   events.map(event=>assemblyBounds(event,stamp)).filter(Boolean):null):[];
  if(cross?.owns(silverRide.key)){
   const identity=cross.rideIdentity(world,silverRide,crosstownRideClosures);
   if(!identity){
    delete canvas.dataset.busVehicle;delete canvas.dataset.busPhase;
    silverRide.groundBlocked=true;
    label('原公交班次地面暂无法核验，不会换乘其他车辆。');return
   }
   silverRide.groundBlocked=false;
   // Recover legacy saves from the original exact arrival stamp, never from
   // whichever bus happens to be passing this segment after a refresh.
   silverRide.vehicleId=identity.vehicleId;silverRide.cycle=identity.cycle;
   if(identity.routeGroundProof){silverRide.serviceRevision=identity.serviceRevision;silverRide.routeGroundProof=identity.routeGroundProof;delete silverRide.routeGroundNeedsProof}
  }
  if(world63OwnerPlay&&apricotLocal.owns(silverRide.key)){
   apricotLocal.reconcile(world,silverRide);
   const original=apricotLocal.rideIdentity(world,silverRide);
   if(!original){
    delete canvas.dataset.busVehicle;delete canvas.dataset.busPhase;
    silverRide.groundBlocked=true;
    label('原公交班次尚无法核验，不会跳站或替换车辆。');return
   }
   silverRide.vehicleId=original.vehicleId;silverRide.cycle=original.cycle;silverRide.groundBlocked=false;
  }
  if(silverRide.line.throughTo){
   const before=silverRide.key;
   if(silverRide.awaitingPoseUntil>performance.now()&&!bus&&silverService.localState(before)==='validating'){
    label('正在恢复沿途班次。');return
   }
   const groundContinuation=continueCityBus(silverRide,phase,previousApricot.owns(silverRide.key)?cityBusBook(previousLines):cityBusEntry(silverRide.key)?scopedCityBusBook([silverRide.key]):oldBusBook,silverTraffic,
    next=>cross?.owns(next.key)?cross.rideIdentity(world,next,crosstownRideClosures):null);
   if(before!==silverRide.key&&autoTrip?.state==='ride'){
    const i=autoTrip.legs.findIndex((l,n)=>n>autoTrip.index&&l.line.route===silverRide.key&&l.from===silverRide.from&&l.to===silverRide.to);
    if(i>=0){autoTrip.index=i;autoTrip.leg=autoTrip.legs[i]}
   }
   canvas.dataset.busRoute=silverRide.key;
   if(groundContinuation===false){
    silverRide.groundBlocked=true;
    // Verified wall/traffic time is not a position or an arrival proof.
    // Keep the exact last verified leg; no skipped or substituted vehicle.
    silverRide.lastPhase=phase;silverRide.wallAt=Date.now();
    persistBoardedRide(sessionStorage,silverRide.scope,silverRide,autoTrip);
    label('沿途原公交班次地面暂无法核验，不会跳站或换车。');return
   }
  }
  if(cross?.owns(silverRide.key)){
   const identity=cross.rideIdentity(world,silverRide,crosstownRideClosures);
   if(!identity){
    delete canvas.dataset.busVehicle;delete canvas.dataset.busPhase;
    silverRide.groundBlocked=true;
    label('沿途原班次地面暂无法核验，不会换乘其他车辆。');return
   }
   if(identity.routeGroundProof){silverRide.serviceRevision=identity.serviceRevision;silverRide.routeGroundProof=identity.routeGroundProof;delete silverRide.routeGroundNeedsProof}
   bus=cross.rideAt(world,phase,silverRide,crosstownRideClosures);
  }else bus=silverTraffic(silverRide.key,phase);
  if(civicRun&&!civicRun.arrived&&(!bus||bus.cycle!==civicRun.cycle)){
   label('正在核对原市政厅接驳车辆，不会替换班次。');return
  }
  silverRide.lastPhase=phase;silverRide.wallAt=Date.now();
  persistBoardedRide(sessionStorage,silverRide.scope,silverRide,autoTrip);
  if(previousApricot.pendingRoute(world,silverRide.key)||apricotLocal.pendingRoute(world,silverRide.key)||retiredApricot.pendingRoute(world,silverRide.key)){
   if(world63OwnerPlay&&apricotLocal.owns(silverRide.key))scheduleQueueSurvey(silverRide,true);
   label('正在核对乘车线路。');return
  }
  const continued=silverRide.apricotStamp&&apricotBoardingState(silverRide.apricotStamp,getApricotRoute(),phase);
  const proof=civicRide?civicRun.curb:cross?.arrived(world,phase,silverRide,crosstownRideClosures)??(silverRide.silverStop?silverRightArrival(silverRide,getSilverRightRoute(),phase):null)??
   (continued?.state==='arrived'?continued.curb:null)??previousApricot.arrived(world,phase,silverRide)??retiredApricot.arrived(world,phase,silverRide)??apricotLocal.arrived(world,phase,silverRide)??qingheBus.arrived(world,phase,silverRide)??regionalBus.arrived(world,phase,silverRide)??campusFederalValidation.arrived(world,phase,silverRide)??xuelinValidation.arrived(world,phase,silverRide);
  const now=phase;
  const civicArrived=!civicRide&&!!bus&&silverRide.key===civicFeeder.key&&Number.isFinite(silverRide.arrivalPhase)&&Number.isFinite(now)&&now>=silverRide.arrivalPhase;
  const alight=civicRide?civicRun.arrived===true&&!!proof:boardedBusShouldAlight({ride:silverRide,phase,proof,bus})||civicArrived;
  if(alight&&silverRide.line?.throughTo&&silverRide.line.throughTo!==silverRide.to){
   label('正在核对原班次，继续乘车到 '+silverRide.line.throughTo+'。');return
  }
  if(alight&&world63OwnerPlay&&(cross?.owns(silverRide.key)||apricotLocal.owns(silverRide.key))&&!proof){
   label('正在核对到站位置。');return
  }
  if(alight){
   const standing=world63OwnerPlay&&silverRide.key===apricotBus.key?apricotSixPlatform(silverRide.to):transitPlatformPoint(routeStop(silverRide.to),'公交');
   const p=boardedAlightPoint({ride:silverRide,proof:world63OwnerPlay&&[silverRightBus.key,apricotBus.key].includes(silverRide.key)?standing:proof,destinationCurb:standing,bus});
   if(!p||!walkable(p.x,p.y)){label('到站下车点暂不可用。');return}
   if(world63OwnerPlay&&occupiedLanding(roadBodies,p.x,p.y)){
    label('站边有车辆，请稍候，等下车位置空出。');return
   }
   [x,y]=[p.x,p.y];
   const stopName=silverRide.to;
   tell('已到 '+stopName+'，已从站边下车。');
   clearBoardedRide(sessionStorage,silverRide.scope);
   if(silverRide.runAfterRide===true)setFootRunning(true);
   silverRide=null;busHud.hidden=true;
   delete canvas.dataset.passenger;delete canvas.dataset.busVehicle;delete canvas.dataset.busRoute;delete canvas.dataset.busPhase;
   stop();destinations();refresh();
   if(autoTrip?.state==='ride'){
    autoTrip.actualAlight={name:stopName,x,y};
    autoTrip.index++;
    autoTrip.state='resume-connector';
   }
   rememberStreetView(true);return;
  }
  // Follow the same ordinary map actor and leave the current seat in place on clock faults.
  if(bus){[x,y]=[bus.x,bus.y];silverRide.awaitingPoseUntil=0;canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
   canvas.dataset.busRoute=bus.route;canvas.dataset.busVehicle=bus.vehicleId??bus.route;
   if((cross?.owns(bus.route)||apricotLocal.owns(bus.route))&&Number.isFinite(now))canvas.dataset.busPhase=now;
  }
  label(busNumber(silverRide.line)+(silverRide.line.throughTo?' · 到 '+silverRide.line.throughTo+' · 下一站 ':' · 前往 ')+silverRide.to+(bus?busCompanion(bus,npcStreetMobility):' · 正在恢复时钟'));
  return;
 }
 const leg=busWait;
 if(!arrivedAtTransitPlatform(routeStop(leg.from),'公交')){
  if(autoTrip)cancelAutoTrip();
  busWait=null;busHud.hidden=true;return;
 }
 const bus=silverTraffic(leg.route),canBoard=canEnterSilver(bus);
 const menuWait=canBoard&&autoTrip?.state==='wait'&&autoTrip.leg===leg.planned&&pocketModalOpen($);
 if(menuWait){busBoard.hidden=true;label('请合上背包或手机；会继续在实际站点等候。');return}
 if(canBoard&&autoTrip?.state==='wait'&&autoTrip.leg===leg.planned){
  if(enterSilverBus())return;
 }
 busBoard.hidden=!canBoard;busCancel.hidden=false;
 if(!canBoard&&bus?.stopped&&bus.atStop===leg.from&&bus.nextStop===leg.to){
  const issue=society?.boardingIssue();
  const rendered=renderedBuses.get(leg.route);
  const message=!rendered||rendered.cycle!==bus.cycle||rendered.atStop!==bus.atStop?'正在核对同班实车':
   paused()?'请先关闭操作面板':'车门通道尚未确认畅通，继续候车';
  label(issue||leg.line.label+' · '+message);return;
 }
 const wait=stationWaitText(leg,society?.trafficTime());
 const destination=autoTrip?.state==='wait'&&leg.planned&&autoTrip.leg===leg.planned?autoTrip.destination:null;
 const metres=destination&&[x,y,destination.x,destination.y].every(Number.isFinite)?
  metresFor(Math.hypot(destination.x-x,destination.y-y)):null;
 const finalPlace=typeof destination?.name==='string'&&destination.name.trim()&&Number.isFinite(metres)?
  ' · 最终目的地：'+destination.name+'（'+(metres===0?'当前位置':'直线 '+destinationDistanceLabel(metres))+'）':'';
 label(canBoard?leg.line.label+'已停稳开门 · 开往 '+(leg.line.throughTo??leg.to):
  society?.boardingIssue()||'在 '+leg.from+' 等候开往 '+(leg.line.throughTo??leg.to)+' 的'+leg.line.label+'实车'+wait+finalPlace);
}
function matchingBusLine(leg){
 if(!leg||leg.from===leg.to||leg.line?.mode!=='公交')return null;
 if(cross?.owns(leg.line.route)){
  const s=cross.service(leg.line.route);
  return s.from===leg.from&&s.to===leg.to?s.line:null
 }
 if(cross&&!apricotLocal.owns(leg.line.route)&&leg.line.route!==silverRide?.key)return null;
 const has=names=>names.includes(leg.from)&&names.includes(leg.to);
 if(has(silverBusStops)&&(!leg.line.route||leg.line.route===silverLine.route))return !world63OwnerPlay||getSilverRightRoute()?silverLine:null;
 if(!world63OwnerPlay&&(leg.line.route||leg.line.name===apricotLine.name)&&(!leg.line.route||leg.line.route===apricotLine.route)&&
    has(apricotBus.stops.map(p=>p.name))&&getApricotRoute())return apricotLine;
 if((leg.line.route||leg.line.name===civicLine.name)&&(!leg.line.route||leg.line.route===civicLine.route)&&
    has(civicFeeder.stops.map(p=>p.name))&&civicValidation.compiled(world))return civicLine;
 return [...qingheBus.services(world),...regionalBus.services(world),...apricotLocal.services(world),...campusFederalValidation.services(world),...xuelinValidation.services(world)].find(q=>q.from===leg.from&&q.to===leg.to&&(leg.line.route||q.line.name===leg.line.name)&&
  (!leg.line.route||q.line.route===leg.line.route))?.line??null
}
const silverService={
 publicServices(){return this.services().map(numberedService)},
 displayName(leg){return busNumber(matchingBusLine(leg)??leg.line)},
 serves:leg=>!!matchingBusLine(leg),
 localState:route=>{
  if(cross?.owns(route))return 'operating';
  // At the Palace, Federal 1 may be ready before the saved Campus 2 service.
  if(route===campusFederalBus.key)return campusFederalValidation.state(world,x,y);
  if(world63OwnerPlay&&silverRightSurvey.relevant(x,y)){
   getSilverRightRoute();
   if(silverRightSurvey.state(world)==='validating')return 'validating';
  }
  if(!world63OwnerPlay&&apricotSix.relevant(x,y)){
   getApricotRoute();
   if(apricotSix.state(world)==='validating')return 'validating'
  }
  const a=apricotLocal.state(world,x,y);if(a!=='out-of-area')return a;
  const q=qingheBus.state(world,x,y);if(q!=='out-of-area')return q;
  const r=regionalBus.state(world,x,y);if(r!=='out-of-area')return r;
  const xuelin=xuelinValidation.state(world,civicValidation.compiled(world),x,y,civicValidation.settled(world));
  return xuelin==='out-of-area'?campusFederalValidation.state(world,x,y):xuelin
 },
 pendingLocal:()=>{
  const s=regionalOpening.find(q=>x>=q.bounds.west-1200&&x<=q.bounds.east+1200&&y>=q.bounds.north-1200&&y<=q.bounds.south+1200);
  return s?regionalPending.filter(q=>q.stops[0].city===s.stops[0].city).length:0
 },
 services(){
  if(cross)return [...cross.services(x,y),...apricotLocal.services(world)];
  const pair=(stops,line)=>[{from:stops[0],to:stops[1],line},{from:stops[1],to:stops[0],line}];
  const lines=!world63OwnerPlay||getSilverRightRoute()?pair(silverBusStops,silverLine):[];
  if(!world63OwnerPlay&&getApricotRoute())lines.push(...pair(apricotBus.stops.map(s=>s.name),apricotLine));
  if(civicValidation.compiled(world))lines.push(...pair(civicFeeder.stops.map(s=>s.name),civicLine));
  return lines.concat(qingheBus.services(world),regionalBus.services(world),apricotLocal.services(world),campusFederalValidation.services(world),xuelinValidation.services(world))
 },
 manual(){
  const choices=[];
  for(const raw of this.services()){
   const leg=numberedService(raw),entry=cityBusEntry(raw.line.route);
   const stop=routeStop(leg.from);
   if(stop?.crosstown&&(stop.i!==column(x)||stop.j!==row(y)))continue;
   choices.push(leg);
   if(entry?.legs.length>2&&arrivedAtTransitPlatform(routeStop(leg.from),'公交')){
    const start=entry.legs.findIndex(p=>p.key===leg.line.route&&p.to===leg.to);
    const last=start<entry.legs.length/2?entry.legs.length/2:entry.legs.length;
    for(let i=start+1;i<last;i++){
     choices.push({...leg,throughTo:entry.legs[i].to})
    }
   }
  }
  return choices
 },
 wait(leg){
  const original=matchingBusLine(leg);
  const line=original&&{...original,label:busNumber(original),name:busNumber(original),throughTo:leg.throughTo};
  if(line&&autoTrip?.legs?.[autoTrip.index]===leg){
   const entry=cityBusEntry(line.route);
   const pos=entry?.legs.findIndex(l=>l.key===line.route&&l.from===leg.from&&l.to===leg.to);
   if(pos>=0)for(let i=1;pos+i<entry.legs.length&&pos+i!==entry.legs.length/2;i++){
    const p=autoTrip.legs[autoTrip.index+i],q=entry.legs[pos+i];
    if(!p||!q||p.line.route!==q.key||p.from!==q.from||p.to!==q.to||q.to===leg.from)break;
    line.throughTo=p.to
   }
  }
  if(!line||silverRide||!arrivedAtTransitPlatform(routeStop(leg.from),'公交'))return false;
  if(rebuilt){
   const automatic=!!(autoTrip&&!autoTrip.manual);
   return startReviewedSurfaceTransport({mode:'bus',service:line.route,from:leg.from,
     to:automatic?leg.to:line.throughTo??leg.to,
     ...(!automatic&&line.throughTo&&line.throughTo!==leg.to?{via:leg.to}:{})});
  }
  busWait={from:leg.from,to:leg.to,line,route:line.route,planned:leg};busLastWalk.hidden=true;busHud.hidden=false;updateSilverBus();return true;
 }
};
let autoTrip=null;
let autoNavTimer=null,lastAutoNavAdvance=null;
// The background timer bypasses frame(), so it must independently keep the
// same painted character/scene. It is never allowed to restore a stale view.
function backgroundAutoNavSample(){
 const direct=directNamedFootRoute();
 const route=autoTrip??(waypoint?.transit?waypoint:null)??silverRide??direct;
 const scope=world63OwnerPlay?society?.visualReturnScope():'local';
 const ready=!!route&&mapEntryPainted&&!!world&&!reviewedFrontageHold&&!reviewedGroundAwaiting()&&!rebuilt?.session.fault()&&(!world63OwnerPlay||
  !!scope&&scope===visualScope&&society?.sessionRejected()===false&&
  society?.visualReturnPending()===false&&!visualReturn?.locked()&&reviewedMapIdentityReady())&&
  (!ruralTerrain||indoor()||ruralRegionReady(x,y,{view:true}))&&
  (!direct||society?.sceneClockReady?.()===true)&&
  (!!silverRide||!footRoutePaused());
 return {at:performance.now(),route,scope,ready,readEpoch:world63OwnerPlay?society?.mapScopeReadEpoch?.():undefined};
}
function advanceAutoNavByElapsed(elapsedSeconds){
 if(!autoNavKeepsMoving()||car||cycleRide||roadTrip||!(elapsedSeconds>0)||!backgroundAutoNavSample().ready)return;
 // Riding never integrates walking inputs. Reconcile once when visible,
 // before a connector can start or an arrival can clear the saved seat.
 if(silverRide){if(!document.hidden)updateSilverBus();return}
 const direct=directNamedFootRoute();
 // A frozen browser cannot establish road conditions for the entire gap.
 // Keep the original bounded physics steps and resume the remaining route
 // from the last verified feet instead of replaying minutes in one paint.
 const budget=direct||reviewedGroundWalk()?Math.min(elapsedSeconds,NAMED_FOOT_CATCHUP_SECONDS):elapsedSeconds;
 for(const dt of integrateElapsedSteps(budget)){
  if(direct&&directNamedFootRoute()!==direct||reviewedGroundAwaiting())break;
  update(dt)
 }
 if(!direct&&!reviewedGroundAwaiting()){
  transitGuide?.tick({manual:false});
  updateAutoTrip();updateSilverBus();updateMetro2();
  if(coastService)updateCoastRide()
 }
 canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
}
function pumpAutoNavBackground(){
 if(!document.hidden)return;
 if(!autoNavKeepsMoving()){
  clearInterval(autoNavTimer);autoNavTimer=null;lastAutoNavAdvance=null;return
 }
 // The coherent original heartbeat must also drain the pending signed
 // foot queue when browser policy throttles visible animation frames.
 if(reviewedGroundWalk()&&!reviewedFrontageHold&&reviewedMapIdentityReady()&&!rebuilt.session.fault())
  rebuilt.session.advance(performance.now());
 const now=backgroundAutoNavSample();
 const elapsed=autoNavSampleElapsed(lastAutoNavAdvance,now);
 lastAutoNavAdvance=now;
 advanceAutoNavByElapsed(elapsed);
 if(now.ready)rememberStreetView(true);
}
function syncAutoNavBackground(){
 // A previous paint is not a current open door. A visible frame must
 // enumerate the bus again before an automatic or manual boarding.
 renderedBuses.clear();
 if(document.hidden&&autoNavKeepsMoving()){
  if(autoNavTimer==null){
   lastAutoNavAdvance=backgroundAutoNavSample();
   autoNavTimer=setInterval(pumpAutoNavBackground,120)
  }else if(!lastAutoNavAdvance)lastAutoNavAdvance=backgroundAutoNavSample();
  return;
 }
 if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}
 if(lastAutoNavAdvance){
  const elapsed=autoNavSampleElapsed(lastAutoNavAdvance,backgroundAutoNavSample());
  lastAutoNavAdvance=null;
  advanceAutoNavByElapsed(elapsed);
  last=performance.now();
 }
}
document.addEventListener('visibilitychange',syncAutoNavBackground);
addEventListener('pageshow',e=>{if(e.persisted)syncAutoNavBackground()});
function cancelAutoTrip(){
 if(!autoTrip||silverRide||coastRide||['metro-boarding','metro-riding'].includes(autoTrip.state))return false;
 if(autoTrip.metro)stop();
 autoTrip=null;busWait=null;busHud.hidden=true;transitGuide?.cancel();
 delete canvas.dataset.autoTrip;
 if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}
 lastAutoNavAdvance=null;
 tell('已取消自动出行，可继续手动操作。');return true;
}
function startAutoWalk(point,exactBusPoint=false){
 if(exactBusPoint)point={...point,exactBusPoint:true};
 stop();clearInput();
 return transitGuide.start({name:point.name,point},'步行',point,{retryObstructions:true});
}
// The station's 29-unit interaction area can extend into the lane or
// beyond the door. Finish the exact walk before entering the automatic
// queue, including after a reload. Manual boarding still uses the live gate.
function needsCurbApproach(leg,curb=transitPlatformPoint(routeStop(leg.from),'公交')){
 const route=leg.line.route;
 if(cross?.owns(route)||apricotLocal.owns?.(route)){
  return !curb||Math.hypot(x-curb.x,y-curb.y)>=.15||
   pedestrianVehicleBlocked(roadBodies,x,y,curb.x,curb.y)
 }
 if(![campusFederalBus.key,federalAvenueBus.key].includes(route))return false;
 return !curb||Math.hypot(x-curb.x,y-curb.y)>=2;
}
// Restored approach searches are local. The nationwide revision advances
// when unrelated shops, roads or sites change; it must not starve a footpath.
function remoteApproachNote(trip,stage,job,reason=''){
 canvas.dataset.busApproachStage=stage;
 canvas.dataset.busApproachSlices=String(trip.approachSlices??0);
 canvas.dataset.busApproachRestarts=String(trip.approachRestarts??0);
 canvas.dataset.busApproachGround=String(job?.rev??'-')+'/'+String(world.busGroundRevision?.()??0);
 canvas.dataset.busApproachReason=reason;
}
function remoteApproachActive(trip,job){
 return autoTrip===trip&&trip.approachSearch===job&&trip.state==='verify-approach'&&
  trip.leg===job.leg&&world===job.scene&&x===job.x&&y===job.y&&
  !document.hidden&&!walkingSheetOpen()&&!footRoutePaused()&&canPlanAtFeet()&&
  !!trip.scope&&job.scope===trip.scope&&society?.visualReturnScope()===trip.scope&&
  !society.sessionRejected()&&society.live()&&society.roadClockPaused()===false;
}
const remoteFootprintCurrent=footprint=>!!footprint&&[...footprint.values()].every(v=>world.at(v.x,v.y)===v.tile);
// The search can read a changing world; do not consume its path until the
// actual final segments are swept against current terrain. Remember only
// the tiles touched along that path, not the entire national revision.
function* verifyRemoteProof(job,proof){
 const footprint=new Map();
 let u=job.x,v=job.y,last=performance.now();
 if(!proof?.points?.length||!Number.isFinite(proof.distance))return null;
 const observe=(a,b)=>{
  const tile=job.scene.at(a,b);
  if(!tile||!walkable(a,b,0))return false;
  const key=tile.x+'/'+tile.y,prior=footprint.get(key);
  if(prior&&prior.tile!==tile)return false;
  if(!prior)footprint.set(key,{x:a,y:b,tile});
  return true
 };
 if(!observe(u,v))return null;
 for(const point of proof.points){
  if(!Array.isArray(point)||!point.every(Number.isFinite))return null;
  const [a,b]=point,n=Math.max(1,Math.ceil(Math.hypot(a-u,b-v)/3));
  for(let i=1;i<=n;i++){
   if(!observe(u+(a-u)*i/n,v+(b-v)*i/n))return null;
   if(performance.now()-last>=5){yield;last=performance.now()}
  }
  u=a;v=b;
 }
 if(u!==job.u||v!==job.v||!remoteFootprintCurrent(footprint))return null;
 return {proof,footprint}
}
function advanceRemoteApproach(trip,job){
 if(!remoteApproachActive(trip,job)||job.complete)return;
 trip.approachSlices=(trip.approachSlices??0)+1;
 const {done,value}=job.search.next();
 if(!done){remoteApproachNote(trip,job.phase,job);return}
 if(job.phase==='search'&&value){
  job.phase='verify';job.proof=value;job.search=verifyRemoteProof(job,value);
  remoteApproachNote(trip,'verify',job);return
 }
 job.complete=true;job.value=job.phase==='verify'?value?.proof:null;
 job.footprint=job.phase==='verify'?value?.footprint:null;
 job.reason=job.value?'':job.phase==='verify'?'local-terrain-changed':'no-path';
 remoteApproachNote(trip,job.value?'ready':'failed',job,job.reason);
}
// Only the normal frame consumes a path or moves the character. Timer
// slices run between paints. If a timer is throttled, a later frame can
// recover one slice and invalidate the stale timer token.
function scheduleRemoteApproach(trip,job){
 if(job.complete||job.timer||!remoteApproachActive(trip,job))return;
 const token={};job.timer=token;job.scheduledAt=performance.now();
 setTimeout(()=>{
  if(job.timer!==token)return;
  job.timer=null;
  if(!remoteApproachActive(trip,job))return;
  advanceRemoteApproach(trip,job);scheduleRemoteApproach(trip,job)
 },12);
}
function remoteBusApproach(trip){
 const leg=trip.leg,verified=matchingBusLine(leg);
 const service=verified?{from:leg.from,to:leg.to,line:verified}:
  campusFederalValidation.approachService(world,leg)??regionalBus.approachService(world,leg);
 if(!service||service==='validating'){
  remoteApproachNote(trip,'service',trip.approachSearch,service==='validating'?'validating':'missing');return service
 }
 const p=transitPlatformPoint(routeStop(leg.from),'公交');
 if(!p||Math.hypot(x-p.x,y-p.y)<=1700&&verified)return null;
 const rev=world.busGroundRevision?.()??0;
 const job=trip.approachSearch;
 if(!job||job.scene!==world||job.leg!==leg||job.scope!==trip.scope||job.x!==x||job.y!==y||job.u!==p.x||job.v!==p.y){
  if(job)trip.approachRestarts=(trip.approachRestarts??0)+1;
  const search=surveyBoardingWalk({x,y},p,{width:world.w,passable:(u,v)=>walkable(u,v,0),
   roadway:(u,v)=>{const place=pedestrianRoadPlace(world.at(u,v),u,v);return place==='road'?1:place==='zebra'?.18:0},
   walkCost:(u,v)=>pedestrianWalkingPenalty(world.at(u,v),u,v)});
  trip.approachSearch={scene:world,leg,scope:trip.scope,x,y,u:p.x,v:p.y,rev,search,phase:'search'};
 }
 const current=trip.approachSearch;
 if(current.complete&&current.value&&!remoteFootprintCurrent(current.footprint)){
  // Local tile changed after verification but before frame consumption.
  // Keep the original proof only as a proposal, never as a valid path.
  if((current.rechecks??0)>=3){current.value=null;current.reason='local-churn'}
  else{
   current.rechecks=(current.rechecks??0)+1;current.complete=false;current.value=null;
   current.phase='verify';current.search=verifyRemoteProof(current,current.proof);
   remoteApproachNote(trip,'verify',current,'local-recheck')
  }
 }
 if(current.timer&&performance.now()-current.scheduledAt>100){current.timer=null;advanceRemoteApproach(trip,current)}
 scheduleRemoteApproach(trip,current);
 if(!current.complete){remoteApproachNote(trip,current.phase,current);return 'validating'}
 delete trip.approachSearch;
 if(!current.value){
  // A finite local invalidation retry, not an endless global reset.
  if((current.reason==='local-terrain-changed'||current.reason==='no-path'&&current.rev!==rev)&&
     (trip.approachRestarts??0)<2){
   trip.approachRestarts=(trip.approachRestarts??0)+1;
   remoteApproachNote(trip,'restart',current,current.reason);return 'validating'
  }
  remoteApproachNote(trip,'failed',current,current.reason);return null
 }
 remoteApproachNote(trip,'consumed',current);
 return {...p,name:leg.from,walkingProof:current.value};
}
// Rendering an entire dense block may take much longer than the route
// validation budget. Resume just one saved line between expensive paints.
// The normal frame remains the sole owner of walking and boarding.
function scheduleQueueSurvey(trip,aboard=false){
 if(trip.surveyScheduled)return;
 const route=aboard?trip.key:trip.leg.line.route,scene=world;
 const active=()=>world===scene&&!document.hidden&&!!trip.scope&&
  !society?.sessionRejected()&&trip.scope===society?.visualReturnScope()&&
  (aboard?silverRide===trip&&trip.key===route&&!trip.waitingClock&&!trip.scopeChanged:
   autoTrip===trip&&!silverRide&&(trip.state==='verify-wait'||trip.state==='verify-approach')&&trip.leg.line.route===route)&&
  apricotLocal.pendingRoute(scene,route);
 if(!active())return;
 trip.surveyScheduled=true;
 const work=()=>{
  if(!active()){trip.surveyScheduled=false;return}
  if(apricotLocal.pump(scene,{x,y,priority:route,budgetMs:5})){
   trip.surveyScheduled=false;
   openTransit.refreshPhysicalServices?.();refreshFinderBusLookup?.(true);
   return
  }
  setTimeout(work,12)
 };
 setTimeout(work,12)
}
// A distant stop may sit several blocks past a permanently obstructed
// bend. Rebuild just the remaining walk, never a vehicle or an arrival.
function resurveyBlockedApproach(trip,curb){
 const point=waypoint?.station?.point;
 if(!blockedFootApproach||!curb||!point?.exactBusPoint||!point.walkingProof||
    point.x!==curb.x||point.y!==curb.y||waypoint.name!==trip.leg.from||
    document.hidden||footRoutePaused()||!canPlanAtFeet()||!trip.scope||
    society?.visualReturnScope()!==trip.scope||society.sessionRejected()||
    !society.live()||society.roadClockPaused()!==false||silverRightSurvey.relevant(curb.x,curb.y)){
  delete trip.curbSurvey;return
 }
 const rev=world.busGroundRevision?.()??0;
 let job=trip.curbSurvey;
 if(!job||job.scene!==world||job.rev!==rev||job.x!==x||job.y!==y||job.point!==point||
    job.proof!==point.walkingProof||job.u!==curb.x||job.v!==curb.y){
  if(performance.now()<(trip.nextCurbSurvey??0))return;
  // Freeze local obstructions for this search only. Every selected step
  // goes through the live swept collision checks in startFootSegment.
  const obstacles=roadBodies.filter(b=>b&&b.level!=='underpass'&&Math.hypot(b.x-x,b.y-y)<800).map(b=>({...b}));
  const search=surveyBoardingWalk({x,y},{x:curb.x,y:curb.y},{width:world.w,sliceMs:3,
   passable:(u,v)=>walkable(u,v,0)&&!occupiedLanding(obstacles,u,v),
   roadway:(u,v)=>{const place=pedestrianRoadPlace(world.at(u,v),u,v);return place==='road'?1:place==='zebra'?.18:0},
   walkCost:(u,v)=>pedestrianWalkingPenalty(world.at(u,v),u,v)});
  job=trip.curbSurvey={scene:world,rev,x,y,point,proof:point.walkingProof,u:curb.x,v:curb.y,search};
 }
 const {done,value}=job.search.next();
 if(!done)return;
 delete trip.curbSurvey;
 trip.nextCurbSurvey=performance.now()+6000;
 if(!value||world.busGroundRevision&&world.busGroundRevision()!==rev)return;
 point.walkingProof=value;
 transitGuide.retry()
}
function updateAutoTrip(){
 if(registeredParkAwaitingCurrent()||!autoTrip||$('xlCityGuide')?.open)return;
 canvas.dataset.autoTrip=autoTrip.state;
 if(walkingSheetOpen()&&(['approach','last','resume-connector'].includes(autoTrip.state)||autoTrip.metro))return;
 if(autoTrip.coast&&autoTrip.state.startsWith('coast-')){updateAutomaticCoast(autoTrip);return}
 if(autoTrip.metro&&autoTrip.state.startsWith('metro-')){
  if(pocketModalOpen($)&&['metro-approach','metro-platform','metro-exit','metro-connector'].includes(autoTrip.state))return;
  updateAutomaticMetro(autoTrip);return
 }
 if(autoTrip.state==='verify-wait'||autoTrip.state==='verify-approach'){
  const trip=autoTrip;canvas.dataset.busApproachGate='entered';
  if(society?.sessionRejected()||(society?.visualReturnScope()&&trip.scope!==society.visualReturnScope())||!canPlanAtFeet()){
   canvas.dataset.busApproachGate='invalid';cancelAutoTrip();return
  }
  if(document.hidden){canvas.dataset.busApproachGate='hidden';return}
  const leg=trip.leg;
  const note=text=>{if(busCaption.textContent!==text)busCaption.textContent=text};
  if(!society?.visualReturnScope()||!society.live()||society.roadClockPaused()!==false){
   canvas.dataset.busApproachGate='clock';note(society?.roadClockPaused()===true?'世界已暂停，恢复后继续核对班次。':'等待角色和交通时钟同步。');return
  }
  if(apricotLocal.pendingRoute(world,leg.line.route)){
   canvas.dataset.busApproachGate='queue-survey';scheduleQueueSurvey(trip);
   trip.surveyStart??=performance.now();
   const seconds=Math.floor((performance.now()-trip.surveyStart)/1000);
   note('正在核对'+busNumber(leg.line)+' · '+leg.from+' → '+leg.to+' · 已用 '+seconds+' 秒');
   return
  }
  note(trip.state==='verify-approach'?'正在重新计算步行到「'+leg.from+'」的路线。':'正在核对「'+leg.from+'」的实际候车位置。');
  const resumeWalk=point=>{
   busHud.hidden=true;trip.state='approach';
   const started=startAutoWalk(point,true);canvas.dataset.busApproachGate=started?'walk-started':'walk-rejected';
   if(started&&trip.runToStop===true&&personalWalkActive)setFootRunning(true);
   delete trip.runToStop;
   return started;
  };
  if(trip.state==='verify-approach'&&trip.longEgress){canvas.dataset.busApproachGate='remote';
   if(walkingSheetOpen()||footRoutePaused()){canvas.dataset.busApproachGate='overlay';note('地图操作暂停，返回地图后继续步行。');return}
   const target=remoteBusApproach(trip);
   if(target==='validating'){canvas.dataset.busApproachGate='remote-pending';return}
   if(target){
    if(resumeWalk(target))return;
    cancelAutoTrip();tell('未能继续走向原站台。');return;
   }
  }
  canvas.dataset.busApproachGate='connector';if(!matchingBusLine(leg)){
   if(silverService.localState(leg.line.route)==='validating'||
      apricotLocal.pendingRoute?.(world,leg.line.route)||
      (leg.line.route===civicFeeder.key&&civicStopPending()))return;
  }else if(trip.manual){
   // Use the freshly enumerated curb choices. Manual riders must still press Board.
   const current=silverService.manual().find(s=>s.line.route===leg.line.route&&s.from===leg.from&&s.to===leg.to&&s.throughTo===leg.throughTo);
   if(current){
    autoTrip=null;delete canvas.dataset.autoTrip;
    if(silverService.wait(current))return;
    autoTrip=trip
   }
  }else if(trip.state==='verify-approach'||needsCurbApproach(leg)){
   if(walkingSheetOpen()||footRoutePaused())return;
   // Keep just the approved stop names. Never trust a saved footpath,
   // stop coordinate or vehicle pose after reloading the street.
   const point=verifyBusConnector(leg,{x,y},trip.destination,{
    floorPoint:n=>transitPlatformPoint(routeStop(n),'公交'),
    serves:silverService.serves,walk:walkingStationDistance,maxTransfer:4000,
    verifiedLongWalking:newLongWalkingBudget()
   });
   if(point&&resumeWalk(point))return;
  }else if(silverService.wait(leg)){
   trip.state='wait';return
  }
  cancelAutoTrip();tell('未确认原候车点或运营线路，请重新选择出行路线。');return
 }
 if(autoTrip.state==='resume-connector'){
  // Re-evaluate from the real alighting point. Do not run the next
  // segment while hidden or assume a same-named stop is a safe transfer.
  const currentScope=society?.visualReturnScope();
  const identity=busSeatScope(autoTrip.scope,currentScope,society?.sessionRejected());
  if(identity==='changed'){cancelAutoTrip();tell('当前角色已变化，未恢复旧换乘。');return}
  if(identity!=='same'||society?.roadClockPaused()!==false||!canPlanAtFeet())return;
  const next=autoTrip.legs[autoTrip.index];
  if(next?.line?.mode==='地铁'){
   const gate=metroStreetGate(next.from);
   if(!gate||!startAutoWalk({...gate,name:next.from},true)){cancelAutoTrip();tell('已下车，但未能开始前往地铁站。');return}
   // Metro stores the index of the leg after the train, as at initial departure.
   autoTrip.leg=next;autoTrip.index++;
   autoTrip.metro=true;autoTrip.from=next.from;autoTrip.to=next.to;autoTrip.state='metro-approach';
   return
  }
  if(apricotLocal.pendingRoute(world,next?.line?.route)){
   busHud.hidden=false;busCaption.textContent='已下车，正在核对换乘站台和实车线路。';return
  }
  const continuation=verifyBusContinuation(autoTrip,{x,y},{
   currentScope,floorPoint:n=>transitPlatformPoint(routeStop(n),'公交')??metroStreetGate(n),walk:walkingStationDistance,
   serves:leg=>silverService.serves(leg)||leg?.line?.mode==='地铁',maxTransfer:Infinity,
   verifiedLongWalking:!next||autoTrip.longEgress||autoTrip.partial?newLongWalkingBudget():null
  });
  if(continuation.kind==='invalid'){cancelAutoTrip();tell('未找到本次真实下车点，未继续导航。');return}
  if(continuation.kind==='hold'){
   autoTrip.state='paused-at-stop';busHud.hidden=false;busCancel.hidden=false;busBoard.hidden=true;busLastWalk.hidden=false;
   busLastWalk.textContent=next?'重新核对换乘路线':'查找剩余步行路线';
   const remaining=Math.max(1,Math.round(metresFor(Math.hypot(x-autoTrip.destination.x,y-autoTrip.destination.y))));
   busCaption.textContent=next?'已在 '+autoTrip.actualAlight.name+' 下车，未确认可走的换乘路线。':
    '已在最后一站「'+autoTrip.actualAlight.name+'」下车。距 '+autoTrip.destination.name+' 约 '+remaining+' 米（直线），未确认可走的步行路线。';
   return
  }
  busHud.hidden=true;busLastWalk.hidden=true;
  autoTrip.leg=continuation.next;autoTrip.state=continuation.kind==='transfer'?'approach':'last';
  if(!startAutoWalk(continuation.point,continuation.kind==='transfer')){
   cancelAutoTrip();tell('仍在真实站点，未能开始下一段步行。')
  }
  return
 }
 if(autoTrip.state==='approach'){
  const station=routeStop(autoTrip.leg.from);
  const curb=transitPlatformPoint(station,'公交');
  if(blockedFootApproach||autoTrip.curbSurvey)resurveyBlockedApproach(autoTrip,curb);
  if(curb&&!needsCurbApproach(autoTrip.leg,curb)&&Math.hypot(x-curb.x,y-curb.y)<29&&arrivedAtTransitPlatform(station,'公交')&&silverService.wait(autoTrip.leg)){
   transitGuide.cancel();autoTrip.state='wait';
   tell('已到 '+autoTrip.leg.from+'，正在候车。');
  }
 }else if(autoTrip.state==='last'){
  const p=autoTrip.destination;
  if(withinUsableDoor(p)||!indoor()&&Math.hypot(x-p.x,y-p.y)<16&&!pedestrianVehicleBlocked(roadBodies,x,y,p.x,p.y)){
   autoTrip=null;transitGuide.cancel();canvas.dataset.autoTrip='arrived';
   tell('已到目的地：'+p.name);return;
  }
 }
 if(['approach','last'].includes(autoTrip?.state)&&!journeyHud.hidden&&
    /下一段没有可走|仍需到真实站点|可接管继续步行/.test(journeyStatus.textContent)){
  cancelAutoTrip();tell('自动出行已停止：当前没有可走的路径。')
 }
}
const tripApproval=document.createElement('dialog');
tripApproval.id='autoTripApproval';tripApproval.setAttribute('aria-labelledby','autoTripHeading');
const tripHeading=document.createElement('div');tripHeading.className='travelHeading';
const tripTitle=document.createElement('h2');tripTitle.id='autoTripHeading';tripTitle.textContent='确认出行路线';
const tripClose=button('×',()=>closeTripApproval());tripClose.setAttribute('aria-label','关闭');tripClose.dataset.dialogClose='';
tripHeading.append(tripTitle,tripClose);
const tripSummary=document.createElement('p');
const tripConfirm=button('确认并开始',()=>{});
const tripWalkInstead=button('改为步行',()=>{});tripWalkInstead.hidden=true;
const tripCancel=button('取消',()=>closeTripApproval());
tripApproval.append(tripHeading,tripSummary,tripConfirm,tripWalkInstead,tripCancel);
(world63OwnerPlay&&worldFrame||document.body).append(tripApproval);
let tripApprovalSerial=0;
let tripApprovalOfferKey=null;
// The reviewed plan can finish or change while a finger is held on the
// original confirmation dialog. Do not retarget that physical intention.
const tripPresses=new Map();
let lastTripPress=null;
const tripAction=e=>e.target?.closest?.('button');
const tripStartAction=el=>el===tripConfirm||el===tripWalkInstead;
function forgetTripPress(press){
 if(!press)return;
 if(tripPresses.get(press.id)===press)tripPresses.delete(press.id);
 if(lastTripPress===press)lastTripPress=null;
}
tripApproval.addEventListener('pointerdown',e=>{
 const id=e.pointerId??'primary';forgetTripPress(tripPresses.get(id));lastTripPress=null;
 const el=tripAction(e);
 if(!tripApproval.open||![tripClose,tripCancel,tripConfirm,tripWalkInstead].includes(el)||el.hidden||el.disabled)return;
 const press={id,el,serial:tripApprovalSerial,key:tripStartAction(el)?tripApprovalOfferKey:null,
  text:tripStartAction(el)?tripSummary.textContent:null,at:Date.now()};
 tripPresses.set(id,press);lastTripPress=press;setTimeout(()=>forgetTripPress(press),10000);
},true);
tripApproval.addEventListener('pointercancel',e=>forgetTripPress(tripPresses.get(e.pointerId??'primary')),true);
tripApproval.addEventListener('pointerup',e=>{const press=tripPresses.get(e.pointerId??'primary');if(press)setTimeout(()=>forgetTripPress(press),700)},true);
tripApproval.addEventListener('click',e=>{
 if(e.detail===0)return; // retain the original keyboard or assistive action
 const el=tripAction(e);
 if(![tripClose,tripCancel,tripConfirm,tripWalkInstead].includes(el))return;
 const press=tripPresses.get(e.pointerId??'primary')??(lastTripPress&&Date.now()-lastTripPress.at<900?lastTripPress:null);
 forgetTripPress(press);
 if(!press||press.el!==el||press.serial!==tripApprovalSerial||!tripApproval.open||el.hidden||el.disabled||
    tripStartAction(el)&&(!tripApprovalOfferKey||press.key!==tripApprovalOfferKey||press.text!==tripSummary.textContent)){
  e.preventDefault();e.stopImmediatePropagation()
 }
},true);
function closeTripApproval(){
 tripApprovalSerial++;tripApprovalOfferKey=null;
 closeDialog(tripApproval);
}
// Verify a full static pedestrian connection to the boarding curb before
// suggesting that service. Temporary vehicles are handled by live walking.
let uiPathBudget=null;
const walkingStationDistance=(from,to)=>walkingConnectionDistance(from,to,{width:world?.w,walkable,budget:uiPathBudget});
const newLongWalkingBudget=()=>{
 let remaining=uiPathBudget?18000:960000,roadside=uiPathBudget?8000:720000;
 const roadway=(x,y)=>{
  const place=pedestrianRoadPlace(world?.at(x,y),x,y);
  return place==='road'?1:place==='zebra'?.18:0
 };
 return (from,to)=>longWalkingConnection(from,to,{width:world?.w,walkable,roadway,walkCost:(x,y)=>pedestrianWalkingPenalty(world?.at(x,y),x,y),budget:uiPathBudget,spend:kind=>kind==='roadside'?roadside-->0:remaining-->0})
};
const canPlanAtFeet=()=>!!world&&!reviewedFrontageHold&&!indoor()&&!manualLakeFooting()&&!silverRide&&!coastRide&&!trainRide&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!roadTrip&&!inDetention();
let refreshTripPlanning=null,refreshPublicCoastMode=null;
const regionalPlanningAccess=240000;
const tripPlanner=currentTripPlanner(()=>canPlanAtFeet()?[x,y]:null,(from,destination,modes)=>({
 services:[...new Map([...silverService.services(),...metroPlanningServices(modes),...(cross?[]:[...(regionalBus.planningServices?.(world,modes?.has('公交')?
  {from,to:destination,accessUnits:Math.max(regionalPlanningAccess,Math.hypot(destination.x-from.x,destination.y-from.y))}:undefined)??[]),
  ...campusFederalValidation.planningServices(world,modes?.has('公交')?{from,to:destination,accessUnits:Math.max(regionalPlanningAccess,Math.hypot(destination.x-from.x,destination.y-from.y))}:undefined)])].map(l=>[JSON.stringify([l.from,l.to,l.line.route]),l])).values()],
 floorPoint:(n,mode)=>mode==='地铁'?metroStreetGate(n):transitPlatformPoint(routeStop(n),'公交'),
 verifiedWalking:walkingStationDistance,verifiedLongWalking:newLongWalkingBudget(),verifiedLongAccess:true,maxBoardings:6,stopWalkLimit:campusFederalWalkLimit,pathBudget:uiPathBudget,maxWalks:uiPathBudget?36:480
}));
function metroStreetGate(name){
 if(!metro2Stops.includes(name))return null;
 const g=transitPlatformPoint(routeStop(name),'地铁');
 return g&&walkable(g.x,g.y,0)?g:null;
}
function metroIndoorWalk(point){
 if(!point||!walkable(point.x,point.y))return false;
 const points=route(point.x,point.y,{maxNodes:3800});
 if(!points.length)return near()===point.id;
 path=points;nav='';refresh();return true;
}
function updateAutomaticMetro(trip){
 if(paused())return;
 const freshScope=society?.visualReturnScope();
 if(!freshScope)return;
 if(trip.scope!==freshScope){
  if(!['metro-boarding','metro-riding'].includes(trip.state))cancelAutoTrip();
  return
 }
 const ticket=society?.tradeSnapshot()?.me;
 if(trip.state==='metro-approach'){
  const entrance=metroStreetGate(trip.from);
  if(!entrance||indoor())return;
  if(!journeyHud.hidden&&/可接管继续步行/.test(journeyStatus.textContent)){
   cancelAutoTrip();tell('暂时无法走到进站口。');return;
  }
  if(Math.hypot(x-entrance.x,y-entrance.y)>=.15||pedestrianVehicleBlocked(roadBodies,x,y,entrance.x,entrance.y))return;
  transitGuide.cancel();subway(entrance.tile);trip.state='metro-platform';
  if(!metroIndoorWalk({...metro2Gate,id:'service'})){cancelAutoTrip();tell('请自行走到站台候车。');return}
  tell('已进 '+trip.from+' 站，正步行到站台。');return;
 }
 if(trip.state==='metro-platform'){
  const ready=arrivedAtTransitPlatform(routeStop(trip.from),'地铁');
  if(!ready||path.length||metro2Busy||performance.now()<(trip.nextAttempt??0))return;
  const phase=society?.trafficTime(),unit=metro2SampleAtMotion(phase);
  if(!unit?.docked||unit.from!==trip.from||unit.to!==trip.to||unit.doors<.8||society.boardingIssue())return;
  trip.state='metro-boarding';metro2Busy=true;trip.service=unit.id;
  openTransit.boardMetro2(trip.from).then(reply=>{
   if(trip!==autoTrip)return;
   if(reply?.ok||society.tradeSnapshot()?.me?.metro2Journey?.id===trip.service){
    trip.state='metro-riding';
    rememberMetroWalk(()=>sessionStorage,society.tradeSnapshot()?.me,trip);return
   }
   trip.state='metro-platform';trip.nextAttempt=performance.now()+1500;
   if(reply?.error)tell(reply.error)
  }).catch(()=>{if(trip===autoTrip){trip.state='metro-platform';trip.nextAttempt=performance.now()+1500}})
   .finally(()=>{metro2Busy=false});return
 }
 if(trip.state==='metro-exit'){
  if(!inMetro()||metro?.name!==trip.to||path.length||near()!=='exit'||ticket?.metro2History?.id!==trip.service||ticket.metro2History.to!==trip.to)return;
  interact();
  if(!canPlanAtFeet())return;
  trip.state='metro-connector';
 }
 if(trip.state==='metro-connector'){
  if(!canPlanAtFeet()||ticket?.metro2History?.id!==trip.service||ticket.metro2History.to!==trip.to)return;
  const upcoming=trip.legs?.[trip.index];
  if(upcoming?.line?.mode==='公交'){
   const platform=transitPlatformPoint(routeStop(upcoming.from),'公交');
   // A tab reloaded on the train may still be surveying the curb.
   if(!platform&&silverService.localState()==='validating')return;
   if(!platform||!startAutoWalk({name:upcoming.from,...platform},true)){cancelAutoTrip();tell('已出站，但未能开始前往下一班公交。');return}
   trip.metro=false;trip.leg=upcoming;trip.state='approach';return
  }
  const next=verifyBusConnector(null,{x,y},trip.destination,{walk:walkingStationDistance,
   verifiedLongWalking:trip.longEgress||true?newLongWalkingBudget():null});
  if(!next||!startAutoWalk(next)){cancelAutoTrip();tell('已出站，但暂时找不到到目的地的步行路线。');return}
  trip.state='last';
 }
}
function metroPlanningServices(modes){
 if(!modes?.has('地铁'))return [];
 return metro2Stops.flatMap(from=>metro2Stops.filter(to=>to!==from).map(to=>({
  from,to,line:{path:[from,to],mode:'地铁',route:'metro2:'+from+'>'+to,label:metro2Name}
 })));
}
function sampleAutomaticTrip(destination,modes){
 // Prove same-block connectors before longer searches spend the shared
 // walking budget. Still compare the result against shorter bus routes.
 let localMetro=null;
 if(modes?.has('地铁')&&canPlanAtFeet()){
  const from={x,y},onlyMetro=modes.size===1;
  localMetro=metro2AutoJourney({from,to:destination,modes,gate:metroStreetGate,
   walk:(a,b)=>onlyMetro||Math.hypot(a.x-b.x,a.y-b.y)<29||
    column(a.x)===column(b.x)&&row(a.y)===row(b.y)?walkingStationDistance(a,b):null,
   longWalk:onlyMetro?newLongWalkingBudget():null});
  if(localMetro&&(onlyMetro||localMetro.score<29))return {from,plan:localMetro};
 }
 const through=cross&&modes?.has('公交')&&canPlanAtFeet()&&throughCityTrip(silverService.services(),{x,y},destination,
  name=>routeStop(name),s=>transitPlatformPoint(s,'公交'),walkingStationDistance);
 const base=through?{from:{x,y},plan:through}:tripPlanner.sample(destination,modes);
 const rail=localMetro??metro2AutoJourney({from:base.from,to:destination,modes,gate:metroStreetGate,
  walk:walkingStationDistance,longWalk:newLongWalkingBudget()});
 const walkOf=plan=>{
  if(!plan||plan.kind==='unavailable')return Infinity;
  if(plan.kind==='walk')return plan.walkingProof?.distance??Math.hypot(destination.x-base.from.x,destination.y-base.from.y);
  if(plan.kind==='metro2')return plan.score??Infinity;
  // Compare complete journeys. The planner already checked the walks
  // between platforms, which can be longer than both end walks combined.
  if(plan.kind==='bus'&&Number.isFinite(plan.walkingDistance))return plan.walkingDistance;
  return Infinity;
 };
 let chosen=base.plan;
 if(rail&&walkOf(rail)<walkOf(chosen))chosen=rail;
 if(chosen.kind==='bus'||chosen.kind==='metro2'||chosen.kind==='walk'){
  const coast=planCoastAutoTrip({service:coastService,scope:coastScope(),running:society?.live(),phase:society?.trafficTime(),
   modes,from:base.from,to:destination,walk:walkingStationDistance});
  if(coast&&(!chosen||chosen.kind==='unavailable'||chosen.kind==='walk'))return {...base,plan:coast};
  return {...base,plan:chosen};
 }
 const plan=planCoastAutoTrip({service:coastService,scope:coastScope(),running:society?.live(),phase:society?.trafficTime(),
  modes,from:base.from,to:destination,walk:walkingStationDistance});
 return plan?{...base,plan}:base;
}
const sameAutoPlan=(a,b)=>JSON.stringify([a.kind,a.from,a.to,a.id,a.line?.route??a.line?.name,a.remaining,a.walkCandidate,a.longEgress,a.legs?.map(l=>[l.from,l.to,l.line.route])])===
 JSON.stringify([b.kind,b.from,b.to,b.id,b.line?.route??b.line?.name,b.remaining,b.walkCandidate,b.longEgress,b.legs?.map(l=>[l.from,l.to,l.line.route])]);
// When a normal preview cannot finish, look for a direct operating line
// whose two walks together beat even the straight-line walk. No synthetic
// stops. The preview lives only for this dialog and never authorizes a seat.
function* surveyBoardingWalk(a,b,{width,passable,roadway,walkCost=roadway,sliceMs=5}){
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function clear(x,y,u,v){
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/3));
  for(let i=1;i<=n;i++)if(!passable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
  return true;
 }
 if(!passable(a.x,a.y)||!passable(b.x,b.y))return null;
 if(gap(a,b)<29&&clear(a.x,a.y,b.x,b.y))return {points:[[b.x,b.y]],distance:gap(a,b)};
 // A 48-unit lattice can miss a 24-unit zebra completely. On local
 // approaches use a crossing-scale grid, and scale the road penalty
 // with the actual edge length rather than the former fixed six units.
 // A coarse fallback is retained for genuinely long or constrained links.
 let points=[];
 for(const cell of gap(a,b)<=900?[12,24,48]:gap(a,b)<=1700?[24,48]:gap(a,b)>24000?[240,48]:[48]){
  points=yield* findFootPath([a.x,a.y],[b.x,b.y],{width,passable,cell,maxNodes:7200,
   sliceMs,lazySweep:true,edgePassable:clear,costAt:(u,v)=>(cell===240 ? .4 : 5)*cell*walkCost(u,v)});
  if(points.length&&clear(...points.at(-1),b.x,b.y))break;
  points=[]
 }
 if(!points.length){
  // If the finite preference search found no viable geometry (e.g.
  // an unpaved country road), preserve the swept existing connector.
  points=yield* findFootPath([a.x,a.y],[b.x,b.y],{width,passable,cell:48,maxNodes:7200,
   sliceMs,lazySweep:true,edgePassable:clear,costAt:(u,v)=>6*roadway(u,v)});
 }
 if(!points.length||!clear(...points.at(-1),b.x,b.y))return null;
 points.push([b.x,b.y]);
 let u=a.x,v=a.y,distance=0;
 for(const [px,py] of points){distance+=Math.hypot(px-u,py-v);u=px;v=py}
 return {points,distance};
}
function* surveyBusWalks(from,to,services,platform,{width,passable,roadway,walkCost=roadway,sliceMs=5}){
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const direct=gap(from,to),candidates=[],pairs=new Set();
 if(!(direct>3400))return null;
 for(const leg of services){
  if(leg.line?.mode!=='公交'||!leg.line.route||leg.from===leg.to)continue;
  const start=platform(leg.from),end=platform(leg.to);
  if(!start||!end)continue;
  const access=gap(from,start),exit=gap(end,to);
  if(!(access+exit<direct))continue;
  // Different lines at identical curbs require the same two walks.
  // Preserve direction and the first real service for confirmation.
  const pair=[start.x,start.y,end.x,end.y].join(',');
  if(pairs.has(pair))continue;
  pairs.add(pair);
  candidates.push({leg,start,end,lower:access+exit});
 }
 // The previous four pairs could spend eight searches on the same
 // blocked curb. Count unique directed walks instead, for this preview only.
 const approaches=new Map(),exits=new Map(),keyOf=p=>p.x+','+p.y;
 let remaining=8;
 function* prove(cache,curb,a,b){
  const key=keyOf(curb);
  if(!cache.has(key)){
   if(!remaining)return null;
   remaining--;
   yield;
   const proof=yield* surveyBoardingWalk(a,b,{width,passable,roadway,walkCost,sliceMs});
   cache.set(key,proof)
  }
  return cache.get(key)
 }
 let best=null;
 for(const {leg,start,end,lower} of candidates.sort((a,b)=>a.lower-b.lower)){
  if(lower>=(best?.walkingDistance??direct))break;
  if(exits.get(keyOf(end))===null)continue;
  const approach=yield* prove(approaches,start,from,start);
  if(!approach||approach.distance+gap(end,to)>=(best?.walkingDistance??direct))continue;
  const exit=yield* prove(exits,end,end,to);
  if(!exit)continue;
  const total=approach.distance+exit.distance;
  if(total<(best?.walkingDistance??direct))best={...leg,kind:'bus',legs:leg.legs??[leg],accessProof:approach,
   walkingDistance:total,longEgress:true,lastWalkDistance:exit.distance,checkedStart:{x:start.x,y:start.y},checkedEnd:{x:end.x,y:end.y}};
 }
 if(best)return best;
 // A local full-walk proof must not restart the short UI deadline.
 // This survey is only a dialog preview, never a movement permission.
 if(direct>4800)return null;
 const proof=yield* surveyBoardingWalk(from,to,{width,passable,roadway,walkCost,sliceMs});
 if(!proof||!proof.points.length||!passable(from.x,from.y))return null;
 let u=from.x,v=from.y,distance=0,until=performance.now()+sliceMs;
 for(const [px,py] of proof.points){
  if(!Number.isFinite(px)||!Number.isFinite(py))return null;
  const length=Math.hypot(px-u,py-v),n=Math.max(1,Math.ceil(length/2));
  for(let k=1;k<=n;k++){
   if(!passable(u+(px-u)*k/n,v+(py-v)*k/n))return null;
   if(performance.now()>=until){yield;until=performance.now()+sliceMs}
  }
  distance+=length;u=px;v=py
 }
 if(u!==to.x||v!==to.y||distance+1e-6<direct||Math.abs(distance-proof.distance)>1e-6)return null;
 return {kind:'walk',walkingProof:proof,liveWalkSurvey:true};
}
function previewBusServices(from,to){
 if(cross)return [...throughCandidates(cross,from,to,3000/metresFor(1)),...silverService.services()];
 const request={from,to,accessUnits:Math.max(regionalPlanningAccess,Math.hypot(to.x-from.x,to.y-from.y))};
 const lines=[...silverService.services(),...regionalBus.planningServices(world,request),
  ...campusFederalValidation.planningServices(world,request)];
 return [...new Map(lines.map(leg=>[JSON.stringify([leg.line.route,leg.from,leg.to]),leg])).values()];
}
function offerAutomaticTrip(name,px,py,allowedModes){
 if(!canPlanAtFeet()){
  tell('请先到街上并离开正在使用的车辆，再使用自动出行。');return;
 }
 const destination={name,x:px,y:py};
 const currentModes=()=>allowedModes??new Set(Array.from(document.querySelectorAll('#publicModeFilters input[value]:checked:enabled'),p=>p.value));
 const chosen=new Set(currentModes()),modeKey=JSON.stringify([...chosen].sort());
 const modesCurrent=()=>modeKey===JSON.stringify([...currentModes()].sort());
 const busRequested=chosen.has('公交');
 let preview={from:{x,y},plan:{kind:'unavailable'}};
 const openedSerial=tripApprovalSerial;
 let stablePreview=null;
 let pendingSlices=0,survey=null,surveyResult=null,surveyAttempt=null,surveyDone=false;
 const platform=n=>transitPlatformPoint(routeStop(n),'公交');
 const samePoint=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
 const contextCurrent=job=>!!job&&openedSerial===tripApprovalSerial&&tripApproval.open&&modesCurrent()&&
  job.scene===world&&job.rev===world.busGroundRevision?.()&&canPlanAtFeet()&&samePoint(job.from,{x,y})&&!!job.scope&&
  job.scope===society.visualReturnScope()&&!society.sessionRejected();
 const discardStale=()=>{
  if(surveyAttempt&&!contextCurrent(surveyAttempt)){
   survey=null;surveyResult=null;surveyAttempt=null;surveyDone=false;stablePreview=null;pendingSlices=0;return true
  }
  return false
 };
 const reusable=()=>{
  if(!contextCurrent(surveyResult))return false;
  const p=surveyResult.plan;
  if(p.kind==='walk'&&p.liveWalkSurvey)return walkable(x,y,0)&&walkable(destination.x,destination.y,0);

  return previewBusServices(surveyResult.from,destination).some(leg=>leg.line.mode==='公交'&&leg.line.route===p.line.route&&
   leg.from===p.from&&leg.to===p.to&&leg.line.name===p.line.name&&
   (!leg.legs||sameAutoPlan({...leg,kind:p.kind,longEgress:p.longEgress},p)))&&samePoint(p.checkedStart,platform(p.from))&&samePoint(p.checkedEnd,platform(p.to))&&
   walkable(x,y,0)&&walkable(destination.x,destination.y,0);
 };
 function resumeSurvey(job){
  if(openedSerial!==tripApprovalSerial||!tripApproval.open||!survey||survey!==job)return;
  if(!contextCurrent(survey)){discardStale();return}
  const step=job.search.next();
  if(!contextCurrent(job)){discardStale();return}
  if(!step.done){setTimeout(()=>resumeSurvey(job),0);return}
  survey=null;surveyDone=true;
  if(step.value)surveyResult={from:job.from,scope:job.scope,rev:job.rev,scene:job.scene,plan:step.value};
  preview=planWithBudget();describe(preview.plan);
 }
 const planWithBudget=()=>{
  uiPathBudget=createPathBudget({sliceMs:UI_PATH_SLICE_MS,maxProbes:7000});
  try{
   discardStale();
   if(reusable()){
    if(!surveyResult.plan.liveWalkSurvey)return surveyResult;
    // Keep a completed one-shot walk when the normal deadline expires again.
    // A fresh, provably better operating service still wins.
    const fresh=sampleAutomaticTrip(destination,chosen),p=fresh.plan,w=surveyResult.plan.walkingProof.distance;
    if(p.kind==='coast-ferry'||p.kind==='metro2'&&Number.isFinite(p.score)&&p.score<w||
       p.kind==='bus'&&Number.isFinite(p.walkingDistance)&&p.walkingDistance<w)return fresh;
    return surveyResult
   }
   return sampleAutomaticTrip(destination,chosen)
  }
  finally{uiPathBudget=null}
 };
 function describe(plan,changed=false){
  if(openedSerial!==tripApprovalSerial)return;
  if(!modesCurrent()){closeTripApproval();tell('交通方式已变化，请重新规划。');return}
  discardStale();
  stablePreview=null;const previousOfferKey=tripApprovalOfferKey;tripApprovalOfferKey=null;
  const pending=busRequested&&regionalBus.planningPending?.(world),campusPending=busRequested&&campusFederalValidation.planningPending(world),
   shortPending=busRequested&&(silverRightSurvey.relevant(x,y,regionalPlanningAccess)&&silverRightSurvey.state(world)==='validating'||!world63OwnerPlay&&apricotSix.relevant(x,y,regionalPlanningAccess)&&apricotSix.state(world)==='validating'),
   xuelinPending=busRequested&&xuelinValidation.state(world,civicValidation.compiled(world),x,y,civicValidation.settled(world))==='validating';
  const checking=pending||campusPending||shortPending||xuelinPending;
  const readyPlan=['walk','bus','bus-partial','metro2','coast-ferry'].includes(plan.kind);
  if(busRequested&&!readyPlan&&civicStopPending()){
   // Leave the idle slices to the feeder survey instead of starting a new
   // city-wide path search on every animation frame and every timer tick.
   tripConfirm.hidden=true;tripWalkInstead.hidden=true;
   tripSummary.textContent='正在核对社区接驳的车道和停靠点…';return
  }
  if(busRequested&&plan.kind==='walk'&&apricotLocal.pendingOrigin(world,column(x),row(y))){
   tripConfirm.hidden=true;tripWalkInstead.hidden=true;
   tripSummary.textContent='正在核对出发站的公交线路…';return
  }
  if(plan.kind==='pending'&&pendingSlices<8||checking&&!readyPlan){
   tripConfirm.hidden=true;tripWalkInstead.hidden=true;
   tripSummary.textContent=plan.kind==='pending'?'正在规划前往 '+name+' 的路线…':'正在核对附近已登记公交的车道和停靠点…';
   if(plan.kind==='pending'&&openedSerial===tripApprovalSerial){
    pendingSlices++;
    setTimeout(()=>{
     if(openedSerial!==tripApprovalSerial)return;
     preview=planWithBudget();
     describe(preview.plan);
    },0);
   }
   return;
  }
  if(plan.kind==='pending')plan={kind:'unavailable'};
  if(busRequested&&!checking&&!surveyDone&&['unavailable','walk'].includes(plan.kind)&&Math.hypot(x-px,y-py)>3400){
   if(!survey){
    const from={x,y},scope=society.visualReturnScope();
    const search=surveyBusWalks(from,destination,previewBusServices(from,destination),platform,{width:world.w,passable:(u,v)=>walkable(u,v,0),
     roadway:(u,v)=>{const place=pedestrianRoadPlace(world.at(u,v),u,v);return place==='road'?1:place==='zebra'?.18:0},
   walkCost:(u,v)=>pedestrianWalkingPenalty(world.at(u,v),u,v)});
    if(!scope||society.sessionRejected()){surveyDone=true;describe(plan);return}
    survey={search,from,scope,scene:world,rev:world.busGroundRevision?.()};surveyAttempt=survey;const job=survey;setTimeout(()=>resumeSurvey(job),0);
   }
   tripConfirm.hidden=true;tripWalkInstead.hidden=true;
   tripSummary.textContent='正在核对公交站与目的地之间的步行路线…';return
  }
  if(survey){survey=null;surveyDone=true}
  if(!checking&&(!busRequested||!civicStopPending())&&plan.kind!=='coast-ferry')
   stablePreview={x,y,scope:society.visualReturnScope(),scene:world,rev:world.busGroundRevision?.()};
  const noRoute=plan.kind==='unavailable';
  tripApprovalOfferKey=JSON.stringify([name,px,py,plan.kind,plan.from,plan.to,plan.id,plan.line?.route??plan.line?.name,plan.remaining,plan.walkCandidate,plan.longEgress,plan.legs?.map(l=>[l.from,l.to,l.line.route])]);
  if(previousOfferKey!==tripApprovalOfferKey)tripSummary.scrollTop=0;
  tripConfirm.hidden=noRoute;tripWalkInstead.hidden=!noRoute;
  tripWalkInstead.onclick=()=>{
   if(!canPlanAtFeet()){tripSummary.textContent='请先到街上，再从当前位置开始步行。';return}
   if(autoTrip&&!cancelAutoTrip())return;
   closeTripApproval();transitGuide?.cancel();guideWalkingDestination(name,px,py)
  };
  if(noRoute){
   tripSummary.textContent=unboardedTripCaption(name,plan.kind,busRequested)+' 当前没有可确认的最后一站。';
   if(openedSerial===tripApprovalSerial&&!tripApproval.open)tripApproval.showModal();
   return
  }
  if(plan.kind==='coast-ferry'){
   tripSummary.textContent=rebuilt?'先核对 '+plan.from+' 的正式步行码头与实际原船班次 → 确认免费登船 → 在 '+plan.to+' 正式下船后继续步行。':'步行到 '+plan.from+' 栈桥 → 等同一艘实船停稳，自动上船 → 在 '+plan.to+' 下船 → 步行至 '+name+'。晓港渡轮试点不扣费。';
   return
  }
  if(plan.kind==='metro2'){
   tripSummary.textContent='步行到 '+plan.from+' → 进站并步行到站台 → 等实车停稳开门，乘 '+metro2Name+' → 在 '+plan.to+' 下车 → 从 A 口走出 → 步行到 '+name+'。此段地铁不扣费。';
   return
  }
  const partial=plan.kind==='bus-partial',bus=partial||plan.kind==='bus';
  const totalWalk=plan.kind==='bus'&&Number.isFinite(plan.walkingDistance)&&plan.walkingDistance>=0
   ?'室外步行共约 '+Math.round(kilometres(plan.walkingDistance)*1000)+' 米。':'';
  const lastWalk=plan.longEgress?'（已核对步行路径，约 '+Math.round(kilometres(plan.lastWalkDistance)*1000)+' 米）':'';
  if(plan.legs?.length>1){
   const steps=rideGroups(scopedCityBusBook(plan.legs),plan.legs).map(l=>l.line.mode==='地铁'?'步行到 '+l.from+' → 进站并步行到站台 → 等实车停稳开门，乘 '+l.line.label+' → 在 '+l.to+' 下车 → 从 A 口走出':'步行到 '+l.from+' → 等实车停稳开门，乘 '+(typeof busNumber==='function'?busNumber(l.line):l.line.label)+' → 在 '+l.to+' 下车');
   const ending=partial?'。这是目前能到的最后一站，距 '+name+' 约 '+Math.max(1,Math.round(kilometres(plan.remaining)*1000))+' 米（直线），下车后会核对剩余步行路线；没有确认可走的路就留在站边。':' → 步行到 '+name+lastWalk+(steps.length>1?'。已核对换乘和末段步行。':'。全程同车，无需换乘。');
   tripSummary.textContent=(changed?'路线有变，已按当前位置重新规划。':'从当前位置出发。')+totalWalk+steps.join(' → ')+ending+' 本次这些班线不扣费。';
   return
  }
  tripSummary.textContent=(changed?'路线有变，已按当前位置重新规划。':'从当前位置出发。')+totalWalk+(partial?'步行到 '+plan.from+'，候车并乘实车。'+partialTripCaption(name,plan)+' 本次不扣费。':bus?'步行到 '+plan.from+' → 等实车停稳开门 → 自动上 '+(typeof busNumber==='function'?busNumber(plan.line):plan.line.label)+' → 在 '+plan.to+' 下车 → 步行到 '+name+lastWalk+'。这条班线未接入票务，本次不扣费。':unboardedTripCaption(name,plan.kind,busRequested))
 }
 refreshTripPlanning=(changed=false)=>{
  if(openedSerial!==tripApprovalSerial||!tripApproval.open||!canPlanAtFeet())return;
  if(!modesCurrent()){closeTripApproval();tell('交通方式已变化，请重新规划。');return}
  discardStale();
  if(!changed&&stablePreview&&stablePreview.scene===world&&samePoint(stablePreview,{x,y})&&stablePreview.rev===world.busGroundRevision?.()&&
     stablePreview.scope===society.visualReturnScope()&&!society.sessionRejected())return;
  if(!changed&&survey)return;
  if(busRequested&&['pending','unavailable'].includes(preview.plan.kind)&&civicStopPending())return;
  preview=planWithBudget();
  describe(preview.plan);
 };
 // Only a sampled plan may start the one-shot long walk survey.
 tripConfirm.onclick=()=>{
  if(openedSerial!==tripApprovalSerial||!tripApproval.open)return;
  if(!canPlanAtFeet()){closeTripApproval();tell('当前位置不能开始自动出行，请先回到街上。');return}
  if(!modesCurrent()){closeTripApproval();tell('交通方式已变化，请重新规划。');return}
  if(discardStale()){preview=planWithBudget();describe(preview.plan,true);return}
  const fresh=planWithBudget();
  const {plan}=fresh;
  if(plan.kind==='unavailable'||plan.kind==='pending'){preview=fresh;describe(plan,true);return}
  if(!sameAutoPlan(plan,preview.plan)){preview=fresh;describe(plan,true);return}
  if(autoTrip&&!cancelAutoTrip())return;
  closeTripApproval();
  transitGuide?.cancel();
  const partial=plan.kind==='bus-partial';
  if(plan.kind==='coast-ferry'){
   if(rebuilt){openReviewedCoast(plan.from,plan.to,destination);return}
   const scope=coastScope();if(!scope)return;
   autoTrip={coast:true,plan,scope,destination,state:'coast-approach'};
   if(!startAutoWalk({...plan.board,exactFootPoint:true})){
    cancelAutoTrip();tell('未能步行到渡轮栈桥，请另选路线。');
   }
   return
  }
  if(plan.kind==='metro2'||plan.legs?.[0]?.line?.mode==='地铁'){
   if(!society.visualReturnScope()||!society.live()||society.boardingIssue()){tell(society.boardingIssue()||'当前不能乘地铁。');return}
   const legs=plan.legs??[{from:plan.from,to:plan.to,line:{mode:'地铁',route:'metro2',label:metro2Name}}];
   const gate=plan.gate??metroStreetGate(legs[0].from);
   autoTrip={state:'metro-approach',metro:true,from:legs[0].from,to:legs[0].to,destination,longEgress:plan.longEgress,scope:society.visualReturnScope(),legs,index:1,leg:legs[0]};
   if(!gate||!startAutoWalk({...gate,name:legs[0].from},true)){
    cancelAutoTrip();tell('未能步行到地铁入口，请另选路线。');
   }
   return
  }
  if(!partial&&plan.kind!=='bus'){
   // The verified preview establishes reachability, not permission to
   // traverse a now-occupied segment. The normal live guide checks obstacles.
   if(plan.walkingProof&&!plan.liveWalkSurvey){
    if(!startAutoWalk({...destination,walkingProof:plan.walkingProof}))
     tell('已核验步行路线，但从当前位置没能起步。请稍后再试或改选手动步行。');
   }else guideWalkingDestination(name,px,py);
   return
  }
  const scope=society.visualReturnScope();
  if(!scope||!society.live()||society.boardingIssue()){tell(society.boardingIssue()||'当前不能乘车。');return}
  const station=routeStop(plan.from);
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
// A page can miss both the stop and a visibility event. Keep each leg on
// its last accepted phase until a foreground read matches the original rider.
let travelEpoch=0;
function invalidateTravel(){travelEpoch++}
document.addEventListener('visibilitychange',invalidateTravel);
document.addEventListener('freeze',invalidateTravel);
window.addEventListener('pagehide',invalidateTravel);
window.addEventListener('pageshow',event=>{if(event.persisted)invalidateTravel()});
function passengerClock(owns=()=>true){
 if(!world63OwnerPlay)return phase=>phase;
 const scope=society?.visualReturnScope();
 let epoch=travelEpoch,wall=Date.now(),phase=society?.trafficTime();
 let pending=false,waiting=false,retry=0,changed=false;
 return current=>{
  const now=Date.now(),gap=now-wall;
  const identity=busSeatScope(scope,society?.visualReturnScope(),society?.sessionRejected());
  if(identity==='changed')changed=true;
  if(changed||document.hidden)return null;
  if(epoch!==travelEpoch||identity!=='same'||society?.roadClockPaused()!==false||
     gap<0||gap>2500||!Number.isFinite(current)||current<phase-2000||current>phase+gap+2000){
   if(!waiting)tell('正在核对原行程和世界时间。');
   waiting=true
  }
  if(!waiting){
   phase=Math.max(phase,current);wall=now;return phase
  }
  if(!pending&&performance.now()>=retry){
   const requested=travelEpoch;
   pending=true;
   society.refreshResidents().then(result=>{
    if(document.hidden||requested!==travelEpoch||changed)return;
    const status=busSeatScope(scope,result?.visualReturnScope,society.sessionRejected());
    if(status==='changed'){changed=true;return}
    if(status!=='same'||scope!==society.visualReturnScope()||!result?.me||
       result.paused!==false||result.trafficClock?.paused!==false||!owns(result.me))return;
    const received=Date.now();
    const observed=confirmedBusResumePhase({before:phase,wallBefore:wall,sample:result.trafficClock,wallAfter:received});
    const projected=society.trafficTime();
    if(observed===null||!Number.isFinite(projected)||Math.abs(projected-observed)>2000)return;
    phase=observed;wall=received;epoch=requested;waiting=false
   }).catch(()=>{}).finally(()=>{pending=false;retry=performance.now()+1000})
  }
  return null
 }
}
const openTransit=transport({
 passengerClock,
 currentRailGate,
 streetBus:world63OwnerPlay?silverService:null,
 busPlatform:name=>transitPlatformPoint(routeStop(name),'公交'),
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
 tramPlatform:name=>transitPlatformPoint(routeStop(name),'有轨电车'),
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
 railScope:()=>{const scope=society?.visualReturnScope();return world63OwnerPlay&&scope===visualScope&&!society?.sessionRejected()?scope:null},
 railArrivalCheckpoint:(journey,original,line)=>{
  const current=society?.tradeSnapshot()?.me,scope=society?.visualReturnScope();
  if(world63OwnerPlay&&scope&&scope===visualScope&&current&&original.cid===current.cid&&
     original.generation===current.generation)
   checkpointRailArrival(()=>sessionStorage,scope,journey,original,line);
 },
 railArrivalSaved:()=>{
  const scope=society?.visualReturnScope(),me=society?.tradeSnapshot()?.me;
  if(!world63OwnerPlay||!visualReturn||scope!==visualScope)return;
  const arrival=confirmedPendingRailArrival(()=>sessionStorage,scope,me,transportLines);
  if(arrival&&metro?.name===arrival.to&&savedRailArrivalPose(here()))
   clearPendingRailArrival(()=>sessionStorage);
 },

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
     const platform=transitPlatformPoint(routeStop(name),mode);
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
let reviewedCoastOpening=null;
function openReviewedCoast(from,to,destination=null){
 if(!rebuilt)return false;
 if(reviewedCoastOpening)return true;
 const scope=coastScope();
 if(!scope||scope!==rebuilt.session.scope||rebuilt.session.locked()||rebuilt.active()||
   !coastFerryStops.some(s=>s.name===from)||!coastFerryStops.some(s=>s.name===to)||from===to||
   !canPlanAtFeet()||society?.live()!==true||paused()){
  tell('正式渡轮的当前位置或角色尚未核对，请稍后重试。');return true
 }
 const intent={mode:'ferry',service:'north-bay-ferry:coast-pilot-v1',from,to};
 reviewedCoastOpening=intent;
 Promise.resolve().then(async()=>{
  try{
   if(reviewedCoastOpening!==intent||scope!==coastScope()||document.hidden)return;
   if(autoTrip?.coast)cancelAutoTrip();
   closeNavDialogs();stop();clearInput();transitGuide?.cancel();closePerspective();
   const opened=await rebuilt.publicTransport(intent,arrival=>{
    if(!destination||autoTrip||scope!==coastScope()||scope!==rebuilt.session.scope||
       arrival.mode!=='ferry'||arrival.service!==intent.service||arrival.from!==from||arrival.to!==to||
       !Array.isArray(arrival.point)||Math.hypot(x-arrival.point[0],y-arrival.point[1])>.01)return;
    if(!startAutoWalk(destination))tell('已真实下船，暂未核对到目的地步行路线，请重新导航。');
   });
   if(!opened)tell('未核对到原码头正式行程，人物保留当前确认位置。');
  }catch{tell('渡轮正式服务暂未同步，人物保留当前确认位置。')}
  finally{if(reviewedCoastOpening===intent)reviewedCoastOpening=null}
 });
 return true
}
function boardCoast(phase,trip){
 if(rebuilt){
  const s=coastFerryStops.find(q=>Math.hypot(x-q.x,y-q.landY)<650);
  const from=trip?.plan?.from??s?.name,to=trip?.plan?.to??coastFerryStops.find(q=>q.name!==from)?.name;
  return from&&to?openReviewedCoast(from,to,trip?.destination):false;
 }
 const boat=coastService?.at(phase);
 if(!coastCanBoard(boat))return false;
 if(trip&&!coastAutoBoard({trip,scope:coastScope(),service:coastService,voyage:boat,feet:[x,y],
  running:society?.live(),painted:coastRendered,now:coastNow()}))return false;
 coastRide={clock:passengerClock(),id:boat.id,cycle:boat.cycle,to:boat.to,trip};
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
 if(rebuilt)return !!coastScope()&&canPlanAtFeet()&&!rebuilt.active()&&!rebuilt.session.locked()&&
  !paused()&&society?.live()===true&&!document.hidden&&coastFerryStops.some(s=>Math.hypot(x-s.x,y-s.landY)<650);
 const me=society?.tradeSnapshot()?.me,metro2Journey=me?.metro2Journey;
 const activeMetro=metro2Journey&&metro2Journey.generation===(me.generation??0);
 return !activeMetro&&!metro2Busy&&!trainRide&&!coastRide&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!silverRide&&!inDetention()&&!indoor()&&
  (!document.hidden||!!autoTrip)&&!paused()&&coastService?.canBoard(boat,[x,y],society?.live()===true,
   coastBerthVisible(boat,coastRendered,coastNow()))
}
function updateCoastRide(){
 const time=society?.trafficTime();
 const checked=coastRide?coastRide.clock(time):time;
 if(coastRide&&!Number.isFinite(checked))return;
 const boat=coastService.at(checked);
 const stop=coastFerryStops.find(s=>Math.hypot(x-s.x,y-s.landY)<650);
 coastHud.hidden=(!coastRide&&!stop)||indoor();
 coastBoard.hidden=!coastCanBoard(boat);
 if(rebuilt){
  const title='查看正式渡轮',caption='晓港原免费渡轮：仅使用核验后的正式码头和乘船记录。';
  if(coastBoard.textContent!==title)coastBoard.textContent=title;
  if(coastCaption.textContent!==caption)coastCaption.textContent=caption;
  return;
 }
 if(coastRide){
  const trip=coastRide.trip;
  if(trip&&(society?.sessionRejected()||coastScope()&&trip.scope!==coastScope())){
   coastRide=null;autoTrip=null;delete canvas.dataset.coastFerry;return
  }
  if(!boat||boat.id!==coastRide.id||trip&&(!coastScope()||society?.live()!==true))return;
  [x,y]=[boat.x,boat.y];canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
  if(coastArrival(coastRide,boat)&&(!trip||coastBerthVisible(boat,coastRendered,coastNow()))&&walkable(...boat.pier,0)&&
   !occupiedLanding(roadBodies,...boat.pier)){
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
// A screen hit identifies the rendered facade, not the ground behind it.
// Re-read the same door when the player confirms. Blank land has no POI.
function mapPickDestination(u,v,hit,groundOnly,anchor=street[hit]){
 if(!Number.isFinite(u)||!Number.isFinite(v))return null;
 if(!groundOnly&&hit){
  if(!anchor?.[2])return null;
  const tile=world.at(anchor[0],anchor[1]),door=tile?.stops?.[hit];
  if(!door||door[2]!==anchor[2])return null;
  const point=publicDoorPoint(tile,hit);
  const exact=resolveMapAccess(door[2],point,{approximate:false});
  if(exact||/^(?:bus$|stop|metro|tram)/.test(hit))return exact;
  return resolveMapAccess(door[2],point,{safeArea:(a,b)=>world.at(a,b)===tile&&publicAreaGround(a,b)})
 }
 const tile=world.at(u,v);
 if(!tile||!walkable(u,v,0)||tile.network?.tunnel)return null;
 if(groundOnly)return {point:[u,v],name:'所选地面',approximate:false};
 const road=pedestrianRoadPlace(tile,u,v)||onRoad(tile,u,v);
 if(!road)return null;
 return resolveMapAccess('所选路面',[u,v],{safeArea:(a,b)=>world.at(a,b)===tile&&publicAreaGround(a,b)})
}
function formalFinderMode(readControl){
 if(typeof readControl!=='function')return null;
 const ids=['autoPublicTrip','walkTrip','navigate','motorwayMode'];
 const chosen=ids.filter(id=>readControl(id)?.checked===true);
 if(chosen.length!==1)return null;
 const control=readControl(chosen[0]);
 return control&&!control.disabled?chosen[0]:null;
}
function allowedFormalFinderRoad(){
 if(blockIndoorFinderRoute())return false;
 if(cab||cycleRide||passage||silverRide||bridgeRide||coastRide||roadTrip){
  $('tripIntro').textContent='你正在乘车或执行城际行程；请结束当前行程后再选择目的地。';return false
 }
 return true
}
function selectFormalDestination(name,point){
 if(blockIndoorFinderRoute())return;
 const mode=world63OwnerPlay?formalFinderMode($):($('autoPublicTrip')?.checked?'autoPublicTrip':'walkTrip');
 if(!mode){$('tripIntro').textContent='请选择且只选一种出行方式，尚未开始导航。';return}
 // Recheck the exact confirmed point. A stale bus platform, rental or
 // ground pick must not be silently moved to a neighbouring address.
 const live=resolveMapAccess(name,point,{approximate:false});
 if(!live){
  const message=unreachableDestinationCaption(name,point?'roadless':'blank');
  if($('tripIntro'))$('tripIntro').textContent=message;else tell(message);
  return
 }
 name=live.name;point=live.point;
 if(!walkable(point[0],point[1],0)){
  $('tripIntro').textContent='入口已经无法通行，请重新选择地点。';return
 }
 const directionOnly=mode==='navigate'||mode==='motorwayMode';
 if(cab||cycleRide||passage||silverRide||bridgeRide||coastRide||roadTrip||car&&!directionOnly){
  $('tripIntro').textContent=car&&!directionOnly?'本站附近尚无已接通的自动驾车路线。可先停车下车，再用自动步行或公交。':'你正在乘车或执行城际行程；请结束当前行程后再选择目的地。';return
 }
 $('travel').close();
 const [u,v]=point;
 canvas.dataset.destinationClickAt=String(performance.now());
 // A public-route quotation is not confirmation to abandon ordinary walking.
 // Existing automatic transport keeps its original cancellation guard.
 if(mode==='autoPublicTrip'&&!autoTrip){offerAutomaticTrip(name,u,v);return}
 if(autoTrip&&!cancelAutoTrip())return;
 transitGuide?.cancel();
 if(mode==='autoPublicTrip'){offerAutomaticTrip(name,u,v);return}
 if(mode==='walkTrip'){guideWalkingDestination(name,u,v);return}
 // A direction marker is never an automatic road journey or walking guide.
 // Same-city/unverified city in motorway mode retains only the requested arrow.
 // An ordinary measured door path is not owned by transitGuide.cancel().
 if(directNamedFootRoute())stop();
 setWaypoint({name,x:u,y:v,directionOnly:true});
 tell(mode==='motorwayMode'?'本地点仅设自驾指路方向，未启动城际自驾；请选择可核实的跨城公路目的地。':'已保留目的地方向，按箭头自行行驶，点击方向提示可取消。');
}
function publicAreaGround(u,v){
 const tile=world.at(u,v);
 return !!tile&&!tile.lake&&!tile.network?.tunnel&&!pedestrianRoadPlace(tile,u,v)&&!onRoad(tile,u,v);
}
function resolveMapAccess(name,point,{approximate=true,safeArea=null}={}){
 if(!Number.isFinite(point?.[0])||!Number.isFinite(point?.[1]))return null;
 const tile=world.at(point[0],point[1]);
 if(!tile)return null;
 const exact=resolveSafeDestination(name,point,(u,v)=>walkable(u,v,0),{approximate:false,safeArea});
 if(exact||!approximate||tile.lake||tile.network?.tunnel)return exact;
 return resolveSafeDestination(name,point,(u,v)=>walkable(u,v,0),{approximate:true,
  safeArea:(u,v)=>world.at(u,v)===tile&&publicAreaGround(u,v)&&(!safeArea||safeArea(u,v))});
}
function finderEntrance(entry){
 const station=entry.ruralVisitPhysical||entry.busSide||/^(bus:|door:(?:bus$|stop|metro|tram))/.test(entry.key);
 return resolveMapAccess(entry.name,entry.point(),{approximate:!station&&!entry.roadSide,
  safeArea:/^(area|center):/.test(entry.key)?publicAreaGround:null});
}
function openCivicRoute(target,driving=false){
 // An original public unit may keep its stable door ID in another signed
 // tile after map reconstruction. Never search its former tile if indexed.
 // The existing exact ID Finder resolves the current door on user selection.
 const door=target?.door??target?.id;
 // National overview's original city-center choice historically resolved
 // the city hall. Its signed replacement may be far from that old cell.
 const center=target?.kind==='city-center';
 const capital=center&&Number.isSafeInteger(target.city)&&capitals[target.city];
 const exactCapital=capital&&capital.city===target.city&&capital.i===target.i&&capital.j===target.j&&
  capital.name===target.landmark&&target.name===cityNames[capital.city]+'市中心'&&door==null;
 if(center&&!exactCapital){tell('原市中心选择已变化，请重新查看。');return false}
 // 云埠、松泽的原中心是普通地面站，不改成政务大厅。
 const centerDoor=exactCapital&&(capital.city===0||capital.city>=3)?
  (capital.city===0?'district-0-0':'road-'+originalCapitalBlockKey(capital.i,capital.j)*4):null;
 if(centerDoor&&rebuilt?.measuredKey('door:'+centerDoor)){
  openDestinationFinder(null,centerDoor,driving);return true
 }
 // Education uses the original school's road-* building ID. Require the
 // complete existing school catalogue identity, never a generic road ID.
 const school=Number.isSafeInteger(target?.index)&&schools[target.index];
 const schoolDoor=school&&school.id===door&&['id','name','city','stage','grade','i','j','index'].every(k=>school[k]===target[k]);
 if(target?.kind!=='rented-apartment'&&typeof door==='string'&&(/^(district|front)-[0-9]+-[0-9]+$/.test(door)||schoolDoor)&&rebuilt?.measuredKey('door:'+door)){
  openDestinationFinder(null,door,driving);return true;
 }
 // Seed the regular Finder without moving, boarding, ejecting, or selecting
 // a generic shuttle origin. Resolve the exact endpoint again at selection.
 const resolve=()=>{
  const candidate=civicDestination(target,{lookup:(i,j)=>world.at(i*width,originY(j)),walkable:(u,v)=>walkable(u,v,0),
   streetPlace:(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),approximate:true,
   nearbyGround:(tile,u,v)=>world.at(u,v)===tile&&publicAreaGround(u,v)});
  // Do not relabel an unrelated old road marker as a known city hall.
  return centerDoor&&candidate?.id!==centerDoor?null:candidate
 };
 const selected=resolve();
 if(!selected){tell('未核对到「'+(target?.name||'这个地点')+'」的可导航入口。');return false}
 openDestinationFinder({selected,resolve,driving});return true;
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
  const live=mapPickDestination(point[0],point[1],id,false,point);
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
function verifiedRuralVisitDestinations({owner,national,seats,cityNames,getMap,walkable,readDoor,mapClient,resolveMapped}){
 if(!owner||!national||!Array.isArray(seats)||seats.length!==63||!Array.isArray(cityNames)||cityNames.length!==63||typeof getMap!=='function'||typeof walkable!=='function'||typeof readDoor!=='function')return [];
 // Exact public feeder receipts already independently verified in #1208/#1219.
 // These are physical visitor points, not a household, room lease or title.
 const publicEntrances=[
  {name:'潮市区新村31',source:'YD-CG-02/village/0153',district:'YD-CG-02-D04',home:'road-203880457#101',door:[10399916,1761388],landing:[10399916,1761412]},
  {name:'辰湾区新村9',source:'YD-BC-02/village/0005',district:'YD-BC-02-D01',home:'road-597308753#101',door:[12530156,5161228],landing:[12530156,5161252]},
  {"name":"贝洲区河湾村21·地籍32238701-2号民居","source":"YD-HT-02/village/0216","district":"YD-HT-02-D05","home":"road-128954805#101","door":[5240636,1114108],"landing":[5240636,1114132]},
  {"name":"青塬区新村12·地籍358462197-1号民居","source":"YD-XL2-05/village/0089","district":"YD-XL2-05-D04","home":"road-1433848788#101","door":[4986364,12390588],"landing":[4986364,12390612]},
  {"name":"青塬区新村12·地籍358462197-2号民居","source":"YD-XL2-05/village/0089","district":"YD-XL2-05-D04","home":"road-1433848789#101","door":[4986956,12390588],"landing":[4986956,12390612]}
 ];
 const matches=(a,b)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&a[0]===b[0]&&a[1]===b[1];
 const result=[];
 for(const p of publicEntrances){
  const city=seats.findIndex(s=>s?.id===p.source.split('/')[0]),building=p.home.slice(0,-4);
  if(city<0||typeof cityNames[city]!=='string'||!cityNames[city])continue;
  const aliases=[cityNames[city]+p.name,p.name+'民居',p.name+'访客入口'];
  // These five old visitor cottages were already migrated with their
  // original public door IDs. The old feeder geometry is not their current
  // floor area or entrance. Resolve only the signed replacement exterior;
  // this shortcut grants neither a room nor any visitor/tenancy permission.
  if(mapClient?.measuredKey('door:'+building)){
   const session=mapClient.session,pin=session.pin,map=session.map,resolve=resolveMapped??mappedBirthDoor;
   const current=()=>{
    const now=map.pin();
    return mapClient.session===session&&mapClient.measuredKey('door:'+building)&&
     map.view().districtFor(building)===p.district&&now.revision===pin.revision&&
     now.manifestDigest===pin.manifestDigest&&now.minor===pin.minor;
   };
   const exact=lot=>lot?.id===building&&lot.district===p.district&&lot.source?.rural===true&&
    lot.spec?.kind==='housing'&&lot.spec.use==='residential';
   const lot=getMap()?.venues?.get(building)?.measured;
   const physical=lot?.rect,known=current()&&exact(lot)&&Array.isArray(physical)&&physical.length===4&&
    physical.every(Number.isFinite)&&physical[2]>0&&physical[3]>0&&Number.isSafeInteger(lot.spec.levels)&&lot.spec.levels>0&&
    Array.isArray(lot.point)&&lot.point.length===2&&lot.point.every(Number.isFinite)&&
    Math.abs(lot.spec.grossM2-metresFor(physical[2])*metresFor(physical[3])*lot.spec.levels)<1e-6;
   const area=known?' · 占地 '+(metresFor(physical[2])*metresFor(physical[3])).toFixed(1)+' ㎡ · 总楼面 '+lot.spec.grossM2.toFixed(1)+' ㎡':'';
   result.push({key:'rural-mapped-visit:'+p.home,name:known?lot.name:p.name,near:known?[...lot.point]:null,city,
    detail:cityNames[city]+' · 现役地图民居入口（不代表可入户）'+area,aliases:[p.name,...aliases],
    measured:building,current,point:()=>null,
    resolveMeasured:async()=>{
     if(!current())return null;
     const lot=await resolve(session,{door:building,home:p.home,floor:1,room:'101'},current);
     return current()&&exact(lot)?lot:null;
    }});
   continue;
  }
  result.push({key:'physical-rural-visit:'+p.home,name:p.name,near:p.landing.slice(),city,
   detail:cityNames[city]+' · 既有民居访客入口（非住房登记、产权或入住）',aliases,ruralVisitPhysical:true,
   point(){
    try{
     const map=getMap(),tile=map?.at(...p.door);
     if(!tile||tile.lake||tile.water||tile.ruralFeeder?.source!==p.source||
        !matches(tile.stops?.[building]?.slice(0,2),p.door))return null;
     const found=readDoor(map,p.home,p.landing,(u,v)=>walkable(u,v,0));
     if(!found||found.home!==p.home||found.lot!==map.venues?.get(building)||
        found.lot.plotId!==building||found.lot.ruralSettlement!==p.source||
        !matches(found.streetFoot,p.landing))return null;
     return p.landing.slice();
    }catch{return null}
   }});
 }
 return result;
}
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
// Old landmark buttons and Finder text results use the same surveyed door.
// Resolve lazily so cataloguing distant districts does not load their maps.
function legacyDistrictDestination(index){
 const district=districts[index];if(!district)return null;
 const [name,i,j,,sight]=district,tile=destinationTile(i,j);
 if(!tile)return null;
 // The historic core is intentionally represented in the separate street
 // registry, not tile.stops. Preserve its actual station entrance.
 if(!tile.key&&sight==='银杏路站'){
  const station=street.bus;
  const access=destinationAccess(station,(u,v)=>walkable(u,v,0),{approximate:false});
  return access?{name:name+' · '+sight,point:access.point}:null;
 }
 const dryFoot=(u,v)=>world.at(u,v)===tile&&walkable(u,v,0)&&!pedestrianRoadPlace(tile,u,v)&&!onRoad(tile,u,v)&&driveSurface(tile,u,v)!=='water';
 const actual=Object.entries(tile.stops).filter(([id,p])=>p?.[2]===sight&&id!=='stop'+tile.key);
 if(actual.length>1)return null;
 if(actual.length===1){
  const [id,p]=actual[0];
  const point=publicDoorPoint(tile,id);
  if(point&&dryFoot(point[0],point[1]))return {name:name+' · '+sight,point:[point[0],point[1]]};
  for(let r=1;r<=12;r++)for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const u=p[0]+dx*r,v=p[1]+dy*r;
   if(dryFoot(u,v))return {name:name+' · '+sight,point:[u,v]};
  }
  return null;
 }
 const area=tile.stops[tile.key?'stop'+tile.key:'bus'];
 const access=destinationAccess(area,(u,v)=>walkable(u,v,0),{approximate:true,safeArea:(u,v)=>world.at(u,v)===tile&&publicAreaGround(u,v)});
 return access?{name:name+'（区域落点）',point:access.point}:null;
}
function selectLegacyDistrict(index,onFailure){
 const district=districts[index];if(!district)return onFailure();
 const [name,i,j]=district;
 if(deferRuralRoute(name,i*width+420,originY(j)+360,()=>selectLegacyDistrict(index,onFailure)))return;
 const live=legacyDistrictDestination(index);
 if(!live)return onFailure();
 selectFormalDestination(live.name,live.point);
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
// Verify the exact already-migrated birth door against the current map
// before using it as a public navigation target. A birth record is not a
// title, tenancy, key, settlement or permission to enter a room.
async function mappedBirthDoor(session,birth,current,loadSlots=()=>import('./city2d-rebuild-housing.js')){
 if(!current()||!Number.isSafeInteger(birth.floor)||birth.floor<1||
    birth.home!==(birth.room==null?birth.door:birth.door+'#'+birth.room))return null;
 const pin=session.pin,map=session.map,district=map.view().districtFor(birth.door);
 if(!district)return null;
 try{
  const [lot,{housingSlots}]=await Promise.all([session.destination(birth.door),loadSlots()]);
  const now=map.pin();
  if(!current()||now.revision!==pin.revision||now.manifestDigest!==pin.manifestDigest||now.minor!==pin.minor||
     map.view().districtFor(birth.door)!==district||lot?.id!==birth.door||lot.district!==district||
     lot.spec?.kind!=='housing'||lot.spec.use!=='residential'||!Array.isArray(lot.point)||lot.point.length!==2||
     !lot.point.every(Number.isFinite)||birth.floor>lot.spec.levels)return null;
  return housingSlots(lot.spec,birth.floor).some(s=>s.room===birth.room)?lot:null;
 }catch{return null}
}
// The same server snapshot, role generation, and housing scope used for
// residential access. A preview book.home is never production authority.
function formalHomeDestinationRecord(){
 if(!world63OwnerPlay||typeof visualScope!=='string'||!/^[a-f0-9]{64}$/.test(visualScope)||
    society?.live()!==true||society.sessionRejected()!==false||
    society.visualReturnScope()!==visualScope)return null;
 const data=society.tradeSnapshot(),me=data?.me,right=verifiedHousing(data);
 if(!me||data.visualReturnScope!==visualScope||me.deceased||me.lifeStatus==='deceased'||
    !Number.isSafeInteger(data.tick)||!Number.isSafeInteger(right?.unit)||!wards[right.unit]||
    (!me.homeTitle&&homeLeaseTiming(data)?.active!==true))return null;
 const address=apartment(right.unit),level=right.floor??1;
 if(!matchesHomeAddress(address,right,level))return null;
 const room=right.room??null;
 const stamp=JSON.stringify([visualScope,right.unit,address.id,right.city,level,right.home??null,room,right.until]);
 return {address,level,room,stamp};
}
async function resolveOfficialResidenceDoor(session,binding,current,loadSlots=()=>import('./city2d-rebuild-housing.js')){
 if(!current())return null;
 const id=binding.address.id,pin=session.pin,map=session.map,district=map.view().districtFor(id);
 if(!district)return null;
 try{
  const [lot,{housingSlots}]=await Promise.all([session.destination(id),loadSlots()]);
  const now=map.pin();
  if(!current()||now.revision!==pin.revision||now.manifestDigest!==pin.manifestDigest||now.minor!==pin.minor||
     map.view().districtFor(id)!==district||lot?.id!==id||lot.district!==district||
     lot.spec?.kind!=='housing'||lot.spec.use!=='residential'||!Array.isArray(lot.point)||lot.point.length!==2||
     !lot.point.every(Number.isFinite)||binding.level>lot.spec.levels)return null;
  // Legacy tenancy proves only a building, never an invented room number.
  return housingSlots(lot.spec,binding.level).some(q=>binding.room===null||q.room===binding.room)?lot:null;
 }catch{return null}
}
function officialResidenceLandmark(binding=formalHomeDestinationRecord()){
 if(!binding||!rebuilt||!rebuilt.measuredKey('door:'+binding.address.id))return null;
 const id=binding.address.id,lot=world.venues.get(id),session=rebuilt.session;
 const current=()=>rebuilt?.session===session&&formalHomeDestinationRecord()?.stamp===binding.stamp;
 const known=lot?.measured?.id===id&&[...residentialUnits(lot)].some(q=>q.floor===binding.level&&
   (binding.room===null||q.room===binding.room&&q.home===id+'#'+binding.room));
 return {key:'home:official',doorKey:'door:'+id,name:known?lot.name:'我的住所',
  near:known?[...lot.measured.point]:null,detail:'我的正式住所 · 选择时核对楼栋入口',
  aliases:['我的住所','我的家','家','回家'],measured:id,current,point:()=>null,
  resolveMeasured:()=>resolveOfficialResidenceDoor(session,binding,current)};
}
// The formal market quote identifies a building and prices, not a room.
// Read the same current signed door as the Finder. Geometric capacity is
// descriptive, never stock or a claim that any other flat may be rented.
async function readMarketHousingGeometry(session,home,right,current,loadSlots=()=>import('./city2d-rebuild-housing.js')){
 if(!current())return null;
 const id=home?.id,pin=session.pin,map=session.map,district=map.view().districtFor(id);
 if(!district)return null;
 try{
  const [lot,{housingSlots}]=await Promise.all([session.destination(id),loadSlots()]);
  const now=map.pin();
  if(!current()||now.revision!==pin.revision||now.manifestDigest!==pin.manifestDigest||now.minor!==pin.minor||
     map.view().districtFor(id)!==district||lot?.id!==id||lot.district!==district||lot.spec?.kind!=='housing'||
     lot.spec.use!=='residential'||!Number.isSafeInteger(lot.spec.levels)||lot.spec.levels<1||lot.spec.levels>999)return null;
  const units=Array.from({length:lot.spec.levels},(_,i)=>housingSlots(lot.spec,i+1)).flat();
  if(!units.length||units.some(q=>!Number.isFinite(q.usableM2)||q.usableM2<=0))return null;
  const result={geometrySchema:'map-housing-geometry-v1',name:lot.name,capacity:units.length,levels:lot.spec.levels,
   minM2:Math.min(...units.map(q=>q.usableM2)),maxM2:Math.max(...units.map(q=>q.usableM2)),measured:true};
  if(!right)return result;
  if(right.city!==home.city||!matchesHomeAddress(home,right,right.floor??1))return null;
  if(right.room==null)return {...result,legacy:true};
  const slot=units.find(q=>q.floor===right.floor&&q.room===right.room);
  return slot?{...result,floor:slot.floor,room:slot.room,usableM2:slot.usableM2}:null;
 }catch{return null}
}
// Birth registration is a personal landmark, never a tenancy or entry grant.
function birthLandmark(hasCurrentHome=false){
 if(!world63OwnerPlay||!visualScope||society?.sessionRejected()||society?.visualReturnScope()!==visualScope)return null;
 const me=society.tradeSnapshot()?.me,b=me?.birthHome;

 if(!b||!b.home||!b.door||!Number.isSafeInteger(b.x)||!Number.isSafeInteger(b.y))return null;
 const scope=visualScope,{x:u,y:v,door,home,floor,room}=b;
 const current=()=>{
  if(society.sessionRejected()||scope!==visualScope||scope!==society.visualReturnScope())return false;
  const latest=society.tradeSnapshot()?.me?.birthHome;
  return latest?.home===home&&latest.door===door&&latest.room===room&&latest.floor===floor&&latest.x===u&&latest.y===v;
 };
 const aliases=['出生住宅','出生地','出生门牌',...(!book.home&&!hasCurrentHome?['回家','我的家']:[])];
 // The authoritative old door may have moved kilometres away, or be in
 // an unloaded district. Do not probe the old street coordinate or move
 // the scene just to build a shortcut. Resolve the real door on selection.
 if(rebuilt&&rebuilt.measuredKey('door:'+door)){
  const birth={x:u,y:v,door,home,floor,room},lot=world.venues.get(door);
  const known=lot?.measured?.id===door&&[...residentialUnits(lot)].some(q=>q.home===home&&q.floor===floor&&q.room===room);
  return {key:'birth:entrance',doorKey:'door:'+door,name:known?lot.name:'出生住宅',
   near:known?[...lot.measured.point]:null,detail:'我的出生住宅 · 选择时核对正式楼栋入口',aliases,
   measured:door,current,point:()=>null,resolveMeasured:()=>mappedBirthDoor(rebuilt.session,birth,current)};
 }
 // Registration stores a safe sidewalk spawn 24–40 units away.
 // Navigation must end at the actual interactable frontage.
 const tile=world.at(b.x,b.y),entry=tile?.stops?.[b.door];
 if(!Number.isFinite(entry?.[0])||!Number.isFinite(entry[1]))return null;
 const lot=tile.lots?.find(l=>l.plotId===b.door);
 if(!lot?.name||![...residentialUnits(lot)].some(u=>u.home===b.home&&u.floor===b.floor&&u.room===b.room))return null;
 return {key:'birth:entrance',doorKey:'door:'+door,name:lot.name,near:entry.slice(0,2),detail:'我的出生住宅 · 楼栋入口',aliases,
  point:()=>{
   if(!current())return null;
   const block=world.at(u,v),front=block?.stops?.[door];
   if(!front||front[0]!==entry[0]||front[1]!==entry[1])return null;
   const fresh=block.lots?.find(l=>l.plotId===door);
   if(!fresh||![...residentialUnits(fresh)].some(unit=>unit.home===home&&unit.floor===floor&&unit.room===room))return null;
   return walkable(front[0],front[1],0)?front.slice(0,2):null
  }}
}
// Only the public rescue branch is missing from the national finder.
// Use the same catalog as the map generator. Resolving a search label must
// never materialize 63 blocks, produce a resident, or grant access.
function rescueDestinations({owner,national,cityNames,post,width,originY,
  getMap,destinationTile,publicDoorPoint,walkable}) {
  const rows=new Map();
  if (!owner || !national || cityNames.length!==63) return rows;
  for (const [city,town] of cityNames.entries()) {
    const q=post(city,2);
    if (!town || !q || q.branch!==2 || q.city!==city || q.id!=='post-'+city+'-2' ||
        ![q.i,q.j].every(Number.isSafeInteger) || !q.name) continue;
    const {i,j,id}=q,key='door:'+id,name=town+q.name;
    const left=i*width,top=originY(j);
    if (![left,top].every(Number.isFinite)) continue;
    rows.set(key,{key,name,city,detail:town+' · 消防救援',
      aliases:[town+'消防站','消防站',q.name],near:[left+420,top+360],
      point(){
        // A works refresh can replace the entire world while the search
        // dialog is open. Re-read the venue, stop and walkability together.
        const tile=destinationTile(i,j),map=getMap();
        const lots=tile?.lots?.filter(l=>l.plotId===id),door=tile?.stops?.[id];
        if (tile?.x!==left || tile?.y!==top || tile.place?.area?.city!==city ||
            lots?.length!==1 || !Array.isArray(door) || door[2]!==name ||
            ![door[0],door[1]].every(Number.isFinite)) return null;
        const lot=lots[0];
        if (map?.venues?.get(id)!==lot || lot.use!=='civic' || lot.branch!==2 ||
            lot.city!==city || lot.name!==name || lot.closed || lot.site || lot.rebuilt ||
            lot.tower || lot.terminal || lot.facing!=='S' ||
            door[0]!==left+lot.u || door[1]!==top+lot.v+30) return null;
        const p=publicDoorPoint(tile,id);
        if (!p || p[0]!==door[0] || p[1]!==door[1] || map.at(p[0],p[1])!==tile ||
            !walkable(p[0],p[1],0)) return null;
        return p.slice(0,2);
      }});
  }
  return rows;
}

const workplaceRescueIndex=rescueDestinations({owner:world63OwnerPlay,national,cityNames,
 post:workplacePost,width,originY,getMap:()=>world,destinationTile,publicDoorPoint,walkable});
let destinationEntryCache=null,destinationEntryCacheKey='';
function communityDirectory({active,getMap,getRecords,byDoor,builds,cityNames,
  width,originY,walkable,pedestrianRoadPlace,workplaceDoorApproach}){
  const planFor=(id,records)=>{
    const p=records?.[id];
    if(!byDoor.has(id) || p?.phase!=='open' || ![1,2,3].includes(p.kind))return;
    return builds[p.kind];
  };
  const read=()=>{
    if(!active())return [];
    const records=getRecords();
    return Object.keys(records||{}).filter(id=>planFor(id,records))
      .map(id=>[id,records[id].kind]);
  };
  function point(id,kind,previous){
    if(!active())return;
    const records=getRecords(),plan=planFor(id,records),q=byDoor.get(id);
    if(!plan || (kind!=null&&records[id].kind!==kind))return;
    const map=getMap(),access=workplaceDoorApproach(map,id);
    if(!access || access.city!==q.city)return;
    const t=map.at(q.i*width,originY(q.j)),lot=map.venues.get(id);
    if(!lot || !t?.lots?.includes(lot) || lot.use!==plan.use || lot.name!==plan.name ||
       lot.id!==q.key*4+q.slot || lot.firm!=null || lot.sector!=null || lot.branch!=null ||
       lot.schoolIndex!=null || lot.terminal || lot.tower)return;
    const valid=(x,y)=>[x,y].every(Number.isFinite) &&
      Math.hypot(x-access.door[0],y-access.door[1])<29 && map.at(x,y)===t &&
      pedestrianRoadPlace(t,x,y)!=='road' && walkable(x,y,0);
    // Keep the actual entry foot for a normal exit, if still valid and
    // still closest to the very same door. Never reuse an adjacent shop.
    if(previous && valid(previous.x,previous.y)){
      const gap=p=>Math.hypot(p[0]-previous.x,p[1]-previous.y);
      if(Object.entries(t.stops).every(([key,p])=>key===id||gap(p)>gap(access.door)))
        return [previous.x,previous.y];
    }
    return valid(...access.point)?access.point.slice():undefined;
  }
  return {
    stamp:()=>JSON.stringify(read()),
    rows:()=>read().map(([id,kind])=>{
      const q=byDoor.get(id),{name}=builds[kind],city=q.city,town=cityNames[city];
      const zone=q.name.slice(0,2),side=q.slot===2?'西侧':'东侧';
      return {key:'door:'+id,city,name,aliases:[town+name,town+zone+name],
        detail:town+' · '+zone+side+' · 已建成',near:[q.i*width+420,originY(q.j)+360],
        point:()=>point(id,kind)??null};
    }),
    covers:key=>typeof key==='string' && key.startsWith('door:') && active() && !!planFor(key.slice(5),getRecords()),
    exit:(id,previous)=>byDoor.has(id)?point(id,undefined,previous):undefined
  };
}
const workplaceCommunity=communityDirectory({active:()=>world63OwnerPlay&&national&&society?.live()===true&&!society.sessionRejected(),
 getMap:()=>world,getRecords:()=>development,byDoor,builds,cityNames,width,originY,walkable,pedestrianRoadPlace,workplaceDoorApproach});
function communityContinuity({directory,resume,survey,byDoor,builds,
  getMap,getRecords,active,width,originY,workplaceDoorApproach}) {
  const neighbour=(q,records)=>{
    if(!q || ![2,3].includes(q.slot) || records?.[q.id]?.phase!=='open' ||
        ![1,2,3].includes(records[q.id].kind))return;
    const adjacent=byDoor.get('road-'+(q.key*4+5-q.slot));
    if(adjacent?.key!==q.key||adjacent.city!==q.city)return;
    const other=records[adjacent.id];
    if(other?.phase==='open'&&[0,1,2,3].includes(other.kind))return adjacent;
  };
  const paired=(q,adjacent,records,map)=>{
    const t=map.at(q.i*width,originY(q.j));
    if(!t?.fourLane || t.key!==q.key)return;
    for(const p of [q,adjacent]){
      const lot=map.venues?.get(p.id),kind=records[p.id].kind,plan=builds[kind];
      if(!lot || !plan || lot.plotId!==p.id || lot.city!==p.city || lot.id!==p.key*4+p.slot ||
         !t.lots.includes(lot) || t.lots.filter(l=>l.plotId===p.id).length!==1 ||
         lot.site || lot.rebuilt || lot.closed || lot.terminal || lot.tower ||
         lot.use!==plan.use || lot.name!==plan.name || lot.levels!==(kind===0?5:2) ||
         t.stops?.[p.id]?.[2]!==lot.name)return;
    }
    return t;
  };
  function restore(saved,options) {
    const regular=resume(saved,options);
    if(regular!==null || saved?.scene!=='indoor' || saved.version!==2 ||
       saved.mode!=='national-63' || !active())return regular;
    const id=saved.locationId,q=byDoor.get(id),records=getRecords(),other=neighbour(q,records);
    if(!other || records!==options.development || options.map!==getMap())return null;
    const tile=paired(q,other,records,options.map);
    const prior=survey.profiles[survey.lots[id]?.[records[id].kind-1]];
    if(!tile || !prior)return null;
    const [u,v,lo,hi]=prior;
    const dx=saved.streetX-tile.x-u,dy=saved.streetY-tile.y-v;
    // A certified old foot must have been in the same door's unique
    // interaction disk and connected to its actual collision-free apron.
    if(!(Math.hypot(dx,dy)<29 && dy>lo && dy<hi))return null;
    const current=workplaceDoorApproach(options.map,id);
    if(!current || Math.hypot(current.door[0]-saved.streetX,current.door[1]-saved.streetY)<29)return null;
    // Reuse all normal lot, room, current pavement and nearest-door checks.
    // The temporary arguments are never stored. Only a lot can be returned.
    return resume({...saved,streetX:current.point[0],streetY:current.point[1]},options);
  }
  function exit(id,previous) {
    const q=byDoor.get(id);
    if(!q||!active())return directory.exit(id,previous);
    const records=getRecords(),other=neighbour(q,records);
    if(!other)return directory.exit(id,previous);
    // While indoors the street renderer defers syncSites. Apply the
    // authoritative snapshot through its normal API *before* choosing a foot.
    const map=getMap();
    map.syncSites(records);
    if(!paired(q,other,records,map))return null;
    return directory.exit(id,previous)??null;
  }
  return {restore,exit};
}
const workplaceContinuity=communityContinuity({directory:workplaceCommunity,resume:resumeWorkplace,
 survey:{"profiles":[[180,496,-29,22],[190,496,-29,22],[170,496,-29,22],[180,680,-15,29],[190,680,-15,29],[170,680,-15,29],[650,496,-29,22],[650,680,-15,29],[630,680,-15,29],[640,680,-15,29]],"lots":{"road-962793970":[0,null,3],"road-969792530":[1,null,4],"road-894313166":[1,null,4],"road-894313142":[1,null,4],"road-903635414":[1,null,4],"road-910633958":[1,null,4],"road-1062684062":[1,null,4],"road-1057351822":[0,null,3],"road-1099351326":[2,2,5],"road-1094019086":[1,null,4],"road-1046367802":[0,null,3],"road-1041035586":[2,2,5],"road-129128702":[1,null,4],"road-123796486":[0,null,3],"road-161699386":[0,null,3],"road-156367146":[2,2,5],"road-224864574":[2,2,5],"road-219532358":[1,null,4],"road-279921518":[1,null,4],"road-274589302":[0,null,3],"road-290094878":[1,null,4],"road-284762662":[0,null,3],"road-337006822":[0,null,3],"road-331674606":[2,2,5],"road-644758842":[2,2,5],"road-639426626":[1,null,4],"road-551022554":[1,null,4],"road-545690338":[0,null,3],"road-573445714":[0,null,3],"road-568113498":[2,2,5],"road-746741486":[1,null,4],"road-741409270":[0,null,3],"road-722236010":[1,null,4],"road-716903794":[0,null,3],"road-569379426":[2,2,5],"road-564047210":[1,null,4],"road-485806682":[1,null,4],"road-480474466":[0,null,3],"road-491985070":[0,null,3],"road-486652854":[2,2,5],"road-693774070":[0,null,3],"road-688441854":[2,2,5],"road-661104130":[0,null,3],"road-655771914":[2,2,5],"road-997472890":[0,null,3],"road-992140674":[2,2,5],"road-924066290":[1,null,4],"road-918734074":[0,null,3],"road-915912146":[1,null,4],"road-910579930":[0,null,3],"road-1127950362":[2,2,5],"road-1122618146":[1,null,4],"road-1123859318":[1,null,4],"road-1118527102":[0,null,3],"road-1421480178":[2,2,5],"road-1416147962":[1,null,4],"road-1297168430":[1,null,4],"road-1291836214":[0,null,3],"road-1276765406":[1,null,4],"road-1271433190":[0,null,3],"road-1407241282":[0,null,3],"road-1401909066":[2,2,5],"road-1582530426":[2,2,5],"road-1577198210":[1,null,4],"road-1551947330":[1,null,4],"road-1546615114":[0,null,3],"road-626476810":[0,null,3],"road-621144594":[2,2,5],"road-569398386":[2,2,5],"road-564066170":[1,null,4],"road-528670118":[1,null,4],"road-523337902":[0,null,3],"road-763034838":[2,2,5],"road-757702622":[1,null,4],"road-1050422266":[0,null,3],"road-1045090050":[2,2,5],"road-950521094":[1,null,4],"road-945188878":[0,null,3],"road-972944762":[1,null,4],"road-967612546":[0,null,3],"road-1172734346":[1,null,4],"road-1167402130":[0,null,3],"road-1150314122":[1,null,4],"road-1144981906":[0,null,3],"road-1484612814":[2,2,5],"road-1479280598":[1,null,4],"road-1335805994":[1,null,4],"road-1330473778":[0,null,3],"road-1348062590":[1,null,4],"road-1342730374":[0,null,3],"road-1598762198":[1,null,4],"road-1593429982":[0,null,3],"road-1533595662":[2,2,5],"road-1528263446":[1,null,4],"road-363474294":[2,2,5],"road-358142078":[1,null,4],"road-312574258":[0,null,3],"road-307242042":[2,2,5],"road-479696422":[0,null,3],"road-474364206":[2,2,5],"road-359386774":[0,null,3],"road-354054558":[2,2,5],"road-214678798":[0,null,3],"road-209346582":[2,2,5],"road-265708714":[0,null,3],"road-260376498":[2,2,5],"road-241207518":[2,2,5],"road-235875302":[1,null,4],"road-231055634":[1,null,4],"road-225723418":[0,null,3],"road-279967914":[2,2,5],"road-274635698":[1,null,4],"road-388020546":[2,2,5],"road-382688330":[1,null,4],"road-383928494":[1,null,4],"road-378596278":[0,null,3],"road-1337873622":[2,2,5],"road-1332541406":[1,null,4],"road-1305208214":[1,null,4],"road-1299875998":[0,null,3],"road-1235982014":[1,null,4],"road-1230649798":[0,null,3],"road-1439775466":[0,null,3],"road-1434443250":[2,2,5],"road-1401025474":[0,null,3],"road-1395693258":[2,2,5],"road-962793971":[6,null,7],"road-1057351823":[6,null,7],"road-1046367803":[6,null,7],"road-123796487":[6,null,7],"road-161699387":[6,null,7],"road-274589303":[6,null,7],"road-284762663":[6,null,7],"road-337006823":[6,null,7],"road-545690339":[6,null,7],"road-573445715":[6,null,7],"road-741409271":[6,null,7],"road-716903795":[6,null,7],"road-480474467":[6,null,7],"road-491985071":[6,null,7],"road-693774071":[6,null,7],"road-661104131":[6,null,7],"road-997472891":[6,null,7],"road-918734075":[6,null,7],"road-910579931":[6,null,7],"road-1118527103":[6,null,7],"road-1291836215":[6,null,7],"road-1271433191":[6,null,7],"road-1407241283":[6,null,7],"road-1546615115":[6,null,7],"road-626476811":[6,null,7],"road-523337903":[6,null,7],"road-1050422267":[6,null,7],"road-945188879":[6,null,7],"road-967612547":[6,null,7],"road-1167402131":[6,null,7],"road-1144981907":[6,null,7],"road-1330473779":[6,null,7],"road-1342730375":[6,null,7],"road-1593429983":[6,null,7],"road-312574259":[6,null,7],"road-479696423":[6,null,7],"road-359386775":[6,null,7],"road-214678799":[6,null,7],"road-265708715":[6,null,7],"road-225723419":[6,null,7],"road-378596279":[6,null,7],"road-1299875999":[6,null,7],"road-1230649799":[6,null,7],"road-1439775467":[6,null,7],"road-1401025475":[6,null,7],"road-969792531":[null,null,8],"road-894313167":[null,null,8],"road-894313143":[null,null,8],"road-903635415":[null,null,8],"road-910633959":[null,null,8],"road-1062684063":[null,null,8],"road-1099351327":[null,null,9],"road-1094019087":[null,null,8],"road-1041035587":[null,null,9],"road-129128703":[null,null,8],"road-156367147":[null,null,9],"road-224864575":[null,null,9],"road-219532359":[null,null,8],"road-279921519":[null,null,8],"road-290094879":[null,null,8],"road-331674607":[null,null,9],"road-644758843":[null,null,9],"road-639426627":[null,null,8],"road-551022555":[null,null,8],"road-568113499":[null,null,9],"road-746741487":[null,null,8],"road-722236011":[null,null,8],"road-569379427":[null,null,9],"road-564047211":[null,null,8],"road-485806683":[null,null,8],"road-486652855":[null,null,9],"road-688441855":[null,null,9],"road-655771915":[null,null,9],"road-992140675":[null,null,9],"road-924066291":[null,null,8],"road-915912147":[null,null,8],"road-1127950363":[null,null,9],"road-1122618147":[null,null,8],"road-1123859319":[null,null,8],"road-1421480179":[null,null,9],"road-1416147963":[null,null,8],"road-1297168431":[null,null,8],"road-1276765407":[null,null,8],"road-1401909067":[null,null,9],"road-1582530427":[null,null,9],"road-1577198211":[null,null,8],"road-1551947331":[null,null,8],"road-621144595":[null,null,9],"road-569398387":[null,null,9],"road-564066171":[null,null,8],"road-528670119":[null,null,8],"road-763034839":[null,null,9],"road-757702623":[null,null,8],"road-1045090051":[null,null,9],"road-950521095":[null,null,8],"road-972944763":[null,null,8],"road-1172734347":[null,null,8],"road-1150314123":[null,null,8],"road-1484612815":[null,null,9],"road-1479280599":[null,null,8],"road-1335805995":[null,null,8],"road-1348062591":[null,null,8],"road-1598762199":[null,null,8],"road-1533595663":[null,null,9],"road-1528263447":[null,null,8],"road-363474295":[null,null,9],"road-358142079":[null,null,8],"road-307242043":[null,null,9],"road-474364207":[null,null,9],"road-354054559":[null,null,9],"road-209346583":[null,null,9],"road-260376499":[null,null,9],"road-241207519":[null,null,9],"road-235875303":[null,null,8],"road-231055635":[null,null,8],"road-279967915":[null,null,9],"road-274635699":[null,null,8],"road-388020547":[null,null,9],"road-382688331":[null,null,8],"road-383928495":[null,null,8],"road-1337873623":[null,null,9],"road-1332541407":[null,null,8],"road-1305208215":[null,null,8],"road-1235982015":[null,null,8],"road-1434443251":[null,null,9],"road-1395693259":[null,null,9]}},byDoor,builds,width,originY,workplaceDoorApproach,
 getMap:()=>world,getRecords:()=>development,
 active:()=>world63OwnerPlay&&national&&society?.live()===true&&!society.sessionRejected()});
function destinationEntriesStamp(operating,home){
 const birth=society?.tradeSnapshot()?.me?.birthHome;
 const firms=society?.tradeSnapshot()?.firms??[];
 return [
  book.home?.id??'',book.home?.x??'',book.home?.y??'',home?.stamp??'',
  visualScope??'',birth?.home??'',birth?.x??'',birth?.y??'',birth?.room??'',birth?.floor??'',birth?.door??'',
  firms.map(firm=>firm.name+':'+(firm.sites||[]).join(',')).join('|'),
  workplaceCommunity.stamp(),
  regionalBus.finderStatus?.(world)??'',
  JSON.stringify(operating.map(({from,to,line})=>[from,to,line?.route,line?.name])),
  coastScope()||'',
  society?.live()===true?'1':'0'
 ].join('~');
}
function destinationEntries(){
 // Validation can finish without changing the regional lookup status.
 const operating=availableBusServices().map(numberedService);
 const home=formalHomeDestinationRecord(),stamp=destinationEntriesStamp(operating,home);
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
  const actual=()=>{
   if(!near)return null;
   const tile=world.at(near[0],near[1]);
   const door=tile?.stops?.[id];
   if(!door||door[2]!==near[2])return null;
   return publicDoorPoint(tile,id)
  };
  rows.push({key:'door:'+id,name,near,detail,aliases,point:actual});
 };
 // Core door metadata has short HUD labels, but the frontage is the
 // canonical place name. This includes the original in-world bank.
 for(const s of southFronts)door(s.plotId,s.name,street[s.plotId],cityNames[s.city]+' · 银杏路',[street[s.plotId]?.[2]]);
 door('shop','喜乐超市',street.shop,'喜乐城 · 银杏路',['超市']);
 const residence=officialResidenceLandmark(home),landmark=birthLandmark(!!home);
 if(residence)rows.push(residence);
 if(landmark)rows.push(landmark);
 if(book.home&&!world63OwnerPlay)rows.push({key:'home:registered',name:book.home.name,near:[book.home.x,book.home.y],
  detail:'我的住所',aliases:['家','回家'],point:()=>[book.home?.x,book.home?.y]});
 else if(!landmark&&!home)door('home','家门口',street.home,'喜乐城 · 银杏路',['家']);
 const descriptors=[...landmarks,...schools];
 for(const q of descriptors)rows.push({key:'door:'+q.id,name:q.name,near:[q.i*width+420,originY(q.j)+360],
  detail:cityNames[q.city]||'喜乐城 · 联邦大道',
  point:()=>publicDoorPoint(destinationTile(q.i,q.j),q.id)});
 for(const q of destinationAreas)place(q,q.village?'乡镇 · 区域落点':'街区 · 区域落点',cityNames[q.city]?[cityNames[q.city]+q.name]:[], 'area');
 for(const [index,[name,i,j,,sight]] of districts.entries())rows.push({key:'legacy-district:'+i+':'+j,
  name:name+' · '+sight,near:[i*width+420,originY(j)+360],detail:'旧地标 · 选择时核对真实入口',
  aliases:[name,sight],legacyDistrictIndex:index,point:()=>legacyDistrictDestination(index)?.point});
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
 for(const station of workplaceRescueIndex.values()){known.add(station.key.slice(5));rows.push(station)}
 for(const item of workplaceCommunity.rows()){known.add(item.key.slice(5));rows.push(item)}
 for(const entry of verifiedRuralVisitDestinations({owner:world63OwnerPlay,national,seats,cityNames,getMap:()=>world,walkable,readDoor:ruralVisitDoor,mapClient:rebuilt}))rows.push(entry);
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
  const q=routeStop(id),p=q&&transitPlatformPoint(q,'公交');
  if(!p)continue;
  const city=Number.isInteger(q.city)?q.city:nearestSeat(p.x,p.y);
  const identity=busFinderIdentity(id,cityNames[city],operating);
  if(!identity)continue;
  rows.push({key:'bus:'+id,name:id+(id.endsWith('站')?'牌':'站牌'),near:[p.x,p.y],
   ...identity,detail:identity.detail+(metroReserves.has(id)?' · 地铁预留（未开通）':''),point:()=>{
    if(!q.crosstown&&!availableBusServices().some(l=>l.from===id||l.to===id))return null;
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
 // Materializing the birth block also adds the same public map door.
 // Retain its verified personal action, without hiding namesakes.
 const birth=rows.find(q=>q.key==='birth:entrance');
 const exactNear=q=>Array.isArray(q?.near)&&Number.isFinite(q.near[0])&&Number.isFinite(q.near[1]);
 if(birth?.doorKey&&exactNear(birth))rows=rows.filter(q=>q.key!==birth.doorKey);
 if(!at)return rows;
 const names=new Set(),repeated=new Set();
 for(const q of rows){
  if(names.has(q.name))repeated.add(q.name);
  names.add(q.name);
 }
 return rows.map(q=>{
  // Only exact street points carry the original frontage label.
  // Tile centres used to rank distant areas are not door coordinates.
  if(q!==birth&&(!repeated.has(q.name)||!q.key.startsWith('door:')||!q.near?.[2]))return q;
  if(!exactNear(q))return q;
  const dx=q.near[0]-at[0],dy=q.near[1]-at[1];
  const distance=destinationDistanceLabel(metresFor(Math.hypot(dx,dy)));
  if(!distance)return q;
  const bearing=['东','东南','南','西南','西','西北','北','东北'][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
  return {...q,detail:q.detail+' · '+(dx||dy?bearing+'侧直线 ':'')+distance};
 });
}
// Read-only graph index. A station sequence is not an operating service.
// Keep distinct modes, regional stop identities and every line alias.
function* indexPlanningRoutes(lines,stops,cityCount,locate){
 const groups=new Map(),cities=new Map();
 let invalid=0,processed=0;
 for(const line of lines){
  if(++processed%400===0)yield processed;
  const path=line.path;
  if(!line.mode||!line.name||!Array.isArray(path)||path.length<2){invalid++;continue}
  const regions=[];
  for(const name of path){
   const s=stops.get(name);
   if(!s||!Number.isFinite(s.i)||!Number.isFinite(s.j))break;
   if(!cities.has(name))cities.set(name,Number.isInteger(s.city)?s.city:locate(s.i*840+420,s.j*720+360));
   const city=cities.get(name);
   if(!Number.isInteger(city)||city<0||city>=cityCount)break;
   regions.push(city)
  }
  if(regions.length!==path.length){invalid++;continue}
  const a=JSON.stringify(path),b=JSON.stringify(path.slice().reverse());
  const key=JSON.stringify([line.mode,a<b?a:b]);
  let group=groups.get(key);
  if(!group){
   group={mode:line.mode,path:path.slice(),regions:[...new Set(regions)],aliases:new Set(),forward:new Set(),reverse:new Set(),count:0};
   groups.set(key,group)
  }
  group.aliases.add(line.name);group.count++;
  const names=group.path.every((v,i)=>path[i]===v)?group.forward:group.reverse;
  names.add(line.name)
 }
 return {rows:[...groups.values()],invalid}
}
function routeIndexPanel(){
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
 const box=make('details'),summary=make('summary','全国线路规划查询'),info=make('p'),list=make('div');
 info.setAttribute('aria-live','polite');
 const select=(name,choices)=>{
  const e=make('select');e.setAttribute('aria-label',name);
  for(const [value,label] of choices){const option=make('option',label);option.value=value;e.append(option)}
  e.onchange=()=>show(0);return e
 };
 const mode=select('规划交通方式',[['','全部方式'],...[...new Set(transportLines.map(l=>l.mode))].map(m=>[m,m])]);
 const region=select('规划途经城市',[['','全国'],...cityNames.map((name,i)=>[String(i),name])]);
 const order=select('查看站序',[['','原站序'],['reverse','反向查看']]);
 const search=make('input');search.type='search';search.placeholder='线路名或沿途站名';search.maxLength=64;
 search.setAttribute('aria-label','筛选规划线路');search.oninput=()=>show(0);
 let page=0,index=null,building=false;
 const prev=button('前六条',()=>show(page-1)),next=button('后六条',()=>show(page+1));
 function show(n){
  if(!index)return;
  const term=search.value.trim().toLowerCase();
  const rows=index.rows.filter(g=>(!mode.value||mode.value===g.mode)&&
   (!region.value||g.regions.includes(Number(region.value)))&&
   (!term||[...g.aliases,...g.path].some(label=>label.toLowerCase().includes(term))));
  const pages=Math.max(1,Math.ceil(rows.length/6));
  page=Math.max(0,Math.min(n,pages-1));prev.disabled=page===0;next.disabled=page+1===pages;
  info.textContent='全国 '+transportLines.length+' 条记录，归并为 '+index.rows.length+' 组'+(index.invalid?'，待核对 '+index.invalid+' 条':'')+
   '。匹配 '+rows.length+' 组 · '+(page+1)+' / '+pages+' 页';
  list.replaceChildren(...rows.slice(page*6,page*6+6).map(g=>{
   const p=make('p'),same=order.value?g.reverse:g.forward,back=order.value?g.forward:g.reverse;
   const names=make('strong',g.mode+' · '+(same.size?[...same].join('、'):'此方向无独立记录'));
   if(back.size)names.append(make('br'),'相反站序 · '+[...back].join('、'));
   const path=order.value?g.path.slice().reverse():g.path;
   const places=order.value?g.regions.slice().reverse():g.regions;
   p.append(names,make('br'),places.map(i=>cityNames[i]).join(' / '),make('br'),path.join(' → '));return p
  }))
 }
 const builder=indexPlanningRoutes(transportLines,baseTransportStops,cityNames.length,nearestSeat);
 function pump(){
  if(!box.open||!box.isConnected){building=false;return}
  const {done,value}=builder.next();
  if(done){index=value;building=false;show(0);return}
  info.textContent='正在整理规划站序 · '+value+' / '+transportLines.length;
  setTimeout(pump,0)
 }
 box.ontoggle=()=>{if(box.open&&!index&&!building){building=true;pump()}};
 prev.disabled=next.disabled=true;
 box.append(summary,make('p','按交通方式和完整站序归并，保留线路别名。缺少辖区的站点按最近城市归类。仅供查图，反向查看不代表有返程班次。乘车请在找地点中核对运营状态。'),region,mode,order,search,info,list,prev,next);
 return box
}
function regionalDirectory(provider,choose){
 const box=document.createElement('details'),title=document.createElement('summary');
 title.textContent='区域公交站网';
 const city=document.createElement('select'),rows=document.createElement('div'),info=document.createElement('p');
 city.setAttribute('aria-label','公交所在城市');rows.className='destinationMatches';
 info.setAttribute('aria-live','polite');
 const cities=provider.cities;
 for(const id of cities.slice().sort((a,b)=>a-b)){
  const opt=document.createElement('option');opt.value=String(id);opt.textContent=cityNames[id];city.append(opt);
 }
 let page=0;
 const prev=button('上一页',()=>render(page-1)),next=button('下一页',()=>render(page+1));
 function render(n){
  const lines=provider.forCity(Number(city.value)),pages=Math.max(1,Math.ceil(lines.length/6));
  page=Math.max(0,Math.min(n,pages-1));
  info.textContent=lines.length+' 条线路 · 第 '+(page+1)+' / '+pages+' 页 · 选线路核对沿途站牌及运营状态';
  prev.disabled=!page;next.disabled=page+1>=pages;
  rows.replaceChildren(...lines.slice(page*6,page*6+6).map(s=>button(s.metres?s.name+' · 单程 '+(s.metres/1000).toFixed(2)+' 公里 · '+s.stops.length/2+' 站 · '+s.hub.replace(/东行$/u,'')+' ↔ '+s.stops.at(-1-s.stops.length/2).name.replace(/东行$/u,''):s.name+(s.legs?.length>2?(busTerminals.has(s.hub)?' · 公交场站 ':' · 首末站 ')+s.hub+(metroReserves.has(s.hub)?'（地铁预留）':''):'')+' · '+s.stops.map(p=>p.name).join(' ↔ '),()=>{
   box.open=false;choose(s.legs?cityNames[s.city]+s.name:s.name);
  })));
 }
 city.onchange=()=>render(0);
 box.ontoggle=()=>{if(box.open)render(page)};
 box.append(title,city,info,rows,prev,next);
 return {box,reset(id){
  box.open=false;page=0;
  city.value=String(cities.includes(id)?id:cities[0]);
 }};
}
let finderOpenSerial=0;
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
 const readBusLookup=()=>finderLine?.id?'ready':regionalBus.finderStatus(world)??campusFederalValidation.finderStatus(world)??xuelinFinderState(busSearchName)??apricotLocal.requestFinderStop(world,busSearchName);
 $('travel').addEventListener('close',()=>{regionalBus.requestFinder(world,'');requestCampusFinder('')});
 refreshFinderBusLookup=(servicesChanged=false)=>{
  if(!$('travel').open||!busSearchName)return;
  const next=readBusLookup();
  if(next===busLookup&&!servicesChanged)return;
  busLookup=next;catalogue=destinationEntries();renderMatches(input.value.trim(),false);
 };
 let measured=[],searchWait=0,awaiting=false,failed=false,selectionSerial=0;
 // A search may retain the same results but a later tap is a new intent.
 // Neither an old address resolution nor an old mode survives that intent.
 $('travel').addEventListener('change',e=>{
  if(['autoPublicTrip','walkTrip','navigate','motorwayMode'].includes(e.target?.id))selectionSerial++;
 });
 const select=entry=>{
  if(blockIndoorFinderRoute())return;
  const request=serial,selection=++selectionSerial,opened=finderOpenSerial,mode=formalFinderMode($);
  const currentSelection=()=>$('travel').open&&request===serial&&selection===selectionSerial&&opened===finderOpenSerial&&formalFinderMode($)===mode;
  if(rebuilt&&entry.measured){
   const current=()=>currentSelection()&&(!entry.current||entry.current());
   if(!mode||!allowedFormalFinderRoad()||!current())return;
   count.textContent='正在核对入口、街道和班次…';
   const navigate=()=>rebuilt.navigate(entry.measured,mode,current).then(ok=>{
    if(!ok&&current())count.textContent='未找到可以走通的行程。可改选方向指引，或先前往附近公交站。';
   });
   if(entry.resolveMeasured){
    void entry.resolveMeasured().then(lot=>{
     if(!current())return;
     if(!lot){count.textContent=entry.key.startsWith('rural-mapped-visit:')?'尚未核对原民居的现役楼栋入口，请稍后重试。':entry.key==='home:official'?'尚未核对正式住所的原门牌或房号，请稍后重试。':'尚未核对出生住宅的原门牌及房号，请稍后重试。';return}
     return navigate();
    }).catch(()=>{if(current())count.textContent=entry.key.startsWith('rural-mapped-visit:')?'民居新址暂时无法核对。':entry.key==='home:official'?'正式住所入口暂时无法核对。':'出生住宅入口暂时无法核对。'});
   }else void navigate();
   return;
  }
  if((entry.expansionPhysical||entry.ruralVisitPhysical)&&deferRuralRoute(entry.name,entry.near[0],entry.near[1],()=>{
   if(!currentSelection())return;
   const current=matched.find(q=>q.key===entry.key&&(q.expansionPhysical||q.ruralVisitPhysical));
   if(current)select(current);
  }))return;
  if(Number.isInteger(entry.legacyDistrictIndex)){
   selectLegacyDistrict(entry.legacyDistrictIndex,()=>{count.textContent='没有核对到可步行地标入口。你可改选附近的街道。'});return;
  }
  const resolve=()=>finderEntrance(entry);
  const live=resolve();
  if(!live){count.textContent=unreachableDestinationCaption(entry.name,'roadless');return}
  if(formalFinderMode($)==='motorwayMode'&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){
   if(!allowedFormalFinderRoad())return;
   $('travel').close();beginRoad(entry.city,resolve);return
  }
  selectFormalDestination(live.name,live.point)
 };
 let shownMatches=[],resultPointer=null,resultRelease=null;
 // Keep measurement a separate action, never a second navigation target.
 function attachMeasurement(item,entry){
  if(typeof entry.measureBuilding!=='function'||indoorFinderReadOnly())return;
  const row=document.createElement('div'),area=document.createElement('small');
  const address=[entry.name,entry.detail].filter(Boolean).join('，');
  const measure=button('查面积',async()=>{
   if(measure.getAttribute('aria-disabled')==='true')return;
   const job=serial,opened=finderOpenSerial,session=rebuilt?.session,scope=society?.visualReturnScope();
   const retained=()=>job===serial&&opened===finderOpenSerial&&$('travel').open&&
    list.contains(row)&&matched.some(q=>q.measureBuilding===entry.measureBuilding);
   const ready=()=>session&&session===rebuilt?.session&&scope&&scope===society?.visualReturnScope()&&
    reviewedMapIdentityReady()&&!society?.sessionRejected()&&!document.hidden&&!indoorFinderReadOnly();
   if(!retained())return;
   // A fresh intent must also retire any still-resolving route selection.
   selectionSerial++;
   if(count.textContent==='正在核对入口、街道和班次…')count.textContent='选择地点查看路线';
   if(!ready()){area.textContent='地图正在同步，请稍后再查。';return}
   measure.setAttribute('aria-disabled','true');
   measure.textContent='核对中';
   let detail='',interrupted=false;
   const invalidate=()=>{interrupted=true};
   document.addEventListener('visibilitychange',invalidate);
   try{detail=await entry.measureBuilding()}catch{}
   finally{document.removeEventListener('visibilitychange',invalidate)}
   if(!retained())return;
   if(detail&&!interrupted&&ready()){
    area.textContent=detail;
    measure.textContent='已核实';
    measure.setAttribute('aria-label',address+' · '+detail);
   }else{
    area.textContent='暂时查不到面积，可重试或直接导航。';
    measure.textContent='重试';
    measure.setAttribute('aria-label','重试查面积，'+address);
    measure.removeAttribute('aria-disabled');
   }
  });
  row.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 6px;align-items:stretch';
  measure.dataset.finderArea=entry.measured;
  measure.setAttribute('aria-label','查面积，'+address);
  measure.style.cssText='width:72px;min-height:44px;padding:4px;text-align:center;background:#e2ecdc;color:#164e43;font-size:14px';
  area.style.cssText='grid-column:1/-1;color:#164e43;font-size:13px;margin:0;line-height:1.6';
  area.setAttribute('role','status');
  item.style.cssText='min-width:0;overflow-wrap:anywhere';
  item.replaceWith(row);row.append(item,measure,area);
 }
 function finishResultPress(){
  if(resultRelease!==null)clearTimeout(resultRelease);
  resultRelease=null;
  if(resultPointer===null&&$('travel').open)paintMatches()
 }
 list.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||!e.target.closest?.('button[data-destination],button[data-finder-area]'))return;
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
   const row=shownMatches[i];return v.key===row.key&&v.name===row.name&&v.detail===row.detail&&v.measureBuilding===row.measureBuilding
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
   else attachMeasurement(item,entry);
   if(entry.key===focused)restore=item
  }
  if(focused)(restore??input).focus({preventScroll:true})
 }
 function renderMatches(term,searching){
  const route=numberedQuery(destinationSearchTerm(term));
  if(route)term=cityNames[route.city]+route.name;
  const at=finderWorldPoint();
  if(route){
   const index=new Map(catalogue.map(q=>[q.key,q]));
   matched=[...new Set(route.stops.map(s=>s.name))].map(name=>index.get('bus:'+name)).filter(Boolean)
  }else{
   const native=searchDestinations([...catalogue,...generated.values()],term,at,{limit:rebuilt?24:12});
   // Never send an indexed address to a former frontage. Preserve the
   // distinct original transport station, named services and line results.
   if(rebuilt){
    const known=new Set(measured.map(q=>q.key));
    const legacy=native.filter(q=>!known.has(q.key)&&!rebuilt.measuredKey(q.key));
    const exact=legacy.filter(q=>destinationSearchTerm(q.name)===destinationSearchTerm(term));
    matched=distinguishMapDoors([...exact,...measured,...legacy.filter(q=>!exact.includes(q))].slice(0,16),at);
   }else matched=distinguishMapDoors(native,at);
  }
  searching=searching||awaiting;
  count.textContent=matched.length?(indoorFinderReadOnly()?'室内可查看搜索结果':'选择地点查看路线')+(searching&&at?' · 继续核对附近地点':''):
   busLookup==='validating'?'正在核对该公交站的实车线路与站牌。':
   busLookup==='unavailable'?'该站实车路线未通过核验，暂不能作为候车站。可改搜街区。':
   searching?(at?'正在核对附近街区已有地点…':'正在按名称核对已登记地点…'):
   at?'未在登记地点和本次附近搜索找到。试试街区名，或在地图上选点。':'没有匹配的已登记地点。当前位置未核对到室外入口，未使用附近搜索。';
  if(failed&&!matched.length)count.textContent='全国门牌查询未完成，请稍后再试。';
  if(route&&matched.length){
   const summary=route.metres?{metres:route.metres,count:route.stops.length/2-1}:apricotLocal.journey?.(world,route.legs[0].key,route.hub,route.stops.at(-1).name);
   if(summary)count.textContent=cityNames[route.city]+' '+route.name+' · 单程 '+(summary.metres/1000).toFixed(2)+' 公里 · '+(summary.count+1)+' 站'+(route.id?' · 先列东行，再列西行':'')
  }
  // Never change the target underneath a press; render even when it is released without a click.
  if(resultPointer===null&&resultRelease===null)paintMatches()
 }
 function update(){
  const job=++serial,term=input.value.trim(),normalized=destinationSearchTerm(term);
  const line=numberedQuery(normalized);
  clearTimeout(searchWait);measured=[];failed=false;
  awaiting=!!(rebuilt&&term&&!line);
  if(awaiting)searchWait=setTimeout(async()=>{
   const current=()=>job===serial&&$('travel').open;
   if(!current())return;
   try{
    const rows=await rebuilt.search(term);
    if(current())measured=rows;
   }catch{if(current())failed=true}
   finally{
    if(current()){awaiting=false;renderMatches(term,false)}
   }
  },150);
  finderLine=cross?(line??cross.lookup(term.replace(/站牌$/u,''))):null;
  const lookup=line?destinationSearchTerm(cityNames[line.city]+line.query):normalized;
  regionalBus.requestFinder(world,lookup);requestCampusFinder(lookup);
  const selectedRoute=line?.legs[0]?.key;
  busSearchName=world63OwnerPlay&&apricotLocal.owns(selectedRoute)?selectedRoute:(line?.hub??normalized).replace(/站牌$/u,'站');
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
     if(generated.has(entry.key)||workplaceRescueIndex.has(entry.key)||workplaceCommunity.covers(entry.key))continue;
     if(generated.size>=420)generated.delete(generated.keys().next().value);
     generated.set(entry.key,entry);
    }
   }
   renderMatches(term,true);setTimeout(pump,32);
  };
  setTimeout(pump,32);
 }
 const directory=regionalDirectory(cityBusDirectory(),name=>{
  input.value=name;update();input.focus();
 });
 group.after(directory.box,routeIndexPanel());
 input.addEventListener('input',update);
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&matched.length===1){e.preventDefault();select(matched[0])}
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
  if(!canPlanAtFeet()||!mapPickStreetScene()){tell('请先回到街上，再从地图选点。');return}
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
 const apartmentDetails=document.createElement('details'),apartmentSummary=document.createElement('summary'),apartmentBody=document.createElement('div');
 apartmentSummary.textContent='住宅实际房号查询 · 仅物理户型';apartmentDetails.append(apartmentSummary,apartmentBody);controls.after(apartmentDetails);
 let apartmentCatalogueMounted=false,apartmentCatalogueLoading=false;
 apartmentDetails.addEventListener('toggle',async()=>{
  if(!apartmentDetails.open||apartmentCatalogueMounted||apartmentCatalogueLoading)return;
  apartmentCatalogueLoading=true;apartmentBody.textContent='正在加载实际住宅地址目录…';
  try{
   const ui=await import('./city2d-urban-apartment-panel.js?v=urbanApartmentAddressV1');apartmentBody.replaceChildren();
   apartmentCatalogueMounted=!!ui.mountUrbanApartmentCataloguePanel(apartmentBody,{getMap:()=>world,getWorldPoint:finderWorldPoint,cityNames});
   if(!apartmentCatalogueMounted)apartmentBody.textContent='住宅地址目录暂不可用，合上后重新打开可重试。';
  }catch{apartmentBody.textContent='住宅地址目录暂不可用，合上后重新打开可重试。'}
  finally{apartmentCatalogueLoading=false}
 });
 $('vehicle').hidden=true;
 $('vehicle').title='在正式车门旁上车，或停车后下车';
 $('travel').querySelector('h2').textContent='找地点';
}
function visit(index,city){
  if(!world63OwnerPlay){bridgeRide=null;delete canvas.dataset.height}
  if(world63OwnerPlay&&!city){
   selectLegacyDistrict(index,()=>{$('tripIntro').textContent='没有核对到可步行地标入口。你可改选附近的街道。'});return;
  }
  const [name,i,j]=city?[cityNames[city.city]??city.name,city.i,city.j]:districts[index];
  const tile=world.at(i*width,originY(j));
  const id=tile.key?'stop'+tile.key:'bus';
  if(national&&(world63OwnerPlay?formalFinderMode($)==='motorwayMode':$('motorwayMode').checked)&&city?.city!=null&&nearestSeat(x,y)!==city.city){
    if(world63OwnerPlay&&!allowedFormalFinderRoad())return;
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
  const arrowLabel=$('mode'),arrow=$('navigate');arrow.checked=false;arrowLabel.hidden=false;arrowLabel.replaceChildren(arrow,' 自驾指路，保留当前位置');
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
  $('mode').before(modes);modes.append(heading,autoRow,filters,row,arrowLabel,label);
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
  const station=routeStop(id);
  if(!station||station.crosstown||!localCell||Math.abs(station.i-localCell.i)>1||Math.abs(station.j-localCell.j)>1)continue;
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
  const names=new Map();
  const close=nearbyDestinations(ranked,worldPoint,{
   resolve:q=>{
    const live=finderEntrance(q);
    if(live)names.set(q,live.name);
    return live?.point??null;
   }
  });
  // Don't let dense storefronts crowd out every actual departure.
  const stops=[];
  if(cross&&worldPoint)for(const {station,line,distance} of cross.boardingStops(...worldPoint)){
   const id=station.name;
   const point=()=>{const p=transitPlatformPoint(station,'公交');return p?[p.x,p.y]:null};
   if(point())stops.push({entry:{name:id+'站牌',key:'bus:'+id,busSide:id,point,line},distance});
  }
  close.unshift(...stops);
  shortcuts.replaceChildren();
  for(const {entry,distance} of close){
   const currentLabel=names.get(entry)??entry.name;
   if(!currentLabel)continue;
   const choice=button(entry.line?entry.line+' · '+currentLabel:currentLabel,()=>{
    const current=finderEntrance(entry);
    if(current)selectFormalDestination(current.name,current.point);
    else $('tripIntro').textContent=unreachableDestinationCaption(entry.name,'roadless');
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
// G08 wayfinding only. Use the official snapshot and the existing Finder.
// A mapped seat does not attest attendance, a booking or a billable visit.
function appendClinicGuide(saved,worldPoint,lookupOnly){
 if(!world63OwnerPlay||!national||!mapEntryPainted||!worldPoint||document.hidden||!society)return;
 const scope=society.visualReturnScope(),city=nearestSeat(...worldPoint);
 if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||!Number.isInteger(city)||!cityNames[city])return;
 const target=address(city,4),index=city*12+4,epoch=travelEpoch;
 const life=d=>d?.me?.generation??d?.life?.generation;
 const generation=life(society.tradeSnapshot()),firstVersion=society.tradeSnapshot()?.worldVersion??1;
 // The signed scope identifies the account, initialization and lifetime.
 // A pulse replaces the overview. It may offer a new GET, never a route.
 function frame(){
  const d=society.tradeSnapshot(),p=finderWorldPoint();
  if(epoch!==travelEpoch||document.hidden||!p||nearestSeat(...p)!==city||!society.live()||society.sessionRejected()||
     society.visualReturnPending()||!society.sceneClockReady()||(society.enterpriseDeliveryClock&&!society.enterpriseDeliveryClock().accepted)||
     society.visualReturnScope()!==scope||!d?.me||typeof d.me!=='object'||Array.isArray(d.me)||d.me.deceased||d.me.lifeStatus==='deceased'||d.me.incident?.stage==='dead'||
     !Number.isSafeInteger(generation)||generation<1||life(d)!==generation||
     d.preview!==false||d.paused!==false||d.trafficClock?.paused!==false)return;
  return d
 }
 function current(){
  const d=frame(),f=d?.firms?.[index];
  if(d?.visualReturnScope!==scope||d.readOnly!==true||!Number.isSafeInteger(d.worldVersion)||d.worldVersion<1||
     d.worldVersion<firstVersion||
     f?.city!==city||f.sector!==4||f.sites?.length||typeof f.open!=='boolean'||!Number.isSafeInteger(f.stock)||f.stock<0)return;
  return {d,f}
 }
 function afterCommand(){
  const d=frame();
  return d&&d.readOnly===undefined&&d.worldVersion===undefined&&d.visualReturnScope===undefined&&
   typeof society.refreshResidents==='function'
 }
 if(!current()&&!afterCommand())return;
 const panel=document.createElement('details'),title=document.createElement('summary'),entries=document.createElement('div');
 panel.dataset.clinicGuide=String(city);panel.style.cssText='grid-column:1/-1;min-width:0;overflow-wrap:anywhere';
 title.textContent=cityNames[city]+' · 医院导诊';title.style.cssText='line-height:44px;cursor:pointer;font-weight:600';
 entries.style.cssText='display:grid;gap:8px;padding:0 0 8px';
 panel.append(title,entries);saved.before(panel);
 const text=label=>{const p=document.createElement('small');p.textContent=label;entries.append(p);return p};
 function row(label,resolve){
  const selected=resolve();
  if(!selected)return;
  if(lookupOnly){text(label);return}
  const go=button(label,()=>{
   if(!panel.isConnected||!panel.open||!$('travel').open||blockIndoorFinderRoute())return;
   const live=resolve();
   if(!live){retry();return}
   openDestinationFinder({selected:live,resolve});
   $('civicDestinationChoice')?.scrollIntoView({block:'nearest'})
  });
  go.dataset.clinicDoor=selected.id;go.style.minHeight='44px';entries.append(go)
 }
 let ticket=0,reading=false;
 const visible=()=>panel.open&&panel.isConnected&&$('travel').open;
 const occupied='城市生活正在同步，请稍后刷新医院导诊。';
 function retry(message='导诊资料需要重新核对。'){
  entries.replaceChildren();
  if(!visible())return;
  if(!afterCommand()&&!current()){text('地图状态已变化，请重新打开找地点。');return}
  text(message);
  const reload=button('刷新医院导诊',()=>{
   if(reload.isConnected&&!reading&&visible())return show(++ticket)
  });
  reload.style.minHeight='44px';entries.append(reload)
 }
 panel.ontoggle=()=>show(++ticket);
 async function show(request){
  entries.replaceChildren();
  if(!visible())return;
  if(reading)return retry(occupied);
  const gate=society.clinicReadGate?.();
  if(gate===null)return retry(occupied);
  const ready=()=>request===ticket&&visible()&&(!gate||gate.ready());
  if(gate?.wait){
   reading=true;
   text('正在等待城市生活同步，完成后核对导诊资料…');
   let accepted=false;
   try{accepted=await gate.wait}finally{reading=false}
   if(request!==ticket||!visible())return;
   if(!accepted||!ready())return retry(accepted?occupied:'本次同步未完成，请刷新医院导诊。');
   entries.replaceChildren()
  }
  let now=current();
  if(!now&&!gate?.overview&&afterCommand()&&ready()){
   reading=true;
   text('正在核对本市医院和诊所…');
   let fresh;
   try{fresh=await society.refreshResidents()}catch{}finally{reading=false}
   if(request!==ticket||!visible())return;
   entries.replaceChildren();
   now=current();
   if(!fresh||now?.d!==fresh)return retry()
  }
  if(!ready())return retry(occupied);
  if(!now)return retry();
  const confirmed=()=>current()?.d===now.d&&(!gate||gate.ready());
  text(lookupOnly?'室内仅查看。走到街上后可从当前位置规划路线。':'选择地点查看路线。查询路线不会挂号或扣费。');
  row(target.name,()=>{
   if(!confirmed())return;
   const entry=civicDestination(target,{lookup:(i,j)=>world.at(i*width,originY(j)),walkable:(u,v)=>walkable(u,v,0)});
   return entry&&entry.id===target.id&&!entry.approximate?{...entry,city}:null
  });
  const {d,f}=now;
  text(f.sealed?'医院查封中。':!f.open?'医院已停业。':f.stock===0?'护理物资暂缺。':
   '进院后可用一楼的楼层图找导诊台、药房和候诊区。需要护理时，在「城市生活 → 市集」另行办理，每次 12 联邦币。');
  for(const place of workplaceCommunity.rows()){
   const id=place.key.slice(5),record=d.development?.[id];
   if(place.city!==city||place.name!=='社区诊所'||record?.kind!==2||record.phase!=='open')continue;
   row(place.name+' · '+place.detail,()=>{
    const latest=confirmed()&&d.development?.[id];
    if(latest?.kind!==2||latest.phase!=='open')return;
    const point=place.point();
    return point?{id,name:place.name+' · '+place.detail,city,point}:null
   })
  }
 }
}
function openDestinationFinder(shortcut=null,doorSearch='',requestedDriving=false){
  finderOpenSerial++;
  const finder=$('travel'),lookupOnly=world63OwnerPlay&&indoor();
  finder.toggleAttribute('data-finder-lookup-only',lookupOnly);
  if($('roadGuide')?.parentElement.open)fillRoadGuide();
  const resumePick=shortcut?null:mapPickSearch;
  restoreMapPickStatus(mapPickSearch);
  mapPickSearch=null;mapPickPress=null;pickingDestination=false;
  const previous=world63OwnerPlay?formalFinderMode($):null;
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
   const restored=(shortcut?.driving||requestedDriving)?$('motorwayMode'):previous?$(previous):null;
   const mode=restored&&!restored.disabled?restored:walkingOption.disabled?$('motorwayMode'):$('autoPublicTrip');
   mode.checked=true;
   $('publicModeFilters').hidden=mode.id!=='autoPublicTrip'
  }
  $('tripIntro').textContent=lookupOnly?'室内可搜索和查看附近地点，距离以建筑入口为参考。走到街上后，再开始导航。':world63OwnerPlay?'搜索或选择地点，选只步行、公共交通优先、自驾指路或城际自驾。自驾指路仅保留方向，不自动移动。':national?'全国联调 · 63 城 · 接驳按公路里程和 50 倍世界时钟计时。城际自驾请选择其他城市，时速 99 公里时行驶 1 公里约需现实 36 秒。同城仍使用街道指路。':'地图单边约 '+kilometres(world.w).toFixed(1)+' 公里，按 '+cruiseKmh+' 公里时速直穿约需现实 '+Math.round(world.w/speed/60)+' 分钟。下列为直线距离，接驳车按世界时间行驶，勾选自驾只设导航。';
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
   const home=formalHomeDestinationRecord(),residence=officialResidenceLandmark(home),birthEntry=birthLandmark(!!home);
   if(residence)saved.append(button(residence.name==='我的住所'?'我的住所':('我的住所 · '+residence.name),()=>{
    if(residence.current())resetDestinationSearch('我的住所');else $('tripIntro').textContent='原住房权利已变化，请重新核对。';
   }));
   if(birthEntry)saved.append(button(birthEntry.measured&&birthEntry.name==='出生住宅'?'出生住宅':('出生住宅 · '+birthEntry.name),()=>{
    if(birthEntry.measured){if(birthEntry.current())resetDestinationSearch('出生住宅');return}
    selectFormalDestination(birthEntry.name,birthEntry.point());
   }));
   if(book.home&&!world63OwnerPlay){
    const choice=button('我的住所 · '+book.home.name,()=>{
     if(rebuilt&&book.home.door&&rebuilt.measuredKey('door:'+book.home.door)){resetDestinationSearch(book.home.door);return}
     const current=resolveMapAccess(book.home.name,[book.home.x,book.home.y]);
     if(current)selectFormalDestination(current.name,current.point);
     else $('tripIntro').textContent='暂未核对到住所入口，请改用地图选点。'
    });
    saved.append(choice)
   }
   for(const id of new Set([...Object.keys(oldStreet),...favorites])){
    if((book.home||birthEntry||home)&&id==='home')continue;
    if(rebuilt?.measuredKey('door:'+id)){
     const label=oldStreet[id]?.[2]||locNames[id]||id;
     saved.append(button(label,()=>resetDestinationSearch(id)));continue;
    }
    const choice=destinationShortcut(id);if(choice)saved.append(choice)
   }
   $('lines').prepend(familiar,shortcuts,saved);
   appendClinicGuide(saved,worldPoint,lookupOnly);
  }
  if(national){
    const city=nearestSeat(x,y),title=document.createElement('h3');
    title.textContent=cityNames[city]+' · 建设地块';
    const choices=districtSites.filter(q=>q.city===city).map(q=>{
      const current=development[q.id];
      const name=current?.phase==='open'?builds[current.kind].name:current?.phase==='vacant'?'已清场':current?'施工中':q.name.slice(2);
      return button(q.name.slice(0,2)+name,()=>{
       if(rebuilt?.measuredKey('door:'+q.id)){resetDestinationSearch(q.id);return}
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
     if(rebuilt?.measuredKey('door:'+q.id)){resetDestinationSearch(q.id);return}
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
  const searchTerm=doorSearch||resumePick?.term||'';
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
    if(formalFinderMode($)==='motorwayMode'&&Number.isInteger(town)&&nearestSeat(x,y)!==town){if(!allowedFormalFinderRoad())return;$('travel').close();beginRoad(town,shortcut.resolve);return}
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
          if(id.startsWith('stop'))stations.push({id,x:u,y:v,name:localStreetMarker(tile)?'邻区路标':'邻区公交站'});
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
let reviewedMoveRecovery=null;
function clearReviewedMoveRecovery(){
 const record=reviewedMoveRecovery;
 if(record?.output&&record.output.textContent===record.message){
  record.output.textContent='';
  record.output.hidden=record.session.scene()!=='floor';
 }
 reviewedMoveRecovery=null;
}
function reviewedSceneReader(session){
 // Arrival writes are never replayed. Each reader knows the original
 // sequence, scene, journey and endpoint required to leave the old view.
 return session?.canRecoverBuilding?.()?session.recoverBuildingFault:
  session?.canRecoverMetroAlight?.()?session.recoverMetroAlightFault:
  session?.canRecoverMetroLanding?.()?session.recoverMetroLandingFault:
  session?.canRecoverLinkLanding?.()?session.recoverLinkLandingFault:
  session?.canRecoverAirLanding?.()?session.recoverAirLandingFault:null;
}
function holdRebuildFrame(message){
 const session=rebuilt?.session,note=$('world63LoadingText');
 const recover=reviewedSceneReader(session);
 if(recover&&session.fault()===message&&reviewedMapIdentityReady()){
  if(reviewedMoveRecovery?.session!==session||reviewedMoveRecovery.recover!==recover){
   clearReviewedMoveRecovery();
   reviewedMoveRecovery={session,recover,message,output:$('xlMapInformation'),busy:false,delay:400,next:0};
  }
  const record=reviewedMoveRecovery;
  // These panels can repaint an obsolete sync button after a delayed
  // response. Their normal scene transition restores the controls.
  const mode=session.canRecoverLinkLanding?.()?'link':session.canRecoverAirLanding?.()?'air':null;
  if(mode)for(const part of ['controls','info']){
   const panel=$('xl-'+mode+'-'+part);
   if(panel&&!panel.hidden)panel.hidden=true;
  }
  const current=()=>reviewedMoveRecovery===record&&rebuilt?.session===session&&
   !document.hidden&&reviewedMapIdentityReady()&&session.scope===society?.visualReturnScope();
  if(record.output&&record.output.textContent!==message)record.output.textContent=message;
  if(record.output?.hidden)record.output.hidden=false;
  if(!current()||globalThis.navigator?.onLine===false||record.busy||performance.now()<record.next)return;
  record.busy=true;
  return (async()=>{
   try{
    const ok=await recover(current);
    if(!ok||reviewedMoveRecovery!==record)return;
    clearReviewedMoveRecovery();
    lastAutoNavAdvance=null;last=performance.now();
   }finally{
    record.busy=false;record.next=performance.now()+record.delay;
    record.delay=Math.min(8000,record.delay*2);
   }
  })();
  return;
 }
 // A real change of identity or invalid scene still requires the original
 // admission checks. Do not convert these failures into a new position.
 clearReviewedMoveRecovery();
 clearInput();path=[];nav='';lastAutoNavAdvance=null;
 document.body.setAttribute('data-world63-map-loading','');
 canvas.parentElement.setAttribute('aria-busy','true');
 $('world63Loading')?.removeAttribute('hidden');
 if(note){note.dataset.waiting='position-fault';note.textContent=message}
}
if(rebuilt)rebuilt.bind({
 halt:holdRebuildFrame,
 resumeNative:(destination,arrival)=>{
  if(document.hidden||autoTrip||path.length||tripApproval.open||!canPlanAtFeet()||society?.live()!==true||society.sessionRejected()||
     rebuilt.session.scope!==society.visualReturnScope()||!Array.isArray(arrival.point)||
     Math.hypot(x-arrival.point[0],y-arrival.point[1])>.01)return;
  // This is a fresh route preview from the committed street foot, not an
  // order/boarding or stored route. The player must confirm it as usual.
  offerAutomaticTrip(destination.name,destination.x,destination.y);
 },
 readLegacyRide:()=>{
  const scope=society?.visualReturnScope();
  if(scope&&scope===rebuilt.session.scope&&!society.sessionRejected())return readBoardedRide(sessionStorage,scope);
 },
 settleLegacy:async command=>{
  if(document.hidden||!society?.live()||society.sessionRejected()||
      society.visualReturnScope()!==rebuilt.session.scope||!command||
      !(command.type==='railLife'&&['arrive','legacyArrive'].includes(command.op)||
        command.type==='metro2'&&command.op==='arrive'))return false;
  return society.compete(command);
 },
 viewport:worldViewport,canvas,ctx,tell,travelling,point:()=>[x,y],go:id=>plan(id),
 counter:{
   identity:()=>!document.hidden&&society?.live()===true&&!society.sessionRejected()?society.visualReturnScope():null,
   venue:id=>world.venues.get(id),modal,button,clearInput,dialogAt,directoryPanel,
   society:(...args)=>society.open(...args),
   shopOfferReady:intent=>typeof society?.openShopOffers==='function'&&society.shopOfferReady?.(intent)===true,
   shopOffers:intent=>society?.openShopOffers?.(intent)===true,
   retail:lot=>officialRetailDesk(lot,1,world63OwnerPlay,development,
    officialRetailSnapshot(society,rebuilt.session.scope,document.hidden),shopDoorNotice),
   library:(lot,index,current)=>{if(current())libraryPanel({lot,index,modal,button,society,online})}
 },
 walking:()=>path.length>0,
 available:mode=>!indoor()&&!cab&&!cycleRide&&!passage&&!silverRide&&!bridgeRide&&!coastRide&&!roadTrip&&
   (!car||mode==='navigate'||mode==='motorwayMode')&&(!paused()||$('travel').open),
 railEnabled:()=>!$('travel').open||!!document.querySelector('#publicModeFilters input[value="地铁"]:checked:enabled'),
 find:id=>openDestinationFinder(null,id),
 close:()=>{
   if($('travel').open)$('travel').close();
   if(autoTrip)cancelAutoTrip();
   transitGuide?.cancel();setWaypoint(null);clearInput();stop();
 },
 follow:({id,points,message,transfer})=>{
   path=rebuilt.crossing.follow(points);nav=path.length&&street[id]?id:'';
   const ownedPath=path;
   const gate=transfer&&rebuilt.session.world.gate(id);
   transferArrivalNotice=gate&&path.length?{
     route:ownedPath,
     message:gate.passage?'已到地道口 · '+gate.entry.name+'。请选择过地道。':
       '已到换乘口 · '+gate.entry.name+'。请选择进站。'
   }:null;
   canvas.dataset.destinationClickAt=String(performance.now());
   refresh();tell(message);
   // A natural route completion shifts the original array to empty. An
   // interruption or different user route replaces it, revoking this intent.
   return ()=>path===ownedPath;
 },
 stopGuide:()=>{stop();setWaypoint(null);tell('已取消目的地。')},
 compass:(name,[x,y])=>{setWaypoint({name,x,y,directionOnly:true});tell('已标出入口方向。')},

 invalidate:()=>{lastPaint='';cache.clear();grounds.clear();groundView=''},
 hold:()=>{clearInput();path=[];nav='';transitGuide?.cancel();if(perspective)closePerspective()},
 // Viewing the public street menu is not a new movement intention.
 pauseStreetMenu:()=>{clearInput();lastAutoNavAdvance=null;if(perspective)closePerspective()},
 appearance:()=>({shirt:['#2468b6','#b75237','#2d856f','#86548a'][((society?.generation()||1)-1)%4],
   avatar:society?.tradeSnapshot()?.avatar}),
 avatar(c,p,stride,direction){
  const {shirt,avatar}=this.appearance(),flat=c.flatOrbit;
  c.flatOrbit=true;
  try{figure(c,p.x,p.y,shirt,stride,false,direction,{avatar})}
  finally{c.flatOrbit=flat}
 },
 place:(point,keepInput=false)=>{
  [x,y]=point;
  if(!keepInput)clearInput();
  path=[];nav='';lastPaint='';groundView='';
  world.at(x,y);pedestrianRoadFramePending=true;
  retireMapPickOutsideStreet();
  if(!rebuilt.inside()){destinations();refresh()}
 },
 restoreUI:()=>{destinations();refresh();pad()}
});
destinations();resize();refresh();
if(!rebuilt?.inside())tell('点图步行 靠近互动');
queueMainFrame();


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
  let openedScope=null,pendingScope=null;
  const pending=new Map();
  const verifiedScope=()=>world63OwnerPlay&&admitted()?society?.npcCommunicationScope?.()??null:null;
  const sameScope=()=>!world63OwnerPlay||!!openedScope&&openedScope===verifiedScope();
  function observeScope(){
    if(!world63OwnerPlay)return;
    const next=verifiedScope();
    // Retain only an opaque retry token for a transient loss of the same scope.
    // A different verified identity cannot see or reuse the earlier token.
    if(next&&next!==pendingScope){pending.clear();pendingScope=next}
    if(talk.open&&(!next||next!==openedScope)){
      clear();openedScope=null;talk.close()
    }
  }
  if(world63OwnerPlay)window.addEventListener('xile-npc-communication-scope',observeScope);
  const text=()=>message.value.normalize('NFC').replace(/\s+/gu,' ').trim();
  const current=id=>id===session&&talk.open&&sameScope();
  function state(){
    const n=Array.from(text()).length;
    count.textContent=n+' / 240';
    for(const el of choices)el.disabled=busy;
    message.readOnly=busy;
    message.setAttribute('aria-invalid',String(n>240));
    count.style.color=n>240?'#a1371b':'';
    send.disabled=!admitted()||!sameScope()||!ready||busy||!n||n>240;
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
    if(!current(id)){observeScope();return}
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
    if(!sameScope()){observeScope();return}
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
    if(world63OwnerPlay){observeScope();openedScope=verifiedScope();if(!openedScope)return}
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
    if(!current(session)){observeScope();return}
    if(send.disabled)return;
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
 ownerSuperWalkAllowed:()=>society?.ownerSuperWalkAllowed()===true,
 ownerSuperWalkIntended:()=>society?.ownerSuperWalkIntended()===true,
 ownerSuperWalkEquipped:()=>society?.ownerSuperWalkEquipped()===true,
 ownerSuperWalkScope:()=>society?.ownerSuperWalkScope()??null,
 setOwnerSuperWalkIntent:(value,scope)=>society?.setOwnerSuperWalkIntent(value,scope)===true,
 refreshOwnerEquipment:force=>society?.refreshOwnerEquipment(force),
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
 const list=crowd.filter(interactiveNpc);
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
 canMapPress:()=>!indoor()&&!perspective&&!rebuilt?.inside(),
 mapScope:()=>world63OwnerPlay&&!pickingDestination&&(!car||!!drivingCannonId()&&!parking&&!ramp&&!operating)&&!cab&&!bridgeRide&&!passage&&
  !cycleRide&&!silverRide&&!coastRide&&!trainRide&&!streetTramRide&&!roadTrip&&
  pointers.size<2&&performance.now()>=blockTap&&mapEntryPainted&&!society?.sessionRejected()
   ?society?.visualReturnScope():null,
 standalone:!world63OwnerPlay,
 snapshot:()=>society?.tradeSnapshot(),clock:()=>society?.sceneTime(),
 caseClock:()=>society?.caseClock(),
 position:()=>({x,y,room:roomKey()}),
  ownerScope:()=>society?.visualReturnScope(),
  submit:async (command,valid,flight,sameOwner)=>{
  if(world63OwnerPlay&&command?.type==='armory'&&['surrender','release'].includes(command.op)){
   const identity=()=>{
    const d=society.tradeSnapshot(),c=d?.me?.armory?.case;
    const scope=society.visualReturnScope();
    return scope&&d?.me?.cid&&c&&JSON.stringify([scope,d.me.cid,d.me.generation??d.life?.generation,
     roomKey(),c.stage,c.city,c.hearing,c.until,c.offences?.at(-1)?.at]);
   };
   const key=identity();
   if(!key)return {error:'案件身份尚未确认'};
   if(command.op==='surrender'&&!online.confirmedFooting())await online.refresh();
   const sendCase=()=>society.submitCase(command,()=>key===identity(),key);
   let result=await sendCase();
   if(command.op==='surrender'&&result?.error==='请在步行位置同步后再操作'&&key===identity()){
    await online.refresh();result=await sendCase();
   }
   return result;
  }
  const walking=!car||!!drivingCannonId()&&command?.mounted===true;
  // Stowing, wearing armour and loading an on-foot magazine are inventory
  // operations. The existing server still adjudicates every item and slot.
  const onFoot=!car&&world63OwnerPlay&&command?.type==='armory'&&!command.mounted;
  const personal=onFoot&&(['stow','unequip','reload'].includes(command.op)||
   command.op==='issue'&&(command.model==='riotshield'||['armor','immunity'].includes(catalogItem(command.model)?.kind)));
  const platform=command?.type==='armory'&&command.mounted===true&&['fire','reload'].includes(command.op);
  const validMount=()=>car&&!roadTrip&&!parking&&!ramp&&!operating&&!reverse&&
    !document.hidden&&command.model===drivingCannonId();
  if(platform&&!validMount())return {error:reverse?'请切回前进挡后操作主炮。':'请先驾驶对应车辆。'};
  const confirmed=platform?online.confirmedMount():onFoot&&['equip','issue','fire','throw','strike'].includes(command.op)&&online.confirmedFooting();
  if(!personal&&!confirmed){
   const ok=await online.refresh();
   if(platform&&!ok)return {error:'车辆位置未确认，本次操作未提交。'};
  }
  if(platform&&!validMount())return {cancelled:true};
  if(valid&&!valid())return {cancelled:true};
  const send=()=>sameOwner&&!sameOwner()?{cancelled:true}:
   valid?society.submitHeldFire(command,valid,flight):society.compete(command);
  let result=await send();
  if(result?.error==='请在步行位置同步后再操作'&&walking&&!platform&&!flight?.burstKey){
   await online.refresh();
   if(valid&&!valid())return {cancelled:true};
   result=await send();
  }
  return result;
 },
 available:()=>!inDetention()&&!inCustody(society?.tradeSnapshot()?.me?.armory?.case)&&!paused()&&!cab&&!bridgeRide&&!!society?.live()&&(!car||!!drivingCannonId()),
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
 projectAim:([u,v])=>{
  // Invert the same ground transform as aimPoint, excluding camera shake.
  const [left,top]=cam.point(0,0);
  const [dx,dy]=rotate(u-left,v-top,cam.a);
  const px=cam.scale*dx,py=cam.scale*cam.pitch*dy;
  // Walking or zoom can take a pinned world target outside the frame.
  // Keep both the drawing and the next drag on the projected aim ray.
  const near=15,right=size.w-near,bottom=size.h-near;
  if(px>=near&&px<=right&&py>=near&&py<=bottom)return [px,py];
  const [rx,ry]=rotate(x-left,y-top,cam.a);
  const ax=cam.scale*rx,ay=cam.scale*cam.pitch*ry;
  if(ax<near||ax>right||ay<near||ay>bottom)return [px,py];
  const tx=px<near?(near-ax)/(px-ax):px>right?(right-ax)/(px-ax):1;
  const ty=py<near?(near-ay)/(py-ay):py>bottom?(bottom-ay)/(py-ay):1;
  const t=Math.min(tx,ty);
  return [ax+t*(px-ax),ay+t*(py-ay)]
 },
 combatViewport:()=>cam?{left:cam.left,right:cam.right,top:cam.top,bottom:cam.bottom}:null,
 combatTargets:()=>{
  const targets=[];
  for(const p of crowd.filter(interactiveNpc)){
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
 navigateField:assignment=>{
  // The phone only offers a validated private assignment. Route planning
  // is an explicit player action, never a report, departure or arrival.
  if(assignment.stage==='assigned'){
   if(indoor())$('streetPhoneDialog').close();
   tell('请先走到警察局所在街区室外，再打开手机确认出发。');return
  }
  if(!canPlanAtFeet()){tell('请先回到街上并下车，再开始现场步行导航。');return}
  $('streetPhoneDialog').close();
  if(autoTrip)cancelAutoTrip();
  guideWalkingDestination('现场勤务 #'+assignment.number,assignment.x,assignment.y);
 },
 submit:command=>society?.live()===true?society.compete(command):null,
 fetchDesk:async()=>{
  const response=await fetch('/api/world/world63/society?feed=police',{
   cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}});
  return response.ok?await response.json():null;
 }
}):null;

$('streetPhone').onclick=async()=>{
 if(world63ReadOnly||world63ScopedPlay)return;
 clearInput();
 if(world63OwnerPlay){
  // The official installer removed the old iframe; both phone openers
  // must enter its same real read-only/authorized report panel.
  const opener=$('world63PhoneLink');
  if(opener)opener.click();else tell('游戏接警台暂不可用，请刷新后重试。');
  return
 }
 await online.refresh();
 const frame=$('streetPhoneFrame');
 if(!frame){tell('随身手机暂不可用，请刷新后重试。');return}
 frame.src='/phone?embed=city2d&app=police';
 $('streetPhoneDialog').showModal();
};
const online=neighborhood(()=>({room:roomKey(),emote:daily.key(),
 x:Math.round(x),y:Math.round(y),vehicle:car||!!cab,directing:!!society?.tradeSnapshot()?.me.work?.post&&society.tradeSnapshot().me.work.post.until>society.sceneTime(),driving:car&&!roadTrip&&!parking&&!reverse,parkingDriving:!!parkingTitle(),
 ...!car&&!cab&&!indoor()&&rebuilt?.session.nativeArrivalNotice?.()?.point&&
 !rebuilt.session.nativeArrivalNotice().equipment?
 {nativeArrivalFoot:rebuilt.session.nativeArrivalNotice().point.map(Math.round)}:{},...(cab?{style:'tram',angle:cab.direction>0?0:Math.PI,paint:2}:car?{angle:bodyYaw,paint:garage.paint,livery:drivenStreetLivery(),style:drivenStreetStyle(),color:drivenStreetColor(),working:operating,brake:down.has('Space')}:gear.pose()) }),()=>!rebuilt?.inside()&&!motionModalActive()&&!coastRide&&society?.live()&&reviewedVehiclePresenceAllowed(),invitation=>{
 society?.refreshResidents();
 if(invitation)tell(invitation+'，在自由行动的语言栏选择对方回复。')
},result=>{
 dutyOrders=result.trafficOrders||[];
 if(result.ticket){
  tell('交警抓拍 · 闯红灯，罚款 60 元。城市生活 → 交警 查看记录');
  society.refreshResidents()
 }
},sample=>reviewedVehiclePresenceAllowed()&&!!society?.tradeSnapshot()?.farmTrial&&!!farmPresenceSite(sample),()=>society?.visualReturnScope(),
 // Reverse movement needs the fast heartbeat, but is never a forward
 // crossing report. Keep these local predicates off the wire.
 ()=>car&&reverse&&throttle>0&&!roadTrip&&!parking,
 ()=>car&&!reverse&&!roadTrip&&!parking&&drivingCannonId()?combatParkedVehicles.get(drivingCannonId()):null);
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
  if(source==='vehicle-rescue'){if(indoor()||!Number.isSafeInteger(target.x)||!Number.isSafeInteger(target.y)){tell('请在街道上标记实际救援干岸。');return}setWaypoint({name,x:target.x,y:target.y});return}
  if(field===outdoorFarmTrial.id){walkToOutdoorFarm();return}
  if(inDetention()){tell('当前在羁押区。');return}
  if(source==='official-residence'){
   const current=world63OwnerPlay&&societyModule.currentHomeReturnIntent?.(society?.tradeSnapshot(),target?.unit);
   const home=formalHomeDestinationRecord();
   if(!current||!home||current.scope!==visualScope||current.cid!==target.cid||
      current.generation!==target.generation||current.stamp!==target.stamp||home.stamp!==current.stamp){
    tell('原住房权利或角色已变化，请重新核对住房。');return
   }
   if(!rebuilt){openCivicRoute({...home.address,kind:'rented-apartment'},navigate);return}
   const residence=officialResidenceLandmark(home);
   if(!residence?.current()){tell('暂未核对到正式住所的现役门牌，请稍后重试。');return}
   // Use exactly the existing authorized personal destination search;
   // selecting its measured result revalidates the right and map pin.
   openDestinationFinder(null,'我的住所');return
  }
  if(world63OwnerPlay&&source!=='incident')return openCivicRoute(target,navigate);
  bridgeRide=null;delete canvas.dataset.height;
  if(navigate){
    if(indoor()){tell('走到街上再开始导航。');return}
    world.at(i*width,originY(j));const [u,v]=street[id];setWaypoint({name,x:u,y:v});return
  }
  if(car){setCar(false);if(car)return}
  stop();clearInput();setWaypoint(null);
  world.syncFronts(companyList);applyMeetings();
  openTransit({name,i,j,door:id},'shuttle')
},()=>{if(!world63OwnerPlay)stop();clearInput()},(firms,projects,districts,sky,records)=>{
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
    if(car&&drivingRegistered){
     if(rebuilt&&!rebuilt.managed&&registeredParked.key===drivingRegistered&&registeredParked.scope===rebuilt.session.scope)holdReviewedRegisteredRelease(drivingRegistered);
     else setCar(false,0,true,true);
    }
    parkedLocations.drop(registeredParked.scope,registeredParked.key);
    registeredParked=null;
    if(waypoint?.depotKey)setWaypoint(null);
   }
  }
  if(car&&!registeredExternalRelease&&!society.canDrive(garage.selected)){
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
  if(world63OwnerPlay&&!drivingRegistered&&(!registeredParked||currentWetVehicle()))projectRegisteredParking(registeredTitle());
  syncOwnedCombatVehicles();
  if(world63OwnerPlay&&!registeredParked&&combatParkedVehicles.size){
   const first=[...combatParkedVehicles.values()][0];
   if(first)registeredParked=first;
  }
  if(mapEntryPainted)restoreHighwayJourney();
  syncVehiclePlate();
  if(indoor())return;
  const current=world.at(x,y);
  if(current.changed){
    if(rebuilt&&world63OwnerPlay){
     if(!reviewedFrontageHold&&reviewedMapIdentityReady()&&rebuilt.session.saved()?.scene==='street'&&
        !rebuilt.inside()&&canPlanAtFeet()&&!streetTramRide&&!walkable(x,y,0))pauseReviewedFrontage();
    }else if(!car&&!walkable(x,y))[x,y]=street['stop'+current.key];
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
},joinWalk,(home,options=null)=>{
 if(options?.formal&&rebuilt){
  const session=rebuilt.session,current=()=>options.current()&&rebuilt?.session===session;
  return readMarketHousingGeometry(session,home,options.right,current);
 }
 const tile=world.at(home.i*width+420,originY(home.j)+280);
 const lot=tile?.lots?.find(item=>item.plotId===home.id);
 if(!lot)return null;
 const units=[...residentialUnits(lot)],first=units[0];
 if(!first)return null;
 if(!options?.formal)return {...first,name:lot.name};
 const result={geometrySchema:'map-housing-geometry-v1',name:lot.name,capacity:units.length,measured:false};
 const right=options.right;
 if(!right)return result;
 if(right.city!==home.city||!matchesHomeAddress(home,right,right.floor??1))return null;
 if(right.room==null)return {...result,legacy:true};
 const slot=units.find(q=>q.floor===right.floor&&q.room===right.room);
 return slot?{...result,floor:slot.floor,room:slot.room}:null
},localRegisteredReleaseBlocked);
for(const dialog of document.querySelectorAll('dialog'))bindDialogDismiss(dialog);
addEventListener('pageshow',()=>{
 if(!document.hidden)resumeMainFrame();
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
 const ms=ride.clock(society?.trafficTime?.());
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
 const npc=nearbyRobberyTarget(crowd.filter(interactiveNpc),x,y);
 if(!npc)return {error:'请先走到附近的街坊身旁，再选择抢劫。'};
 const result=resolveRobbery({npc,now:performance.now(),memory:robberyMemory,immune:!!society?.tradeSnapshot()?.me?.armory?.gear?.worn?.immunity,seed:(npc?.x||0)+(npc?.y||0)});
 if(result.wanted)void society?.compete({type:'armory',op:'streetCrime',kind:'robbery',amount:result.amount||20,success:!!result.ok,message:result.message});
 return {message:result.message};
}
function syncStreetActions(){
 const host=$('streetActions');
 if(!host||!world63OwnerPlay)return;
 const board=$('streetBoard');
 board.streetTransitChoice=null;
 if(indoor()){
  host.removeAttribute('data-public-transit-boarding');
  board.hidden=host.hidden=true;
  delete canvas.dataset.carjackTarget;
  return;
 }
 if(car||streetTramRide||silverRide){
  host.removeAttribute('data-public-transit-boarding');
  host.hidden=false;board.hidden=false;board.textContent=registeredDepartureAwaitingCurrent()?'核对出发':'下车';
  return;
 }
 // A selected bus already owns the boarding control in silverBusHud.
 if(busWait){
  host.removeAttribute('data-public-transit-boarding');
  board.hidden=host.hidden=true;delete canvas.dataset.carjackTarget;return;
 }
 board.textContent='上车';
 // A parked record may exist anywhere on the map. Use the same door
 // check as the map control, including the player's current ownership.
 const bus=nearbyBoardableBus(),tram=bus?null:nearbyBoardableTram();
 board.streetTransitChoice=streetTransitBoardChoice(bus,tram);
 host.toggleAttribute('data-public-transit-boarding',!!board.streetTransitChoice);
 const boardTarget=bus||tram||readyOfficialVehicleDoor()||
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
// Compare the already validated public transit departure and actual door,
// not merely the label “上车”. A current rendered sample may be a new run.
function streetTransitBoardChoice(bus,tram){
 if(bus)return {mode:'bus',candidate:bus,key:JSON.stringify([bus.route,bus.vehicleId,bus.cycle,bus.atStop,bus.nextStop,bus.groundRevision,bus.arrivalPhase]),x:bus.doorX,y:bus.doorY};
 if(tram){
  const tile=world.at(x,y),stop=tile?.avenue?.station,to=tile?.avenue?.stops[stop?.index+tram.dir]?.name;
  return {mode:'tram',candidate:tram,key:JSON.stringify([tile?.key,stop?.name,to,tram.dir,railClock(tram.departure,tram.dir).cycle]),x:tram.x,y:tram.y}
 }
 return null
}
function sameStreetTransitBoardChoice(a,b){
 return a===null&&b===null||!!(a&&b&&a.mode===b.mode&&a.key===b.key&&Math.hypot(a.x-b.x,a.y-b.y)<=.01)
}
function installStreetActions(){
 if(!world63OwnerPlay||!$('streetActions'))return;
 const board=$('streetBoard');
 // This control changes meaning while traffic moves. A press belongs to
 // the action and public departure actually shown at the start.
 let pressed=null;
 const capture=()=>({label:board.textContent,transit:board.streetTransitChoice??null});
 board.onpointerdown=()=>{pressed=capture()};
 board.onpointercancel=()=>{pressed=null};
 board.onkeydown=e=>{
  if(!e.repeat&&(e.key===' '||e.key==='Enter'))pressed=capture();
 };
 board.onclick=()=>{
  const intent=pressed??capture();
  pressed=null;
  if(indoor())return;
  syncStreetActions();
  const transit=board.streetTransitChoice??null;
  if(board.hidden||board.textContent!==intent.label||!sameStreetTransitBoardChoice(intent.transit,transit)){
   if(intent.transit||transit)tell('原车次或车门状态已有变化，请重新确认上车。');
   return
  }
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
  // Reuse this exact revalidated candidate; do not discover another vehicle
  // a second time after accepting the press identity.
  const bus=transit?.mode==='bus'?transit.candidate:null;
  if(bus&&typeof enterSilverBus==='function'){
   if(rebuilt){startReviewedSurfaceTransport({mode:'bus',service:bus.route,from:bus.atStop,to:bus.nextStop});return}
   // Preserve the planned leg identity when a manual tap and an
   // automatic boarding attempt meet at the edge of a door window.
   busWait??={route:bus.route,from:bus.atStop,to:bus.nextStop,line:numberedService({line:{...bus.line,route:bus.route,label:bus.name,name:bus.name}}).line};
   if(enterSilverBus())return;
   tell('已在站台候车。请等公交车停稳并打开右侧车门后再上车。');
   return;
  }
  const tram=transit?.mode==='tram'?transit.candidate:null;
  if(tram){
   if(rebuilt){
    const tile=world.at(x,y),stop=tile?.avenue?.station,to=tile?.avenue?.stops[stop?.index+tram.dir]?.name;
    if(stop&&to)startReviewedSurfaceTransport({mode:'tram',siteId:'tram-'+tile.key,from:stop.name,to});
    else tell('当前正式电车站点尚未核对，请重新选择线路。');
    return
   }
   streetTramRide={clock:passengerClock(),dir:tram.dir,x:tram.x,y:tram.y,departure:tram.departure};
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
