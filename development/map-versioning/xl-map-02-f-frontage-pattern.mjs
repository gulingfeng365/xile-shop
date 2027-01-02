// A pure, non-staged visual front-face detail study. No door, model solid,
// route, sign ownership, floor count, collision, or original stamp alpha changes.
import {metre} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),dirs={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
const profiles={
 'YD-QL-01-D01':{id:'old-centre-paired-bay-joints',targetM:2.1,shape:'paired-bay-joints',ink:'#674c3b',caption:'老城：原墙细分格及交错砖缝'},
 'YD-QL-01-D02':{id:'industrial-context-rib-pairs',targetM:3.4,shape:'rib-pairs',ink:'#42545a',caption:'产业规划语境：原服务/居住前脸成对竖肋，非工厂'},
 'YD-QL-01-D03':{id:'wetland-context-stepped-vertical',targetM:1.8,shape:'stepped-vertical',ink:'#536b56',caption:'生态规划语境：窄竖折缝，非滨水建筑'},
 'YD-QL-01-D04':{id:'logistics-context-short-returns',targetM:4.2,shape:'horizontal-returns',ink:'#76574c',caption:'产业生活街：水平短折缝，非装卸口'},
 'YD-QL-01-D05':{id:'modern-centre-modular-grid',targetM:3,shape:'modular-grid',ink:'#476571',caption:'现代次中心：细线模块横竖网格，非新增玻璃门窗'},
 'YD-QL-01-D06':{id:'ecological-low-staggered-joints',targetM:2.5,shape:'staggered-joints',ink:'#71624e',caption:'生态生活街：低位交错分格，非新构筑'}
};
const uses={residential:'residential-circle',retail:'retail-square',office:'office-diamond',education:'education-triangle',healthcare:'healthcare-cross',civic:'civic-hexagon'};
export function buildFrontagePatternPlan({world,frontage}={}){
 const profile=profiles[frontage?.districtId];if(!world||!profile||frontage.geometryChanged!==false||frontage.formalActivationEligible!==false)throw Error('original frontage pattern source unavailable');
 const rows=frontage.facades.map(f=>{
  const tile=world.at(...f.sourceDoorWorld),lot=tile?.lots.find(l=>l.plotId===f.id),dir=dirs[f.facing],glyph=uses[f.use]??null;
  if(!tile||tile.key!==f.blockKey||!lot||!same(tile.stops[f.id]?.slice(0,2),f.sourceDoorWorld)||lot.facing!==f.facing||lot.use!==f.use||!(f.frontWidthM>0))throw Error('original frontage model/facing/use mismatch');
  const bays=Math.max(2,Math.min(12,Math.round(f.frontWidthM/profile.targetM))),stampEligible=['N','S'].includes(f.facing)&&!lot.tower&&!lot.terminal&&!lot.officeCode&&f.roadFacingStatus==='source-facing-road-side';
  let mark=null;
  if(dir&&glyph&&f.roadFacingStatus==='source-facing-road-side')for(const offsetM of [.75,1,1.25,1.5,1.75,2]){
   const p=f.sourceDoorWorld.map((v,i)=>v+dir[i]*offsetM*metre);let ok=true;for(let x=-10;x<=10&&ok;x++)for(let y=-10;y<=10&&ok;y++)ok=world.at(p[0]+x,p[1]+y)?.key===tile.key&&!blocker('street',p[0]+x,p[1]+y,world,true)&&pedestrianRoadPlace(tile,p[0]+x,p[1]+y)===null;
   if(ok){mark={centre:p,outward:dir,glyph,offsetM,sourceSampleSquareWorldUnits:20,sourceSamples:441,scope:'visual-original-door-orientation-review-not-route-or-sign'};break;}
  }
  return {id:f.id,blockKey:f.blockKey,sourceGeometryDigest:f.sourceGeometryDigest,sourceUse:f.use,sourceFacing:f.facing,sourceDoorWorld:f.sourceDoorWorld,sourceFootprintWorld:f.sourceFootprintWorld,frontWidthM:f.frontWidthM,originalStampSupported:stampEligible,stampUnsupportedReason:stampEligible?null:lot.tower?'original-tower-front-dedicated-renderer':!['N','S'].includes(f.facing)?'original-side-face-no-front-stamp':'original-model-front-stamp-unverified',bayCount:bays,visualBayWidthM:f.frontWidthM/bays,actualFloorChange:false,visualDirectionMark:mark,directionMarkStatus:mark?'original-points-clear-review':'original-clear-mark-bounded-unknown',actualSignOrRoute:null,formalPlacementEligible:false};
 });
 const useCounts={},facingCounts={};for(const r of rows){useCounts[r.sourceUse]=(useCounts[r.sourceUse]??0)+1;facingCounts[r.sourceFacing]=(facingCounts[r.sourceFacing]??0)+1;}
 return {schema:'xl-map-02-f-frontage-pattern-review-v1',scope:'source-front-face-texture-and-door-orientation-review-not-stage',districtId:frontage.districtId,sourceDigest:frontage.sourceDigest,frontageDigest:frontage.frontageDigest,aPin:frontage.aPin,role:frontage.role,profile,rows,summary:{sourceFacades:rows.length,originalFrontStampSupported:rows.filter(r=>r.originalStampSupported).length,originalDirectionReviewMarks:rows.filter(r=>r.visualDirectionMark).length,sourceUseCounts:useCounts,sourceFacingCounts:facingCounts,actualIndustrialModelCount:rows.filter(r=>['industrial','industry','factory','warehouse','logistics'].includes(r.sourceUse)).length,actualNewBuildings:0,actualNewSigns:0},geometryChanged:false,formalPlacementEligible:false,activationEligible:false};
}
// Distinct line geometry on known original warm opaque wall mask; does not
// introduce windows, storeys, logos, holes, sign faces, alpha or side facade.
export function facadePatternLine(shape,u,v,bayCount){
 const x=u*bayCount,fx=x-Math.floor(x),t=v;const band=(a,b,w=.026)=>Math.abs(a-b)<w;
 switch(shape){
  case 'paired-bay-joints':return band(fx,.10,.025)||band(fx,.90,.025)||band(t*4%1,.18,.046)&&((Math.floor(x)+Math.floor(t*4))%2===0?fx<.56:fx>.44);
  case 'rib-pairs':return band(fx,.13,.03)||band(fx,.23,.03)||band(fx,.83,.03);
  case 'stepped-vertical':return band(fx,t<.5?.18:.28,.035)||band(t,.5,.016)&&fx>.18&&fx<.28;
  case 'horizontal-returns':return band(t,.24,.025)&&fx>.12&&fx<.88||band(t,.71,.025)&&fx>.12&&fx<.88||band(fx,.12,.025)&&t>.24&&t<.37||band(fx,.88,.025)&&t>.58&&t<.71;
  case 'modular-grid':return band(fx,.1,.025)||band(fx,.9,.025)||band(t,.24,.018)||band(t,.76,.018)||band(t,.50,.012)&&fx>.15&&fx<.85;
  case 'staggered-joints':return band(t,.72,.023)||band(t,.40,.02)&&Math.floor(x)%2===0||band(fx,.50,.022)&&t>.40&&t<.72;
  default:throw Error('unknown frontage pattern shape');
 }
}
