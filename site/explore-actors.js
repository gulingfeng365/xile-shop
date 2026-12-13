(() => {
 'use strict';
 const full={minX:-33,maxX:33,minZ:-15,maxZ:45},threshold=15;
 const tops=Object.freeze({teal:'#397f72',blue:'#507caf',amber:'#ad673d',violet:'#8066a0',slate:'#65747e'});
 const skins=Object.freeze({light:'#e0ae87',warm:'#bd855e',deep:'#8b583d'});
 const accessories=['none','cap','satchel'];
 const props=Object.freeze({
  none:['空手','散步'], bag:['购物纸袋','逛街'], parcel:['纸箱','配送'],
  practice:['对练装备','区内对练'], phone:['手机','看消息'], book:['书','去阅读室'], folder:['文件夹','办事'],
 });
 const hair=['#3f3d3a','#45403d','#30383a','#4a3932'];
 const ownKey=(map,key)=>Object.prototype.hasOwnProperty.call(map,key);
 let player={top:'teal',skin:'warm',accessory:'none'};
 const actorCache=new Map();
 function design(n){
  return {top:Object.keys(tops)[n%5],skin:Object.keys(skins)[n%3],accessory:accessories[n%3],height:1.54+(n*17%13)*.028,heading:0,
   hair:hair[Math.floor(n/3)%hair.length],form:n%5,warmTone:n%2===0,handed:n%7===0?-1:1};
 }
 function activeAvatar(){return player;}
 const inCourt=z=>z>=threshold&&z<full.maxZ;
 function mark(id,now){
  const p=window.XileNpcDirectory?.get(id,now);
  const own=window.XileNpcGear?.get(id,now);
  const n=Number(id.slice(4)),activity=p?.place??null;
  const homeDistrict=p?.homeDistrict==='arena'?'arena':'residential';
  const seeksPractice=!!own&&(Math.floor((now+28800000)/1800000)+n)%(homeDistrict==='arena'?2:3)===0;
  let held='none',statusLabel='';
  if(seeksPractice){statusLabel='前往对练区';}
  else if(p?.role==='集市理货员'){held='parcel';statusLabel='配送';}
  else if(p?.role==='值班店长'){held='bag';statusLabel='去店里';}
  else if(p?.role==='档案志愿者'){held='folder';statusLabel='整理档案';}
  else if(p?.role==='原耽银行柜员'){held='folder';statusLabel='去银行';}
  else if(activity==='shop'){held='bag';statusLabel='逛街';}
  else if(activity==='reading'){held='book';statusLabel='去阅读室';}
  else if(activity==='bank'){held=n%3?'folder':'phone';statusLabel='去银行';}
  else if(activity==='archive'){held=n%4?'book':'folder';statusLabel='去档案馆';}
  else if(n%13===0){held='parcel';statusLabel='配送';}
  else if(n%4===0){held='phone';statusLabel='看消息';}
  return {name:p?.name??id,activity,seeksPractice,homeDistrict,held,heldLabel:props[held][0],statusLabel:statusLabel||props[held][1]};
 }
 const trackEnd=51,turnSpan=1.30,stridePerHeight=.52;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 function trackPose(r){
  const raw=r<trackEnd?r:2*trackEnd-r,edge=turnSpan,distance=trackEnd-edge;
  const eased=(raw<edge?raw**2/(2*edge):raw>trackEnd-edge?distance-(trackEnd-raw)**2/(2*edge):raw-edge/2)*trackEnd/distance;
  const pace=Math.max(0,Math.min(1,raw/edge,(trackEnd-raw)/edge));
  const pivot=edge*.76,turn=d=>smooth((d+pivot)/(2*pivot)),outbound=r<trackEnd;
  let angle=0;
  if(r<pivot)angle=Math.PI*(1+turn(r));
  else if(r>=trackEnd-pivot&&r<=trackEnd+pivot)angle=Math.PI*turn(r-trackEnd);
  else if(r>2*trackEnd-pivot)angle=Math.PI*(1+turn(r-2*trackEnd));
  else if(r>trackEnd)angle=Math.PI;
  // During the reversal keep weight over the feet instead of playing full side steps.
  const alignment=Math.max(0,Math.cos(angle-(outbound?0:Math.PI)));
  const gait=pace*alignment*alignment;
  return {eased,gait,angle};
 }
 function sample(now,cx,cz){
  const sector=Math.floor((now+28800000)/60000), seconds=now/1000;
  if(!actorCache.has(sector)){actorCache.clear();actorCache.set(sector,new Map());}
  const cache=actorCache.get(sector);
  const choose=Array.from({length:110},(_,i)=>(i+Math.floor(sector/20)*29)%150+1);
  for(const uid of window.XileNpcGear?.participants||[]){const n=Number(uid.slice(4));if(n&&!choose.includes(n))choose.push(n);}
  const out=[];
  for(const n of choose){
   const uid='NPC-'+String(n).padStart(3,'0');
   let detail=cache.get(uid);if(!detail){detail=mark(uid,now);cache.set(uid,detail);}
   const anchor=[0,-19,19][Math.floor(n/2)%3],side=n%2===0?-1:1;
   const step=1.55+(n%6)*.105,clockTravel=seconds*step+n*6.37+4,period=2*trackEnd;
   const frac=((clockTravel%period)+period)%period,{eased:zig,gait,angle}=trackPose(frac),heading=frac<trackEnd?1:-1;
   let x=anchor+side*(2.91+(n%4)*.13),z=-10+zig,axis='z',metersPerUnit=1;
   if(detail.seeksPractice){x=anchor+side*2.87;z=17+(zig/51)*25;metersPerUnit=25/51;}
   else if(n%11===0){const crossZ=[-9,11.4,21.5,31,41][n%5];x=-30+(zig/51)*60;z=crossZ+.88;axis='x';metersPerUnit=60/51;}
   try{const returned=Number(sessionStorage.getItem('xile-npc-last-respawn:'+uid));if(returned&&now-returned<3*60000)continue;}catch{}
   const distance=Math.hypot(x-cx,z-cz);
   const joined=inCourt(z),canPractice=joined&&detail.seeksPractice;
   const visibleDetail={...detail,voluntary:joined,canPractice,
    ...(joined?{statusLabel:canPractice?(detail.homeDistrict==='arena'?'对练中 · 积极型':'对练中'):'已加入对练 · 无装备'}:{}),
    ...(canPractice?{held:'practice',heldLabel:props.practice[0]}:{})};
   if(distance<19&&distance>.7){
    const body=design(n),strideMeters=body.height*stridePerHeight;
    // One cycle is actual arc length travelled, including slowing near each endpoint.
    const travelled=(Math.floor(clockTravel/period)*period+(heading===1?zig:period-zig))*metersPerUnit;
    const walk=((travelled/strideMeters+n*.701)%1+1)%1;
    out.push({sprite:'resident',uid,x,y:0,z,detail:visibleDetail,distance,appearance:{...body,heading,axis,gait,stridePerHeight,dirX:Math.sin(angle+(axis==='x'?Math.PI*.5:0)),dirZ:Math.cos(angle+(axis==='x'?Math.PI*.5:0))},walk});
   }
  }
  return out.sort((a,b)=>a.distance-b.distance).slice(0,18);
 }
 function person(ctx,a,walk=null,back=false,held='none',level=52){
  const tone=(c,m)=>'#'+[1,3,5].map(i=>Math.round(Math.min(255,parseInt(c.slice(i,i+2),16)*m)).toString(16).padStart(2,'0')).join('');
  const shirt=ownKey(tops,a.top)?tops[a.top]:tops.teal,face=ownKey(skins,a.skin)?skins[a.skin]:skins.warm;
  const faceLight=tone(face,1.09),faceShade=tone(face,.78),clothDark=tone(shirt,.76),clothLight=tone(shirt,1.22);
  const edge='#2b393c',hairColor=hair.includes(a.hair)?a.hair:hair[0],styled=level>38;
  const isMoving=Number.isFinite(walk),t=isMoving?walk*Math.PI*2:0;
  const gait=a.gait??1,s=isMoving?Math.sin(t)*gait:0,c=isMoving?Math.cos(t)*gait:0;
  const bob=isMoving?.019*gait*(1-Math.abs(Math.cos(t))):0;
  const handed=a.handed===-1?-1:1, sideLean=(a.profileSide||0)*.054,form=Number.isFinite(a.form)?a.form:2;
  const poly=(fill,points,stroke=null,width=.012)=>{
   ctx.beginPath();ctx.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
   ctx.closePath();ctx.fillStyle=fill;ctx.fill();
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke();}
  };
  const line=(color,width,coords)=>{
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
   ctx.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);ctx.stroke();
  };
  const oval=(x,y,w,h,color,stroke=null,width=.012)=>{
   ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  };
  const box=(x,y,w,h,fill,stroke=null,width=.012)=>{
   ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.strokeRect(x,y,w,h);}
  };
  // The planted leg stays at ground height; the swing leg visibly clears it.
  const legs=[-1,1].map(side=>{
   const wave=s*side,lift=isMoving?Math.max(0,c*side)*.032:0;
   return {side,wave,hip:[side*.074,-.476+bob],knee:[side*(.078+wave*.027),-.258+lift*.67],ankle:[side*(.097+wave*.047),-.065-lift],lift};
  }).sort((l,r)=>l.wave-r.wave);
  oval(0,.01,.218,.034,'#1d302f45');
  for(const leg of legs){
   const {side,wave,hip,knee,ankle,lift}=leg;
   const trouser=a.warmTone?'#595349':'#405460',shade=tone(trouser,.76),lit=tone(trouser,1.18);
   line(edge,.12,[...hip,...knee,...ankle]);
   line(wave<0?shade:trouser,.097,[...hip,...knee,...ankle]);
   if(styled)line(lit,.008,[hip[0]+side*.031,hip[1]+.036,knee[0]+side*.022,knee[1],ankle[0]+side*.021,ankle[1]]);
   const x=ankle[0],y=-lift;
   const shoeTip=sideLean?Math.sign(sideLean):side;
   poly('#354648',[x-.036,y-.066,x+.034,y-.066,x+.042*shoeTip+.038,y-.033,x+.046*shoeTip+.031,y-.005,x-.044,y-.005],edge,.013);
   if(styled)line('#e5d5ab',.012,[x-.039,y-.009,x+.032+shoeTip*.032,y-.009]);
  }
  function arm(side){
   const active=side===handed,shoulder=[side*(.139+form*.004)+sideLean,-.706+bob];
   const swing=s*side,elbow=[side*(.192-swing*.012)+sideLean,-.598+bob+swing*.021];
   const wrist=[side*(.210-swing*.037)+sideLean,-.477+bob+swing*.037];
   if(active&&held==='phone'){
    elbow[0]=side*.211+sideLean;elbow[1]=-.574+bob;
    wrist[0]=side*.145+sideLean;wrist[1]=-.655+bob+s*.006;
   }else if(active&&held==='practice'){
    elbow[0]=side*.221+sideLean;elbow[1]=-.591+bob;
    wrist[0]=side*.194+sideLean;wrist[1]=-.548+bob;
   }else if(active&&held==='bag'){
    elbow[0]=side*.207+sideLean;elbow[1]=-.602+bob+s*.009;
    wrist[0]=side*.217+sideLean;wrist[1]=-.485+bob+s*.016;
   }else if(held==='parcel'||held==='book'||held==='folder'){
    elbow[0]=side*.202+sideLean;elbow[1]=-.567+bob;
    wrist[0]=side*(active?.101:.116)+sideLean;wrist[1]=-.513+bob;
    if(held==='folder'&&!active){wrist[0]=side*.203+sideLean;wrist[1]=-.477+bob+swing*.021;}
   }
   return {side,active,shoulder,elbow,wrist,swing};
  }
  function limb(o,dim=false){
   const {shoulder,elbow,wrist}=o;
   const seam=[shoulder[0]*.26+elbow[0]*.74,shoulder[1]*.26+elbow[1]*.74];
   line(edge,.066,[...shoulder,...seam]);
   line(dim?clothDark:shirt,.052,[...shoulder,...seam]);
   line(faceShade,.046,[...seam,...elbow,...wrist]);
   line(dim?face:faceLight,.033,[...seam,...elbow,...wrist]);
   if(styled)line(clothLight,.009,[seam[0]-.016,seam[1]-.009,seam[0]+.016,seam[1]+.008]);
  }
  function hand(o){
   const gripping=(o.active&&held!=='none')||held==='parcel'||held==='book';
   ctx.save();ctx.translate(o.wrist[0],o.wrist[1]);ctx.rotate(gripping?-.27*o.side:.20*o.side);
   oval(0,.012,.031,.034,face,faceShade,.009);
   if(styled){
    // Small thumb outside the curled fingers, on the near side of each prop.
    oval(-o.side*.026,.006,.012,.018,faceLight,faceShade,.006);
    line(faceShade,.005,[-.014,.024,-.015,.035]);
    line(faceShade,.005,[.000,.023,.001,.036]);
    line(faceShade,.005,[.014,.023,.013,.034]);
    if(gripping)line(faceLight,.005,[-.012,.013,.015,.015]);
   }
   ctx.restore();
  }
  const first=arm(-1),second=arm(1),handedArm=handed===-1?first:second;
  const arms=[first,second].sort((l,r)=>l.swing-r.swing);
  function carried(){
   const x=handedArm.wrist[0],y=handedArm.wrist[1];
   if(held==='practice'){
    ctx.save();ctx.translate(x+handed*.044,y-.005);ctx.rotate(.27*handed);
    poly('#42586b',[-.086,-.025,.066,-.027,.086,-.002,.071,.023,.013,.025,-.012,.052,-.042,.052,-.043,.024,-.086,.017],edge,.012);
    box(-.075,-.013,.031,.017,'#a6e5c8');line('#769cad',.01,[-.035,-.018,.060,-.018]);ctx.restore();
   }else if(held==='bag'){
    ctx.save();ctx.translate(x,y+.018);ctx.rotate(s*.10);
    line('#754e38',.014,[-.041,.066,-.034,.012,0,-.008,.035,.012,.040,.066]);
    poly('#cf9860',[-.076,.054,.068,.054,.078,.180,-.067,.192],'#6c4f38',.012);
    poly('#ac6e44',[.068,.054,.088,.064,.105,.174,.078,.180]);
    if(styled){line('#e4bd77',.008,[-.050,.066,-.043,.168]);oval(.002,.116,.025,.020,'#f1d594');line('#7c6245',.007,[-.009,.116,.013,.116]);}
    ctx.restore();
   }else if(held==='phone'){
    ctx.save();ctx.translate(x+handed*.019,y-.026);ctx.rotate(handed*.20);
    box(-.026,-.053,.052,.094,'#344849','#203b3e',.012);
    box(-.019,-.041,.038,.061,back?'#54786e':'#94d6bb');
    if(styled){oval(0,.032,.006,.004,'#d8eee0');if(!back)line('#436d5c',.006,[-.012,-.024,.012,-.024,-.011,-.013,.008,-.013]);}
    ctx.restore();
   }else if(held==='parcel'){
    const bx=sideLean+(back?handed*.088:0),by=-.561+bob;
    poly('#cca069',[bx-.138,by,bx+.103,by,bx+.141,by+.026,bx-.092,by+.026], '#755e3f',.011);
    poly('#b9814f',[bx-.138,by,bx-.092,by+.026,bx-.092,by+.131,bx-.137,by+.101], '#755e3f',.011);
    box(bx-.092,by+.026,.233,.105,'#c99b65','#755e3f',.011);
    box(bx-.011,by+.027,.052,.103,'#eadbb0');
    if(styled){box(bx+.070,by+.064,.045,.033,'#f2e6c2');line('#7a6750',.006,[bx+.078,by+.077,bx+.104,by+.077]);}
   }else if(held==='book'||held==='folder'){
    ctx.save();ctx.translate(held==='book'?sideLean:x,y-.016);ctx.rotate(held==='book'?.10*handed:.22*handed);
    const width=held==='book'?.174:.132, x0=-width/2;
    box(x0,-.069,width,.115,held==='book'?'#784d65':'#486c82','#303e48',.012);
    box(x0+.012,-.059,width-.03,.088,held==='book'?'#b48090':'#86a9b7');
    line('#f0e4c1',.011,[x0+.022,.037,x0+width-.015,.037]);
    if(styled)line('#f0e4c1',.008,[x0+.04,-.030,x0+width-.036,-.030]);
    ctx.restore();
   }
  }
  for(const o of arms)limb(o,o.swing<0);
  if(back&&(held==='parcel'||held==='book'||held==='folder'))carried();
  const shoulder=.15+form*.004;
  const center=sideLean;
  poly(shirt,[center-shoulder,-.752+bob,center-.098,-.782+bob,center+.098,-.782+bob,center+shoulder,-.752+bob,
   center+.167,-.688+bob,center+.120,-.621+bob,center+.109,-.521+bob,center+.123,-.469+bob,
   center,-.451+bob,center-.119,-.469+bob,center-.107,-.525+bob,center-.120,-.624+bob,center-.163,-.684+bob],edge,.015);
  poly(clothDark,[center+.097,-.768+bob,center+shoulder,-.744+bob,center+.158,-.688+bob,center+.112,-.624+bob,
   center+.102,-.514+bob,center+.121,-.475+bob,center+.061,-.467+bob,center+.055,-.600+bob]);
  if(styled){
   line(clothLight,.010,[center-.111,-.731+bob,center-.103,-.642+bob,center-.088,-.570+bob]);
   line(clothLight,.011,[center-.093,-.475+bob,center,-.466+bob,center+.086,-.475+bob]);
   if(!back)line(clothDark,.012,[center-.096,-.628+bob,center-.053,-.628+bob,center-.055,-.664+bob]);
  }
  if(a.accessory==='satchel'){
   line('#574639',.028,[center-.110,-.757+bob,center+.107,-.501+bob]);
   if(styled)line('#b68b64',.009,[center-.111,-.756+bob,center+.110,-.501+bob]);
   poly('#a06b50',[center+.065,-.526+bob,center+.154,-.526+bob,center+.166,-.443+bob,center+.073,-.439+bob],'#664d3b',.012);
   if(styled)line('#e2b582',.009,[center+.084,-.499+bob,center+.151,-.503+bob]);
  }
  if(!back||(held!=='parcel'&&held!=='book'&&held!=='folder'))carried();
  for(const o of arms)hand(o);
  const y=bob,x=center+s*.007,headW=.068+form*.001;
  box(x-.032,-.826+y,.064,.055,face,faceShade,.010);
  oval(x-headW,-.869+y,.019,.025,face,faceShade,.008);oval(x+headW,-.869+y,.019,.025,face,faceShade,.008);
  oval(x,-.894+y,headW,.093,face,faceShade,.010);
  if(back){
   oval(x,-.917+y,headW+.007,.078,hairColor);
   if(styled)line('#757771',.008,[x-.052,-.921+y,x-.024,-.950+y,x+.019,-.961+y]);
  }else{
   poly(hairColor,[x-headW-.002,-.870+y,x-headW-.006,-.927+y,x-.049,-.971+y,x+.001,-.995+y,
    x+.049,-.974+y,x+headW+.006,-.938+y,x+headW+.001,-.883+y,x+.045,-.925+y,x+.025,-.936+y,x-.015,-.919+y,x-.055,-.920+y]);
   if(styled){
    const brow=tone(hairColor,.81);
    line(brow,.009,[x-.053,-.886+y,x-.022,-.889+y]);line(brow,.009,[x+.020,-.889+y,x+.051,-.886+y]);
    oval(x-.036,-.874+y,.006,.008,'#27363a');oval(x+.036,-.874+y,.006,.008,'#27363a');
    line(faceShade,.007,[x+.003,-.872+y,x-.003,-.852+y,x+.007,-.852+y]);
    line('#694b3e',.007,[x-.016,-.829+y,x+.015,-.830+y]);
   }
  }
  if(a.accessory==='cap'){
   oval(x,-.974+y,.082,.035,'#455960',edge,.011);
   const brim=back?0:.020;oval(x+brim,-.950+y,.087,.014,'#60767e',edge,.008);
   if(!back&&styled)line('#b4c2bb',.008,[x-.021,-.972+y,x+.020,-.972+y]);
  }
 }
 function render(ctx,base,top,actor,facing){
  const h=base[1]-top[1];if(!Number.isFinite(h)||h<6||!actor?.appearance)return 0;
  const back=typeof facing==='object'?facing.back:!!facing,side=typeof facing==='object'?facing.side:0;
  ctx.save();ctx.translate(base[0],base[1]);ctx.scale(h*(1-Math.abs(side)*.32),h);
  person(ctx,{...actor.appearance,profileSide:side},actor.walk,back,ownKey(props,actor.detail?.held)?actor.detail.held:'none',h);
  ctx.restore();return h;
 }
 function refreshAvatar(){
  if(typeof fetch!=='function')return;
  fetch('/api/avatar',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{
   if(d&&ownKey(tops,d.top)&&ownKey(skins,d.skin)&&accessories.includes(d.accessory))player={top:d.top,skin:d.skin,accessory:d.accessory};
  }).catch(()=>{});
 }
 refreshAvatar();
 window.addEventListener?.('pageshow',event=>{if(event.persisted)refreshAvatar();});
 function ownBadge(node){
  if(!node)return;const a=activeAvatar();
  if(node.dataset.top===a.top&&node.dataset.skin===a.skin&&node.dataset.accessory===a.accessory)return;
  const c=node.getContext('2d');if(!c)return;
  const size=Math.max(6,Math.min(node.height-5,node.width/.7));
  node.dataset.top=a.top;node.dataset.skin=a.skin;node.dataset.accessory=a.accessory;
  c.clearRect(0,0,node.width,node.height);c.save();c.translate(node.width/2,node.height-2);c.scale(size,size);
  person(c,a,null,false,'none',size);c.restore();
 }
 window.XileStreetActors={sample,render,ownBadge,inCourt,bounds:Object.freeze(full),courtThreshold:threshold};
})();
