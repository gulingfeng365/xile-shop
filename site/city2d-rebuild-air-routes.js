// Read-only flight finder. Selecting an itinerary highlights an existing
// owner-provided departure. It never sends an admission or selects a seat.
import {airports,airAirport,airDestination} from './city2d-rebuild-air-airport.js';
import {airGap} from './city2d-rebuild-air-geometry.js';
import {airCity} from './city2d-rebuild-air-place.js';
import {airConnections,airChangeAllowanceMs} from './city2d-rebuild-air-connections.js';
import {countdown} from './city2d-rebuild-air-board.js';

const firstId=p=>p.legs[0].run.runId;
const timeSpan=ms=>{
  const min=Math.max(1,Math.ceil(ms/60000)),h=Math.floor(min/60);
  return h?h+' 小时'+(min%60?' '+min%60+' 分':''):min+' 分钟';
};
const km=p=>p.legs.reduce((n,l)=>n+Math.round(l.run.km*1000),0)/1000;
const byLength=(a,b)=>km(a)-km(b)||a.arrivalMs-b.arrivalMs;
const station=id=>airAirport(id).name.replace(/机场$/,'');
const remaining=t=>countdown(Math.max(0,Math.floor(t/1000))*1000);
const optionsFor=reply=>(reply.actions??[]).filter(q=>q.id==='select-flight'&&!q.disabled&&q.fields?.runId)
  .map(q=>q.fields.runId);
const label=site=>site.name.startsWith(airCity(site).replace(/市$/,''))?site.name:airCity(site)+' · '+site.name;

export function canFindFlights(reply){
  return !!(reply?.ok&&reply.commercial&&!reply.blocked&&!reply.paused&&
    Number.isSafeInteger(reply.nowMs)&&reply.nowMs>=0&&(!reply.pose||
    reply.pose.stage==='departures'&&reply.itinerary?.role===null&&optionsFor(reply).length));
}

