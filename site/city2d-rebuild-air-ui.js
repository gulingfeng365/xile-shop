// Native, keyboard-accessible street dialog. All content is assigned as
// text; names, destinations and action fields come from pinned game data.
import {canFindHops,createHopPane} from './city2d-rebuild-air-hops-view.js';
import {canFindFlights,createRoutePane} from './city2d-rebuild-air-routes.js';
import {staffSummary} from './city2d-rebuild-air-career.js';
import {nearestAirports} from './city2d-rebuild-air-airport.js';
import {drawJet} from './city2d-rebuild-air-jet-art.js';
import {airCity,airLocality} from './city2d-rebuild-air-place.js';
import {airSite,nearestSites} from './city2d-rebuild-air-sites.js';
import {distanceText,drawRotor} from './city2d-rebuild-air-art.js';

export function loadAirStyles(doc){
  const id='xlAirStyles';
  if(doc.getElementById(id))return;
  const link=doc.createElement('link');
  link.id=id;link.rel='stylesheet';link.href=new URL('./city2d-rebuild-air-ui.css',import.meta.url).href;
  doc.head.append(link);
}
const tag=(doc,name,classes='',text='')=>{
  const element=doc.createElement(name);
  element.className=classes;
  if(text)element.textContent=text;
  return element;
};
const button=(doc,id,label,handler,classes='')=>{
  const b=tag(doc,'button','xl-air-button'+(classes?' '+classes:''),label);
  b.type='button';b.dataset.mapAction='air-'+id;
  b.onclick=handler;
  return b;
};
export function airPanel({context,navigate,send,preference={}}){
  const {viewport}=context,doc=viewport.ownerDocument;
  let panel=null;
  function close(){
    const previous=panel;
    if(previous?.open)previous.close();
    previous?.remove();
    panel=null;
  }
  function show(reply,foot){
    close();
    const q=tag(doc,'dialog','xl-air-panel');
    q.setAttribute('aria-labelledby','xlAirHeading');
    q.id='xlAirPanel';
    const handle=tag(doc,'div','xl-air-head');
    const shot=tag(doc,'canvas','xl-air-badge');
    shot.width=shot.height=150;shot.setAttribute('aria-hidden','true');
    const pen=shot.getContext('2d');

    const intro=tag(doc,'div'),heading=tag(doc,'h2','xl-air-title','航空服务台');
    heading.id='xlAirHeading';
    const kicker=tag(doc,'p','xl-air-kicker');
    intro.append(heading,kicker);
    handle.append(shot,intro,button(doc,'close',reply.blocked?'返回':'关闭',close));
    const body=tag(doc,'div','xl-air-body');
    const notice=tag(doc,'output','xl-air-alert');
    notice.setAttribute('role','status');notice.hidden=true;
    const tell=text=>{notice.textContent=text;notice.hidden=!text};
    const pads=nearestSites(foot,296),fields=nearestAirports(foot,20);
    const publicDoor=reply.actions.find(a=>a.id==='enter');
    const terminal=reply.actions.find(a=>a.id==='enter-airport');
    let airport=!!terminal,working=false;
    const schedule=button(doc,'routes','查直飞与中转',findRoutes,'xl-air-order');
    const transfers=button(doc,'hops','规划转场',findRoutes,'xl-air-order');
    function findRoutes(){
      if(working||q!==panel||!q.open||!(airport?canFindFlights(reply):canFindHops(reply)))return;
      const all=airport?fields:pads,here=(airport?terminal:publicDoor)?.fields?.siteId;
      if(!all.length){tell('请先核对当前位置。');return}
      const origin=here??all[0].site.id;
      const back=button(doc,'route-back',airport?'返回机场列表':'返回通航点',()=>{
        if(working)return;
        body.replaceChildren(notice,tabs,headingRow,note,search,directory,list,footnote);
        q.scrollTop=0;(airport?schedule:transfers).focus?.();
      });
      const route=button(doc,'route-guide','',async()=>{
        if(working||q!==panel||!q.open)return;
        const site=all.find(s=>s.site.id===pane.origin())?.site;
        if(!site||!pane.destination()||route.disabled)return;
        if(airport){preference.destination=pane.destination();preference.first=null}
        else preference.rotorTo=pane.destination();
        route.disabled=back.disabled=true;
        try{await invoke(site,here===site.id)}
        finally{route.disabled=back.disabled=false}
      },'xl-air-main');
      const changed=(id,to)=>{
        route.textContent=airport?here===id?'进入出发机场':'导航至出发机场':
          here===id?'乘梯去起点':'导航至起点';
        route.dataset.airSite=id;
        route.disabled=working||!airport&&!to;
      };
      const destination=directory.value&&directory.value!==origin?directory.value:
        airport?preference.destination:preference.rotorTo;
      const pane=(airport?createRoutePane:createHopPane)({doc,tag,button,reply,origin,changed,destination});
      const head=tag(doc,'div','xl-air-section');
      head.append(back,route);body.replaceChildren(notice,head,pane.node);
      q.scrollTop=0;back.focus?.();
    }
    const training=reply.training;
    const progress=training?.lessons?'已通过 '+training.lessons+' 次基础带飞，完成 '+training.journeys+' 次转场。':
      '从文化馆或医院公共门厅乘电梯上楼，完成起降训练后可规划跨区转场。';
    const tabs=tag(doc,'div','xl-air-tabs');
    const rotor=button(doc,'helicopters','直升机通航',()=>choose(false));
    const air=button(doc,'airports','机场与机组',()=>choose(true));
    tabs.append(rotor,air);
    const headingRow=tag(doc,'div','xl-air-section');
    const title=tag(doc,'h3','xl-air-name'),count=tag(doc,'span','xl-air-note');
    headingRow.append(title,count);
    const note=tag(doc,'p','xl-air-note'),footnote=tag(doc,'p','xl-air-note');
    const search=tag(doc,'input','xl-air-search');
    search.type='search';search.maxLength=64;
    const directory=tag(doc,'select','xl-air-route-select xl-air-directory');
    directory.dataset.airPlace='directory';
    directory.onchange=()=>render(true);
    const list=tag(doc,'div','xl-air-list');
    function choose(value){
      if(working)return;
      airport=value;
      if(pen){
        pen.clearRect(0,0,150,150);
        if(airport)drawJet(pen,{x:75,y:75,scale:.45,heading:-.58,shadow:4});
        else drawRotor(pen,{x:76,y:73,ppm:11,heading:-.54,shadow:3});
      }
      rotor.setAttribute('aria-pressed',String(!airport));air.setAttribute('aria-pressed',String(airport));
      kicker.textContent=airport?'原客站 · 机场捷运 · 岗位训练':'公共通航 · 直升机带飞';
      title.textContent=airport?'选择实体机场':'找一处通航点';
      headingRow.replaceChildren(title,airport&&canFindFlights(reply)?schedule:
        !airport&&canFindHops(reply)?transfers:count);
      count.textContent=airport?fields.length+' 座':pads.length+' 处';
      note.textContent=airport?'在机场服务台学习副驾驶、机长、空乘或地勤。'
        +(reply.commercial?'客运登机需乘机场捷运。':'客运尚未核准，可先进行原地模拟。'):
        progress+' 教练陪同操纵，无需购买机票。教学进度只用于游戏内训练。';
      if(airport&&staffSummary(reply))note.textContent+=' '+staffSummary(reply)+'。';
      footnote.textContent=airport?'导航终点为原航站楼正门。城市候机厅可供咨询，不能在当地登机。':
        '导航使用真实楼门，距离按直线列出。专用机请在原部门报到后按授权办理。';
      search.value='';
      search.placeholder=airport?'搜索城市、机场或 XL 航路':'搜索城市、区名或通航点';
      search.setAttribute('aria-label',search.placeholder);
      render();
    }
    async function invoke(site,here){
      if(working||q!==panel||!q.open)return;
      working=true;
      directory.disabled=search.disabled=rotor.disabled=air.disabled=true;
      for(const b of list.querySelectorAll('button'))b.disabled=true;
      try{
        const entry=airport?terminal:publicDoor;
        const target=airport?'station/'+site.id:site.door;
        const result=here?await send(entry):await navigate(target);
        if(panel!==q)return;
        if(result===true)close();
        else tell(here?'尚未确认到达正门，请刷新后重试。':'暂时无法核对步行或换乘路线。请选择其它入口。');
      }catch{if(panel===q)tell('连接中断，稍后重新核实位置。')}
      finally{
        working=false;
        directory.disabled=search.disabled=rotor.disabled=air.disabled=false;
        if(panel===q)render(true);
      }
    }
    function render(preserve=false){
      const all=airport?fields:pads,primary=(airport?terminal:publicDoor)?.fields?.siteId;
      const term=search.value.trim().toLowerCase();
      const rows=all.filter(({site:s})=>(airport?[s.name,s.district,airLocality(s),...s.doors.map(d=>d.service)]:
        [s.name,airCity(s)+s.name,s.doorName,s.door,s.district,airLocality(s)]).some(text=>text.toLowerCase().includes(term)));
      const limit=term?9:airport?3:4;
      if(!preserve){
        directory.replaceChildren();
        directory.hidden=rows.length<=limit;
        if(!directory.hidden){
          const label='浏览全部 '+rows.length+(airport?' 座机场':' 处通航点');
          directory.setAttribute('aria-label',label);
          const initial=tag(doc,'option','',label);
          initial.value='';directory.append(initial);
          for(const {site,distanceM} of rows){
            const title=airport?site.name:airCity(site)+site.name;
            const status=primary===site.id?'已在门外':distanceText(distanceM);
            const option=tag(doc,'option','',title+' · '+status);
            option.value=site.id;directory.append(option);
          }
        }
        directory.value='';
      }
      for(const id of [primary,directory.value])if(id){
        const k=rows.findIndex(({site})=>site.id===id);
        if(k>0)rows.unshift(...rows.splice(k,1));
      }
      list.replaceChildren();
      for(const {site:s,distanceM:d} of rows.slice(0,limit)){
        const here=s.id===primary;
        const card=tag(doc,'div','xl-air-card'+(here?' xl-air-here':''));
        const content=tag(doc,'div');
        const status=here?'已在门外':'直线 '+distanceText(d);
        const detail=airport?airLocality(s)+' · 机坪捷运 '+distanceText(s.tunnel.distanceM):s.doorName;
        content.append(tag(doc,'strong','',airport?s.name:airCity(s)+s.name),tag(doc,'small','',detail),
          tag(doc,'div','xl-air-dist',status+(s.reserve?'　救援坪优先使用':'')));
        const id=here?(airport?'enter-airport':'enter'):airport?'guide-airport':'guide';
        const next=button(doc,id,here?'进入':'导航',()=>void invoke(s,here),
          here||!list.childElementCount?'xl-air-main':'');
        next.dataset.airSite=s.id;
        next.setAttribute('aria-label',next.textContent+' · '+s.name);
        next.disabled=!!(working||reply.blocked||reply.paused);
        card.append(content,next);list.append(card);
      }
      if(!rows.length)list.append(tag(doc,'p','xl-air-note',airport?'没有匹配的机场，请搜索机场名或区号。':
        '没有匹配的通航点，换一个区名试试。'));
    }
    if(reply.blocked||reply.paused||!reply.ok)tell(reply.notice);
    search.oninput=()=>render();choose(airport);
    body.append(notice,tabs,headingRow,note,search,directory,list,footnote);q.append(handle,body);
    q.addEventListener('keydown',event=>event.stopPropagation());
    q.addEventListener('close',()=>{if(panel===q)panel=null;q.remove()},{once:true});
    panel=q;viewport.append(q);q.showModal();
  }
  return {show,close,opened:()=>!!panel?.open};
}

