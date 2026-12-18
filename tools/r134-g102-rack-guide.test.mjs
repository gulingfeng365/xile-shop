import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {g102CabinFixtures,g102CabinAisle,g102RackGuideNearby} from '../site/city2d-g102-cabin.js';

const transit=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const slice=(a,b)=>{const i=transit.indexOf(a),j=transit.indexOf(b,i+1);assert.ok(i>=0&&j>i);return transit.slice(i,j)};
const setup=slice("      const rackHelp=add(details,'output','');","\n     }\n     if(line.path.length===2");
const draw=slice("  draw(line.mode,line.color,null,t=>{\n   paintCabinRacks?.();","\n   if(interfere)");

function fixture(leg,cont){
 const room={dataset:{cabin:'高铁'}},layout={details:[],windowSide:0};
 const add=(details,tag,textContent)=>{
  const node={tag,textContent,dataset:{},attributes:{},setAttribute(k,v){this.attributes[k]=v}};
  details.push(node);return node
 };
 const btn=(details,label,click)=>Object.assign(add(details,'button',label),{click});
 return new Function('leg','state','game','layout','add','btn','g102RackGuideNearby',
  "const line=leg.line,seat=state.seat,details=layout.details,restore={windowSide:()=>layout.windowSide};\n"+
  "const railRecord=()=>state.me,clock=()=>state.clock,position=()=>state.xy;\n"+
  "let paintCabinRacks,finishing=false,boardingPending=false;const draw=(...args)=>{layout.frame=args[3]};\n"+
  setup+"\n"+draw+"\n });\n"+
  "return {racks,rackHelp,frame:layout.frame,side:v=>{layout.windowSide=v},finish:v=>{finishing=v}};")(leg,cont,room,layout,add,btn,g102RackGuideNearby);
}

test('existing G102 front-aisle rack interaction is read-only and current-trip only',()=>{
 const leg={line:{mode:'高铁',name:'G102'},from:'喜乐西站',to:'松泽湖站'};
 const seat={id:'test-trip',generation:3,line:'G102',from:leg.from,to:leg.to,departMotion:1000,arriveMotion:5000};
 const state={seat,me:{generation:3,railJourney:seat,railHistory:[]},clock:null,xy:[388,102]};
 const view=fixture(leg,state);
 assert.deepEqual(view.racks.attributes,{'aria-controls':'g102RackHint','aria-expanded':'false'});
 assert.equal(view.racks.hidden,true);
 const [a,b,w]=g102CabinAisle;
 assert.ok(state.xy[0]>a&&state.xy[0]<a+w&&state.xy[1]>=b);
 assert.ok(!g102CabinFixtures.some(([x,y,w,h])=>state.xy[0]>=x&&state.xy[0]<=x+w&&state.xy[1]>=y&&state.xy[1]<=y+h));
 assert.equal(g102RackGuideNearby({...leg,line:{...leg.line,name:'K102'}},...state.xy),false);
 assert.equal(g102RackGuideNearby(leg,420,430),false);
 state.clock=2000;
 view.frame(2000);
 assert.equal(view.racks.hidden,false);
 view.racks.click();
 assert.match(view.rackHelp.textContent,/只指位置，不查询空位或存取行李/);
 assert.equal(view.rackHelp.hidden,false);
 state.me={generation:4,railJourney:{...seat,generation:4},railHistory:[]};view.frame(2001);
 assert.equal(view.racks.hidden,true);assert.equal(view.rackHelp.textContent,'');
 state.me={generation:3,railJourney:seat,railHistory:[]};view.frame(2020);
 view.side(1);view.frame(2020);assert.equal(view.racks.hidden,true);
 view.side(0);view.frame(2020);assert.equal(view.racks.hidden,false);
 view.finish(true);view.frame(2021);assert.equal(view.racks.hidden,true);
 view.finish(false);state.clock=5000;view.frame(5000);
 assert.equal(view.racks.hidden,true);view.racks.click();
 assert.equal(view.rackHelp.textContent,'');
});
