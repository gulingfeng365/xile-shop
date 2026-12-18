import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections,terminals,ordinaryRailGate,hasOrdinaryRail} from '../site/city2d-hubs.js';
import {nearest,stops,itinerary} from '../site/city2d-transit.js';
import {blockKey} from '../site/city2d-grid.js';
import {metro2Gate} from '../site/city2d-corridors.js';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),transit=read('city2d-transit.js'),city=read('city2d.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const anchor=part(transit,'  // Viewing a specific line','  const navigateHere=');
const gate=part(transit,'  }else if(enforcePlatforms&&!departureReady()){','   const mode=first.mode;');
const hall=part(city,'function currentPublicRailHall(){','function arrivedAtTransitPlatform');
const lift=new Function('d',`
 const {metro,mode,point,ready,realRoom,selected,to,nearest,stops,itinerary,metro2Gate,ordinaryRailGate,actualKey}=d;
 const world63OwnerPlay=true,passage=null,car=false,cab=false,floor=1,document={hidden:false};
 const inMetro=()=>realRoom!==null,here=()=>realRoom,paused=()=>false;
 const calls=[],notes=[],buttons=[];
 const room={service:[metro2Gate.x,metro2Gate.y],ordinaryRail:[ordinaryRailGate.x,ordinaryRailGate.y]};
 const transitPlatformPoint=(station,mode)=>mode==='普通铁路'&&!d.shared?null:{id:actualKey,
  checkpoint:mode==='普通铁路'?'ordinaryRail':'service'};
 const metroIndoorWalk=q=>{calls.push(q);return true},tell=t=>notes.push(t);
 `+hall+`
 const currentRailHall=currentPublicRailHall,walkWithinRailHall=walkToPublicRailGate;
 const atTransitStop=(station,m)=>station.name===metro.name&&realRoom===actualKey&&Math.hypot(
  point[0]-room[m==='普通铁路'?'ordinaryRail':'service'][0],
  point[1]-room[m==='普通铁路'?'ordinaryRail':'service'][1])<29;
 const official=true,browsed=null,preferred=selected,position=()=>point;
 let from=metro.name;
 `+anchor+`
 const note=t=>notes.push(t),panel={},btn=(_,label,fn)=>buttons.push({label,fn});
 const dialog={close(){}},enforcePlatforms=true,departureReady=()=>ready,boardingIssue=()=>'原时钟未同步';
 const firstLeg=legList?.[0],first=firstLeg?.line,available=legList||[];
 const atBoardingPoint=l=>l&&atTransitStop(stops.get(l.from),l.line.mode),boardFromHere=()=>ready&&atBoardingPoint(firstLeg);
 const offerWalk=()=>notes.push('原室外找站'),board=()=>{throw Error('must never board in this fixture')};
 function render(){if(!firstLeg){notes.push('无本站线路');`+gate+`
  notes.push('原位置提示');return} else buttons.push({label:'原本站上车入口'});
 }
 render();return {from,firstLeg,buttons,calls,notes}
 `);
test('same real hall retains G102/K102 selection, walks only to its own gate, still rejects wrong room or clock',()=>{
 const station=terminals.find(t=>t.name==='喜乐西站'),id='metro-'+blockKey(station.i,station.j);
 const g=connections.find(l=>l.name==='G102'),k=connections.find(l=>l.name==='K102');
 for(const [selection,start,label,wanted] of [[g,ordinaryRailGate,'01 高铁检票口',metro2Gate],
  [k,metro2Gate,'02 普铁检票口',ordinaryRailGate]]){
  assert.equal(hasOrdinaryRail(station.name),true);
  assert.notEqual(nearest(start.x,start.y)?.name,station.name,'old indoor-hall fallback applies national exterior nearest');
  const x={metro:station,point:[start.x,start.y],ready:true,realRoom:id,selected:selection,to:selection.path.find(n=>n!==station.name),
   nearest,stops,itinerary,metro2Gate,ordinaryRailGate,actualKey:id,shared:true};
  const result=lift(x);
  assert.equal(result.from,station.name);assert.equal(result.firstLeg.line,selection);
  assert.deepEqual(result.notes,['你已在本站候车厅。此车次请到 '+label+'，不用出站。']);
  assert.deepEqual(result.buttons.map(b=>b.label),['步行到'+label]);result.buttons[0].fn();
  assert.deepEqual(result.calls,[{x:wanted.x,y:wanted.y,id:selection===g?'service':'ordinaryRail'}]);
  const notReady=lift({...x,ready:false});
  assert.match(notReady.notes.join(' '),/原时钟未同步.*不用出站/);assert.equal(notReady.buttons.length,0);
  assert.equal(lift({...x,point:[wanted.x,wanted.y]}).buttons[0].label,'原本站上车入口');
  assert.notEqual(lift({...x,realRoom:'metro-other'}).from,station.name);
 }
});