const keyMap=Object.freeze({
  KeyT:'lift',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  KeyW:'forward',KeyS:'back',KeyE:'rise',ArrowUp:'rise',KeyQ:'lower',ArrowDown:'lower',
  KeyR:'align',KeyL:'land',Space:'hover',KeyN:'navigate',KeyH:'return'
});
const trainerKeys=Object.freeze({KeyA:'jet-left',ArrowLeft:'jet-left',KeyD:'jet-right',ArrowRight:'jet-right',
  KeyW:'jet-raise',ArrowUp:'jet-raise',KeyS:'jet-lower',ArrowDown:'jet-lower',
  KeyB:'jet-brake',KeyR:'jet-rotate',KeyT:'jet-power',KeyG:'jet-gear',KeyF:'jet-flare'});
const keyName={'jet-left':'←','jet-right':'→','jet-raise':'↑','jet-lower':'↓',
  'jet-brake':'B','jet-rotate':'R','jet-power':'T','jet-gear':'G','jet-flare':'F',lift:'T',left:'A',right:'D',forward:'W',back:'S',rise:'E',lower:'Q',align:'R',
  land:'L',hover:'空格',navigate:'N',return:'H'};
function best(reply){
  const p=reply.pose,has=id=>reply.actions.some(a=>a.id===id);
  if(p.kind==='air'){
    if(has('finish-training'))return 'finish-training';
    if(has('retry-training'))return 'retry-training';
    if(has('jet-fly'))return 'jet-fly';
    if(['trainer','aboard','jobs','sim-menu'].includes(p.stage)||p.stage==='contract'&&has('leave-job'))return null;
    if(p.stage==='departures')return 'select-flight';
    return reply.actions.find(a=>!a.disabled)?.id;
  }
  if(p.stage==='brief'&&has('unsafe'))return null;
  if(p.stage!=='flight'||!p.complete)return reply.actions[0]?.id;
  if(p.from===p.to){
    if(has('lower')&&p.deckM>8)return 'lower';
    const i=reply.grade?.checks.findIndex(c=>!c.done);
    const id=['lift','hover','left','forward',has('align')?'align':'land'][i];
    if(has(id))return id;
  }
  if(p.above===p.to){
    if(has('approach'))return 'approach';
    if(has('align'))return 'align';
    if(has('land'))return 'land';
  }
  return ['depart','course','fast','navigate','return','hover'].find(has);
}

