import {upright as stand} from './city2d-projection.js';
import {challenges} from './city2d-body.js';
import {industries} from './city2d-jobs.js';
export function sport(panel,figure,post){
 const [title,detail,choices]=panel.children;
 let mode,opponent,match,start=0,event;
 const action=(label,fn)=>{
  const b=document.createElement('button');b.textContent=label;b.onclick=fn;choices.append(b)
 };
 function close(){
  panel.hidden=true;document.body.classList.remove('competing');match=opponent=null
 }
 function ready(){
  choices.replaceChildren();
  title.textContent=opponent.name+' · '+opponent.job;
  detail.textContent=mode==='conflict'?'冲突可能造成伤害、物品纠纷和交情损失。':'体魄、体力、耐力和健康共同决定表现。和街坊友好比试会增加交情。';
  const npc=Number(opponent.id.slice(6)),classroom=opponent.seat!=null;
  for(const kind of ['race','tug','seize','scuffle']){
   if(classroom&&kind!=='scuffle')continue;
   if(mode&&(mode==='friendly')!==(kind==='race'||kind==='tug'))continue;
   if(kind==='seize'&&![6,7,8,10].includes(Math.floor(npc/5)%12))continue;
   const q=challenges[kind];
   action((classroom?'动手打人':q.name)+' · '+q.cost+' 体力',()=>{
    const play=async()=>{
     choices.replaceChildren();detail.textContent='等待街坊回应…';
     const result=await post({type:'compete',kind,...(classroom?{seat:opponent.seat,city:Number(opponent.id.split('-')[1])}:{npc})});
     if(!opponent)return;
     if(!result?.me){
      detail.textContent=result?.error||'正在同步，请稍后重试';
      action('返回',ready);action('离开',close);return
     }
     match=result.me.contests[0];start=performance.now();detail.textContent=q.name+'进行中…';
     const entry=match;
     event={key:'contest-'+match.time,kind,target:opponent.id,until:start+(kind==='race'||kind==='tug'?2700:8200)};
     setTimeout(()=>{
      if(match!==entry)return;
      detail.textContent=describe(match);
      const item=result.me.disputed;
      if(!classroom&&item&&item.npc===npc)action('归还'+industries[item.item].product,async()=>{
       choices.replaceChildren();
       const reply=await post({type:'returnParcel',number:item.number});
       if(reply?.me&&match===entry)event.settled=true;
       detail.textContent=reply?.me?.history[0]||reply?.error||'请到「我的」处理纠纷';action('离开',close)
      });
      action('离开',close)
     },2350)
    };
    if(kind==='seize'||kind==='scuffle'){
     choices.replaceChildren();detail.textContent='会损害交情、降低社区信心，并可能造成受伤或物品纠纷。';
     action('退让',close);action('仍要继续',play)
    }else play()
   })
  }
  action('离开',close)
 }
 function open(p,filter){
  mode=filter;
  opponent=p;panel.hidden=false;document.body.classList.add('competing');ready()
 }
 function paint(c,t,x,y,shirt,avatar){
  if(!opponent)return;
  const f=match?Math.min(1,Math.max(0,(t-start)/2300)):0;
  const d=match?.won?1:-1,kind=match?.kind;
  const wave=Math.sin(f*Math.PI),step=Math.sin(f*42)*3*wave;
  const race=kind==='race',pull=kind==='tug',grab=kind==='seize';
  const displacement=race?Math.sin(Math.PI*f)*73:0;
  const a=race?-displacement-d*f*13:pull?-34*f*d+step:wave*12;
  const b=race?24-displacement+d*f*13:pull?66-34*f*d+step:54-24*wave;
  c.save();c.translate(x,y);stand(c);
  const yaw=c.orbit;c.orbit=0;
  if(pull){
   c.strokeStyle='#855129';c.lineWidth=4;c.beginPath();c.moveTo(a,-14);c.lineTo(b,-14);c.stroke();
   c.fillStyle='#e2693e';c.fillRect((a+b)/2,-19,6,14)
  }
  figure(c,a,0,shirt,step,false,-1,{avatar});
  figure(c,b,race?22:0,opponent.color,-step,opponent.hat,1,opponent);
  if(grab){
   const u=b-(d>0?f:0)*(b-a)-9;
   c.fillStyle='#ad693b';c.fillRect(u-8,-19,16,13);c.fillStyle='#ffe49c';c.fillRect(u-2,-19,4,13)
  }
  if(kind==='scuffle'&&f<1){
   c.fillStyle='#ffba3f';c.font='bold 18px system-ui';c.fillText('✦',22+step,-45-wave*13)
  }
  if(f===1){
   c.textAlign='center';c.font='bold 14px system-ui';c.fillStyle='#163f39';c.beginPath();c.roundRect(-53,-75,145,26,10);c.fill();
   c.fillStyle='#ffe0a0';c.fillText((d>0?'你':opponent.name)+'胜出',19,-57)
  }
  c.orbit=yaw;c.restore()
 }
 function signal(t,x,y,room){
  if(!event||t>event.until)return;
  if(!event.room)Object.assign(event,{room,x,y});
  return event
 }
 return {paint,open,close,signal,active:()=>opponent?.id}
}
export function describe(q){
 const friendlyLabel=q.kind==='race'||q.kind==='tug'?challenges[q.kind].name+' · 友谊赛':null;
 // The two original player receipts carry their respective actual result.
 // NPC and other older summaries already own their wording.
 const friendly=q.other==='参赛街坊'&&friendlyLabel&&typeof q.summary==='string'&&
  (q.summary===friendlyLabel||q.summary.startsWith(friendlyLabel+'，'))&&typeof q.won==='boolean';
 const result=friendly?' · '+(q.won?'你胜出':'对方胜出'):'';
 return q.summary+result+'。你的表现 '+q.left.total+'，对方 '+q.right.total+'，临场修正 '+(q.chance>0?'+':'')+q.chance+' 计入对方，平局由守方胜出。'
}
