"""Bind only cabinet delivery readout to an already accepted official clock.
Offline exact packed-asset composition; no server/ledger/clock mutation.
"""
import argparse,base64,gzip,hashlib,json,re
from pathlib import Path
PAT=re.compile(r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"')
def sha(s):return hashlib.sha256(s if isinstance(s,bytes) else s.encode()).hexdigest()
def once(s,a,b):
 if s.count(a)!=1:raise ValueError('Missing/ambiguous anchor '+a[:150])
 return s.replace(a,b,1)
def patch(source,expected):
 if sha(source)!=expected:raise ValueError('wrong pinned main')
 old=dict(PAT.findall(source))
 if len(old)!=len(PAT.findall(source)):raise ValueError('duplicate assets')
 data={n:gzip.decompress(base64.b64decode(b)).decode() for n,b in old.items()}
 ent=data['/city2d-enterprise.js']
 new_import="import {readPublicClock} from './city2d-world-calendar.js?v=w63owner2-r149-pr71';\n"
 ent=once(ent,"\n\nexport function shopDoorNotice", "\n"+new_import+"\nexport function shopDoorNotice")
 helper="""// Public-clock time is distinct from the ledger's processed instant. The
// display never creates stock or triggers a transaction; a due but unposted
// delivery stays explicitly pending. Only extrapolate a fresh accepted anchor.
export function deliveryRemainingText(delivery,state,at=performance.now()){
 if(!Number.isSafeInteger(delivery?.due)||delivery.due<0)return '到货时间尚未核实';
 const clock=readPublicClock(state?.clock);
 if(!clock||state?.accepted!==true||!Number.isFinite(state.receivedAt)||!Number.isFinite(at)||at<state.receivedAt)
  return '世界时钟待同步，无法核对到货时间';
 const rawLeft=delivery.due-clock.worldMs;
 if(rawLeft<=0)return '已到期，待服务器结算';
 if(at-state.receivedAt>30000||state.hidden===true)return '世界时钟待同步，无法核对到货时间';
 if(clock.paused)return '世界已暂停 · 剩余 '+Math.ceil(rawLeft/1000)+' 游戏秒';
 const remaining=rawLeft-(at-state.receivedAt)*clock.rate;
 if(remaining<=0)return '按最新校时预计已到期，待服务器结算';
 return '预计剩余 '+Math.ceil(remaining/(1000*clock.rate))+' 秒（现实时间）';
}
"""
 ent=once(ent,"export function shopCounter({id,kind,society,button,title,body,actions,modal}){",helper+"\nexport function shopCounter({id,kind,society,button,title,body,actions,modal}){")
 ent=once(ent," let staffingExpanded=false;\n function show(data,notice=''){\n  if(!data)return;", " let staffingExpanded=false,deliveryTimer=null;\n const marker=Symbol('delivery-time');\n function show(data,notice=''){\n  clearInterval(deliveryTimer);deliveryTimer=null;\n  if(!data)return;\n  let delivery=null;")
 ent=once(ent,"if(d)text.push(d.source+' → '+d.carrier+' · '+d.km+' km · 约 '+Math.max(0,Math.ceil((d.due-data.now)/50000))+' 秒后到货');","if(d){delivery=d;text.push(marker)}")
 ent=once(ent,"add('刷新账目');body.textContent=text.filter(Boolean).join('\\n')", """add('刷新账目');
  const lines=text.filter(Boolean);
  if(!delivery){body.textContent=lines.join('\\n');return}
  const i=lines.indexOf(marker),node=body.ownerDocument.createTextNode('');
  body.replaceChildren(body.ownerDocument.createTextNode(lines.slice(0,i).join('\\n')+'\\n'),node,
   body.ownerDocument.createTextNode(i===lines.length-1?'':'\\n'+lines.slice(i+1).join('\\n')));
  const sameDelivery=d=>d&&d.due===delivery.due&&d.source===delivery.source&&d.carrier===delivery.carrier&&d.km===delivery.km;
  const update=()=>{
   if(!modal.open||!node.isConnected){clearInterval(deliveryTimer);deliveryTimer=null;return}
   const latest=society.tradeSnapshot()?.enterprises?.[id];
   const prefix=delivery.source+' → '+delivery.carrier+' · '+delivery.km+' km · ';
   if(latest&&(!latest.mine||!sameDelivery(latest.delivery))){node.textContent=prefix+'服务器账目已更新，请刷新账目';return}
   let state=null;
   // Old loaded map adapters cannot establish a fresh clock anchor.
   if(typeof society.enterpriseDeliveryClock==='function')state=society.enterpriseDeliveryClock();
   node.textContent=prefix+deliveryRemainingText(delivery,state);
  };
  update();if(node.isConnected&&modal.open)deliveryTimer=setInterval(update,500)""")
 soc=data['/city2d-society.js']
 soc=once(soc,"let trafficFocusEpoch=0,sceneWakeEpoch=0,sceneWakePending=false,sceneAsleep=false;", "let trafficFocusEpoch=0,sceneWakeEpoch=0,sceneWakePending=false,sceneAsleep=false,enterpriseClockAccepted=false;")
 soc=once(soc,"const armSceneWake=()=>{sceneWakeEpoch++;sceneWakePending=true;sceneAsleep=true};", "const armSceneWake=()=>{sceneWakeEpoch++;sceneWakePending=true;sceneAsleep=true;enterpriseClockAccepted=false};")
 soc=once(soc,"data=result;syncMap(data.firms,data.projects,data.districts,data.weather,data.development);last=performance.now();","data=result;syncMap(data.firms,data.projects,data.districts,data.weather,data.development);last=performance.now();\n   enterpriseClockAccepted=effortClockAccepted;")
 # Only expose the exact latest accepted response anchor, not an economic mutation.
 soc=once(soc,"tradeSnapshot:()=>data,officialFarm:", "tradeSnapshot:()=>data,enterpriseDeliveryClock:()=>({clock:data?.trafficClock,receivedAt:last,accepted:world63OwnerPlay&&enterpriseClockAccepted&&!!data&&!sceneWakePending&&!sceneAsleep&&!document.hidden,hidden:document.hidden}),officialFarm:")
 city=data['/city2d.js']
 city=once(city,"const adapter={tradeSnapshot:cached,compete:async command=>{", "const adapter={tradeSnapshot:cached,enterpriseDeliveryClock:()=>typeof society.enterpriseDeliveryClock==='function'?society.enterpriseDeliveryClock():null,compete:async command=>{")
 for name in ['city2d-enterprise.js','city2d-society.js']:
  matches=re.findall(r"(\./"+re.escape(name)+r"\?v=[^']+)'",city)
  if len(matches)!=1:raise ValueError('bad import '+name)
  city=once(city,matches[0]+"'",matches[0]+"-delivery-clock-v1'")
 html=data['/open-world.html']; matches=re.findall(r'(/world63-assets/city2d\.js\?v=[^"]+)"',html)
 if len(matches)!=1:raise ValueError('bad bootstrap')
 html=once(html,matches[0]+'"',matches[0]+'-delivery-clock-v1"')
 changed={'/city2d-enterprise.js':ent,'/city2d-society.js':soc,'/city2d.js':city,'/open-world.html':html}
 out=source
 for n,v in changed.items():
  b=base64.b64encode(gzip.compress(v.encode(),mtime=0)).decode()
  out=once(out,json.dumps(n)+':'+json.dumps(old[n]),json.dumps(n)+':'+json.dumps(b))
 new=dict(PAT.findall(out))
 assert set(new)==set(old)
 assert {n for n,b in old.items() if new[n]!=b}==set(changed)
 # Proof that all Worker server source is untouched, as well as other assets.
 assert PAT.sub(lambda m:m.group(1),source)==PAT.sub(lambda m:m.group(1),out)
 return out,changed,{'prior':sha(source),'main':sha(out),'assets':len(old),'unchanged':len(old)-len(changed),'changed':{n:sha(v) for n,v in changed.items()},'serverUnchanged':True}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('candidate');p.add_argument('hash');p.add_argument('--assets');a=p.parse_args()
 out,changed,report=patch(Path(a.base).read_text(),a.hash)
 Path(a.candidate).write_text(out);Path(a.candidate+'.json').write_text(json.dumps(report,indent=2))
 if a.assets:
  d=Path(a.assets);d.mkdir(exist_ok=True)
  for n,v in changed.items():(d/n[1:]).write_text(v)
 print(json.dumps(report))
