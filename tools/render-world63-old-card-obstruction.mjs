import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../site/'+file,import.meta.url),'utf8');
const css=read('city2d.css'),html=read('open-world.html'),ui=read('city2d.js');
const guide=read('city2d-journey-guide.js').match(/^export function journeyGuide\([\s\S]*?^}/m)?.[0]?.replace(/^export /,'');
const safety=read('city2d-highway.js').match(/^export function stopPanel\([\s\S]*?^}/m)?.[0]?.replace(/^export /,'');
const main=html.match(/<main>\s*[\s\S]*?<\/main>/)?.[0];
const publish=ui.match(/^ publish:update=>\{[\s\S]*?^ }\n}\):null;/m)?.[0]?.split('\n}):null;')[0]?.replace('publish:update=>','const publish=update=>');
if(!guide||!safety||!main||!publish)throw Error('Exact fixture source anchors not present');
const safeMain=main.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,'');
console.log('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>#29旧卡与路线反馈</title><style>'+css+'</style>'+
 '<body data-world63-owner-play><div class="frame">'+safeMain+'<div id="offlineControls">'+
 '<button id="walk">开始路线</button><button id="blockStep">被等候车辆暂挡</button><button id="clearStep">车辆离开并继续</button><button id="roadSafety">正控：主动请求高速下车</button><button id="dismissRoad">关闭安全正控</button></div></div><script>'+
 guide+'\n'+safety+'\n'+
 `const by=id=>document.getElementById(id),tell=s=>by('status').textContent=s;
 const journeyHud=document.createElement('aside'),retryJourney=document.createElement('button'),journeyStatus=document.createElement('span');
 journeyHud.id='walkingJourney';journeyHud.hidden=true;retryJourney.id='retryJourney';retryJourney.hidden=true;
 retryJourney.textContent='重新找路';journeyStatus.hidden=true;journeyStatus.setAttribute('aria-live','polite');
 journeyHud.append(journeyStatus,retryJourney);by('status').after(journeyHud);
 `+publish+';\n'+
 `let walk=null,now=0,blocked=false;
 const snapshot=new Map(),start=()=>blocked?null:(walk=[[54,50]]);
 const controller=journeyGuide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>[50,50],
  startWalk:start,continueWalk:start,walkActive:token=>walk===token,
  stopWalk:()=>{walk=null},setMarker:()=>{},clearMarker:()=>{},publish,retryWhen:p=>p.x===54&&blocked,now:()=>now});
 const panel=stopPanel(by('routeCard'),()=>panel());
 const box=e=>{const q=e.getBoundingClientRect();const style=getComputedStyle(e);return {y:q.y,h:q.height,w:q.width,visible:style.display!=='none'&&q.height>0,display:style.display,lineHeight:style.lineHeight};};
 const sample=()=>{
  return Object.fromEntries(['game','routeCard','roadStop','status','action','walkingJourney','retryJourney'].map(id=>[id,box(by(id))]));
 };
 const sampleAfter=name=>requestAnimationFrame(()=>snapshot.set(name,sample()));
 const longAction='进入鹤关市照峰台旧坊科创中心11号楼';
 const prepMode=()=>{
  if(new URL(location.href).searchParams.get('immersive')==='1')document.querySelector('.frame').setAttribute('data-map-presentation','immersive');
  by('action').textContent='靠近入口互动';tell('点地点步行，走近门口互动。');sampleAfter('idle');
 };
 prepMode();
 by('walk').onclick=()=>{panel();now=0;blocked=false;by('action').textContent='步行中…';controller.start({name:'街角'},'步行',{x:200,y:50},{retryObstructions:true});sampleAfter('walk');};
 by('blockStep').onclick=()=>{blocked=true;by('action').textContent=new URL(location.href).searchParams.get('longAction')==='1'?longAction:'靠近入口互动';controller.obstruct(walk,{x:54,y:50});sampleAfter('block');};
 by('clearStep').onclick=()=>{blocked=false;now+=250;controller.tick();by('action').textContent='步行中…';sampleAfter('clear');};
 by('roadSafety').onclick=()=>{panel('lane',70);sampleAfter('road');};
 by('dismissRoad').onclick=()=>{panel();sampleAfter('roadHidden');};
 retryJourney.onclick=()=>{controller.retry();sampleAfter('retry');};
 window.recordOldCard=()=>({current:sample(),recorded:Object.fromEntries(snapshot)});
 </script></body></html>`);
