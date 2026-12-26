// #532 culture only: retain official housing desk, police inquiry, business desk and all other callers.
const once=(s,b,a)=>{if(s.split(b).length!==2)throw Error('unrecognized culture anchor '+b.slice(0,90));return s.replace(b,()=>a)};
export function cultureSlice(source){
 let s=once(source,"import {hobbies,activeHobby,favorite,drawHobby}","import {hobbies,activeHobby,favorite,drawHobby,cultureAt,addVenueActivity}");
 const helper=`function placeSession(stop,match){
 const origin=room,key=roomKey(),scope=society.visualReturnScope();
 return {room:key,society,online,modal,button,tell,clearInput,
  title:$('title'),body:$('body'),actions:$('rides'),visit:$('visit'),
  current:()=>world63OwnerPlay&&scope&&scope===society.visualReturnScope()&&society.live()&&
   !society.sessionRejected()&&!document.hidden&&!paused(false,modal)&&!path.length&&
   room===origin&&roomKey()===key&&near()===stop&&match()}
}
`;
 if(!s.includes(helper)){
  if(s.includes('function placeSession('))throw Error('existing placeSession differs');
  s=once(s,'function openSunnyShowcase(){',helper+'function openSunnyShowcase(){');
 }
 const before=`  tell(next?'展柜灯已点亮。约 15 秒后或走开展柜时会自动熄灭。':'展柜灯已关闭。');
 }));
 clearInput();modal.showModal();
}`;
 const after=`  tell(next?'展柜灯已点亮。约 15 秒后或走开展柜时会自动熄灭。':'展柜灯已关闭。');
 }));
 const ui=placeSession('mall-showcase',()=>!!sunnyContext(sunnyShowcase.front));
 addVenueActivity(ui,'showcase','晴日商场');
 clearInput();modal.showModal();
}`;
 s=once(s,before,after);
 const desk="  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){";
 const entry=`  const activity=world63OwnerPlay&&cultureAt(lot,floor);
  if(activity&&society.live()){
   const ui=placeSession('service',()=>cultureAt(world.venues.get(here()),floor)===activity);
   addVenueActivity(ui,activity,lot.name)
  }
`;
 return once(s,desk,entry+desk)
}
