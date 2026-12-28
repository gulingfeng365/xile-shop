p.close()
p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
p.errors=[]
p.on('pageerror',lambda e:p.errors.append(e.stack[:260]))
pending=[];other=[]
def intercept(route):
 u=urlsplit(route.request.url)
 assert u.hostname=='trial.invalid'
 if u.path=='/foreground358':pending.append(route);return
 if u.path=='/api/world/world63/society' and ready:other.append(route);return
 f=site/Path(u.path).name
 if not f.is_file():return route.fulfill(status=503,json={})
 s=f.read_text()
 if f.name=='city2d-society.js':
  s=s.replace('read:()=>fetch(endpoint,{cache:',"read:()=>fetch('/foreground358',{cache:").replace('const ownerLease=createOwnerEquipmentLease({now:()=>performance.now()', 'const ownerLease=createOwnerEquipmentLease({now:()=>performance.now()+(window.expire358||0)').replace(' const ownerForeground='," window.lease358=ownerLease;const ownerForeground=")
 if f.name=='city2d.js':
  s+='\n'+(root/'tools/mobile340.js').read_text()+"""
 const demo={me:{generation:1},paused:false,ownerEquipment:['super-walk'],visualReturnScope:testScope};
 const lease=window.lease358;
 window.test358={
  cache(){sessionStorage.setItem('xile.world63.super-walk.resume.v1',JSON.stringify({scope:testScope,equipped:true,at:Date.now()}))},
  equip(){return lease.observe(demo,lease.epoch())&&lease.set(true,testScope)},
  hide(v){Object.defineProperty(document,'hidden',{configurable:true,value:v});document.dispatchEvent(new Event('visibilitychange'))},
  speed(){
   const x0=x;roadBodies=[];roadWalkers=[];stick=[1,0];update(.01);stick=[0,0];
   const distance=x-x0;x=x0;
   return [lease.valid(),lease.equipped(),distance]
  }
 };
 """
 route.fulfill(body=s,content_type={'.html':'text/html','.css':'text/css'}.get(f.suffix,'text/javascript')+';charset=utf-8')
ready=False
p.route('**/*',intercept)
p.goto('https://trial.invalid/open-world.html')
p.wait_for_function('window.test358 && lab.active()')
p.wait_for_timeout(600)
ready=True
def speed():return p.evaluate('test358.speed()')
def hide():p.evaluate('test358.hide(true)')
def show():p.evaluate('test358.hide(false)')
def reply(scope='a',items=True,status=200):
 for _ in range(50):
  if pending:break
  p.wait_for_timeout(30)
 assert pending
 pending.pop(0).fulfill(status=status,json={'visualReturnScope':scope*64,'paused':False,'me':{'generation':1},'ownerEquipment':['super-walk'] if items else []})
 p.wait_for_timeout(130)
p.evaluate('test358.cache()')
a=speed()
print('preference only',a)
assert not a[0] and 0<a[2]<1
assert p.evaluate('test358.equip()')
b=speed()
print('authorized',b)
assert b[1] and abs(b[2]/a[2]-101)<.01
hide();show()
assert speed()[2]<1
reply()
print('after fresh response',speed())
assert speed()[2]>30
hide();show();hide();show()
reply()
assert speed()[2]<1
reply()
assert speed()[2]>30
p.evaluate('window.expire358=46000')
assert speed()[2]<1
assert p.evaluate('test358.equip()')
hide();show();reply(items=False)
print('withdrawn',speed())
assert speed()[2]<1
for scope,status in [('b',200),('a',401)]:
 assert p.evaluate('test358.equip()')
 hide();show();reply(scope,status=status)
 assert not speed()[0] and speed()[2]<1
print('changed and signed out OK')
for route in other:route.fulfill(status=503,json={})
p.wait_for_timeout(150)
