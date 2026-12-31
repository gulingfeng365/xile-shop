import {cabLegs} from './city2d-cab-route.js';
import {cabFareConfirmed} from './city2d-cab-dispatch.js';

export function cabPosition(journey,now){
 const {plan,index,state}=journey;
 const leg=cabLegs[state==='waiting'?1-index:index];
 const elapsed=Math.max(0,now-plan.depart);
 let time=plan.start+elapsed;
 for(const w of plan.waits){
  if(elapsed<w.arrival)break;
  if(elapsed<w.until){time=w.at;break}
  time-=w.until-w.arrival;
 }
 const path=leg.path,i=path.findIndex(p=>p[0]>=time);
 if(i<=0)return path[i===0?0:path.length-1].slice(1);
 const [t,x,y]=path[i-1],[u,a,b]=path[i],r=(time-t)/(u-t);
 return [x+r*(a-x),y+r*(b-y)];
}

export function mountCab(host,{load,send,now,origin,land,visualTime=()=>undefined,isReady=()=>true}){
 const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
 const balance=el('strong',''),status=el('p',''),controls=el('div',''),err=el('p',''),canvas=el('canvas','');
 canvas.width=720;canvas.height=230;canvas.style.width='100%';
 status.setAttribute('aria-live','polite');err.setAttribute('role','alert');
 host.append(balance,canvas,status,controls,err);
 let data,busy=false,previous='',stopped=false;
 const c=canvas.getContext('2d');
 const px=x=>360+(x-7844000)*.218,py=y=>110+(y-8346950)*.25;
 function draw(q,t){
  c.fillStyle='#e3eee7';c.fillRect(0,0,720,230);
  for(const {path,name} of cabLegs){
   c.beginPath();for(const [,x,y] of path)c.lineTo(px(x),py(y));
   c.lineWidth=12;c.strokeStyle='#879c95';c.stroke();
   c.fillStyle='#153932';c.font='bold 19px sans-serif';c.textAlign='center';
   c.fillText(name,px(path[0][1]),py(path[0][2])+(name==='银杏路'?-17:31));
  }
  if(q){
   const [x,y]=cabPosition(q,t);
   c.fillStyle='#ffbb32';c.strokeStyle='#243c35';c.lineWidth=3;
   c.beginPath();c.arc(px(x),py(y),10,0,2*Math.PI);c.fill();c.stroke();
  }
 }
 function button(text,op,fields){
  const b=el('button',text);b.type='button';
  b.onclick=async()=>{
   if(busy)return;
   busy=true;err.textContent='';
   try{
    const result=await send({type:'xl32Cab',op,...fields});
    if(result.error)throw Error(result.error);
    data=result;
    if(op==='arrive'&&result.arrival?.id===fields.id)land(result.arrival);
   }catch(e){
    err.textContent=e.message;
    try{data=await load()}catch{}
   }finally{busy=false;previous='';render()}
  };
  controls.append(b);
 }
 function render(){
  if(!data||stopped)return;
  const q=data.journey,t=now(),at=origin(data),r=data.receipt;
  const shown=visualTime(q);draw(q,shown===undefined?t:shown??(q?.plan.depart??t));
  const reached=q&&t>=q.plan.until&&(shown===undefined||shown!==null&&shown>=q.plan.until);
  const ready=q&&t>=q.plan.until&&isReady(q),expired=q&&t>=q.expires;
  const key=[q?.id,q?.state,ready,reached,expired,at,data.balance].join('/');
  if(previous===key)return;
  previous=key;controls.replaceChildren();
  balance.textContent='银行存款 '+data.balance+' 联邦币';
  if(!q){
   status.textContent=data.arrival&&data.arrival.id===r?.id?'已到 '+data.arrival.to+' · '+r.mode+' 已扣 '+r.fare+' 联邦币':'请在银杏路或大学路站边叫车';
   if(at===0||at===1)for(const mode of ['出租车','网约车']){
    const from=cabLegs[at].name,to=cabLegs[1-at].name;
    button(mode+' → '+to,'call',{mode,from,to});
   }
  }else if(q.state==='waiting'){
   status.textContent=q.mode+' · '+q.from+' → '+q.to+' · '+q.fare+' 联邦币 · '+(expired?'已过期':ready?'车辆已到 · 已在车门':reached?'车辆已到 · 请步行到实际侧门':'正在接驾');
   if(ready&&!expired)button('确认上车并扣 '+q.fare+' 联邦币','board',{id:q.id,quoteId:q.quoteId,fare:q.fare});
   button('取消叫车','cancel',{id:q.id});
  }else{
   status.textContent=q.mode+' · '+(cabFareConfirmed(q,r)?'已扣 '+q.fare+' 联邦币':'核对回执中')+' · '+(ready?'已到 ':'前往 ')+q.to;
   if(ready)button('下车','arrive',{id:q.id});
  }
 }
 const timer=setInterval(()=>{if(host.isConnected&&!document.hidden)render()},120);
 load().then(x=>{data=x;render()}).catch(e=>err.textContent=e.message);
 return ()=>{stopped=true;clearInterval(timer);host.replaceChildren()};
}