export function airControls({context,controls,readout,send,sync,simKey,preference={}}){
  const doc=controls.ownerDocument;
  let current=null,signature='',more=false,locked=false,picker=null;
  const selections=new Map();
  let routes=null;
  function closeRoutes(){
    const dialog=routes?.dialog;
    routes=null;
    if(dialog?.open)dialog.close();
    dialog?.remove();
  }
  function openRoutes(){
    const rotor=canFindHops(current);
    if(locked||routes||!current?.pose||!rotor&&!canFindFlights(current))return;
    const dialog=tag(doc,'dialog','xl-air-panel');
    dialog.id='xlAirRoutes';dialog.setAttribute('aria-labelledby','xlAirRouteTitle');
    const head=tag(doc,'div','xl-air-head'),text=tag(doc,'div');
    const title=tag(doc,'h2','xl-air-title',rotor?'转场路线':'直飞与中转');
    title.id='xlAirRouteTitle';
    const note=rotor?'到达后重新确认下一段，每段单独申请':'选好首程后，回到航班表查看本班';
    text.append(title,tag(doc,'p','xl-air-kicker',note));
    head.append(text,button(doc,'route-back','关闭',closeRoutes));
    const origin=current.pose.siteId;
    const selected=rotor?picker?.value:current.departures.find(q=>q.run.runId===selectedRun())?.run.to;
    const target=rotor?preference.rotorTo:preference.destination;
    const destination=target&&target!==origin?target:selected;
    const pane=(rotor?createHopPane:createRoutePane)({doc,tag,button,reply:current,origin,destination,choose(plan){
      if(!dialog.open||routes?.dialog!==dialog||locked)return;
      const first=plan.legs[0];
      if(rotor){
        if(!pick('practice',first.to.id))return;
        preference.rotorTo=plan.to.id;
      }else{
        if(!pickRun(first.run.runId))return;
        preference.destination=plan.to;
        preference.first=plan.change?first.run.runId:null;
      }
      closeRoutes();picker?.focus?.();
      context.tell?.(rotor?'已选 '+airLocality(first.to)+'，请点“申请转场”确认本段。':
        '已选 '+first.run.service+'，请点“查看本班”核实首程。');
    }});
    const body=tag(doc,'div','xl-air-body');
    body.append(pane.node);dialog.append(head,body);
    dialog.addEventListener('keydown',event=>event.stopPropagation());
    dialog.addEventListener('close',()=>{
      if(routes?.dialog===dialog)routes=null;
      dialog.remove();
    },{once:true});
    context.viewport.append(dialog);routes={dialog,pane,rotor};dialog.showModal();
  }
  let camera='normal',showDuty=false;
  const keyOf=q=>q.fields.runId??q.fields.role??q.fields.siteId??q.fields.service;
  const selectedService=()=>picker?.dataset.airPicker==='sim-launch'?picker.value:null;
  const selectedRun=()=>picker?.dataset.airPicker==='select-flight'?picker.value:null;
  const pickRun=id=>pick('select-flight',id);
  function pick(group,id){
    if(locked||!id||picker?.dataset.airPicker!==group||
      !current?.actions.some(a=>a.id===group&&!a.disabled&&keyOf(a)===id))return false;
    picker.value=id;selections.set(group,id);
    return true;
  }
  const invoke=action=>{if(!locked&&current?.actions.includes(action))void send(action)};
  function lock(value){
    locked=value;routes?.pane.lock(value);
    for(const b of controls.querySelectorAll('button,select'))b.disabled=value||b.dataset.airDisabled==='1';
    controls.setAttribute('aria-busy',String(value));
  }
  function paint(){
    const reply=current;
    if(!reply)return;
    const {actions}=reply,compact=context.viewport.clientWidth<540||context.viewport.clientHeight<390;
    controls.replaceChildren();
    picker=null;
    const preferred=best(reply);
    const groups={
      practice:['申请转场带飞的目的地','申请转场'],
      'duty-list':['选择已通过考核的值勤岗位','选择排班'],
      'select-flight':['选择班次和目的地','查看本班'],
      'sim-launch':['选择模拟航线','全程驾驶']
    };
    const grouped=actions.find(a=>Object.hasOwn(groups,a.id))?.id;
    const choices=actions.filter(a=>a.id===grouped);
    const main=actions.filter(a=>a.id!==grouped&&a.id!=='sim-final');
    const rank=['hover','left','right','forward','back','align','land','depart','course','fast','approach',
      'navigate','return','rise','lower','slow'];
    const priority=q=>q.id===preferred?-1:rank.includes(q.id)?rank.indexOf(q.id):rank.length;
    if(reply.pose.stage==='flight'){
      if(reply.pose.from!==reply.pose.to)rank.unshift('navigate','return','hover','course','fast','approach','land');
      main.sort((a,b)=>priority(a)-priority(b));
    }
    const count=reply.pose.stage==='desk'?9:compact?(reply.pose.stage==='trainer'?6:5):9;
    const group=main.length>count?(more?main.slice(count):main.slice(0,count)):main;
    for(const action of group){
      const {id,label,disabled}=action;
      const b=button(doc,id,label,()=>invoke(action),id===preferred?'xl-air-main':
        id==='unsafe'||id==='leave-job'?'xl-air-alert':'');
      if(keyName[id])b.title=label+'　'+keyName[id];
      b.dataset.airDisabled=disabled?'1':'0';
      controls.append(b);
    }
    if(main.length>count)controls.append(button(doc,'more',more?'常用操纵':'更多操纵',()=>{
      if(locked)return;
      more=!more;paint();
    },'xl-air-more'));
    if(choices.length){
      const [name,label]=groups[grouped],select=tag(doc,'select','xl-air-select');
      select.dataset.airPicker=grouped;picker=select;
      select.setAttribute('aria-label',name);
      for(const a of choices){
        const text=grouped==='practice'?airCity(airSite(a.fields.siteId))+a.label:a.label;
        const item=tag(doc,'option','',text);
        item.value=keyOf(a);item.disabled=!!a.disabled;select.append(item);
      }
      const value=selections.get(grouped);
      if(choices.some(q=>keyOf(q)===value))select.value=value;
      select.onchange=()=>{
        selections.set(grouped,select.value);
        if(grouped==='practice')preference.rotorTo=null;
        if(grouped==='select-flight')preference.first=null;
      };
      controls.append(select,button(doc,grouped,label,()=>{
        const selected=choices.find(q=>keyOf(q)===select.value&&!q.disabled);
        if(selected)invoke(selected);
      },grouped==='duty-list'?'':'xl-air-main'));
      if(grouped==='sim-launch'){
        controls.append(button(doc,'sim-final','着陆练习',()=>{
          const action=actions.find(q=>q.id==='sim-final'&&q.fields.service===select.value&&!q.disabled);
          if(action)invoke(action);
        }));
      }
    }
    if(canFindHops(reply))controls.append(button(doc,'hops','转场路线',openRoutes,'xl-air-more'));
    if(canFindFlights(reply))controls.append(button(doc,'routes','直飞与中转',openRoutes,'xl-air-more'));
    if(reply.pose.stage==='gate'&&reply.pose.phase==='gate-open'&&sync){
      controls.append(button(doc,'recheck','刷新',()=>{if(!locked)void sync()},'xl-air-more'));
    }
    if(reply.dutyPlan?.length){
      const label=()=>showDuty?'收起值勤表':'值勤表';
      const b=button(doc,'duty-sheet',label(),()=>{
        if(locked||current!==reply)return;
        showDuty=!showDuty;b.textContent=label();b.setAttribute('aria-pressed',String(showDuty));
      },'xl-air-more');
      b.setAttribute('aria-pressed',String(showDuty));
      controls.append(b);
    }
    if(reply.pose.stage==='aboard'&&reply.itinerary.role!=='ground'){
      const role=reply.itinerary.role;
      const views=role?['normal','map']:['normal','map','window'];
      const labels={normal:role&&role!=='cabin'?'驾驶舱':'客舱',map:'航路图',window:'舷窗'};
      const next=()=>views[(views.indexOf(camera)+1)%views.length];
      const b=button(doc,'camera','换到'+labels[next()],()=>{
        if(locked)return;
        camera=next();
        if(showDuty){showDuty=false;paint()}
        else b.textContent='换到'+labels[next()];
      },'xl-air-more');
      controls.append(b);
    }else camera='normal';
    controls.hidden=!controls.childElementCount;
    lock(locked);
  }
  function key(event){
    if(routes||simKey?.(event))return;
    if(!current||locked||event.repeat||event.metaKey||event.ctrlKey||event.altKey||
      ['INPUT','SELECT','TEXTAREA'].includes(event.target?.tagName)||event.target?.isContentEditable)return;
    if(selectedRun()&&['ArrowUp','ArrowDown'].includes(event.code)){
      const entries=current.actions.filter(q=>q.id==='select-flight');
      const i=entries.findIndex(q=>keyOf(q)===selectedRun());
      const next=entries[(i+(event.code==='ArrowDown'?1:entries.length-1))%entries.length];
      if(next&&pickRun(keyOf(next))){event.preventDefault();event.stopPropagation()}
      return;
    }
    const id=(current.pose.stage==='trainer'?trainerKeys:keyMap)[event.code];
    if(!id||event.code==='Space'&&event.target?.tagName==='BUTTON')return;
    const a=current.actions.find(q=>q.id===id&&!q.disabled);
    if(!a)return;
    event.preventDefault();event.stopPropagation();
    invoke(a);
  }
  function clear(){
    closeRoutes();
    if(!current)return;
    current=null;signature='';more=false;locked=false;picker=null;selections.clear();camera='normal';showDuty=false;
    controls.replaceChildren();controls.classList.remove('xl-air-controls');
    readout.textContent='';readout.classList.remove('xl-air-readout');
    controls.hidden=readout.hidden=true;
    controls.removeAttribute('aria-busy');
    for(const name of ['airStage','airStatus','airSite'])delete context.canvas.dataset[name];
  }
  function update(reply,message){
    if(!reply?.pose){clear();return}
    const {pose:p}=reply;
    if(routes){
      if((routes.rotor?canFindHops(reply):canFindFlights(reply))&&p.siteId===routes.pane.origin())
        routes.pane.update(reply);
      else closeRoutes();
    }
    if(!current){
      controls.classList.add('xl-air-controls');readout.classList.add('xl-air-readout');
      readout.setAttribute('role','status');
    }
    context.canvas.dataset.airStage=p.stage;
    context.canvas.dataset.airStatus=p.phase;
    context.canvas.dataset.airSite=p.siteId;
    const compact=context.viewport.clientWidth<540||context.viewport.clientHeight<390;
    const opening=reply.duty?.active?reply.duty.refreshMs:null;
    const offered=JSON.stringify([reply.seq,reply.actions,compact,p.stage,opening,reply.dutyPlan?.length,canFindFlights(reply),canFindHops(reply)]);
    // A local chart does not change time or send any intents. Return to
    // the station as soon as the owner confirms a newly opened task.
    if(!reply.dutyPlan?.length||current?.pose?.stage!==p.stage||
      opening&&(!current?.duty?.active||current.duty.refreshMs!==opening))showDuty=false;
    if(current?.seq!==reply.seq)more=false;
    if(signature!==offered||!current||reply.actions.length&&!controls.childElementCount){
      current=reply;signature=offered;paint();
    }
    const transfer=preference.first&&reply.itinerary?.runId===preference.first&&p.stage==='outside'&&
      !reply.itinerary.role&&!message&&reply.ok;
    const goal=canFindHops(reply)&&airSite(preference.rotorTo);
    const note=transfer?reply.notice+' 转机请先回到街道，再进本航站楼核对下一程。':
      !message&&goal?goal.id===p.siteId?'已到达规划终点 '+airLocality(goal)+'。可乘电梯下楼。':
        '前往 '+airLocality(goal)+'，请在“转场路线”核对下一段。':message??reply.notice;
    readout.hidden=!note;
    if(readout.textContent!==note)readout.textContent=note;
  }
  context.viewport.addEventListener('keydown',key,true);
  return {update,lock,clear,closeRoutes,advance:t=>routes?.pane.advance?.(t),selectedRun,selectedService,pickRun,dutySheet:()=>showDuty,camera:()=>camera,dispose(){clear();context.viewport.removeEventListener('keydown',key,true)}};
}
