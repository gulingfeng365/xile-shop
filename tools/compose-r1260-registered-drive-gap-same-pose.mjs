// Exact actual R1260 registered own driving-gap recovery; source-only, not a complete moving path owner.
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const pins=Object.freeze({
  "source": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
  "candidate": "569b498c4d212aaa4200c4b296aa21675b70d43363672f43c3b5f719ff87e8cf",
  "sourceLength": 915186,
  "candidateLength": 917026,
  "edits": [
    {
      "start": 182852,
      "end": 182905,
      "beforeSHA": "6316d8fc28402b3b264f4b591677be99026137c94dfca610160a99586db507fe",
      "afterSHA": "6ab7a06d8c07450e6d404ae6bf093f72021497ff0bd162874fc3eca5bedfbe6c",
      "label": "original physical update pump"
    },
    {
      "start": 321142,
      "end": 321218,
      "beforeSHA": "143bf29afb55a2d30cc865c95a1d58faab922c9a13b2e31c123e9dfb37701ae4",
      "afterSHA": "50a89bb4eeda5c4821bf979f281ae54c5a4ca18409620f31c7f1b61d43aa1bbf",
      "label": "old presentation hold cannot hide another car exit"
    },
    {
      "start": 372689,
      "end": 372789,
      "beforeSHA": "a7fb73a268cff39ab62e1048cd8cf37fe98bc23fa9a1a11873cf1c15d92989c8",
      "afterSHA": "5466e9a53a899193586e70755877221dd310aa2fce4ffeea835b6ba1ef98c765",
      "label": "old presentation hold cannot prevent later ordinary presence"
    },
    {
      "start": 372836,
      "end": 372920,
      "beforeSHA": "d1597f4d5811ae05f89cf9bcf4ec01da7547674763945e4986f95b5b862a5ace",
      "afterSHA": "7d5e31b68cdd0d7a523f5bda766349cbbb08b8cab7f0e12b07372be7658ad179",
      "label": "ordinary presence rechecks only current hold"
    },
    {
      "start": 404139,
      "end": 404229,
      "beforeSHA": "2c7c468bb6428872d647f138861bf859b25815c352dbad4adbc89b560dc58074",
      "afterSHA": "d9d40fee321c8c902c9fb33ea877cb7d63c74acf3f44ef7c8b78a9820072a840",
      "label": "old presentation hold cannot disable later proven foot directions"
    },
    {
      "start": 405461,
      "end": 405724,
      "beforeSHA": "e5b312cba4976d769669d3ff5259940b3889c09dd0b33391bcc6753729f0f257",
      "afterSHA": "d7158902ab7d39edacfadaf0e5ce004e1618bf66c5b4d154e001b8244fc07507",
      "label": "transient same-scope mounted car has no loading curtain"
    },
    {
      "start": 406124,
      "end": 406174,
      "beforeSHA": "4ae50a852ec0cd71434f1f9e5814f7ae8ea5886dce5b7e15c6a981a9ad786b06",
      "afterSHA": "fa38dcaa05aed1958cfc7562fb1bf87a7bec8265bca7fdbee351977219039f91",
      "label": "transient same-scope mounted car retains held direction"
    },
    {
      "start": 406409,
      "end": 406555,
      "beforeSHA": "b9ceeddada2fa23ceaeca3f1e79848a9b8bbee926361331dd052fa30053a7ecb",
      "afterSHA": "4d65f394881435f5e9e0805c64d9418a808fd5d90965597d0bdeebd389c70931",
      "label": "resumed verified read does not clear same car control"
    },
    {
      "start": 406635,
      "end": 406696,
      "beforeSHA": "1c1ccf91a7527ac2b3d414490718096fee9ee45b60839f0f4b55d17285e53631",
      "afterSHA": "434b8b116d008368eeb89fce7d9c72eed9dca1be7ebae09657a3aba2d8dab523",
      "label": "same car read recovery preserves local control"
    },
    {
      "start": 411534,
      "end": 411679,
      "beforeSHA": "91ef179e80d8cb488308c829548f650eb8910c3db8777f155b0e1014e24914a9",
      "afterSHA": "16a0622f053008a8e19828ac9007a06a91e4d4ae8944fbe0b3ee23d7f6e1354f",
      "label": "preserve already painted car frame before ordinary reentry"
    },
    {
      "start": 412512,
      "end": 412592,
      "beforeSHA": "9e05dd00643c1ebdc798c6063f8aa6148f032c9c1d25d00115d1781ab04c9a44",
      "afterSHA": "5878e0383e158ec726dfd685af9802fcfeeef25f2c532ef2328dc91d75a01317",
      "label": "new gap discovered during own reentry cannot trigger loading curtain"
    },
    {
      "start": 502912,
      "end": 502982,
      "beforeSHA": "f9a153116e02ec87c66bc2a5da9c4cc4858aebd7f7c6ad351e7624bb5885f117",
      "afterSHA": "7cdbb7bb597a2cb7ac592e2e1c678ee162660e47b3dde1b905b286fe4438d82d",
      "label": "independent highway command guard"
    },
    {
      "start": 528784,
      "end": 534148,
      "beforeSHA": "808cdaddf885af0b35de23a8e66ef42fde4cf80d85807ed7e876a23fbda67124",
      "afterSHA": "be69ab9763c075b4ed75c41bba22f249dba0c7a3e8b318ae669ddaeb972af445",
      "label": "automatic exact-stationary recovery without rollback"
    },
    {
      "start": 568705,
      "end": 568775,
      "beforeSHA": "efa01b894404daeb3125c38513857f0056e28d9c45427a481dbd1234a4ae9154",
      "afterSHA": "c31951bd43eae17b287ccb74dbe549ec62cfde7423efc0264ae8603c915d5d4d",
      "label": "independent new parking command guard"
    },
    {
      "start": 585034,
      "end": 585151,
      "beforeSHA": "62d3c5a41cf935879ab6874b02584ee3d7a58a4ddd95617247731b36939f73c4",
      "afterSHA": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "label": "ordinary vehicle button retains its ordinary name"
    },
    {
      "start": 585457,
      "end": 585520,
      "beforeSHA": "734f972bc787a0e0b3ba553afa22197d4e5bcd25a60d54b63d33029b280e4404",
      "afterSHA": "64083ed5ed6ba4edc893e9240f84cfa9aca2dc47da5d3101912bebf08bee2c80",
      "label": "no manual recheck action"
    }
  ],
  "fullOriginalInverse": true,
  "scope": "source only; dependent on genuine moving-path recovery before release: no pose mismatch relocation or fake current heartbeat"
});
export const edits=Object.freeze([
  {
    "start": 182852,
    "end": 182905,
    "before": "  if(reviewedRegisteredDriveGap()){throttle=0;return}",
    "after": "  if(reviewedRegisteredDriveGap()){pumpRegisteredDriveGap();throttle=0;return}",
    "label": "original physical update pump"
  },
  {
    "start": 321142,
    "end": 321218,
    "before": " const exit=!!car&&!stage&&label==='下车'&&!path.length&&!registeredDriveGap&&",
    "after": " const exit=!!car&&!stage&&label==='下车'&&!path.length&&!registeredDriveGapPresentationCurrent()&&",
    "label": "old presentation hold cannot hide another car exit"
  },
  {
    "start": 372689,
    "end": 372789,
    "before": " if(registeredExternalRelease||registeredDriveGap&&registeredDriveGap.stage!=='anchor')return false;",
    "after": " if(registeredExternalRelease||registeredDriveGapPresentationCurrent()&&registeredDriveGap.stage!=='anchor')return false;",
    "label": "old presentation hold cannot prevent later ordinary presence"
  },
  {
    "start": 372836,
    "end": 372920,
    "before": " if(!registeredDriveGap&&mapEntryPainted&&reviewedRegisteredDriveGap())return false;",
    "after": " if(!registeredDriveGapPresentationCurrent()&&mapEntryPainted&&reviewedRegisteredDriveGap())return false;",
    "label": "ordinary presence rechecks only current hold"
  },
  {
    "start": 404139,
    "end": 404229,
    "before": "    !registeredDriveGap&&!registeredDepartureAwaitingCurrent()&&!registeredPickupPending&&",
    "after": "    !registeredDriveGapPresentationCurrent()&&!registeredDepartureAwaitingCurrent()&&!registeredPickupPending&&",
    "label": "old presentation hold cannot disable later proven foot directions"
  },
  {
    "start": 405461,
    "end": 405724,
    "before": "   const scenePending=!!reviewedSceneReader(rebuilt.session);\n   const owns=!localFoot&&!scenePending&&!document.body.hasAttribute('data-world63-map-loading');\n   reviewedScopeWait={owns,localFoot,scenePending,aria:canvas.parentElement.getAttribute('aria-busy')};",
    "after": "   const scenePending=!!reviewedSceneReader(rebuilt.session);\n   // A temporary same-scope read gap preserves the already mounted original\n   // car view and held direction, without making a new owner decision.\n   const localDrive=mapEntryPainted&&car&&rebuilt.session.scene()==='street'&&\n    !!parkingTitle()&&registeredParkingReady===drivingRegistered&&!registeredExternalRelease;\n   const owns=!localFoot&&!localDrive&&!scenePending&&!document.body.hasAttribute('data-world63-map-loading');\n   reviewedScopeWait={owns,localFoot,localDrive,scenePending,aria:canvas.parentElement.getAttribute('aria-busy')};",
    "label": "transient same-scope mounted car has no loading curtain"
  },
  {
    "start": 406124,
    "end": 406174,
    "before": "  if(!reviewedScopeWait.scenePending)clearInput();",
    "after": "  if(!reviewedScopeWait.scenePending&&!reviewedScopeWait.localDrive)clearInput();",
    "label": "transient same-scope mounted car retains held direction"
  },
  {
    "start": 406409,
    "end": 406555,
    "before": " if(interrupted){if(!reviewedGroundWalk()&&!reviewedSceneReader(rebuilt.session))clearInput();throttle=0;yawRate=0;lastAutoNavAdvance=null;last=t}",
    "after": " if(interrupted){if(!reviewedGroundWalk()&&!reviewedScopeWait?.localDrive&&!(mapEntryPainted&&car&&rebuilt.session.scene()==='street'&&!!parkingTitle()&&registeredParkingReady===drivingRegistered&&!registeredExternalRelease)&&!reviewedSceneReader(rebuilt.session))clearInput();throttle=0;yawRate=0;lastAutoNavAdvance=null;last=t}",
    "label": "resumed verified read does not clear same car control"
  },
  {
    "start": 406635,
    "end": 406696,
    "before": "  if(!past.localFoot&&!past.scenePending)clearInput();last=t;",
    "after": "  if(!past.localFoot&&!past.localDrive&&!past.scenePending)clearInput();last=t;",
    "label": "same car read recovery preserves local control"
  },
  {
    "start": 411534,
    "end": 411679,
    "before": " if(registeredDriveGap?.stage==='reading'||registeredDriveGap?.stage==='anchor'){\n  syncOfficialVehicleAction();last=t;queueMainFrame();return\n }",
    "after": " if(registeredDriveGapFrame(t))return;",
    "label": "preserve already painted car frame before ordinary reentry"
  },
  {
    "start": 412512,
    "end": 412592,
    "before": " const changed=state==='identity-changed'||state==='ready'&&!resumeStreetView();",
    "after": " const changed=state==='identity-changed'||state==='ready'&&!resumeStreetView();\n if(registeredDriveGapFrame(t))return;",
    "label": "new gap discovered during own reentry cannot trigger loading curtain"
  },
  {
    "start": 502912,
    "end": 502982,
    "before": " if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再进入城际道路。');return}",
    "after": " if(reviewedRegisteredDriveGap()){pumpRegisteredDriveGap();tell('原车辆位置正在后台同步，暂不提交新的城际行程。');return}",
    "label": "independent highway command guard"
  },
  {
    "start": 528784,
    "end": 534148,
    "before": "function reviewedRegisteredDriveGap(){\n if(registeredDriveGap)return true;\n if(!rebuilt||rebuilt.managed||!car||!parkingTitle()||registeredParkingReady!==drivingRegistered||\n    !reviewedMapIdentityReady()||!mapEntryPainted||waterCommandPending||highwayStartHeld()||registeredParkAwaitingCurrent())return false;\n const scope=rebuilt.session.scope,person=society.tradeSnapshot()?.me,park=person?.caravan?.vehicleParking,key=drivingRegistered;\n // Do not intercept an already committed parking arrival, special water\n // recovery or another transport's independently guarded handoff.\n if(park?.status!=='driving'||online.registeredVehicleTransportInterrupted?.()===false)return false;\n const claim=typeof person?.cid==='string'&&person.cid&&Number.isSafeInteger(person.generation)&&person.generation>0&&\n  park?.status==='driving'&&Number.isSafeInteger(park.revision)&&park.revision>0&&registeredTitle()?.key===key?\n  {scope,key,cid:person.cid,generation:person.generation,revision:park.revision}:null;\n registeredDriveGap={scope,key,claim,stage:'held',offer:null};\n throttle=wheelTurn=yawRate=0;stopParking();resetRamp();clearInput();stop();\n tell('原登记车位置同步中断，已暂停驾驶并保留当前画面。点击「核对车辆位置」，不会自动拉回旧地点。');\n return true;\n}\nasync function reviewRegisteredDriveGap(){\n const hold=registeredDriveGap;\n if(!hold||hold.stage==='reading'||hold.stage==='anchor')return false;\n if(typeof online.registeredVehicleTransportInterrupted!=='function'||typeof online.clearRegisteredVehicleTransportGap!=='function'){\n  tell('车辆位置同步模块需要更新，请刷新后核对原正式车辆位置。');return false\n }\n const session=rebuilt?.session,claim=hold.claim,mayDrive=i=>society.canDrive(i);\n const current=()=>registeredDriveGap===hold&&!!claim&&!document.hidden&&car&&drivingRegistered===claim.key&&\n  session===rebuilt?.session&&session?.scope===claim.scope&&session.scene()==='street'&&!session.locked()&&\n  society.visualReturnScope()===claim.scope&&!society.sessionRejected()&&reviewedMapIdentityReady()&&\n  parkingTitle()&&registeredParkingReady===claim.key&&!registeredExternalRelease;\n const matches=q=>!!q&&q.scope===claim?.scope&&q.title.key===claim?.key&&q.cid===claim.cid&&\n  q.generation===claim.generation&&q.revision===claim.revision;\n const previousOffer=hold.offer;\n if(!current()){tell('无法核实原同一登记车辆，请重新连接读取正式存档；未修改位置。');return false}\n hold.stage='reading';throttle=wheelTurn=0;clearInput();\n try{\n  const q=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!matches(q)||!current()){hold.offer=null;tell('原同一车辆位置暂未核实，已保留当前画面，请再次核对或重新连接。');return false}\n  const {x:u,y:v,angle}=q.pose,dim=models[cars[q.title.model]?.[4]];\n  // Exactly the existing presence's integer coordinates and two-decimal yaw.\n  const localAngle=Math.round((bodyYaw%(2*Math.PI))*100)/100;\n  const sameLocal=u===Math.round(x)&&v===Math.round(y)&&Math.abs(Math.atan2(Math.sin(angle-localAngle),Math.cos(angle-localAngle)))<1e-9;\n  if(!sameLocal&&(!previousOffer||!sameOrdinaryDrive(previousOffer,q))){\n   const metres=Math.round(Math.hypot(u-x,v-y)/24);\n   hold.offer=q;tell('原车最后核实的位置与当前画面相差'+(metres?'约 '+metres+' 米':'不到 1 米')+'。再点一次「恢复核实位置」才会回到该位置，不会重新行驶这段路。');return false\n  }\n  if(!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||\n     !dim||!await session.world.ensure(u,v)||!current()||!session.world.ready(u,v)||\n     !clearDriveHull(world,dim,u,v,angle)||\n     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))){\n   hold.offer=null;tell('原车车体位置尚未完成地图核对，未修改当前位置。');return false\n  }\n  // Loading a signed district may take time. Re-read the original owner\n  // after that work, before changing the view or offering any presence.\n  // A genuinely newer same-title location requires a fresh confirmation.\n  const latest=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!current()||!sameOrdinaryDrive(q,latest)||!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))){\n   hold.offer=matches(latest)&&current()?latest:null;\n   tell('原车位置在核对期间发生变化或暂不可读。未移动，请重新核对并确认。');return false\n  }\n  // An explicit confirmation of a changed last owner position is required.\n  // Do not turn the travel gap into a path or a pedestrian checkpoint.\n  x=u;y=v;heading=bodyYaw=angle;throttle=wheelTurn=yawRate=0;reverse=false;\n  resetRamp();stopParking();streetTransmission.reset();drivingLook.reset();roadContactEpisodes.reset();resetDriverSamples();fixedFixtureCue.reset();\n  driveCameraContactUntil=0;clearInput();lastPaint='';groundView='';canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);\n  hold.offer=null;hold.stage='anchor';\n  if(!await online.refresh()||!current()){tell('原车同位同步尚未确认，仍保持暂停。');return false}\n  const checked=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!current()||!sameOrdinaryDrive(q,checked)||!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||\n     !atOrdinaryDrive(q,{x,y,angle:bodyYaw})||!online.clearRegisteredVehicleTransportGap()){tell('原车位置仍待核实，车辆保持暂停。');return false}\n  registeredDriveGap=null;clearInput();throttle=0;\n  tell('已核实原车辆位置并重新连接。可继续正常驾驶。');return true\n }catch{\n  if(current())tell('原车位置核对暂未完成，已保持暂停驾驶。');\n  return false;\n }finally{\n  if(registeredDriveGap===hold){hold.stage=hold.offer?'offered':'held';throttle=0;clearInput()}\n }\n}",
    "after": "function retireDriveGapPresentation(){\n const hold=registeredDriveGap;\n if(!hold||!rebuilt||!reviewedMapIdentityReady())return;\n const scope=rebuilt.session.scope,snapshot=society?.tradeSnapshot(),me=snapshot?.me;\n if(snapshot?.visualReturnScope!==scope)return;\n if(scope!==hold.scope){registeredDriveGap=null;return}\n const claim=hold.claim,park=me?.caravan?.vehicleParking;\n if(!claim||me?.cid!==claim.cid||me?.generation!==claim.generation)return;\n const q=verifiedOrdinaryDrive(snapshot,scope,i=>society.canDrive(i));\n // Presentation only: no old scope transport receipt is cleared. An\n // actually completed original parking/release or different confirmed\n // driving title must not leave a stale local car hold on the new foot.\n if(!car&&(Object.hasOwn(me,'caravan')&&me.caravan===null||\n    ['parked','stopped'].includes(park?.status)&&Number.isSafeInteger(park.revision)&&park.revision>claim.revision)||\n    car&&drivingRegistered!==hold.key&&q?.title.key===drivingRegistered&&q.title.key!==hold.key)\n  registeredDriveGap=null;\n}\nfunction registeredDriveGapPresentationCurrent(){\n const hold=registeredDriveGap;if(!hold)return false;\n retireDriveGapPresentation();\n return registeredDriveGap===hold&&!!car&&drivingRegistered===hold.key&&rebuilt?.session.scope===hold.scope;\n}\nfunction reviewedRegisteredDriveGap(){\n if(registeredDriveGapPresentationCurrent())return true;\n if(registeredDriveGap)return false;\n if(!rebuilt||rebuilt.managed||!car||!parkingTitle()||registeredParkingReady!==drivingRegistered||\n    !reviewedMapIdentityReady()||!mapEntryPainted||waterCommandPending||highwayStartHeld()||registeredParkAwaitingCurrent())return false;\n const scope=rebuilt.session.scope,person=society.tradeSnapshot()?.me,park=person?.caravan?.vehicleParking,key=drivingRegistered;\n if(park?.status!=='driving'||online.registeredVehicleTransportInterrupted?.()===false)return false;\n const claim=typeof person?.cid==='string'&&person.cid&&Number.isSafeInteger(person.generation)&&person.generation>0&&\n  park?.status==='driving'&&Number.isSafeInteger(park.revision)&&park.revision>0&&registeredTitle()?.key===key?\n  {scope,key,cid:person.cid,generation:person.generation,revision:park.revision}:null;\n registeredDriveGap={scope,key,claim,stage:'held',next:performance.now(),attempts:0,notice:null};\n // Preserve the actual local view, path and held input. This source does\n // not waive the original stationary owner rule or fake a moving receipt.\n throttle=wheelTurn=yawRate=0;\n driveGapNotice(registeredDriveGap,'车辆位置正在后台同步，保留当前位置与原路线。');\n return true;\n}\nfunction driveGapNotice(hold,text){if(registeredDriveGap===hold&&hold.notice!==text){hold.notice=text;tell(text)}}\nfunction pumpRegisteredDriveGap(){\n const hold=registeredDriveGap;\n if(!hold||!registeredDriveGapPresentationCurrent()||hold.stage!=='held'||document.hidden||globalThis.navigator?.onLine===false||performance.now()<hold.next)return;\n if(!hold.claim||!reviewedMapIdentityReady()||typeof online.registeredVehicleTransportInterrupted!=='function'||typeof online.clearRegisteredVehicleTransportGap!=='function')return;\n void reviewRegisteredDriveGap(hold);\n}\nasync function reviewRegisteredDriveGap(hold){\n if(!hold||registeredDriveGap!==hold||hold.stage!=='held')return false;\n const session=rebuilt?.session,claim=hold.claim,mayDrive=i=>society.canDrive(i);\n const current=()=>registeredDriveGap===hold&&!!claim&&!document.hidden&&car&&drivingRegistered===claim.key&&\n  session===rebuilt?.session&&session?.scope===claim.scope&&session.scene()==='street'&&!session.locked()&&\n  society.visualReturnScope()===claim.scope&&!society.sessionRejected()&&reviewedMapIdentityReady()&&\n  parkingTitle()&&registeredParkingReady===claim.key&&!registeredExternalRelease;\n const matches=q=>!!q&&q.scope===claim?.scope&&q.title.key===claim?.key&&q.cid===claim.cid&&\n  q.generation===claim.generation&&q.revision===claim.revision;\n // Match the original presence encoder, without overwriting the real fractional pose.\n const local=()=>({x:Math.round(x),y:Math.round(y),angle:Math.round(bodyYaw%(2*Math.PI)*100)/100});\n const exact=q=>matches(q)&&atOrdinaryDrive(q,local());\n if(!current())return false;\n hold.stage='reading';hold.attempts++;\n try{\n  const q=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!current()||!matches(q))return false;\n  // The original owner can re-anchor a stationary accepted pose. An older\n  // owner pose is not the actually observed local car position; do not\n  // publish that point, teleport the car, or ask the player to roll back.\n  // A mismatching genuine local tail requires the separately reviewed\n  // original path-prefix owner. This candidate must not enable that owner.\n  if(!exact(q)){\n   driveGapNotice(hold,'车辆已到达的位置已保留，等待原行驶记录恢复。');return false;\n  }\n  const {x:u,y:v,angle}=q.pose,dim=models[cars[q.title.model]?.[4]];\n  if(!sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||\n     !dim||!await session.world.ensure(u,v)||!current()||!session.world.ready(u,v)||!exact(q)||\n     !clearDriveHull(world,dim,u,v,angle)||\n     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive)))return false;\n  const latest=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!current()||!exact(latest)||!sameOrdinaryDrive(q,latest)||\n     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive)))return false;\n  // Existing stationary presence can only transmit the still-identical\n  // actual observed car. Never assign x/y/heading from an old read.\n  hold.stage='anchor';\n  if(!await online.refresh()||!current()||!exact(q))return false;\n  const checked=verifiedOrdinaryDrive(await society.refreshResidents(),claim.scope,mayDrive);\n  if(!current()||!exact(checked)||!sameOrdinaryDrive(q,checked)||\n     !sameOrdinaryDrive(q,verifiedOrdinaryDrive(society.tradeSnapshot(),claim.scope,mayDrive))||\n     !online.clearRegisteredVehicleTransportGap())return false;\n  registeredDriveGap=null;\n  tell('原车辆当前位置已自动确认，可继续驾驶。');return true;\n }catch{return false}\n finally{\n  if(registeredDriveGap===hold){hold.stage='held';hold.next=performance.now()+[250,750,1500,3000,5000,8000][Math.min(5,hold.attempts-1)]}\n }\n}\nfunction registeredDriveGapFrame(t){\n if(!registeredDriveGapPresentationCurrent())return false;\n // Keep the already-painted real vehicle frame. Do not enter a position\n // reload curtain; no new formal action or owner receipt is claimed here.\n pumpRegisteredDriveGap();syncOfficialVehicleAction();paintReviewedLawHud(false);\n last=t;queueMainFrame();return true;\n}",
    "label": "automatic exact-stationary recovery without rollback"
  },
  {
    "start": 568705,
    "end": 568775,
    "before": " if(reviewedRegisteredDriveGap()){tell('请先核对原登记车辆位置，再使用车辆操作。');return}",
    "after": " if(reviewedRegisteredDriveGap()){pumpRegisteredDriveGap();tell('原车辆位置正在后台同步，暂不提交新的车辆手续。');return}",
    "label": "independent new parking command guard"
  },
  {
    "start": 585034,
    "end": 585151,
    "before": "registeredDriveGap?(registeredDriveGap.stage==='offered'?'恢复核实位置':registeredDriveGap.stage==='held'?'核对车辆位置':'核对中…'):",
    "after": "",
    "label": "ordinary vehicle button retains its ordinary name"
  },
  {
    "start": 585457,
    "end": 585520,
    "before": " if(registeredDriveGap){void reviewRegisteredDriveGap();return}",
    "after": " if(registeredDriveGapPresentationCurrent()){pumpRegisteredDriveGap();return}",
    "label": "no manual recheck action"
  }
]);
export function composeR1260RegisteredDriveGap(source){
 if(sha(source)!==pins.source)throw Error('wrong official source');let out='',cursor=0;
 for(const e of edits){if(e.start<cursor||source.slice(e.start,e.end)!==e.before)throw Error('anchor drift');out+=source.slice(cursor,e.start)+e.after;cursor=e.end;}out+=source.slice(cursor);
 if(sha(out)!==pins.candidate)throw Error('candidate mismatch');return out;
}
export function applyRegisteredDriveGapToReviewedLeaf(source){
 // Independent prior root composition may already have changed other raw
 // disjoint spans, including #2611 the larger action control span.
 for(const e of edits){const i=source.indexOf(e.before);if(i<0||source.lastIndexOf(e.before)!==i)throw Error('combined original anchor drift '+e.label);source=source.slice(0,i)+e.after+source.slice(i+e.before.length)}return source;
}
