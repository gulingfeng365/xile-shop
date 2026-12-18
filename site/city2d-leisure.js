// The same interest and daily project are used by the roster, map and worker.
// No per-tick write for ambient residents.
export const hobbies=[
 ['写生','画速写','银杏树影','屋檐下的猫','下班的人群'],
 ['陶笛','吹陶笛','小院的早晨','风吹麦浪','回家的轮船'],
 ['摄影','拍照','窗里的灯','一对脚印','红色的车'],
 ['舞蹈','练舞','踏步','摆臂','转圈'],
 ['阅读','读书','城市旧事','旅行随笔','湖边的故事'],
 ['园艺','照看盆栽','薄荷','三色堇','四叶草'],
 ['棋艺','摆棋局','双角开局','河岸残局','小院对弈'],
 ['节奏','打手鼓','三拍的小雨','车轮的节拍','集市巡游']
].map(([name,action,...projects])=>({name,action,projects}));
export function favorite(seed){
 let n=Math.imul(seed^0x91e5,0x45d9f3b);
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 return (n^(n>>>16))&7
}
export const localDay=now=>Math.floor((now+28800000)/86400000);
export const project=(i,now)=>hobbies[i].projects[localDay(now)%3];
export function activeHobby(q,spot,now){
 return q&&spot&&q.until>now&&q.room===spot.room&&Math.hypot(spot.x-q.x,spot.y-q.y)<90?q.index:null
}
// Only the idle-at-home render choice uses a local day. Keep each person's
// main hobby frequent while avoiding the same idle animation every night.
function atHomeEveningHobby(p,now){
 const main=favorite(p.seed);
 if(typeof p.id!=='string'||!p.id)return main;
 let identity=0x811c9dc5;
 for(let i=0;i<p.id.length;i++)identity=Math.imul(identity^p.id.charCodeAt(i),0x01000193);
 let pick=Math.imul(identity^Math.imul(localDay(now)+1,0x9e3779b1),0x45d9f3b);
 pick=Math.imul(pick^(pick>>>16),0x45d9f3b);pick^=pick>>>16;
 if((pick&7)<5)return main;
 // Two stable alternatives per person; all are existing visual activities.
 return (main+1+((identity>>>8)%6)+((pick>>>4)&1))&7;
}
export function pastime(p,k,note,now,busy,homeEvening=0){
 if(note?.until>now)return note.hobby;
 if(busy)return;
 // Before going to sleep and while waiting, do something of one's own.
 if(k===7||p.old&&(k===1||k===5)||k===5&&p.index==null){
  const h=(Math.floor(now/3600000)+8)%24;
  if(!p.old&&k===7&&(h<6||h>=23))return;
  if(!p.old&&k===7&&h>=18&&homeEvening){
   if(homeEvening<0)return; // recovery, not a new plan or treated activity
   return atHomeEveningHobby(p,now)
  }
  return favorite(p.seed)
 }
}
export function drawHobby(c,i,t){
 if(i==null)return;
 const ink='#543d37',gold='#f2af4b',paper='#fff2ce',leaf='#589862',red='#c2593b';
 const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const dot=(color,x,y,r)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const line=(color,x,y,u,v,w=1.5)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()};
 const wave=Math.sin(t/180);
 c.save();c.translate(10,-15+wave);
 switch(i){
 case 0:
  c.rotate(-.2);box(ink,-7,-7,15,16);box(paper,-6,-6,13,14);
  box('#986443',-1,1,2,4);dot(leaf,0,0,3);
  line(red,2+wave*3,2,10+wave*3,-8,2.5);break;
 case 1:
  c.translate(-1,-5);c.rotate(-.4);dot('#377c81',1,1,5);box('#397d87',-8,-2,10,4);
  for(let j=-2;j<4;j+=2)dot(ink,j,0,.7);break;
 case 2:
  c.translate(0,-4);box(ink,-8,-5,16,11);box('#c2cbbb',-7,-4,14,3);dot(ink,0,1,4);
  dot('#8abfc2',0,1,2.7);dot(paper,0,0,1);
  if(t%3100<100)dot('#fffde3',5,-4,5);break;
 case 4:
  box(red,-9,-5,18,12);box(paper,-8,-6,16,11);box('#976f53',0,-6,1,12);
  for(let j=-4;j<=3;j+=3)for(const x of [-7,2])box('#a78963',x,j,5,1);break;
 case 5:
  box(red,-5,-1,10,8);box(gold,-6,-2,12,2);line(leaf,0,-2,wave,-9,2);
  dot(leaf,-3,-5,2.6);dot(leaf,3,-6,2.6);dot('#ee8990',wave,-10,3);dot(paper,wave,-10,1.2);break;
 case 6:
  box(ink,-9,-6,18,14);box(gold,-8,-5,16,12);
  for(let j=-4;j<=4;j+=4){line('#98612b',j,-5,j,7,.7);line('#98612b',-8,j+1,8,j+1,.7)}
  dot(ink,-4,1,2);dot(ink,0,5,2);dot(paper,4,-3,2);dot(paper,wave*4,1,1.9);break;
 case 7:
  box(red,-7,-2,14,9);box(paper,-8,-4,16,4);box(gold,-7,5,14,2);
  line(ink,-9,-9,-3,-5+3*wave,2);line(ink,9,-9,3,-5-3*wave,2);break;
 }
 if([1,3,7].includes(i)){
  c.translate(5,-12-t%1100/100);
  dot(gold,0,0,2.5);line(ink,2,0,2,-8);line(ink,2,-8,6,-6,2);
 }
 c.restore()
}
