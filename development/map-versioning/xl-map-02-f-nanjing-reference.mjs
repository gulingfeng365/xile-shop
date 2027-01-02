// Public Nanjing case metrics are design comparison only, not a standard,
// imported real layout, source-map data, or permission to modify traffic.
// URLs and published dates are the official source pages reviewed 2026-12-29.
// Reported real case measures are not equivalent to game renderer measures.
export const nanjingReferences=Object.freeze([
 {id:'NJ-20261214-NARROW-COMMERCIAL',publisher:'南京市城市管理局',published:'2026-12-14',url:'https://cgj.nanjing.gov.cn/bmdt/202612/t20261214_6064539.html',
  sourceCase:'南祖师庵街巷（只作为来源案例）',facts:{reportedStreetBreadthM:[7,8],reportedLengthM:300,reportedSmallCommercialStoreys:[4,5],reportedSmallCommercialCount:2},
  metricScope:'报道街巷宽幅、特指两栋小商业楼原层数；不是车行道、人行道、法定红线、全街建筑统一高度或规范。',principles:['保留历史特色和原路街形','小商业立面与门头整洁','养护原有行道树','边角空间微改善']},
 {id:'NJ-20260105-CAMPUS-NARROW',publisher:'南京市政府网站（南京日报）',published:'2026-01-05',url:'https://www.nanjing.gov.cn/zzb/ywdt/njxx/202601/t20260105_5756936.html',
  sourceCase:'蓁巷—将军巷校城街巷（只作为来源案例）',facts:{reportedNarrowestPhysicalSpaceM:10,reportedStreetLengthM:500},
  metricScope:'报道最窄物理空间，并非所有街段宽度、车行道宽度、步道净宽或红线。',principles:['按街巷实际通行及生活用途分类','先治理现有交通而非大拆大建','校城生活与商业共享空间']},
 {id:'NJ-20251209-MICRO-SPACE',publisher:'南京市政府网站',published:'2025-12-09',url:'https://www.nanjing.gov.cn/msxx/202512/t20251209_5709592.html',
  sourceCase:'蓁巷微更新中的小面积空间（只作为来源案例）',facts:{reportedReclaimedMicroSpaceAreaM2:[10,15]},
  metricScope:'报道由原占用空间重新利用形成的每处近似面积；不是法定公共用地、最低建设标准或建筑楼面。',principles:['优先使用小面积原有空间','休憩、绿化或艺术仅经真实空间与管理审核','不因参考增加实体占用']},
 {id:'NJ-20261225-WATER-GREENWAY',publisher:'南京市政府网站',published:'2026-12-25',url:'https://www.nanjing.gov.cn/bmdt/202612/t20261225_6075871.html',
  sourceCase:'燕子矶新城片区环境改善（只作为来源案例）',facts:{reportedProjectGreenwayM:1100,reportedProjectPermeablePavingM2:1800,reportedDepressedGreenAreaM2:729},
  metricScope:'整个现实项目的绿道和透水铺装/下凹绿地量级；不得同单条青岚视觉带或单个开放地面样本等同，也不凭参考挖河。',principles:['连接原有水系绿地、交通和服务节点','保留原有自然地形与生态','未知用地、排水、运维不得落地']}
]);
const byId=new Map(nanjingReferences.map(r=>[r.id,r]));
const round=x=>Math.round(x*1000)/1000;
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function compareNumber(value,range){
 if(!finite(value))return 'unknown';
 return value<range[0]?'below-reference-numeric-only':value>range[1]?'above-reference-numeric-only':'within-reference-numeric-only';
}
const small=byId.get('NJ-20261214-NARROW-COMMERCIAL'),campus=byId.get('NJ-20260105-CAMPUS-NARROW'),micro=byId.get('NJ-20251209-MICRO-SPACE');
export function buildNanjingScaleComparison({districtId,facades,sections,publicSpaces}={}){
 if(typeof districtId!=='string'||!Array.isArray(facades)||!Array.isArray(sections)||!Array.isArray(publicSpaces))throw Error('原区比较来源未核');
 const rw=small.facts.reportedStreetBreadthM,cw=[campus.facts.reportedNarrowestPhysicalSpaceM,campus.facts.reportedNarrowestPhysicalSpaceM],floors=small.facts.reportedSmallCommercialStoreys,area=micro.facts.reportedReclaimedMicroSpaceAreaM2;
 const roads=sections.map(s=>{
  // This sum excludes any unmeasured edge, planting, curb gaps or frontage
  // setbacks. Even a numeric match cannot establish equivalent full width.
  const road=finite(s.roadWidthM)?s.roadWidthM:null,negative=finite(s.footwayWidthM?.negative)?s.footwayWidthM.negative:null,positive=finite(s.footwayWidthM?.positive)?s.footwayWidthM.positive:null;
  const components=road!==null&&negative!==null&&positive!==null?round(road+negative+positive):null;
  return {id:s.segmentId,blockKey:s.blockKey,sourceGeometryDigest:s.sourceGeometryDigest,sourceRoadWidthM:road,sourceFootwayNegativeM:negative,sourceFootwayPositiveM:positive,
   knownComponentSumM:components,originalFullStreetWidthM:null,lawfulRightOfWayM:null,knownCarriagewayExceedsNarrowCaseMax:road===null?null:road>rw[1],
   referenceCases:[{id:small.id,rangeM:rw,numericRelation:compareNumber(components,rw)},{id:campus.id,rangeM:cw,numericRelation:compareNumber(components,cw)}],
   existingVisualStripWidthM:s.visualStripWidthM,physicalWidthChanged:false,equivalentStreetWidth:false};
 });
 const buildings=facades.map(f=>{
  const model=Number.isInteger(f.sourceModelLevels)&&f.sourceModelLevels>0?f.sourceModelLevels:null,source=Number.isInteger(f.sourceLotLevels)&&f.sourceLotLevels>0?f.sourceLotLevels:null;
  return {id:f.id,blockKey:f.blockKey,sourceGeometryDigest:f.sourceGeometryDigest,sourceUse:f.use,modelLevels:model,rawLotLevels:source,sourceModelHeightM:f.sourceModelHeightM,sourceFrontWidthM:f.frontWidthM,
   modelLevelRelation:compareNumber(model,floors),levelBasis:f.modelFloorConflict?'model-and-source-lot-conflict':source===null?'model-only-source-level-unavailable':'model-and-source-lot-record-agree',
   referenceCase:small.id,referenceStoreys:floors,referenceCommercialBuildingCount:small.facts.reportedSmallCommercialCount,actualBuildingStoreys:null,smallCommercialScaleEquivalence:null,
   physicalBuildingChanged:false};
 });
 const sites=publicSpaces.map(p=>{
  const measured=finite(p.groundAreaM2)?p.groundAreaM2:null;
  return {id:p.id,blockKey:p.blockKey,sourceGeometryDigest:p.geometryDigest,sourceGroundRectangle:p.groundRectangle,originalSampleAreaM2:measured,
   referenceCase:micro.id,referenceAreaM2:area,numericRelation:compareNumber(measured,area),legalPublicSpaceAreaM2:null,maintenanceOwner:null,formalPlacementEligible:false,physicalChanged:false};
 });
 return {scope:'reported-nanjing-case-numeric-comparison-only',districtId,references:nanjingReferences,roads,buildings,sites,
  reportedReferenceCurveRadiusM:null,reportedReferenceTreeSpacingM:null,
  overallWidthOrCapacityEquivalence:null,formalDevelopmentEligible:false,physicalChanged:false};
}
