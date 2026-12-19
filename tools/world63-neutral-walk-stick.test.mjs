// Node isolated original pointer/menu/controller handlers; no real touch dispatch.
import {readFileSync} from 'node:fs';
const test=(old,next,guide)=>{
const a=guide.indexOf("export function journeyGuide("),b=guide.indexOf("\n\n// Long travel",a),move=guide.slice(guide.indexOf("export const streetMovementInput="),guide.indexOf("\n\n// Manual input")),esc=old.split("\n").find(l=>l.includes("if(e.code==='Escape'){if(passage"));
const run=src=>{const js=src.slice(src.includes('let walkingStickOrigin=null;')?src.indexOf("let walkingStickOrigin=null;"):src.indexOf("function release(){leverChoice="),src.indexOf("\n// Follow the resident"));return Function("mode","manualWorld","onFoot",
"let leverChoice='',stickPointer=null,stick=[0,0],mapEntryPainted=true,waypoint={transit:true,mode},cab=null,gear=null,down=new Set(),passage=null;\n"+
"const world63OwnerPlay=manualWorld,canPlanAtFeet=()=>onFoot,log=[],token=[1],stop=()=>log.push('stop'),rememberStreetView=()=>{},leverInput=()=>{},stickEl={firstElementChild:{style:{}},setPointerCapture(){},getBoundingClientRect:()=>({width:72,left:0,top:0})};\n"+
guide.slice(a,b).replace('export function','function')+"\n"+move.replace('export const','const')+"\n"+js+"\n"+
"const transitGuide=journeyGuide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>[0,0],startWalk:()=>token,walkActive:()=>true,stopWalk:stop,setMarker(){},clearMarker(){},publish:q=>log.push(q?.state??null)});\n"+
"transitGuide.start({name:'门口'},mode,{x:100,y:0});return {fire(k,x,y=36,id=7){stickEl[k]({pointerId:id,clientX:x,clientY:y});},frame(){transitGuide.tick({manual:streetMovementInput(stick,down).some(Boolean)})},escape(){const e={code:'Escape'};"+esc+"},read:()=>({stick:[...stick],log:[...log]})};");};
const A=run(old),B=run(next),walk=runner=>runner('步行',true,true);
const original=walk(A);original.fire('onpointerdown',48);original.frame();
const fixed=walk(B);fixed.fire('onpointerdown',48);for(let i=0;i<90;i++)fixed.frame();fixed.fire('onpointermove',61.99);fixed.frame();const neutral=fixed.read();
fixed.fire('onpointermove',62,36,8);fixed.frame();if(fixed.read().log.at(-1)!=='walking')throw Error('another finger cannot take over');
fixed.fire('onpointermove',62);fixed.frame();const active=fixed.read();
const canceled=walk(B);canceled.fire('onpointerdown',48);canceled.fire('onpointermove',61);canceled.fire('onpointercancel',61);canceled.frame();const cancel=canceled.read();
const oldEsc=walk(B);oldEsc.fire('onpointerdown',48);oldEsc.escape();const escResult=oldEsc.read();
const controls=[B('公交',true,true),B('步行',false,true),B('步行',true,false)];for(const c of controls){c.fire('onpointerdown',48);}
const results={old:original.read(),neutral,active,cancel,escResult,untouched:controls.map(x=>x.read())};
if(results.old.log.at(-1)!=='directions'||neutral.log.at(-1)!=='walking'||active.log.at(-1)!=='directions'||cancel.log.at(-1)!=='walking'||!escResult.log.includes(null)||controls.some(c=>!c.read().stick.some(Boolean)))throw Error(JSON.stringify(results));
return results;
};
const old=readFileSync(process.argv[2],'utf8'), load=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
console.log(JSON.stringify(test(old,load('city2d.js'),load('city2d-journey-guide.js')),null,2));
