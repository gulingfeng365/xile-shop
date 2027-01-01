import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
// Exact R873 public packed assets. No map/static geometry, formal title,
// permission or server module change.
export const r873DealerDeliveryChanges=Object.freeze({
  "/city2d-society.js": [
    [
      "function mountOriginalDealerReadiness({data,city,card,el,button,visit,refresh,active,current,canNavigate=()=>active()&&current()})",
      "function mountOriginalDealerReadiness({data,city,card,el,button,visitDelivery,refresh,active,current,canNavigate=()=>active()&&current()})"
    ],
    [
      "typeof visit!=='function'||typeof refresh!=='function'||typeof active!=='function'||typeof current!=='function')return null;",
      "typeof visitDelivery!=='function'||typeof refresh!=='function'||typeof active!=='function'||typeof current!=='function')return null;"
    ],
    [
      "card('实际车行办理条件','使用现有原耽银行、原车行报价和原登记车位。不会自动开户、扣款或召唤汽车。')",
      "card('汽车业务办理条件','使用现有原耽银行、原汽车业务报价和原登记车位。不会自动开户、扣款或召唤汽车。')"
    ],
    [
      "(view.available?' 本城车行正在营业。':' 本城车行暂未确认营业。')",
      "(view.available?' 本城原汽车业务报价可用。':' 本城原汽车业务暂不可办理。')"
    ],
    [
      "const routeStatus=el(box,'p','');routeStatus.setAttribute('role','status');\n const nav=button(box,'导航至本城实际车行',()=>{",
      "const routeStatus=el(box,'p','当前正式地图尚未登记可核实的实体汽车展厅。车辆交付、提车在原货运站办事点，不能把货运站当作4S店。');routeStatus.setAttribute('role','status');\n const nav=button(box,'导航至本城车辆交付办事点（货运站）',()=>{"
    ],
    [
      "routeStatus.textContent='正在打开实际车行导航…';visit(city,8);",
      "routeStatus.textContent='正在核对实际车辆交付办事点…';\n  if(!visitDelivery(city)){routeStatus.textContent='本城车辆交付办事点目前没有可核实的可步行入口，未启动导航。';return}\n  routeStatus.textContent='已打开车辆交付办事点的路线规划，请选择出行方式。';"
    ],
    [
      "function visit(c,k){dialog.close();travel(address(c,k))}",
      "function visit(c,k){dialog.close();travel(address(c,k))}\n function visitVehicleDelivery(c){\n  if(!Number.isSafeInteger(c)||c<0||c>=63)return false;\n  return travel(address(c,8),false,'vehicle-delivery-counter')===true\n }"
    ],
    [
      "mountOriginalDealerReadiness({data,city,card,el,button,visit,\n     refresh:()=>sync()",
      "mountOriginalDealerReadiness({data,city,card,el,button,visitDelivery:visitVehicleDelivery,\n     refresh:()=>sync()"
    ],
    [
      "card(towns[city]+' · 汽车交易中心'",
      "card(towns[city]+' · 汽车交易报价'"
    ]
  ],
  "/city2d.js": [
    [
      "// Only Finder display/search use the frontage as an indoor reference.",
      "// The signed V2 map has a real registered-vehicle delivery counter at\n// sector 8, not a certified auto showroom. Never substitute a generic\n// industry door, a nearby point, or an unbuilt 4S store.\nfunction resolveVehicleDeliveryCounter(target,{address,world,freightPickupCounter,resolveMapAccess}){\n if(!target||typeof target.id!=='string'||!/^district-(0|[1-9][0-9]?)-8$/.test(target.id))return null;\n const city=Number(target.id.split('-')[1]);\n if(!Number.isSafeInteger(city)||city<0||city>=63||typeof address!=='function'||!world||typeof freightPickupCounter!=='function'||typeof resolveMapAccess!=='function')return null;\n const original=address(city,8);\n if(!original||target.id!==original.id||target.i!==original.i||target.j!==original.j||target.name!==original.name)return null;\n const counter=freightPickupCounter(world,target.id);\n if(!counter||counter.id!==target.id||counter.city!==city||typeof counter.name!=='string'||!Array.isArray(counter.point)||counter.point.length!==2||!counter.point.every(Number.isFinite))return null;\n const access=resolveMapAccess(counter.name,counter.point,{approximate:false});\n if(!access||access.approximate!==false||access.name!==counter.name||!Array.isArray(access.point)||access.point[0]!==counter.point[0]||access.point[1]!==counter.point[1])return null;\n return {...access,id:counter.id,city};\n}\nfunction openVehicleDeliveryRoute(target){\n const scope=society?.visualReturnScope();\n const current=()=>world63OwnerPlay&&typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&scope===society?.visualReturnScope()&&society?.live()===true&&!society.sessionRejected()&&!document.hidden&&!inDetention();\n const resolve=()=>current()?resolveVehicleDeliveryCounter(target,{address,world,freightPickupCounter,resolveMapAccess}):null;\n const selected=resolve();\n if(!selected)return false;\n $('society').close();\n openDestinationFinder({selected,resolve,driving:false});\n return true;\n}\n// Only Finder display/search use the frontage as an indoor reference."
    ],
    [
      "society=connect((target,navigate,source)=>{\n  const {i,j,id,name,field}=target??{};",
      "society=connect((target,navigate,source)=>{\n  const {i,j,id,name,field}=target??{};\n  if(source==='vehicle-delivery-counter')return openVehicleDeliveryRoute(target);"
    ],
    [
      "这是已登记营运车辆的提车办事点，不提供试驾车辆，也不是公共收费停车场。",
      "这是正式车辆交付、提车办事点（货运站），不是实体汽车展厅，不提供试驾车辆，也不是公共收费停车场。"
    ],
    [
      "查看本城车行报价",
      "查看本城车辆业务报价"
    ],
    [
      "detail:'货运站 · 营运车辆交付'",
      "detail:'货运站 · 正式车辆交付（非展厅）'"
    ],
    [
      "import {connect} from './city2d-society.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-stock-fe30ede898-xl32bus507-7ebf1269b533-delivery-clock-v1-xl32rail507-54fbdc7d3533-catalog-e880d65296cf-catalog-response-15b835371515-zebra-foot-4d0cf160bec8-xl32pack533-b6d4bc03fb4c-outdoorfarm-964c8762cf8d-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-c38-alias-domain-v1-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-batch-freight-v1-public-services707v1-formal-economic-pressure-v1-formal-response-diagnostic-v1-rescueAuto-febf80c1c409-formal-income-v1-formal-workforce-capacity-v1-workforce-guard-v2-physical-sites-v1-stats-e2efe140b8d4-industry-cc62a29daece-legacy-b92c42e1594d-bakery-8d87c517b7dd-lease532-40b56bdd2867-contacts23-cee8898e8195-popview-262a26f0274f-directorysync-a6a239ccecf6-firmowner-a2e9badb50f4-industryread-6149badc53b8-crew34-09f109772227-clinicread-563f1918d7f0-g10ticket-045716cd4165-g10court-b1243e2c26d5-g10rent-f10fcb537228-g10mealquote-6de07b4c29a9-g10pilot-lifecycle-v1-bakery-handoff-visible-v1-municipal-case-timeline-v1-g10vocational-v1-recovered-depot-status-v1-timed-freight-status-v1-g10fc-7eb5d5751f96-family-mobility-reference-v1-g10utility-f697df69e333-g10-six-campus-v1-clinic-availability-v1-g10campusrev-327b7efcaea9-g10-privacy-4ed6c029c529-g07-6a35f682ffab-g07-d8f04c9c86ae-g10-recruitment-2ec2f074ad40-obliqueCross1340';",
      "import {connect} from './city2d-society.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-stock-fe30ede898-xl32bus507-7ebf1269b533-delivery-clock-v1-xl32rail507-54fbdc7d3533-catalog-e880d65296cf-catalog-response-15b835371515-zebra-foot-4d0cf160bec8-xl32pack533-b6d4bc03fb4c-outdoorfarm-964c8762cf8d-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-c38-alias-domain-v1-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-batch-freight-v1-public-services707v1-formal-economic-pressure-v1-formal-response-diagnostic-v1-rescueAuto-febf80c1c409-formal-income-v1-formal-workforce-capacity-v1-workforce-guard-v2-physical-sites-v1-stats-e2efe140b8d4-industry-cc62a29daece-legacy-b92c42e1594d-bakery-8d87c517b7dd-lease532-40b56bdd2867-contacts23-cee8898e8195-popview-262a26f0274f-directorysync-a6a239ccecf6-firmowner-a2e9badb50f4-industryread-6149badc53b8-crew34-09f109772227-clinicread-563f1918d7f0-g10ticket-045716cd4165-g10court-b1243e2c26d5-g10rent-f10fcb537228-g10mealquote-6de07b4c29a9-g10pilot-lifecycle-v1-bakery-handoff-visible-v1-municipal-case-timeline-v1-g10vocational-v1-recovered-depot-status-v1-timed-freight-status-v1-g10fc-7eb5d5751f96-family-mobility-reference-v1-g10utility-f697df69e333-g10-six-campus-v1-clinic-availability-v1-g10campusrev-327b7efcaea9-g10-privacy-4ed6c029c529-g07-6a35f682ffab-g07-d8f04c9c86ae-g10-recruitment-2ec2f074ad40-obliqueCross1340-dealerDeliveryCounterR873v1';"
    ]
  ],
  "/open-world.html": [
    [
      "<link rel=\"stylesheet\" href=\"/world63-assets/city2d.css?v=w63owner2-r149-pr71-xl32pack533-b6d4bc03fb4c-bus418-679e8b27dcf3-filters60-f3351f4c236d-r834-user-ui-629b56d284bc\"><link rel=\"preload\" as=\"style\" href=\"/world63-assets/city2d-build.css?v=w63owner2-r149-pr71\"><script type=\"module\" src=\"/world63-assets/city2d.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-rooms-517127a2ca2c-rescue-91381c77e0a9-community-39f005c43465-stock-fe30ede898-inquiry-69f0767df52f-entry-00b48fd73480-firefloor-74e9f130e646-art514-bddcf359f1-xl32bus507-7ebf1269b533-delivery-clock-v1-culture532-8c25f0a8fd-door533-83faef5130-xl32rail507-54fbdc7d3533-railqueryfix-30fec83c68cd-home532-7580c114a7-inside-08d100fda9-resume509-fba780d0a6f7-catalog-1e06a8647721-catalog-response-8b594f7b6500-resume511-local-b4baa26f17eb-zebra-foot-4d0cf160bec8-xl32roadview514-893fa9d3800b-xl32pack533-b6d4bc03fb4c-xl32frontage581-bd4dddcc83e0-xl32furniture532-df8b3109beca-xl32daily532-754acf4f206d-xl32junction514-6058e30dfe09-xl32fixture514-d3474dc3da63-toll81c04cfb-waterHull-2e58066ea37c-outdoorfarm-0417a59ca0c8-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-districtInfill692-8e069f14-c38-alias-domain-v1-formal-local-scene-v2-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-motion-v6-formal-batch-freight-v1-orbitBitmap-390eb59bf059-public-services707v1-formal-economic-pressure-v1-heavyYard-d8a55aa1c993-formal-response-diagnostic-v1-encounter-pending-v1-progress-foot-r561-formal-scene-readout-v7-secureRegisteredParking-bc3cd5e5ab81-rescueAuto-febf80c1c409-formal-income-v1-legacy-street-density-v1-ruralIndependent572v1-street-impact-continuity-v1-presenceAck-r591v1-formal-workforce-capacity-v1-workforce-guard-v2-ruralFeederTyped595v1-physical-sites-v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-legacyLandmark621v1-ruralLongFeeder10kmV1-ruralLongFeeder10kmBatch2V1-ruralVerifiedTownChainV1-urbanApartmentAddressV1-stats-e2efe140b8d4-firm-6532f33bdc98-industry-cc62a29daece-legacy-b92c42e1594d-entry44-5fc8c45350c1-retail-9c2364bbeeaf-compact-route-v1-clinic-guide-5cf58fa5d390-bakery-e3cf65bfcb1e-metro261-9c57454e4ea8-lease532-6ca576d60cdd-stick533-e21e0efd2394-contacts23-1ba1f32aabe1-popview-4dc094ddd496-weather24-958c158593ff-directorysync-0b8f2f803719-metroqueue-b6d51af1f551-clinicread-de437b33d294-firmowner-431708a159b8-industryread-6e75e7966443-shopfoot-bd33da0d8831-crew34-9415716a1450-rideowner-6b6035a4a014-clinicwait-7d962de51e47-life-568f6692b5d0-g10armor-04d65d8e50b3-g10policepos-7d90d5979817-g10policehandover-530491c33ba8-g10ticket-26b40c24ceeb-g10court-86a10e2878da-g10-practice-50179b8e5613-g10yunbu-389d80357e3b-serviceWall514-920b72a37215-r602diag-c899e9497f28-g10scene1132-bd50cc92a7f5-g10rent-a2c5f0f6341a-g10probe-c2d66cf60d4a-g10weather24-v1-g10alight1177-aa1d6cd05b2e-xl58-railrole-v1-g10mealquote-9b4472a16767-housing1060-v1-housing1060-search-v1-walk-cancel-caption-v1-housing705-R797-v1-rail-placed-visual-r797-v1-g10pilot-lifecycle-v1-rural-visit-scoped-r797-v1-perspective-touch-v1-g10rural-visit-finder-v1-bakery-handoff-visible-v1-g10finder-mode-v1-municipal-case-timeline-v1-g10vocational-v1-recovered-depot-status-v1-timed-freight-status-v1-g10-station-readout-v1-g10fc-3d45f9787c71-food-quote-known-v1-family-mobility-reference-v1-g10utility-07c3d0e59e1c-single-visit-v1-g10-lakeashore-b960a561b0b7-retail-exact-door-v1-g10-six-campus-v1-live-closure-v1-clinic-availability-v1-rural-shoulder-bad0f14c39f7-r834-user-ui-c3f99d3cbf40-compact-activity-v1-g10campusrev-17d6267311ac-original-run-3e2c3aeaef0d-g07-812f978b8fe0-twilight-r838-v1-perfocus-mask-r838-v1-r838-safe-three-v1-g07-79cfb2c81ba1-g10-privacy-ff9f9fb34b4a-navFourR841-g07-ff2822947889-g07-05d5052526f2-g10-recruitment-c5402aac9035-obliqueCross1340-rideContinuity1341-1388-g10-source-combo-6b8cc5fef749-xlrt-http-scope-v1-xlrt-observed-r859-v1-xlrt-readback-r864-v1-xl32through-r868-v2-crossingwait-r872-v1\"></script></head>",
      "<link rel=\"stylesheet\" href=\"/world63-assets/city2d.css?v=w63owner2-r149-pr71-xl32pack533-b6d4bc03fb4c-bus418-679e8b27dcf3-filters60-f3351f4c236d-r834-user-ui-629b56d284bc\"><link rel=\"preload\" as=\"style\" href=\"/world63-assets/city2d-build.css?v=w63owner2-r149-pr71\"><script type=\"module\" src=\"/world63-assets/city2d.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-rooms-517127a2ca2c-rescue-91381c77e0a9-community-39f005c43465-stock-fe30ede898-inquiry-69f0767df52f-entry-00b48fd73480-firefloor-74e9f130e646-art514-bddcf359f1-xl32bus507-7ebf1269b533-delivery-clock-v1-culture532-8c25f0a8fd-door533-83faef5130-xl32rail507-54fbdc7d3533-railqueryfix-30fec83c68cd-home532-7580c114a7-inside-08d100fda9-resume509-fba780d0a6f7-catalog-1e06a8647721-catalog-response-8b594f7b6500-resume511-local-b4baa26f17eb-zebra-foot-4d0cf160bec8-xl32roadview514-893fa9d3800b-xl32pack533-b6d4bc03fb4c-xl32frontage581-bd4dddcc83e0-xl32furniture532-df8b3109beca-xl32daily532-754acf4f206d-xl32junction514-6058e30dfe09-xl32fixture514-d3474dc3da63-toll81c04cfb-waterHull-2e58066ea37c-outdoorfarm-0417a59ca0c8-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-districtInfill692-8e069f14-c38-alias-domain-v1-formal-local-scene-v2-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-motion-v6-formal-batch-freight-v1-orbitBitmap-390eb59bf059-public-services707v1-formal-economic-pressure-v1-heavyYard-d8a55aa1c993-formal-response-diagnostic-v1-encounter-pending-v1-progress-foot-r561-formal-scene-readout-v7-secureRegisteredParking-bc3cd5e5ab81-rescueAuto-febf80c1c409-formal-income-v1-legacy-street-density-v1-ruralIndependent572v1-street-impact-continuity-v1-presenceAck-r591v1-formal-workforce-capacity-v1-workforce-guard-v2-ruralFeederTyped595v1-physical-sites-v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-legacyLandmark621v1-ruralLongFeeder10kmV1-ruralLongFeeder10kmBatch2V1-ruralVerifiedTownChainV1-urbanApartmentAddressV1-stats-e2efe140b8d4-firm-6532f33bdc98-industry-cc62a29daece-legacy-b92c42e1594d-entry44-5fc8c45350c1-retail-9c2364bbeeaf-compact-route-v1-clinic-guide-5cf58fa5d390-bakery-e3cf65bfcb1e-metro261-9c57454e4ea8-lease532-6ca576d60cdd-stick533-e21e0efd2394-contacts23-1ba1f32aabe1-popview-4dc094ddd496-weather24-958c158593ff-directorysync-0b8f2f803719-metroqueue-b6d51af1f551-clinicread-de437b33d294-firmowner-431708a159b8-industryread-6e75e7966443-shopfoot-bd33da0d8831-crew34-9415716a1450-rideowner-6b6035a4a014-clinicwait-7d962de51e47-life-568f6692b5d0-g10armor-04d65d8e50b3-g10policepos-7d90d5979817-g10policehandover-530491c33ba8-g10ticket-26b40c24ceeb-g10court-86a10e2878da-g10-practice-50179b8e5613-g10yunbu-389d80357e3b-serviceWall514-920b72a37215-r602diag-c899e9497f28-g10scene1132-bd50cc92a7f5-g10rent-a2c5f0f6341a-g10probe-c2d66cf60d4a-g10weather24-v1-g10alight1177-aa1d6cd05b2e-xl58-railrole-v1-g10mealquote-9b4472a16767-housing1060-v1-housing1060-search-v1-walk-cancel-caption-v1-housing705-R797-v1-rail-placed-visual-r797-v1-g10pilot-lifecycle-v1-rural-visit-scoped-r797-v1-perspective-touch-v1-g10rural-visit-finder-v1-bakery-handoff-visible-v1-g10finder-mode-v1-municipal-case-timeline-v1-g10vocational-v1-recovered-depot-status-v1-timed-freight-status-v1-g10-station-readout-v1-g10fc-3d45f9787c71-food-quote-known-v1-family-mobility-reference-v1-g10utility-07c3d0e59e1c-single-visit-v1-g10-lakeashore-b960a561b0b7-retail-exact-door-v1-g10-six-campus-v1-live-closure-v1-clinic-availability-v1-rural-shoulder-bad0f14c39f7-r834-user-ui-c3f99d3cbf40-compact-activity-v1-g10campusrev-17d6267311ac-original-run-3e2c3aeaef0d-g07-812f978b8fe0-twilight-r838-v1-perfocus-mask-r838-v1-r838-safe-three-v1-g07-79cfb2c81ba1-g10-privacy-ff9f9fb34b4a-navFourR841-g07-ff2822947889-g07-05d5052526f2-g10-recruitment-c5402aac9035-obliqueCross1340-rideContinuity1341-1388-g10-source-combo-6b8cc5fef749-xlrt-http-scope-v1-xlrt-observed-r859-v1-xlrt-readback-r864-v1-xl32through-r868-v2-crossingwait-r872-v1-dealerDeliveryCounterR873v1\"></script></head>"
    ]
  ]
});
function apply(s,changes,reverse=false){
 for(const [before,after] of reverse?[...changes].reverse():changes){
  const a=reverse?after:before,b=reverse?before:after;
  if(s.split(a).length!==2)throw Error('non-unique '+(reverse?'inverse ':'')+'anchor');
  s=s.replace(a,()=>b)
 }return s
}
export function composeR873DeliveryCounter(path,source,expectedParent){
 const changes=r873DealerDeliveryChanges[path];if(!changes||sha(source)!==expectedParent)throw Error('exact source mismatch');
 const candidate=apply(source,changes);
 if(apply(candidate,changes,true)!==source)throw Error('inverse source mismatch');
 return {source:candidate,parent:expectedParent,sha256:sha(candidate),edits:changes.length}
}
export function restoreR873DeliveryCounter(path,source,expectedCandidate,expectedParent){
 const changes=r873DealerDeliveryChanges[path];if(!changes||sha(source)!==expectedCandidate)throw Error('exact candidate mismatch');
 const parent=apply(source,changes,true);
 if(sha(parent)!==expectedParent||apply(parent,changes)!==source)throw Error('inverse parent mismatch');
 return parent
}
