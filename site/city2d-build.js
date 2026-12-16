import {catalog,rect,walk} from './city2d-build-model.js';
import {paintHome} from './city2d-build-art.js';
import {editHome} from './city2d-build-editor.js';

const actions={sofa:'坐下',chair:'坐下',bed:'躺下休息',lamp:'切换灯光',tv:'看电视',table:'用餐',plant:'浇水'};

// Pick a standing spot on the actual routing lattice, not the item's centre.
function approach(plan,item){
 const [x,y,w,h]=rect(item);
 let best=Infinity,point;
 for(let a=Math.ceil((x-24)/10)*10;a<=x+w+24;a+=10){
  for(let b=Math.ceil((y-24)/10)*10;b<=y+h+24;b+=10){
   if(!walk(plan,a,b))continue;
   const score=Math.hypot(a-x-w/2,b-y-h/2)-(b>y+h?12:0);
   if(score<best){point=[a,b];best=score}
  }
 }
 return point
}
export async function residence(number=101){
 const endpoint='/api/world/build'+(number===101?'':'?unit=home:1:'+number);
 const response=await fetch(endpoint,{cache:'no-store'});
 const data=await response.json();
 if(!response.ok)throw Error(data.error);
 return prepare(data)
}
function prepare(data){
 const {plan}=data;
 const art=document.createElement('canvas');
 art.width=840;art.height=560;
 const ctx=art.getContext('2d');
 const stops={exit:[420,490,'出口','走出住宅',[350,505,140,55]]},items=new Map();
 for(const item of plan.items){
  if(item.stored)continue;
  const spot=approach(plan,item);if(!spot)continue;
  const key='furn-'+item.id;
  items.set(key,item);
  stops[key]=[...spot,catalog[item.kind].name,actions[item.kind],rect(item)]
 }
 paintHome(ctx,plan);
 let active,rest;
 const off=new Set();
 return {art,stops,unit:data.unit,revision:data.revision,canWalk:(x,y)=>walk(plan,x,y),
  edit:apply=>editHome(data,result=>apply(prepare(result))),
  use(key,x,y){
   const item=items.get(key);
   if(!item)return;
   if(item.kind==='lamp'){
    if(off.has(key))off.delete(key);else off.add(key);
    paintHome(ctx,plan,off);return off.has(key)?'关灯了':'开灯了'
   }
   if(active===item){active=rest=null;return '结束使用'}
   active=item;rest={x,y};return actions[item.kind]+' · 再次互动或移动即可结束'
  },
  pose(x,y){
   if(!active)return;
   if(x!==rest.x||y!==rest.y){active=rest=null;return}
   const [a,b,w,h]=rect(active);
   return {kind:active.kind,x:a+w/2,y:b+h/2}
  },
  draw(ctx,t,pose){
   if(!pose)return;
   const {x,y,kind}=pose;
   ctx.save();
   if(kind==='tv'){
    ctx.fillStyle=['#75dedc','#f1c982','#a5c98c'][Math.floor(t/1300)%3];
    ctx.fillRect(x-18,y-14,36,14);
    ctx.fillStyle='#34564c';ctx.fillRect(x-9+Math.sin(t/400)*6,y-10,15,5)
   }else{
    ctx.fillStyle='#19463e';ctx.font='bold 16px sans-serif';ctx.textAlign='center';
    ctx.fillText(({bed:'Z z z',plant:'💧',table:'🍚'})[kind]||'休息中',x,y-55+Math.sin(t/450)*3)
   }
   ctx.restore()
  }
 }
}
