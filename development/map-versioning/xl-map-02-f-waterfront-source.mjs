// Original game source observation shared by the isolated server and browser.
// Landscape wetland/coastal labels are not physical water geometry.
import {blocker} from '../../site/city2d-geometry.js';
import {layout,pedestrianRoadPlace,onRoad} from '../../site/city2d-streets.js';
export function originalWaterfrontTile(tile){
 const f={waterEllipse:tile.water??null,canal:!!tile.place?.canal,portBasin:!!tile.portBasin,harbor:!!tile.harbor,lake:!!tile.lake};
 return {key:tile.key,x:tile.x,y:tile.y,width:840,height:layout(tile).end,flags:f,originalWaterFeatureFlag:Object.values(f).some(Boolean),scape:tile.scenery??tile.place?.scenery??null,landscape:tile.landscape?.kind??null,boxes:tile.boxes,trees:tile.trees,doors:Object.entries(tile.stops).filter(([id])=>tile.lots.some(l=>l.plotId===id)).map(([id,s])=>[id,s.slice(0,2)])};
}
export function originalWaterfrontPoint(world,point){
 const t=world.at(...point);return t?{point,tileKey:t.key,collision:blocker('street',...point,world,true)??null,sourceRoad:onRoad(t,...point),pedestrianPlace:pedestrianRoadPlace(t,...point)??null}:null;
}
