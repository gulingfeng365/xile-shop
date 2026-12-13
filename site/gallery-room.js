(() => {
'use strict';
const $=id=>document.getElementById(id);
const names={scene:{avenue:'银杏街',pier:'电车水岸'},moment:{noon:'晴昼',sunset:'日暮',night:'蓝夜'},grade:{clear:'清透',print:'暖印',mono:'黑白'},theme:{ordinary:'寻常日子',lines:'城的线条',distance:'远方来信'}};
const themes=names.theme;
const defaults={scene:'avenue',moment:'sunset',grade:'clear',pan:0,tilt:0,focal:24};
const frame={...defaults};
const lens=f=>[names.scene[f.scene],names.moment[f.moment],f.focal+' mm'].join(' · ');
// Original illustration, v1. No remote textures, camera API, personal text or EXIF.
// Each landscape is fixed in scene coordinates; pan/tilt/focal only crop the film.
function render(canvas,f){
 const c=canvas.getContext('2d',{alpha:false});
 const night=f.moment==='night',day=f.moment==='noon',water=f.scene==='pier';
 const tone=(a,b,d)=>day?a:night?d:b;
 let seed=water?894:325;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const oval=(x,y,w,h,col)=>{c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=col;c.fill()};
 const path=(col,pts,size=0)=>{
   c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
   if(size){c.lineWidth=size;c.strokeStyle=col;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}
 };
 const line=(x,y,X,Y,color,width=2)=>path(color,[x,y,X,Y],width);
 const grad=(top,bottom,...colors)=>{
   const g=c.createLinearGradient(0,top,0,bottom);
   colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g
 };
 const text=(t,x,y,s,col)=>{c.font='bold '+s+'px system-ui,sans-serif';c.fillStyle=col;c.textAlign='center';c.fillText(t,x,y)};
 const z=f.focal/24,rx=600/z,ry=400/z;
 c.save();c.setTransform(canvas.width/(2*rx),0,0,canvas.height/(2*ry),0,0);
 c.translate(rx-(900+f.pan*(900-rx)/100),ry-(530+f.tilt*(530-ry)/100));
 const ink=tone('#314842','#303742','#152036'), gold=tone('#f2cd68','#ffd082','#ffc372'),paper=tone('#fff6d6','#f7d4a0','#738099');
 const sx=water?1160:1070,sy=night?268:day?225:357;
 rect(-2,-2,1806,1066,grad(0,640,...(night?['#10183b','#343d69','#807191']:day?['#508ea8','#97ced9','#ffe8c4']:['#4b6590','#e79678','#ffd88e'])));
 for(let i=0;i<180;i++){const x=rnd()*1800,y=rnd()*490,r=rnd()*1.9;if(night)oval(x,y,r,r,'#ffffdfbb')}
 const glow=c.createRadialGradient(sx,sy,20,sx,sy,355);glow.addColorStop(0,night?'#d3e7ff55':'#ffed9bc0');glow.addColorStop(1,'#ffe69900');
 rect(sx-360,sy-360,720,720,glow);oval(sx,sy,night?43:68,night?43:68,night?'#fff9df':'#fff2b0');
 for(let i=0;i<20;i++){
  const x=rnd()*1900,y=56+rnd()*360,a=40+rnd()*135;
  for(let j=0;j<6;j++)oval(x+rnd()*a,y-rnd()*23,a*(.15+rnd()*.48),2+rnd()*10,tone('#fffbea51','#ffdab73d','#8495ca16'));
 }
 for(let i=0;i<3;i++){
  const pts=[-5,650];
  for(let x=-5;x<1860;x+=32)pts.push(x,424+i*54-54*Math.sin(x/170+i*1.86)-rnd()*21);
  pts.push(1860,650);path([tone('#9db5aa','#cc8f81','#504e6b'),tone('#719896','#967786','#363e59'),tone('#4d7477','#675d72','#283449')][i],pts);
 }
 for(let x=-10;x<1800;){
   const w=25+rnd()*67,h=32+rnd()*137+(rnd()>.92?105:0),y=585-h;
   const wall=tone('#719193','#805f6b','#26344f');
   rect(x,y,w,h,wall);rect(x,y,w*.28,h,'#10263840');rect(x+8,y-9,w*.56,10,wall);
   if(h>175)line(x+w/2,y,x+w/2,y-47,ink,2);
   for(let i=x+8;i<x+w-7;i+=12)for(let j=y+10;j<578;j+=18)if(rnd()<.38)rect(i,j,5,8,tone('#e2eccd80','#ffc384ac','#ffce71cb'));
   x+=w+2;
 }
 function tram(x,y,s,body){
   c.save();c.translate(x,y);c.scale(s,s);
   path(ink,[109,0,170,-35,115,-66,53,-36,109,0],4);rect(80,-69,71,4,ink);
   rect(0,0,333,135,body);rect(0,1,333,9,ink);rect(0,11,333,77,paper);rect(0,96,333,4,paper);
   for(let i=0;i<8;i++){const a=9+i*40;rect(a,20,34,57,ink);rect(a+3,23,28,50,tone('#668984','#b69779','#fed18a'));rect(a+3,39,28,2,ink);
    if(i===1||i===6){rect(a+3,79,28,50,body);rect(a+16,21,3,108,ink)}
    else{oval(a+18,56,6,7,ink);oval(a+18,71,12,7,ink)}
   }
   rect(3,132,324,9,ink);rect(131,108,72,17,paper);text('银 杏 路',166,121,11,ink);
   for(const a of [29,73,260,303]){oval(a,142,15,15,ink);oval(a,142,7,7,'#748080')}
   oval(326,110,5,6,'#fff7ad');c.restore()
 }
 function person(x,y,s,color){
   c.save();c.translate(x,y);c.scale(s,s);
   oval(7,0,22,3,'#262a3744');line(-1,-35,-9,-1,ink,6);line(2,-35,12,-1,ink,6);
   oval(0,-66,8,10,'#c18261');oval(-2,-71,9,7,ink);
   path(color,[-8,-56,8,-56,16,-23,-15,-23]);line(-6,-53,-14,-34,color,7);
   rect(-20,-37,12,16,'#a7673c');c.restore()
 }
 function tree(x,y,s){
   c.save();c.translate(x,y);c.scale(s,s);
   const leaf=[tone('#b39930','#bc6632','#63433a'),tone('#e6a727','#ed9e30','#99623f'),tone('#f8c93a','#ffcb53','#bb8740'),tone('#ffdd6b','#ffe388','#e5af5b')];
   path(ink,[-18,0,-4,-221,-93,-320,-81,-321,2,-250,-22,-433,0,-426,19,-287,104,-372,108,-359,23,-256,12,0]);
   for(let i=0;i<27;i++){
    const a=i*2.4,r=150*Math.sqrt(i/27),xx=Math.cos(a)*r,yy=-388+Math.sin(a)*r*.85;
    line(5,-240,xx,yy,ink,6);
    oval(xx,yy,56,54,leaf[0]);
    for(let j=0;j<21;j++){
      const u=xx+60*rnd()-34,v=yy+63*rnd()-51;
      oval(u,v,13+24*rnd(),10+rnd()*18,leaf[1+Math.floor(rnd()*2)]);
    }
   }
   for(let i=0;i<370;i++){
    const a=i*2.4,r=235*Math.sqrt(rnd()),xx=Math.cos(a)*r,yy=-412+Math.sin(a)*r*.84;
    oval(xx,yy,2+8*rnd(),2+rnd()*4,leaf[Math.floor(rnd()*4)]);
   }
   c.restore()
 }
 function lamp(x,y,s){
   c.save();c.translate(x,y);c.scale(s,s);rect(-5,-256,10,256,ink);rect(-11,-42,22,42,ink);
   path(ink,[-24,-256,0,-276,24,-256,13,-217,-13,-217]);path(day?'#ffeabd':'#ffde7b',[-17,-252,17,-252,9,-223,-9,-223]);
   if(!day){const l=c.createRadialGradient(0,-237,4,0,-237,90);l.addColorStop(0,'#ffcb5380');l.addColorStop(1,'#ffcc5200');rect(-93,-330,186,186,l)}c.restore()
 }
 if(water){
   rect(-2,578,1806,490,grad(578,1030,tone('#8cb6bb','#e9a582','#585078'),tone('#407587','#6a7087','#263456'),tone('#13566a','#334263','#19283e')));
   for(let i=0;i<1300;i++){
    const x=rnd()*1800,y=578+rnd()*450,len=5+rnd()*75;
    rect(x,y,len,rnd()*3+1,Math.abs(x-sx+len/2)<(y-460)*rnd()*.73?'#ffde8caa':i%2?'#f6f9ee45':'#1f324252');
   }
   for(let x=14;x<1850;x+=304){
    path(ink,[x-21,533,x+25,533,x+17,691,x+31,700,x-29,700,x-15,691]);
    rect(x-29,650,58,8,paper);
    line(x,574,x+151,530,ink,13);line(x+151,530,x+304,574,ink,13);
    rect(x-46,699,84,5,'#ffda8e99');
   }
   for(let x=0;x<1850;x+=230){rect(x-2,336,5,190,ink);rect(x-29,373,59,4,ink)}
   line(-5,373,1805,373,ink,2);
   tram(562,416,.649,tone('#388366','#327367','#28797b'));tram(781,416,.649,tone('#388366','#327367','#28797b'));
   rect(-2,518,1804,23,ink);rect(-2,518,1804,4,paper);
   for(let x=20;x<1800;x+=47)rect(x,495,2,23,ink);
   rect(-2,495,1804,3,ink);
   path(ink,[1112,770,1282,770,1250,794,1140,794]);rect(1177,609,4,163,ink);path(paper,[1173,614,1173,762,1099,762]);path(gold,[1186,642,1254,762,1186,762]);
   rect(1137,800,121,5,'#27344a70');
   path(ink,[0,870,1800,950,1800,1065,0,1065]);
   for(let x=0;x<=1800;x+=107){rect(x,802+x*.044,9,80,ink);oval(x+4,802+x*.044,7,7,ink)}
   line(0,805,1800,884,ink,7);lamp(433,895,1.48);person(625,900,1.35,gold);person(689,900,1.24,'#b45138');
   tree(80,923,1.38);tree(1714,950,1.7);
 }else{
   rect(-2,551,1808,516,grad(551,1062,tone('#a8afa5','#998077','#53495c'),tone('#708387','#716679','#262c42')));
   for(let x=4;x<1816;x+=152){rect(x,862,83,6,paper);rect(x+53,1010,91,7,paper)}
   line(0,940,1802,940,gold,4);line(0,948,1802,948,gold,4);
   rect(-5,641,1810,167,tone('#c8b89b','#bc9171','#514757'));
   for(let x=-300;x<2010;x+=100)line(x,685,x*1.24-237,808,'#25253240',2);
   for(const y of [709,749,785,808])rect(-2,y,1807,3,'#22344544');
   rect(-2,806,1810,9,paper);rect(-2,815,1810,12,ink);
   function building(x,y,w,col,sign,awning){
    rect(x,y,w,687-y,col);rect(x+9,y+13,w-18,10,'#2f32414d');rect(x-6,y,w+12,10,ink);
    rect(x+14,y-15,w*.55,17,col);
    for(let j=y+39;j<414;j+=96)for(let a=x+21;a<x+w-54;a+=71){
     rect(a,j,46,66,ink);rect(a+4,j+4,38,58,tone('#628787','#8e7c78',rnd()>.45?'#f2b967':'#3b495d'));
     rect(a+21,j,4,66,col);rect(a,j+24,46,3,col);rect(a-3,j+63,52,5,paper)
    }
    rect(x+9,456,w-18,9,'#ffefc980');
    rect(x+12,527,w-24,161,ink);
    const section=(w-42)/5;
    for(let k=0;k<5;k++){
     const xx=x+21+k*section;
     rect(xx,563,section-5,114,grad(563,677,tone('#416a65','#644655','#553946'),tone('#b2a781','#f6bc74','#ffd073')));
     for(let j=0;j<6;j++){
      const h=rnd()*12;
      rect(xx+2+j*section/7,641-h,section/9,19+h,tone('#435753','#69454a','#8a5542'));
     }
     if(k===2){
       rect(xx+4,585,section-13,30,'#f5deb2');text('营业中',xx+section/2-2,605,11,'#693A2B');
       rect(xx+4,631,6,21,gold)
     }else{
       path('#ffffff24',[xx,582,xx+section*.3,582,xx+section*.84,634,xx+section*.6,634]);
     }
     rect(xx,660,section,4,ink);
    }
    rect(x+5,479,w-10,56,awning);text(sign,x+w/2,516,27,'#fff3cb');
    path(awning,[x+7,535,x+w-7,535,x+w+4,571,x-4,571]);
    for(let k=0;k<12;k++){
     const a=x+7+k*(w-14)/12,b=x-4+k*(w+8)/12;
     if(k%2)path(paper,[a,535,a+(w-14)/12,535,b+(w+8)/12,571,b,571]);
     rect(b,571,(w+8)/12,8,k%2?paper:awning)
    }
   }
   building(-35,227,378,tone('#d99a6e','#b37056','#504657'),'朝 巷 书 店','#36645b');
   building(344,311,345,tone('#f2deb7','#cc986d','#585269'),'银 杏 邮 局','#32554d');
   building(702,235,331,tone('#c4835e','#a35b46','#554453'),'喜 乐 超 市','#994332');
   building(1044,302,298,tone('#d6b992','#dea672','#676176'),'晚 晴 茶 室','#356357');
   building(1368,221,440,tone('#bec0ad','#a48d71','#55506a'),'街 区 影 院','#744238');
   for(const yy of [87,120,135]){
    c.strokeStyle=ink;c.lineWidth=2;c.beginPath();c.moveTo(0,yy);c.quadraticCurveTo(790,yy+123,1800,yy-7);c.stroke()
   }
   tree(288,729,1.31);tree(642,724,.92);tree(1325,730,1.19);tree(1611,737,.88);
   for(let i=0;i<240;i++){const x=rnd()*1800,y=705+rnd()*210;oval(x,y,1+rnd()*6,1+rnd()*2,gold)}
   lamp(387,785,1.4);lamp(1096,778,1.37);
   person(751,725,1.06,'#2b604f');person(832,780,1.35,'#c26939');person(893,776,1.18,'#49626a');person(1501,768,1.28,gold);
   rect(988,660,63,100,'#b94930');oval(1019,661,31,15,'#df6740');rect(997,669,44,7,ink);rect(1000,693,39,21,paper);
   path('#b94930',[1000,693,1019,706,1039,693],3);
   for(const x of [500,574]){c.beginPath();c.arc(x,762,27,0,Math.PI*2);c.lineWidth=5;c.strokeStyle=ink;c.stroke()}
   path(ink,[500,762,519,718,547,762,500,762,551,731,574,762,543,708,559,708],4);rect(505,716,24,5,ink);
 }
 c.restore();
 if(f.grade!=='clear'){
   c.save();
   if(f.grade==='mono'){c.globalCompositeOperation='saturation';rect(0,0,canvas.width,canvas.height,'#777')}
   else{c.globalCompositeOperation='soft-light';rect(0,0,canvas.width,canvas.height,'#ff9d58');c.globalCompositeOperation='source-over';rect(0,0,canvas.width,canvas.height,'#fff2c51a')}
   c.restore();
 }
}
const tabs=['camera','album','show'],ranges=['pan','tilt','focal'];
let session=null,busy=false,pending=null,active=null,tab='camera',previewFrame=0;
const make=(name,text)=>{const el=document.createElement(name);if(text!=null)el.textContent=text;return el};
function feedback(message,error=false,target=$('info')){
  target.textContent=message;target.classList.toggle('error',error)
}
function switchTo(id){
  tab=id;
  for(const t of tabs)$(t).hidden=t!==id;
  for(const node of document.querySelectorAll('[data-tab]'))node.setAttribute('aria-pressed',String(node.dataset.tab===id));
  if(session)paintGallery();
}
for(const node of document.querySelectorAll('[data-tab]'))node.addEventListener('click',()=>{
 switchTo(node.dataset.tab);feedback('');
 if(tab==='show' || tab==='album')refresh();
});
function compose(){
  for(const key of ['scene','moment','grade']){
    for(const node of $(key).children)node.setAttribute('aria-pressed',String(node.dataset.value===frame[key]))
  }
  for(const key of ranges){
    $(key).value=String(frame[key]);$(key).nextElementSibling.textContent=frame[key]
  }
  $('meta').textContent=lens(frame);
  if(!previewFrame)previewFrame=requestAnimationFrame(()=>{previewFrame=0;render($('preview'),frame)});
}
for(const key of ['scene','moment','grade']){
  for(const [value,label] of Object.entries(names[key])){
   const b=make('button',label);b.dataset.value=value;b.onclick=()=>{frame[key]=value;compose()};$(key).append(b)
  }
}
for(const key of ranges)$(key).oninput=()=>{frame[key]=Number($(key).value);compose()};
$('reset').onclick=()=>{Object.assign(frame,defaults);compose()};
$('grid').onclick=()=>{
 const grid=document.querySelector('.grid');grid.hidden=!grid.hidden;$('grid').setAttribute('aria-pressed',String(!grid.hidden));
};
const preview=$('preview');let pointer=null;
preview.onpointerdown=e=>{
 if(busy||!e.isPrimary||e.button!==0)return;
 preview.setPointerCapture(e.pointerId);
 pointer={id:e.pointerId,x:e.clientX,y:e.clientY,pan:frame.pan,tilt:frame.tilt}
};
preview.onpointermove=e=>{
 if(!pointer||pointer.id!==e.pointerId||busy)return;
 const crop=(x,max)=>Math.min(100,Math.max(-100,Math.round(x*100/max)));
 const z=frame.focal/24,dx=900-600/z,dy=530-400/z;
 frame.pan=crop(pointer.pan*dx/100-(e.clientX-pointer.x)*1200/(z*preview.clientWidth),dx);
 frame.tilt=crop(pointer.tilt*dy/100-(e.clientY-pointer.y)*800/(z*preview.clientHeight),dy);compose()
};
preview.onlostpointercapture=()=>{pointer=null};
async function api(command){
 const options={method:command?'POST':'GET',cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)};
 if(command){options.headers={'Content-Type':'application/json'};options.body=JSON.stringify(command)}
 const response=await fetch('/api/world/gallery-room',options);
 const data=await response.json();
 if(!response.ok||!data.ok)throw Object.assign(new Error(data.error||'访问失败。'),{status:response.status});
 return data;
}
function lock(value){
 busy=value;
 for(const node of document.querySelectorAll('button,select,input'))node.disabled=value;
 $('capture').disabled=busy||!session?.authenticated;
}
function cards(target,items,isMine){
 target.replaceChildren();
 if(!items.length){
  const p=make('p',isMine?(session?.authenticated?'还没有照片，去街上拍一张吧。':'登录后查看自己的照片。'):'暂时没有作品参展。');
  p.className='empty';target.append(p);return;
 }
 for(const f of items){
  const button=make('button'),pic=make('canvas');pic.width=540;pic.height=360;button.className='photo';
  render(pic,f);
  const title=isMine?names.scene[f.scene]:themes[f.theme];
  const state=f.withdrawn!==null?'已撤展':f.published!==null?'展出中':'私藏';
  button.append(pic,make('strong',isMine?title+' · '+state:title),make('small',lens(f)+' · '+names.grade[f.grade]));
  button.onclick=()=>{if(!busy)detail(f,isMine)};target.append(button);
 }
}
function clear(){
 session=null;active=null;pending=null;
 $('detail').close();$('photos').replaceChildren();$('hall').replaceChildren();$('count').textContent='';
 $('large').getContext('2d').clearRect(0,0,1200,800);
}
function paintGallery(){
 $('photos').replaceChildren();$('hall').replaceChildren();
 if(tab==='album')cards($('photos'),session.album,true);
 else if(tab==='show')cards($('hall'),session.exhibition,false);
}
async function load(){
 const data=await api();
 if(!Array.isArray(data.album)||!Array.isArray(data.exhibition))throw Error('missing');
 if(session?.actorRef!==data.actorRef)clear();
 session=data;$('login').hidden=data.authenticated;
 $('count').textContent=data.authenticated?data.album.length+' / 12':'';
 paintGallery();
}
async function refresh(){
 if(busy)return;
 lock(true);
 try{await load();feedback('')}
 catch{clear();feedback('暂时无法读取作品，请稍后刷新。',true)}
 finally{lock(false)}
}
function detail(f,mine){
 active=mine?f:null;
 $('title').textContent=mine?names.scene[f.scene]:themes[f.theme];
 const date=mine?new Date(f.captured+28800000).toISOString().slice(0,16).replace('T',' '):'';
 $('caption').textContent=lens(f)+' · '+names.grade[f.grade]+(mine?' · 拍于 '+date+'（世界时间）':'');
 $('curate').reset();$('curate').hidden=!mine||f.published!=null;
 $('reframe').hidden=!mine;
 $('withdraw').hidden=!mine||f.published==null||f.withdrawn!=null;
 $('erase').hidden=!mine||!$('withdraw').hidden;
 render($('large'),f);feedback(mine&&f.withdrawn!==null?'已撤展，可保留在相册或删除。':'',false,$('notice'));
 $('detail').showModal();$('detail').scrollTop=0;
}
$('detail').oncancel=e=>{if(busy)e.preventDefault()};
$('detail').onclose=()=>{active=null;$('large').getContext('2d').clearRect(0,0,1200,800);$('caption').textContent=''};
$('close').onclick=()=>$('detail').close();
$('download').onclick=()=>{
 const a=make('a');a.download='银杏路摄影馆.png';a.href=$('large').toDataURL('image/png');a.click()
};
$('reframe').onclick=()=>{
 if(!active)return;
 for(const k of Object.keys(defaults))frame[k]=active[k];
 $('detail').close();switchTo('camera');compose()
};
async function act(action){
 if(busy||!session?.authenticated)return;
 const actorRef=session.actorRef;
 let cmd={action,actorRef};
 if(action==='capture'){
  const signature=JSON.stringify([actorRef,frame]);
  if(pending?.signature!==signature)pending={signature,requestId:crypto.randomUUID()};
  Object.assign(cmd,frame,{requestId:pending.requestId});
 }else{
  if(!active)return;
  cmd.id=active.id;
  if(action==='exhibit'){
    if(!$('confirm').checked)return;
    cmd.confirm=true;cmd.theme=$('theme').value
  }
  if(action==='erase'){
    if(!confirm('从私密相册删除这张照片？删除后无法找回。'))return;
    cmd.confirm=true;
  }
 }
 lock(true);
 let saved=false;
 try{
  const result=await api(cmd);saved=true;
  if(action==='capture')pending=null;
  $('detail').close();
  await load();
  if(session.actorRef!==actorRef)return feedback('登录账号已变更。',true);
  switchTo('album');
  const messages={capture:result.replayed?'已确认原照片，没有重复保存。':'已存入私密相册。',exhibit:'已参展。',withdraw:'已撤展。',erase:'照片已删除。'};
  feedback(messages[action])
 }catch(error){
   if(error.status===401||error.status===409){
    $('detail').close();
    try{await load()}catch{clear()}
   }
   if(saved){clear();feedback('操作已保存，请刷新相册。',true)}
   else feedback(error.status?error.message:'暂未收到确认，请保持原操作重试。',true,$('detail').open?$('notice'):$('info'));
 }finally{lock(false)}
}
$('capture').onclick=()=>act('capture');
$('curate').onsubmit=e=>{e.preventDefault();act('exhibit')};
$('withdraw').onclick=()=>act('withdraw');
$('erase').onclick=()=>act('erase');
$('refresh').onclick=refresh;
window.addEventListener('pagehide',clear);
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){$('detail').close();$('photos').replaceChildren()}else refresh()});
compose();refresh();
})();
