// Exact actual R1259 packed leaf source candidate. No game, network or deployment.
// Apply only after current formal release readback and independent approval.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
export const verticalScaleSourceEvidence=Object.freeze({
  "source": "R1259 exact active official packed owner",
  "entryOld": "905e9707bf39d639d4f0dfc8172c72f5e46532b28a32a485d2432d4a0219be66",
  "entryNew": "50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724",
  "originalRule": "PR #2450 scalePolicy / actual serviceFloor program semantics",
  "mapManifest": "306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27",
  "signedRevision": "xl-map-02-05f56dbbb7a3b6f9ac5af2f9",
  "leaf": {
    "city2d-orbit.js": {
      "old": "0183ac0301bc637cc4b05e7700965aefa45e8ea7eeec0f1cfe18968c61b3550c",
      "new": "570d33d3d4314a3bf3f8f38ba23807f508d6f13f11629d129d31a28734adb14e",
      "oldGzip": "4df118eed28ba3708453d1eea681f1016fef2237934fdc28388d33b904c342a4",
      "newGzip": "7ac2cd25796b4eeeeef1bcebb0706d7b20677a73ffd6605ec2e826fc83602c2f",
      "edits": 6
    },
    "city2d-perspective.js": {
      "old": "f044238ec3aa9f29cb4a7e891d967b825234ac0e6e2abca97016a2f652407a60",
      "new": "4a6e2159be037feabafa30097f4a49b0adc15b9e924d52b93f9cb832f965e4cf",
      "oldGzip": "ab810829626113c3fde347e8521dfd435f19ee88811f4a15e107ec57bf968590",
      "newGzip": "a4000ed67953ffbdacab28d79ed01a890fd7ee5459f426291799a4149bf46e51",
      "edits": 7
    },
    "city2d-rebuild-interior3d.js": {
      "old": "787adf9b8749a9c97b3710d9e1fbb8ba265fab4f48b61259b89ed12dd82c261d",
      "new": "847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4",
      "oldGzip": "9bd95cf5f1d68e691ef1b9f355c82b799f1273068e4817a3f878df6ba6045099",
      "newGzip": "f8bf62eb9cffbbf3d0b37108b19c15518358bda76c56addb90f9bd35940b76b7",
      "edits": 3
    },
    "city2d.js": {
      "old": "3e7b9376acaa48c2660c2ba7e17ee345733f1acc3bf521e344e2e70984c5ec17",
      "new": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
      "oldGzip": "7746d91c21f078cb0aa52702f3042a2e4076ae84a9ca8f7bca6235074a5a6e61",
      "newGzip": "45cdd215f60f6628bbf1c645e568252b16613513d1a8473b8a0e64e07584cb82",
      "edits": 4
    },
    "city2d-rebuild-floor.js": {
      "old": "b5481dad4ae902ddedf9d3bc3af4314b65a34a8b9a56eda964034507952272db",
      "new": "b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3",
      "oldGzip": "c8101af14108ef43a4064244d3fcc8b5d4dcfe68352556419c59533cbfd547c9",
      "newGzip": "6a3038d443a23b8660dd067b402f240888331bf64f31a5d89540169be64e737a",
      "edits": 1
    },
    "city2d-rebuild-session.js": {
      "old": "20253da6126d6e79020ee6a9d8e1c7a324cce957d5f8bd70334de2c595798904",
      "new": "999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a",
      "oldGzip": "b10d54795b2a13a2b8aa36bf63d5a0ca4202500ec984cb81d789449ac40a05eb",
      "newGzip": "48b856a99cde5ae482aeaec22f7e2b8c46afee2a38e1354a9652e326102bfd99",
      "edits": 1
    },
    "city2d-sealed-shop-threshold.js": {
      "old": "c811bb9913fb9572e51a86f6ab4d854f9bb7c0b91e738136b5232e6b6b016c44",
      "new": "ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289",
      "oldGzip": "fc8aa9d851059ba846bb94cba7bcc261a8347bbc99c8ed2984463dc2ee30757e",
      "newGzip": "2790d942518c597fdf0049fc97a9b72c309cf9b3cf330a9ad6d906ed31188b0a",
      "edits": 1
    },
    "city2d-rebuild-activity.js": {
      "old": "f1947c6de82bbc24454f7eab8fca8bcacc6dc6ae968deb7659c5a7f4f398b53c",
      "new": "210b7c243c6b55e80a1140c52a868a7abd9bd1cba8788c2ed04dc3eb5cce1dc5",
      "oldGzip": "600a0a3268e4d1ad8478a1de27bde6431b907a9d08160ab90ad1da227e02d95d",
      "newGzip": "037888db5317f28d154501378f3509d89a6fa33084f02c2a1cf5b9133ab159a6",
      "edits": 1
    },
    "city2d-rebuild-game.js": {
      "old": "104209c632a01d4da05202e71f97b6feaac58a947173085e21e4d3637e8d4215",
      "new": "8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7",
      "oldGzip": "f4172e9d40ec80e760eab684c1eed5a699a2c3df84cd43e0153d07c47d18a834",
      "newGzip": "0ccf4bb772f014366c76dab4f4fd38eea1976095b2cab1a39ba7a94feba754f3",
      "edits": 2
    },
    "city2d-retail-model-visitors.js": {
      "old": "1ce1aaf6b62745f41779a31353923690345ee277e79a59fa56691a22f1285756",
      "new": "82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186",
      "oldGzip": "af1d225a8118dde7f9ce4692a23e6e575f80a69fef0896fd62db03b122e826d1",
      "newGzip": "85f0566a50a2a7b66ae8ed4fd9efda97efa43f99954fa3ad410bca21aa2b2469",
      "edits": 1
    }
  },
  "sourceOnly": true,
  "formalWrite": false,
  "activationAuthorized": false,
  "nodeChecks": 11,
  "gameRuntimeExecuted": false
});
const patches={
  "city2d-orbit.js": [
    [
      "import {upright as stand,groundPitch,orderScene,coversPerson}",
      "import {metre} from './city2d-grid.js';\nimport {upright as stand,groundPitch,heightFactor,orderScene,coversPerson}"
    ],
    [
      "// Keep the ground parcel independent of its elevation.",
      "// Signed measured-building vertical design ruler (same #2450 policy).\n// Not a surveyed actual height, legal area or capacity. Never changes a\n// horizontal footprint, doorway, level ID, navigation or legacy elevation.\nconst signedGroundM=Object.freeze({'shop':3.8,'bookshop':3.8,'cafe':3.8,'food-retail-production':4.2,'supermarket':5,'produce-market-agricultural-service':5,'office':3.8,'lodging':3.45,'manufacturing-workshop':6.5,'freight-logistics-terminal':8,'industrial-support':4.8,'freight-dispatch':3.8});\nconst signedHeavy=type=>type==='manufacturing-workshop'||type==='freight-logistics-terminal';\n// Actual serviceFloor in these two heavy profiles contains production,\n// handling or warehouse on every programmed upper storey; the fallback\n// above programLevels is records/office/staff/sanitary, never production.\nexport function signedVerticalM(spec,levels){\n if(spec?.kind!=='service'||!Object.hasOwn(signedGroundM,spec.type)||signedGroundM[spec.type]===3.45||!Number.isSafeInteger(spec.levels)||!Number.isSafeInteger(spec.programLevels)||spec.levels<1||spec.levels>99||spec.programLevels<1||spec.programLevels>spec.levels||!Number.isSafeInteger(levels)||levels<0||levels>spec.levels)return null;\n if(!levels)return 0;\n const ground=signedGroundM[spec.type],upper=signedHeavy(spec.type)?Math.min(levels,spec.programLevels)-1:0;\n return ground+upper*4.8+(levels-1-upper)*3.45;\n}\nexport function signedStoreyM(spec,level){\n if(!Number.isSafeInteger(level)||level<1)return null;\n const hi=signedVerticalM(spec,level),lo=signedVerticalM(spec,level-1);\n return hi===null||lo===null?null:hi-lo;\n}\nconst signedProjectedM=metre*heightFactor(groundPitch);\n// Keep the ground parcel independent of its elevation."
    ],
    [
      " if(lot.measured)return lot.measured.spec.levels*storeyHeight(lot.measured.spec);",
      " if(lot.measured){const spec=lot.measured.spec,height=signedVerticalM(spec,spec.levels);return height===null?spec.levels*storeyHeight(spec):height*signedProjectedM}"
    ],
    [
      " const step=h/levels;\n const number=",
      " const uniform=h/levels,signed=signedVerticalM(spec,levels)!==null;\n const number="
    ],
    [
      "  const floor=-step*n,top=floor-step;",
      "  const floor=signed?-signedVerticalM(spec,n)*signedProjectedM:-uniform*n,top=signed?-signedVerticalM(spec,n+1)*signedProjectedM:floor-uniform,step=floor-top;"
    ],
    [
      "measured?.spec.label,measured?.spec.slotMasks,measured?.threshold",
      "measured?.spec.label,measured?.spec.slotMasks,measured?.spec.programLevels,measured?.threshold"
    ]
  ],
  "city2d-perspective.js": [
    [
      "import {homes,footprint,facadeHeight,floorCount} from './city2d-orbit.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215';",
      "import {homes,footprint,facadeHeight,floorCount,signedVerticalM} from './city2d-orbit.js?v=w63owner2-r340-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-twilight-r838-v1-perfocus-mask-r838-v1-signed-building-vertical-v1';"
    ],
    [
      " const height=lot.tower||lot.measured?levels*metre*storeyMetres(lot):facadeHeight(lot)/rise;\n return {x:tile.x+lot.u-lot.w/2,y:tile.y+lot.v-depth,width:lot.w,depth,height,levels}",
      " const signed=lot.measured?signedVerticalM(lot.measured.spec,levels):null;\n const height=signed!==null?signed*metre:lot.tower||lot.measured?levels*metre*storeyMetres(lot):facadeHeight(lot)/rise;\n return {x:tile.x+lot.u-lot.w/2,y:tile.y+lot.v-depth,width:lot.w,depth,height,levels}"
    ],
    [
      "function boxShape(u,v,wid,dep,tall,color,roof,floor=0,storeys=1,front=2,opening=38,roofMode=null){",
      "function boxShape(u,v,wid,dep,tall,color,roof,floor=0,storeys=1,front=2,opening=38,roofMode=null,signedSpec=null){"
    ],
    [
      "    const step=tall/storeys;\n    const visible=Math.min(storeys,1+Math.ceil((eye+horizon*(q[2]+radius)/lens)/step));",
      "    const step=tall/storeys,signed=signedSpec&&signedVerticalM(signedSpec,storeys)!==null;\n    const limit=eye+horizon*(q[2]+radius)/lens;\n    // 3.45 m is the minimum of the new measured service storeys;\n    // the conservative bound never clips a taller ground/production storey.\n    const visible=Math.min(storeys,1+Math.ceil(limit/(signed?3.45*metre:step)));"
    ],
    [
      "     const bottom=step*level,lo=bottom+step*.24,hi=bottom+step*.75;",
      "     const bottom=signed?signedVerticalM(signedSpec,level)*metre:step*level;\n     const floorStep=signed?signedVerticalM(signedSpec,level+1)*metre-bottom:step,lo=bottom+floorStep*.24,hi=bottom+floorStep*.75;"
    ],
    [
      "panel(0,1,bottom+step*.91,bottom+step*.98,'#f6d39e');",
      "panel(0,1,bottom+floorStep*.91,bottom+floorStep*.98,'#f6d39e');"
    ],
    [
      "boxShape(solid.x,solid.y,solid.width,solid.depth,solid.height,walls[look],roofs[look],0,solid.levels,doorWall(tile,lot),opening,roofMode)",
      "boxShape(solid.x,solid.y,solid.width,solid.depth,solid.height,walls[look],roofs[look],0,solid.levels,doorWall(tile,lot),opening,roofMode,spec)"
    ]
  ],
  "city2d-rebuild-interior3d.js": [
    [
      "import {storeyMetres} from './city2d-towers.js?v=w63owner3-nation296';",
      "import {storeyMetres} from './city2d-towers.js?v=w63owner3-nation296';\nimport {signedStoreyM} from './city2d-orbit.js?v=w63owner2-r340-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-twilight-r838-v1-perfocus-mask-r838-v1-signed-building-vertical-v1';"
    ],
    [
      "height=storeyMetres(frame.spec);",
      "height=signedStoreyM(frame.spec,frame.level)??storeyMetres(frame.spec);"
    ],
    [
      "'./city2d-sealed-shop-threshold.js?v=retail-foyer-gait-v1'",
      "'./city2d-sealed-shop-threshold.js?v=retail-foyer-gait-v1-signed-building-vertical-v1'"
    ]
  ],
  "city2d.js": [
    [
      "./city2d-orbit.js?v=w63owner2-r340-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-twilight-r838-v1-perfocus-mask-r838-v1",
      "./city2d-orbit.js?v=w63owner2-r340-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-twilight-r838-v1-perfocus-mask-r838-v1-signed-building-vertical-v1"
    ],
    [
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0'",
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1'"
    ],
    [
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0&retry=1'",
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1&retry=1'"
    ],
    [
      "'./city2d-perspective.js?v=w63owner2-r149-pr71-door533-314145bc5f-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-perspective-touch-v1-sealed-street-perspective-v1-nativeTramEye-v1910-coastFerryEye-v1-nativeStationPlatform-v1-civilRailBridgeEye-v1-signedStaticGround-r1059'",
      "'./city2d-perspective.js?v=w63owner2-r149-pr71-door533-314145bc5f-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-perspective-touch-v1-sealed-street-perspective-v1-nativeTramEye-v1910-coastFerryEye-v1-nativeStationPlatform-v1-civilRailBridgeEye-v1-signedStaticGround-r1059-signed-building-vertical-v1'"
    ]
  ],
  "city2d-rebuild-floor.js": [
    [
      "'./city2d-rebuild-interior3d.js?v=retail-foyer-gait-v1'",
      "'./city2d-rebuild-interior3d.js?v=retail-foyer-gait-v1-signed-building-vertical-v1'"
    ]
  ],
  "city2d-rebuild-session.js": [
    [
      "'./city2d-rebuild-floor.js?v=w63owner3-nation296'",
      "'./city2d-rebuild-floor.js?v=w63owner3-nation296-signed-building-vertical-v1'"
    ]
  ],
  "city2d-sealed-shop-threshold.js": [
    [
      "'./city2d-rebuild-floor.js?v=w63owner3-nation296'",
      "'./city2d-rebuild-floor.js?v=w63owner3-nation296-signed-building-vertical-v1'"
    ]
  ],
  "city2d-rebuild-activity.js": [
    [
      "'./city2d-rebuild-floor.js?v=w63owner3-nation296'",
      "'./city2d-rebuild-floor.js?v=w63owner3-nation296-signed-building-vertical-v1'"
    ]
  ],
  "city2d-rebuild-game.js": [
    [
      "'./city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-signed-walk-apron-828a277a3bab-walk-failure-74a2b133fc7e-sliced-walk-799c4d30632d-cold-final-20253da6126d'",
      "'./city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-signed-walk-apron-828a277a3bab-walk-failure-74a2b133fc7e-sliced-walk-799c4d30632d-cold-final-20253da6126d-signed-building-vertical-v1'"
    ],
    [
      "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6'",
      "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1'"
    ]
  ],
  "city2d-retail-model-visitors.js": [
    [
      "'./city2d-sealed-shop-threshold.js?v=retail-foyer-gait-v1'",
      "'./city2d-sealed-shop-threshold.js?v=retail-foyer-gait-v1-signed-building-vertical-v1'"
    ]
  ]
};
export function composeSignedBuildingVertical(sources){
 const out={};
 for(const [name,edits] of Object.entries(patches)){
  const original=sources?.[name],proof=verticalScaleSourceEvidence.leaf[name];
  if(typeof original!=='string'||sha(original)!==proof.old)throw Error('exact current owner changed: '+name);
  let text=original;const used=[];
  for(const [a,b] of edits){const i=text.indexOf(a);if(i<0||text.indexOf(a,i+a.length)>=0)throw Error('nonunique original anchor: '+name);
   text=text.slice(0,i)+b+text.slice(i+a.length);used.push([i,a,b]);}
  let inverse=text;for(const [i,a,b] of used.reverse()){if(inverse.slice(i,i+b.length)!==b)throw Error('inverse anchor changed: '+name);inverse=inverse.slice(0,i)+a+inverse.slice(i+b.length);}
  if(inverse!==original||sha(text)!==proof.new)throw Error('exact candidate changed: '+name);
  out[name]=text;
 }
 return Object.freeze({sources:Object.freeze(out),inverseExact:true,sourceOnly:true});
}
