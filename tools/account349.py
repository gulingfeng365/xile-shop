# Run via check340.py. Isolated synthetic views share the same origin and storage.
p.close()
p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
p.set_default_timeout(6000)
p.errors=[]
p.on('pageerror',lambda e:p.errors.append(str(e)))
pending=[];runShelf=False
def intercept(route):
 u=urlsplit(route.request.url)
 assert u.hostname=='trial.invalid'
 f=site/Path(u.path).name
 if f.name=='official-backpack' and runShelf:
  pending.append(route)
  return
 if not f.is_file():return route.fulfill(status=503,json={})
 s=f.read_text()
 if f.name=='city2d-society.js':
  s=s.replace(' function render(){',""" window.shelf349={
   show(key){observePersonalScope(key.repeat(64));tab=3;render();dialog.showModal()},
   reset(){resetPersonalView();render()},
   state(){return officialShelf.state}
  };
  function render(){body.replaceChildren();renderOfficialShelf()}
  function regularRender(){""")
 if f.name=='city2d.js':
  s+='\n'+(root/'tools/mobile340.js').read_text().replace("const testScope='a'.repeat(64)","const testScope=location.hash.slice(1).repeat(64)")+"""
 const old349=location.hash==='#a';
 testMe=old349?{generation:3,bag:{6:4}}:{generation:1,bag:{},birthHome:{door:'road-963460497',home:'road-963460497#402',floor:4,room:'402',x:7894172,y:8325628}};
 const k349='xile.world63.visual-return.v1:'+testScope;
 if(old349&&!localStorage.getItem(k349))localStorage.setItem(k349,JSON.stringify({version:1,mode:'national-63',scene:'street',x:7894272,y:8325628}));
 lab.actor=()=>[testMe.generation,x,y,trace340[0].slice(2,4)];
 """
 route.fulfill(body=s,content_type={'.html':'text/html','.css':'text/css'}.get(f.suffix,'text/javascript')+';charset=utf-8')
p.route('**/*',intercept)
for i,actor in enumerate('abba'):
 p.goto('https://trial.invalid/open-world.html?pass='+str(i)+'#'+actor)
 p.wait_for_function('window.lab&&lab.active()')
 old=actor=='a'
 pos=[7894272 if old else 7894172,8325628]
 print(actor,p.evaluate('lab.actor()'),p.errors,flush=True)
 assert p.evaluate('lab.actor()')==[3 if old else 1,*pos,pos]
 p.locator('#mapToolsToggle').tap()
 p.locator('#pocket').tap()
 p.get_by_text('营养餐 × 4' if old else '地图背包暂无物品。',exact=False).wait_for()
 assert not p.get_by_role('button',name='装备超级跑').count()
 p.get_by_role('button',name='关闭背包').click()
 assert not p.errors,p.errors
runShelf=True
def read(key):
 p.evaluate('key=>shelf349.show(key)',key)
 with p.expect_request('**/official-backpack'):
  p.get_by_role('button',name='读取官网背包').click()
def give(r,name):
 r.fulfill(json={'source':'official-owned-sku','access':'read-only','truncated':False,'items':[{'id':'notes','name':name,'quantity':2}]})
read('a')
late=pending[-1]
read('b')
give(pending[-1],'乙的笔记本')
p.get_by_text('乙的笔记本 × 2',exact=True).wait_for()
give(late,'甲的笔记本')
p.wait_for_timeout(200)
assert '甲的笔记本' not in p.locator('body').inner_text()
p.get_by_text('乙的笔记本 × 2',exact=True).wait_for()
p.evaluate("shelf349.show('a')")
assert '乙的笔记本' not in p.locator('body').inner_text()
read('a')
pending[-1].fulfill(status=503,json={})
p.get_by_text('官网背包暂不可用，未将它当成空背包。').wait_for()
print('late, switch, unavailable pass',p.errors)
