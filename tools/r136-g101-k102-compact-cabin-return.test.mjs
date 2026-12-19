import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {railCameraControls} from '../site/city2d-rail-resume.js';
import {isG102CabinLeg} from '../site/city2d-g102-cabin.js';
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const src=read('city2d-transit.js'),css=read('city2d.css');
const a=src.indexOf('   const cameraControl=railCameraControls('),b=src.indexOf("  }else if(!flightHud",a);
assert.ok(a>=0&&b>a);
assert.match(css,/max-height:min\(41dvh,215px\)/);
assert.match(css,/min-width:44px;min-height:44px/);
assert.match(css,/\[data-rail-camera-toggle\]:first-child\{[\s\S]*?position:sticky/);
const build=new Function('fixture',`
 const {line,leg,ordinary,formalVehicles,railCameraControls,isG102CabinLeg}=fixture;
 let turnRail,bearing=0,paints=0;
 const game={dataset:{}},route={focus:0,id:'original-ride'},consist={cars:8};
 const restore={view(inside){if(inside)game.dataset.cabin=line.mode;else delete game.dataset.cabin;this.onview?.(inside)}};
 const panel={children:[{progress:true}],prepend(n){const i=this.children.indexOf(n);this.children.splice(i,1);this.children.unshift(n)}};
 const paintRailPosition=()=>paints++;
 const btn=(p,v,action)=>{const a={textContent:v,action,dataset:{},setAttribute(k,x){this[k]=x}};p.children.push(a);return a};
 ${src.slice(a,b)}
 return {children:panel.children,view,route,inside:()=>game.dataset.cabin,paints:()=>paints};
`);
const init=(name,mode,from,to,formalVehicles=true)=>build({line:{name,mode},leg:{line:{name,mode},from,to},
 ordinary:mode==='普通铁路',formalVehicles,railCameraControls,isG102CabinLeg});
for(const [line,mode,to] of [['G101','高铁','云埠东站'],['K102','普通铁路','松泽湖站']])test(line+' existing return is first in compact options',()=>{
 const r=init(line,mode,'喜乐西站',to);
 assert.equal(r.children[0],r.view,'full-width sticky first control');
 assert.equal(r.children.filter(q=>'railCameraToggle' in (q.dataset??{})).length,1);
 assert.equal(r.view.textContent,'回车厢');const before=r.paints();
 r.view.action();assert.equal(r.inside(),mode);assert.equal(r.view.textContent,'车外跟车');assert.equal(r.route.id,'original-ride');assert.equal(r.paints(),before+1);
 r.view.action();assert.equal(r.inside(),undefined);assert.equal(r.view.textContent,'回车厢');
});
test('G102 treatment and unrelated/legacy order unchanged',()=>{
 const g=init('G102','高铁','喜乐西站','松泽湖站');assert.equal(g.children[0],g.view);
 assert.equal(init('G101','高铁','喜乐西站','云埠东站',false).children[0].progress,true);
 assert.equal(init('G112','高铁','云埠东站','松泽湖站').children[0].progress,true);
});
