import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {occupiedLanding,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const body=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const pump=Function('c','with(c){'+body('function resurveyBlockedApproach','function updateAutoTrip')+body('function* surveyBoardingWalk','function* surveyBusWalks')+';resurveyBlockedApproach(trip,curb)}');
function scene(){
 const point={x:4536,y:480,exactBusPoint:true,walkingProof:{points:[[528,480],[4536,480]]}};
 const c={point,curb:{x:4536,y:480},x:480,y:480,trip:{scope:'one',leg:{from:'甲'},state:'approach'},
  waypoint:{name:'甲',station:{point}},blockedFootApproach:true,document:{hidden:false},footRoutePaused:()=>false,canPlanAtFeet:()=>true,
  society:{visualReturnScope:()=>'one',sessionRejected:()=>false,live:()=>true,roadClockPaused:()=>false},
  silverRightSurvey:{relevant:()=>false},world:{at:()=>({}),w:9999,busGroundRevision:()=>1},
  walkable:(u,v)=>u>0&&v>0&&u<9999&&v<9999,roadBodies:[{x:528,y:480,halfLength:14,halfWidth:12,c:1,s:0}],
  findFootPath,pedestrianRoadPlace:()=> 'zebra',occupiedLanding,retries:0,transitGuide:{retry(){c.retries++}}};
 return c
}
test('169 m approach clears vehicle, ends at approved curb without moving or boarding',()=>{
 const c=scene();
 for(let i=0;i<100&&!c.retries;i++)pump(c);
 assert.equal(c.retries,1);
 let prev=[c.x,c.y];
 for(const p of c.point.walkingProof.points){assert.ok(!pedestrianVehicleBlocked(c.roadBodies,...prev,...p));prev=p}
 assert.deepEqual(prev,[4536,480]);assert.equal(c.x,480);assert.equal(c.trip.state,'approach');
 pump(c);assert.equal(c.retries,1)
});
for(const [name,alter] of Object.entries({
 hidden:c=>c.document.hidden=true,paused:c=>c.society.roadClockPaused=()=>true,
 scope:c=>c.trip.scope='two',wrong:c=>c.waypoint.name='乙',curb:c=>c.curb.x++,
 manual:c=>c.blockedFootApproach=false,authored:c=>c.silverRightSurvey.relevant=()=>true,
 rejected:c=>c.society.sessionRejected=()=>true
}))test(name+' discards pending work',()=>{
 const c=scene();c.trip.curbSurvey={};alter(c);pump(c);assert.equal(c.retries,0);assert.ok(!c.trip.curbSurvey)
});
test('no reachable path keeps old proof',()=>{
 const c=scene(),proof=c.point.walkingProof;c.walkable=()=>false;pump(c);
 assert.equal(c.retries,0);assert.equal(c.point.walkingProof,proof)
});
test('moving feet or changed road discards suspended result',()=>{
 const c=scene();let plans=0;
 c.findFootPath=function*(){plans++;yield;return [[4480,480]]};
 pump(c);c.x++;pump(c);c.world.busGroundRevision=()=>2;pump(c);
 assert.equal(plans,3);assert.equal(c.retries,0)
});
