// Vertical compatibility of the express tunnel, elevated runway and
// protected initial climb / approach. The grid bounds the 4 km samples;
// it is not a substitute for a terrain or engineering survey.
import {metre as m,pixelsPerKm} from '../../../../site/city2d-grid.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {airGrid} from '../../../../site/city2d-rebuild-air-grid.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {terrainCell,terrainEnvelope} from '../../../../site/city2d-rebuild-air-space.js';
import {runwayEnds,airfieldPoint,runway} from '../../../../site/city2d-rebuild-air-airfield.js';

const cell=airGrid.cellKm*pixelsPerKm;
export function tunnelCells(a,b){
  // Include both tracks, terminal turnarounds and a structural margin.
  const radius=40*m;
  const lo=k=>Math.floor((Math.min(a[k],b[k])-radius)/cell)-1;
  const hi=k=>Math.floor((Math.max(a[k],b[k])+radius)/cell);
  const cells=[];
  for(let j=lo(1);j<=hi(1);j++)for(let i=lo(0);i<=hi(0);i++){
    const extent=clip([i*cell,j*cell,cell,cell],a,b,radius);
    if(!extent)continue;
    const height=terrainCell([(i+.5)*cell,(j+.5)*cell]);
    cells.push({extent,groundM:Math.max(0,height-airGrid.stepM)});
  }
  return cells;
}

export const tunnelCoverM=120;
export function transferProfile(a,b){
  const spans=tunnelCells(a,b),distanceM=airGap(a,b);
  let winner;
  // A straight grade with the smallest total lift distance wins. The
  // rounding is toward deeper cover at both ends of every intersected cell.
  for(let k=-30;k<=30;k++){
    const rise=Math.trunc(distanceM*k/1000);
    const fromM=Math.floor(Math.min(...spans.map(({extent:[l,r],groundM})=>
      groundM-tunnelCoverM-Math.max(rise*l,rise*r))));
    const toM=fromM+rise;
    const score=fromM+toM-Math.abs(rise)/10000;
    if(!winner||score>winner.score)winner={fromM,toM,score};
  }
  return [winner.fromM,winner.toM];
}

export function deckHeight(frame,grade){
  const pt=x=>airfieldPoint(frame,x,0),edge=frame.lengthM/2+runway.stopwayM;
  const groundM=terrainEnvelope(pt(-edge),pt(edge),60);
  const {rotate,touch}=runwayEnds(frame);
  let height=groundM+20;
  for(let x=edge;x<6500;x+=20){
    // The first two kilometres are inside the protected airport axis.
    // Outside that reserve include the occupied skyline until the aircraft
    // reaches its fully surveyed en-route corridor. The ascent eases in
    // over the first 120 m, the flare eases out over the last 50 m.
    const clear=x+20<=2000-Math.abs(frame.shiftM)?18:airGrid.skylineM+12;
    const rise=.20*(x-rotate-60),glide=grade*(touch+x-25);
    const east=terrainEnvelope(pt(x),pt(x+20),24);
    const west=terrainEnvelope(pt(-x),pt(-x-20),24);
    height=Math.max(height,east+clear-rise,west+clear-glide);
  }
  // Allow for the aircraft's nose and tail before its centre crosses
  // a reserve boundary, including the flare and the 20 m sample stride.
  return Math.ceil(height)+3;
}