export function createRoutePane({doc,tag,button,reply,origin,destination,choose,changed}){
  const door=!reply.pose;
  const node=tag(doc,'section','xl-air-routes');
  const bar=tag(doc,'div','xl-air-route-fields');
  const heading=tag(doc,'div','xl-air-section');
  const count=tag(doc,'h3','xl-air-name');
  count.setAttribute('aria-live','polite');
  const order=button(doc,'route-order','',()=>{
    shortest=!shortest;render();
  },'xl-air-order');
  heading.append(count);
  const summary=tag(doc,'p','xl-air-note',door?
    '按打开面板时已在出发机场正门估算，未计到机场的路程。到达后请在服务台核对班次。':
    '从本服务台出发。到达时间按末位乘客离机并乘捷运走出机场正门估算。');
  const list=tag(doc,'div','xl-air-route-list');
  const notice=tag(doc,'p','xl-air-note');
  const fieldOf=(name,id)=>{
    const field=tag(doc,'label','xl-air-route-field');
    const select=tag(doc,'select','xl-air-route-select');
    select.setAttribute('aria-label',name);select.dataset.airPlace=id;
    field.append(tag(doc,'span','',name),select);
    bar.append(field);return select;
  };
  const entry=fieldOf('出发机场','from'),arrival=fieldOf('到达机场','to');
  const item=(select,value,title)=>{
    const o=tag(doc,'option','',title);o.value=value;select.append(o);
  };
  const first=airAirport(origin);
  for(const site of door?airports:[first])item(entry,site.id,label(site));
  entry.value=origin;
  entry.disabled=!door;
  const updateDest=to=>{
    const place=airAirport(entry.value);
    if(!place)return;
    const direct=new Set(place.doors.map(v=>airDestination(v.service,place.id)));
    arrival.replaceChildren();
    for(const s of airports)if(s!==place){
      item(arrival,s.id,label(s)+(direct.has(s.id)?' · 直飞':' · 中转'));
    }
    arrival.value=airAirport(to)&&to!==place.id?to:airports.find(q=>q!==place).id;
  };
  updateDest(destination);
  node.append(bar,summary,heading,list,notice);

  let shortest=false,locked=false,nowMs=reply.nowMs;
  let offers=door?null:optionsFor(reply),clocks=[],nextUpdate=0,version=0;
  const timer=(element,format)=>{
    function paint(){
      const value=format(nowMs);
      if(element.textContent!==value)element.textContent=value;
    }
    clocks.push(paint);paint();
  };
  function line(leg){
    const row=tag(doc,'div','xl-air-hop');
    const {run}=leg;
    const flight=tag(doc,'div','xl-air-hop-code');
    flight.append(tag(doc,'strong','',run.service),tag(doc,'small','','G'+leg.gate));
    const stations=tag(doc,'div','xl-air-hop-place');
    const guide=tag(doc,'small');
    const block=timeSpan(run.arriveMs-run.departMs);
    timer(guide,t=>'距离位 '+countdown(run.departMs-t)+' · 航段 '+block);
    stations.append(tag(doc,'strong','',station(run.from)+' → '+station(run.to)),guide);
    row.append(flight,stations);return row;
  }
  function transfers(plan){
    const details=tag(doc,'details','xl-air-route-times');
    details.append(tag(doc,'summary','','捷运车程与办理时限'));
    for(const leg of plan.legs){
      const {run,transfer,returning,lastTrainMs}=leg;
      const ride=t=>countdown(t.arriveMs-t.departMs);
      const line=tag(doc,'div','xl-air-times');
      const service=run.service+' · '+station(run.from)+' G'+transfer.gate;
      line.append(tag(doc,'strong','',service));
      line.append(tag(doc,'small','','捷运车程 · 去机坪 '+ride(transfer)+'，到达后回航站楼 '+ride(returning)));
      const until=tag(doc,'small');
      timer(until,t=>'距末班捷运 '+remaining(lastTrainMs-t)+' · 距登机截止 '+remaining(run.boardCloseMs-t));
      line.append(until);details.append(line);
    }
    if(plan.change){
      const spare=plan.change.slackMs+plan.change.allowanceMs;
      const text='按末位乘客估算，扣除步行时间后，有 '+remaining(spare)+' 可在中转机场办理退场、重入和选班。';
      details.append(tag(doc,'small','xl-air-times',text));
    }
    return details;
  }
  function card(plan,earliest){
    const {legs,change,arrivalMs,latestStartMs}=plan;
    const article=tag(doc,'article','xl-air-route'+(earliest?' xl-air-route-first':''));
    const head=tag(doc,'div','xl-air-section');
    const label=change?'经'+station(change.siteId)+'中转':'直飞';
    const eta=tag(doc,'strong','xl-air-eta');
    timer(eta,t=>'约 '+timeSpan(arrivalMs-t)+'后出站');
    head.append(tag(doc,'strong','xl-air-route-kind',label),eta);
    article.append(head,line(legs[0]));
    if(change){
      const gap=legs[1].run.departMs-legs[0].run.arriveMs;
      const text='中转 '+timeSpan(gap)+' · 先回街道，再进同一航站楼';
      article.append(tag(doc,'div','xl-air-change',text),line(legs[1]));
    }
    const tail=tag(doc,'div','xl-air-route-tail'),info=tag(doc,'div');
    info.append(tag(doc,'strong','',Math.round(km(plan))+' 公里'+(earliest?' · 最早到达':'')));
    const leave=tag(doc,'small');
    timer(leave,t=>{
      const left=latestStartMs-t,from=door?'正门':'服务台';
      return left<1000?'请立即从'+from+'出发':remaining(left)+' 内离开'+from;
    });
    tail.append(info);info.append(leave);
    if(!door){
      const id=firstId(plan),snapshot=version;
      const pick=button(doc,'route-pick',change?'选首程':'选本班',()=>{
        if(!locked&&version===snapshot&&latestStartMs>=nowMs&&offers.includes(id))choose(plan);
      },'xl-air-main');
      pick.disabled=locked;pick.dataset.airRun=id;
      pick.setAttribute('aria-label','选定 '+legs[0].run.service+' · '+label+'前往'+station(plan.to));
      tail.append(pick);
    }
    article.append(transfers(plan),tail);return article;
  }
  function render(){
    const from=entry.value,to=arrival.value;
    if(!airAirport(from)||!airAirport(to)||from===to){
      version++;clocks=[];list.replaceChildren();count.textContent='请重新选择机场';return;
    }
    const plans=airConnections(from,to,nowMs,{door,firstRunIds:offers});
    changed?.(from);
    const first=plans[0],straight=airGap(airAirport(from).point,airAirport(to).point)/1000;
    version++;clocks=[];list.replaceChildren();heading.replaceChildren(count);
    count.textContent=plans.length?plans.length+' 种方案 · '+(shortest?'里程优先':'到达优先'):'班次正在更新';
    if(plans.length>1){
      order.textContent=shortest?'按到达时间排':'按里程排';heading.append(order);
      if(shortest)plans.sort(byLength);
    }
    nextUpdate=Infinity;
    for(const plan of plans){
      list.append(card(plan,plan.arrivalMs===first.arrivalMs));
      nextUpdate=Math.min(nextUpdate,plan.latestStartMs+1);
    }
    const details=[];
    if(first&&plans.every(row=>km(row)>=2*straight))
      details.push('两座机场直线相距约 '+Math.round(straight)+' 公里，航路绕行较远，可比较地面交通。');
    if(plans.some(p=>p.change))
      details.push('中转时计入到达和再出发两次捷运，并为出站、重入和选班另留 '+airChangeAllowanceMs/1000+' 秒。');
    details.push('班表仅供规划。每程都须在现场单独确认票价和座位，选择路线不会订票。');
    notice.textContent=details.join('');
  }
  entry.onchange=()=>{updateDest(arrival.value);render()};
  arrival.onchange=render;
  function advance(ms){
    if(door||!Number.isSafeInteger(ms)||ms<=nowMs)return;
    const last=nowMs;nowMs=ms;
    if(nowMs>=nextUpdate)render();
    else if(Math.floor(nowMs/1000)!==Math.floor(last/1000))for(const paint of clocks)paint();
  }
  function update(next){
    const ids=optionsFor(next);
    if(ids.join('|')!==offers.join('|')||nowMs>next.nowMs){
      offers=ids;nowMs=next.nowMs;render();
    }else advance(next.nowMs);
  }
  function lock(value){
    locked=value;
    for(const b of list.querySelectorAll('button'))b.disabled=value;
  }
  render();
  return {node,update,advance,lock,origin:()=>entry.value,destination:()=>arrival.value};
}
