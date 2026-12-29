// The same 300 × 226 game-unit airframe is used for the apron, the cabin
// cutaway and the flight chart. The route never changes with camera scale.
import {jet,jetSeats} from './city2d-rebuild-air-plane.js';
import {ink,ivory,pine,jade,gold,orange,storm,box,dot,line,poly,type,fade} from './city2d-rebuild-air-art.js';

function wing(c,side,shade=false){
  c.save();c.scale(1,side);
  poly(c,shade?storm:ink,31,11,-92,jet.wing,-101,jet.wing,-82,20);
  if(!shade){
    poly(c,fade(c,0,16,0,114,'#79999d','#e1eadd','#b9d3c8'),27,13,-92,111,-98,111,-78,17);
    line(c,'#637c86',1.2,-32,24,-88,102);
    line(c,'#73959a',1,-75,22,-90,105);
    line(c,'#52747f',.9,-53,62,-79,62);
    line(c,ivory,1,17,19,-80,101);
    poly(c,pine,-78,96,-96,110,-99,110,-96,96);
    line(c,gold,1.6,-90,102,-97,102);
    dot(c,side>0?'#73ffcc':'#ff7b61',-94,112,2.5);
    // Nacelles remain outside the stairway and the boarding door.
    box(c,'#16364455',-42,45,42,18,7);
    box(c,ink,-29,42,44,18,8);
    box(c,fade(c,0,42,0,60,'#42928c','#1a6e71','#0b4654'),-27,43.5,41,15,7);
    box(c,gold,1,44,4,14,2);
    dot(c,'#b7d7c8',10,51,5,8);dot(c,storm,11,51,3,6);
    box(c,'#a3ddc8',-23,46,20,2,1);
  }
  poly(c,shade?storm:ink,-101,4,-144,43,-155,43,-138,3);
  if(!shade){
    poly(c,pine,-104,5,-144,41,-152,41,-135,4);
    poly(c,jade,-121,10,-128,26,-140,37,-134,26);
  }
  c.restore();
}

function hull(c,color){
  c.beginPath();c.moveTo(-151,0);
  c.lineTo(-89,-19);c.lineTo(85,-19);
  c.bezierCurveTo(112,-19,145,-10,145,0);
  c.bezierCurveTo(145,10,112,19,85,19);
  c.lineTo(-89,19);c.closePath();c.fillStyle=color;c.fill();
}
function cabin(c,{selected,attention,doorSide}){
  box(c,storm,-86,-18,175,36,6);
  box(c,'#77918e',-84,-16,171,32,4);
  box(c,'#1e494f',-84,-7,171,14,2);
  for(let i=-80;i<=85;i+=6)box(c,'#86b8ad',i,-.55,3,1.1);
  for(const seat of jetSeats){
    const [x,y]=seat.point;
    const marked=seat.id===selected,call=seat.id===attention;
    box(c,ink,x-7,y-4.8,14,9.6,2);
    box(c,call?orange:marked?gold:typeof seat.id==='number'?'#abcfc5':'#56878e',x-5,y-4.5,11,9,2);
    box(c,marked?'#966d34':'#427171',x-6,y-4.5,2,9,1);
    if(typeof seat.id==='number'){
      type(c,seat.label,x+.8,y+.2,5.5,call?ivory:ink);
      if(call)dot(c,gold,x+5,y>0?y-6:y+6,2);
    }
  }
  box(c,'#cfb288',-74,9,12,7,1);
  box(c,ivory,-73,10,4,5,1);box(c,'#3b6268',-68,10,4,5,1);
  for(const y of [-16,8]){
    box(c,ink,38,y,3,8,1);box(c,ink,66,y,3,8,1);
    box(c,jade,45,y<0?-16:14,17,2);
  }
  if(doorSide)box(c,gold,45,doorSide>0?15:-20,17,5,1);
}
function airframe(c,options){
  wing(c,-1);wing(c,1);
  hull(c,ink);
  c.save();c.scale(.989,.93);
  hull(c,fade(c,0,-19,0,19,'#cbdbce','#ffffed','#f9f5e6','#95b6b8'));
  c.restore();
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    line(c,pine,3,-96,14,88,14,112,10);
    for(let x=-82;x<83;x+=10)box(c,ink,x,12,5,4,1.7);
    poly(c,storm,94,1,111,1,103,11,90,11);
    poly(c,'#649d9a',95,2,107,2,101,8,92,8);
    poly(c,pine,-91,16,-104,14,-140,2,-99,1);
    c.restore();
  }
  poly(c,ink,-90,-3,-132,-4,-154,-2,-154,2,-132,4,-90,3);
  line(c,gold,2,-148,-1,-122,-1,-111,1);
  if(options.cutaway)cabin(c,options);
  else{
    type(c,'原 耽',-7,-.2,13,ink);
    box(c,orange,45,-9,16,18,2);
    type(c,'XL',53,0,9,ivory);
    if(options.service)type(c,options.service,-59,0,7,pine);
  }
}
export function drawJet(c,{x=0,y=0,scale=1,heading=0,shadow=0,...options}={}){
  c.save();c.translate(x,y);
  if(shadow){
    c.save();c.translate(shadow*.52,shadow);c.rotate(heading);c.scale(scale,scale);
    c.globalAlpha*=.24;wing(c,-1,true);wing(c,1,true);hull(c,storm);c.restore();
  }
  c.rotate(heading);c.scale(scale,scale);airframe(c,options);
  c.restore();
}
