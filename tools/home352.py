import os,subprocess,json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with subprocess.Popen(['node',str(Path(os.getenv('MARKET_ROOT',root))/'tools/home352.mjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as db,sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 errors=[]
 def handle(r):
  req=r.request;u=urlsplit(req.url)
  assert u.hostname=='trial.invalid'
  if u.path in ['/api/world/world63/society','/api/world/world63/home-build']:
   cmd=json.loads(req.post_data) if req.post_data else None
   db.stdin.write(json.dumps([actor,req.url,cmd])+'\n');db.stdin.flush()
   line=db.stdout.readline()
   if not line:return r.abort()
   status,v=json.loads(line)
   if cmd or u.path.endswith('build'):print('reply',cmd and cmd.get('op'),status,v.get('unit'),v.get('account',{}).get('deposit'))
   return r.fulfill(status=status,json=v)
  f=root/'site'/Path(u.path).name
  if not f.is_file() or f.suffix not in ['.js','.html','.css','.mjs']:return r.fulfill(status=503,json={})
  s=f.read_text()
  if f.name=='city2d.js':
   s+="""
window.market352={
 ready:()=>mapEntryPainted&&society?.tradeSnapshot()?.homeMarket,
 show:()=>society.open(0,6,6,5),
 enter:(unit,n)=>{
  const a=apartment(unit),t=destinationTile(a.i,a.j),l=t.lots.find(l=>l.plotId===a.id);
  const p=rentalDoorAccess(t,a.id,(u,v)=>walkable(u,v,0),(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v));
  x=p.point[0];y=p.point[1];if(near()!==a.id)throw Error('wrong entrance');
  enterFloor(l,1);if(n!==1)enterFloor(l,n)
 },
 snapshot:()=>[officialHomeBinding()?.unit,officialHomeBuild?.view.snapshot.unit,here(),floor,society.tradeSnapshot()?.account?.deposit,!!society.tradeSnapshot()?.me?.homeTitle]
};
"""
  r.fulfill(body=s,content_type={'.html':'text/html','.css':'text/css'}.get(f.suffix,'text/javascript')+';charset=utf-8')
 p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.on('pageerror',lambda e:errors.append(str(e)) or print('pageerror',e,e.stack[:170]))
 p.set_default_timeout(9000);p.route('**/*',handle)
 actor=0
 def start():
  p.goto('https://trial.invalid/open-world.html')
  p.wait_for_function('!!window.market352?.ready()')
  print('start',p.evaluate('market352.snapshot()'))
 def panel():
  p.evaluate('market352.show()')
  p.wait_for_timeout(500)
  print(p.locator('dialog[open]').inner_text()[-180:])
 def click(name):p.get_by_role('button',name=name).first.tap()
 def unit(n):p.get_by_label('房源',exact=True).select_option(str(n))
 start();panel();unit(6);click('购买 ')
 p.evaluate('document.activeElement.blur()')
 p.wait_for_timeout(6800)
 assert p.get_by_role('button',name='确认购入').is_visible()
 assert p.get_by_label('房源',exact=True).input_value()=='6'
 print('selection survived poll')
 click('取消')
 assert p.evaluate('market352.snapshot()[4]')==100000
 click('购买 ');click('确认购入')
 p.wait_for_function('market352.snapshot()[5]')
 bought=p.evaluate('market352.snapshot()[4]')
 start();p.evaluate('market352.enter(6,4)')
 p.wait_for_function('market352.snapshot()[1]')
 assert p.evaluate('market352.snapshot()')[:4]==['road-965293493:4']*2+['road-965293493',4]
 print('owner',p.evaluate('market352.snapshot()'))
 start();panel();click('售回 ');click('确认售回')
 p.wait_for_function('!market352.snapshot()[5]')
 assert p.evaluate('market352.snapshot()[4]')==bought+(100000-bought)*9//10
 actor=1;start();panel();unit(0);click('租七天 ');click('确认租住七天')
 p.wait_for_function('market352.snapshot()[4]<100000')
 start();p.evaluate('market352.enter(0,1)')
 p.wait_for_function('market352.snapshot()[1]')
 print('tenant',p.evaluate('market352.snapshot()'))
 assert p.evaluate('market352.snapshot()')[:4]==['road-964293701:1']*2+['road-964293701',1]
 assert not errors,errors
 browser.close()
