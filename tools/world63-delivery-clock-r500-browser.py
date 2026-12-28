"""Real Chromium, exact packed candidate asset and real monotonic wall-time ticks.
Fixture supplies signed native dual-phase wire samples; no remote read or write.
"""
import argparse,base64,gzip,json,re,threading
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('candidate');p.add_argument('artifact_dir');p.add_argument('chromium');a=p.parse_args()
root=Path(a.artifact_dir);root.mkdir(exist_ok=True)
worker=Path(a.candidate).read_text();patterns=re.compile(r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"')
assets={n:gzip.decompress(base64.b64decode(b)).decode() for n,b in patterns.findall(worker)}
for name,value in assets.items():
 if name.endswith(('.js','.mjs','.css')):(root/name[1:]).write_text(value)
# Assert exact composition uses the shared validated clock, and the map adapter
# retains every original command gate while passing only the optional read getter.
soc=assets['/city2d-society.js'];city=assets['/city2d.js']
assert 'enterpriseClockAccepted=effortClockAccepted;' in soc and 'sceneAsleep=true;enterpriseClockAccepted=false' in soc
assert 'enterpriseDeliveryClock:()=>({clock:data?.trafficClock,receivedAt:last,accepted:world63OwnerPlay&&enterpriseClockAccepted' in soc
assert "enterpriseDeliveryClock:()=>typeof society.enterpriseDeliveryClock==='function'" in city
assert 'return society.compete(command);' in city
(root/'fixture.html').write_text('''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:16px system-ui}dialog{width:calc(100% - 32px);max-width:690px;padding:12px;box-sizing:border-box}pre{white-space:pre-wrap;overflow-wrap:anywhere}button{font:inherit;margin:4px;min-height:44px;max-width:100%;white-space:normal}</style>
<dialog id="m"><h2 id="t"></h2><pre id="b"></pre><div id="actions"></div></dialog>
<script type="module">
import {shopCounter,deliveryRemainingText} from './city2d-enterprise.js';
const m=document.getElementById('m'),t=document.getElementById('t'),b=document.getElementById('b'),actions=document.getElementById('actions');
const now=1700000000000,id='fixture-enterprise';
const wire=(rate,ms,revision=1)=>({protocol:'world63-dual-phase-v1',worldMs:ms,motionMs:100000,revision,rate,paused:rate===0});
const delivery={source:'镇外供货',carrier:'配送公司',km:4,due:now+3000};
let packet,clock,calls=[];
const sample=(rate,ms,age=0,accepted=true)=>({clock:wire(rate,ms),receivedAt:performance.now()-age,accepted,hidden:false});
const society={tradeSnapshot:()=>packet,enterpriseDeliveryClock:()=>clock,compete:async command=>{calls.push(command??'GET');return packet}};
function draw(){
 const button=(text,fn)=>{let n=document.createElement('button');n.textContent=text;n.onclick=fn;return n};
 if(!m.open)m.showModal();shopCounter({id,kind:1,society,button,title:t,body:b,actions,modal:m});
}
function reset(){calls=[];packet={me:{history:['']},now:now-10000000,account:{deposit:0},enterprises:{[id]:{mine:true,open:true,stock:0,cash:72,sales:0,number:'经营许可编号',delivery,journal:[],price:18}}};clock=sample(1.5,now);draw()}
window.fixture={reset,sample,wire,now,delivery,read:()=>({calls:[...calls],stock:packet.enterprises[id].stock,delivery:packet.enterprises[id].delivery}),setClock:c=>clock=c,settle:()=>{packet={...packet,enterprises:{[id]:{...packet.enterprises[id],stock:6,delivery:null}}}},draw,
 label:(clock,ms)=>deliveryRemainingText(delivery,clock,ms)};
reset();
</script>''')
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*x):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
out=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
  for w,h in [(1280,800),(390,844)]:
   ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=w<500,is_mobile=w<500);pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));requests=[];pg.on('request',lambda r:requests.append([r.method,r.url]))
   pg.goto('http://127.0.0.1:'+str(server.server_port)+'/fixture.html')
   expect(pg.locator('#b')).to_contain_text(re.compile(r'预计剩余 [12] 秒（现实时间）'))
   expect(pg.locator('#b')).to_contain_text('库存 0 份')
   expect(pg.locator('#actions button').filter(has_text='进货')).to_have_count(0)
   expect(pg.locator('#b')).to_contain_text('按最新校时预计已到期，待服务器结算',timeout=5000)
   assert pg.evaluate('fixture.read().calls')==[]
   pg.evaluate('fixture.setClock(fixture.sample(1.5,fixture.delivery.due))')
   expect(pg.locator('#b')).to_contain_text('km · 已到期，待服务器结算')
   expect(pg.locator('#b')).to_contain_text('库存 0 份')
   assert pg.evaluate('fixture.read().stock')==0 and pg.evaluate('fixture.read().calls')==[]
   pg.screenshot(path=str(root/f'overdue-{w}.png'))
   # Deterministic boundaries use actual unpacked official clock decoder.
   boundaries=pg.evaluate('''()=>{
    const {now,delivery,wire,label}=fixture, s=(rate,ms,age=0,accepted=true,hidden=false)=>({clock:wire(rate,ms),receivedAt:100-age,accepted,hidden});
    return [label(s(1.5,delivery.due-1),100),label(s(1.5,delivery.due),100),label(s(1.5,delivery.due+1),100),label(s(50,now),100),label(s(0,now),100+2000),label(s(1.5,now,0,false),100),label(s(1.5,now,0,true,true),100),label(s(1.5,now,31000),100),label({...s(1.5,now),clock:{...wire(1.5,now),protocol:'invalid'}},100),label(s(1.5,now),99)];
   }''')
   assert boundaries==['预计剩余 1 秒（现实时间）','已到期，待服务器结算','已到期，待服务器结算','预计剩余 1 秒（现实时间）','世界已暂停 · 剩余 3 游戏秒','世界时钟待同步，无法核对到货时间','世界时钟待同步，无法核对到货时间','世界时钟待同步，无法核对到货时间','世界时钟待同步，无法核对到货时间','世界时钟待同步，无法核对到货时间'],boundaries
   # Paused/failure and stale samples remain visible; UI time never processes
   # an order. Then a new authoritative fixture snapshot arrives.
   pg.evaluate('fixture.setClock(fixture.sample(0,fixture.now))')
   expect(pg.locator('#b')).to_contain_text('世界已暂停 · 剩余 3 游戏秒')
   pg.evaluate('fixture.setClock(fixture.sample(1.5,fixture.now,31000))')
   expect(pg.locator('#b')).to_contain_text('世界时钟待同步')
   pg.evaluate('fixture.settle()')
   expect(pg.locator('#b')).to_contain_text('服务器账目已更新，请刷新账目')
   assert pg.evaluate('fixture.read().calls')==[]
   pg.get_by_role('button',name='刷新账目').click()
   expect(pg.locator('#b')).to_contain_text('库存 6 份')
   expect(pg.locator('#actions button').filter(has_text='进货')).to_have_count(1)
   assert pg.evaluate('fixture.read().calls')==['GET']
   assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   assert all(method=='GET' for method,_ in requests),requests
   assert not errors,errors
   out.append({'viewport':[w,h],'actualTimer':True,'boundaryCases':len(boundaries),'automaticWrites':0,'explicitReadCount':1,'browserErrors':errors,'postedStockFromFixtureOnly':6,'noOverflow':True})
   ctx.close()
  browser.close()
finally:server.shutdown()
print(json.dumps(out,ensure_ascii=False))
